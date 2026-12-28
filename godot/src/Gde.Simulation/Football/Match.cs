using Gde.Core;

namespace Gde.Football;

public enum MatchPhase { Restart, Play, Goal, HalfTime, Full }

public enum RestartKind { Kickoff, Throw, Corner, GoalKick, FreeKick, Penalty }

public enum MatchCall { Kickoff, Goal, Save, Post, Foul, Yellow, Red, Penalty, Corner, Throw, GoalKick, HalfTime, FullTime, Shot, Injury, Substitution, Offside }

public enum KickKind { Pass, Shot, Long }

/// <summary>Multipliers from a player's abilities; 1 is neutral (game/js/voetbalplayers.js simFactors).</summary>
public sealed record Factors(double Sprint = 1, double Shot = 1, double Control = 1, double Defend = 1, double Stamina = 1);

public sealed class Footballer
{
    public required int Team { get; init; }
    public required int Index { get; init; }
    public required Role Role { get; init; }
    public Factors Factors { get; init; } = new();
    /// <summary>Changes when a substitute takes the place.</summary>
    public string Name { get; set; } = "";
    public double X, Y, Heading, Stamina = 1, Stun, TackleWait, Decide, Held;
    public bool Yellow, SentOff, Injured;
    public int Goals, Shots, Passes, Tackles, Assists, Saves;
    /// <summary>Held controls of the player who steers this one, or null for the computer.</summary>
    public IMatchControls? Human;
    internal bool Shooting, Passing, Longing, Tackling, Switching;
    internal double Charge, PassHeld;
    /// <summary>Seconds left of the swing of the leg after a kick.</summary>
    public double Kicking { get; internal set; }
}

public interface IMatchControls
{
    double MoveX { get; }
    double MoveY { get; }
    bool Sprint { get; }
    bool Shoot { get; }
    bool Pass { get; }
    bool LongBall { get; }
    bool Tackle { get; }
    bool Switch { get; }
}

public sealed record MatchSide(Factors[] Factors, string[] Names, int Strength);

public sealed record MatchNews(MatchCall Call, int Team, int Player = -1)
{
    /// <summary>For a substitution the name of who left.</summary>
    public string Off { get; init; } = "";
}

/// <summary>
/// The match: two teams of 5 or 11, two halves, goals, throw-ins, corners, goal kicks, fouls, cards and penalties.
/// Injured players leave at a dead ball and tired ones at half time, while the bench lasts.
/// The computer plays everyone without controls. Deterministic for a seed. No offside.
/// </summary>
public sealed class Match
{
    private const double Walk = 5.2, SprintSpeed = 7.6, KeeperSpeed = 4.6, ChargeSeconds = 0.9, RestartPatience = 8;
    private readonly DeterministicRandom _random;
    private readonly int[] _level = new int[2];
    private double _wait, _halfClock;
    private int _lastTouch = -1, _lastPasser = -1;

    public Match(Pitch pitch, IReadOnlyList<FormationSpot> formation, MatchSide home, MatchSide away, ulong seed)
    {
        Pitch = pitch;
        _random = new DeterministicRandom(seed);
        _level[0] = home.Strength;
        _level[1] = away.Strength;
        Players = new Footballer[formation.Count * 2];
        for (var team = 0; team < 2; team++)
        {
            var side = team == 0 ? home : away;
            for (var i = 0; i < formation.Count; i++)
                Players[team * formation.Count + i] = new Footballer
                {
                    Team = team, Index = i, Role = formation[i].Role,
                    Factors = i < side.Factors.Length ? side.Factors[i] : new(), Name = i < side.Names.Length ? side.Names[i] : "",
                };
        }
        Formation = formation;
        Restart(RestartKind.Kickoff, 0, 0, 0);
    }

    public Pitch Pitch { get; }
    /// <summary>Optional offside (#1179): a teammate beyond the second last opponent when the ball is played gives a free kick.</summary>
    public bool OffsideRule { get; init; }
    private readonly HashSet<int> _offside = [];
    public IReadOnlyList<FormationSpot> Formation { get; }
    public Footballer[] Players { get; }
    public Ball Ball { get; } = new();
    /// <summary>The coach's style per team: how far the lines move up (positive) or drop back, in pitch lengths.</summary>
    public double[] Push { get; } = new double[2];
    public int Owner { get; private set; } = -1;
    public int[] Score { get; } = new int[2];

    /// <summary>Who scored and in which minute of ninety; an empty name is an own goal (footballhud.js).</summary>
    public List<(int Team, string Name, int Minute)> Scorers { get; } = [];

    public int Minute => Math.Clamp((int)Math.Round(Played / (2 * Pitch.HalfSeconds) * 90), 1, 90);

    /// <summary>One line per name: "Tammo 12', 40' · Hinderk 63'".</summary>
    public string ScorerLine(int team) => string.Join(" · ", Scorers.Where(g => g.Team == team)
        .GroupBy(g => g.Name.Length == 0 ? "eigen doelpunt" : g.Name)
        .Select(g => g.Key + " " + string.Join(", ", g.Select(x => x.Minute + "'"))));
    public int Half { get; private set; } = 1;
    public double TimeLeft => Math.Max(0, Pitch.HalfSeconds - _halfClock);
    public double Played => (Half - 1) * Pitch.HalfSeconds + _halfClock;
    public MatchPhase Phase { get; private set; }
    public RestartKind Restarting { get; private set; }
    public int RestartTeam { get; private set; }
    public List<MatchNews> News { get; } = [];
    public int[] Substitutions { get; } = new int[2];
    /// <summary>Ticks of open play with the ball at a player of each team.</summary>
    public int[] Possession { get; } = new int[2];
    public int BenchSize => Size > 6 ? 3 : 2;
    // invented first names (game/js/voetbalextrarules.js BENCH_HOME and BENCH_AWAY)
    private static readonly string[][] Bench = [["Anko", "Dieuwke", "Siebren"], ["Tjeerd", "Aaltje", "Wubbe"]];

    private static int Forward(int team) => team == 0 ? 1 : -1;
    private double OwnGoal(int team) => -Forward(team) * Pitch.Length / 2;
    private int Size => Players.Length / 2;

    private void Tell(MatchCall call, int team, int player = -1) => News.Add(new MatchNews(call, team, player));

    private bool InBox(int team, double x, double y) => Math.Abs(x) < Pitch.BoxWidth / 2 && Math.Abs(y - OwnGoal(team)) < Pitch.BoxDepth;

    /// <summary>Where a player stands in the formation, shifted with the ball.</summary>
    private (double X, double Y) Spot(Footballer p, bool attacking)
    {
        var spot = Formation[p.Index];
        var progress = (Ball.Y - OwnGoal(p.Team)) * Forward(p.Team) / Pitch.Length;
        var d = spot.D;
        var x = Math.Clamp(Ball.X * 0.12, -2, 2);
        if (spot.Role != Role.Keeper)
        {
            var (shift, min, max, push) = spot.Role switch
            {
                Role.Verdediger => (0.36, 0.1, 0.62, 0.06),
                Role.Middenvelder => (0.43, 0.14, 0.76, 0.08),
                _ => (0.5, 0.18, 0.9, 0.1),
            };
            d = Math.Clamp(spot.D + (progress - 0.5) * shift + (attacking ? push : -0.04) + Push[p.Team], min, max);
            if (Phase == MatchPhase.Restart && Restarting == RestartKind.Kickoff) d = Math.Min(spot.D, 0.44);
            x = spot.U * (attacking ? 1.05 : 0.8) * (Pitch.Width / 2 - 2.5) * Forward(p.Team) + Math.Clamp(Ball.X * 0.22, -3, 3);
        }
        return (Math.Clamp(x, -Pitch.Width / 2 + 1, Pitch.Width / 2 - 1), OwnGoal(p.Team) + Forward(p.Team) * d * Pitch.Length);
    }

    /// <summary>The next one of the bench takes this place; false for a keeper, someone sent off or an empty bench.</summary>
    public bool Substitute(int index)
    {
        var p = Players[index];
        if (p.SentOff || p.Role == Role.Keeper || Substitutions[p.Team] >= BenchSize) return false;
        var off = p.Name;
        p.Name = Bench[p.Team][Substitutions[p.Team]++];
        (p.Stamina, p.Stun, p.Injured, p.Yellow) = (1, 0, false, false);
        News.Add(new MatchNews(MatchCall.Substitution, p.Team, index) { Off = off });
        return true;
    }

    // in the break every team rests its most tired computer player
    private void RestTired()
    {
        for (var team = 0; team < 2; team++)
        {
            var tired = -1;
            for (var i = 0; i < Players.Length; i++)
            {
                var p = Players[i];
                if (p.Team != team || p.SentOff || p.Human is not null || p.Role == Role.Keeper || p.Stamina >= 0.72) continue;
                if (tired < 0 || p.Stamina < Players[tired].Stamina) tired = i;
            }
            if (tired >= 0) Substitute(tired);
        }
    }

    /// <summary>The best player so far (game/js/voetbalextrarules.js matchMvp).</summary>
    public int ManOfTheMatch()
    {
        var winner = Score[0] > Score[1] ? 0 : Score[1] > Score[0] ? 1 : -1;
        var (best, most) = (0, double.MinValue);
        for (var i = 0; i < Players.Length; i++)
        {
            var p = Players[i];
            var worth = p.Goals * 6 + p.Assists * 3.5 + p.Saves * 1.6 + p.Tackles + p.Shots * 0.4 + p.Passes * 0.15
                - (p.SentOff ? 4 : 0) - (p.Yellow ? 0.5 : 0) + (p.Team == winner ? 1.5 : 0)
                + (p.Role == Role.Keeper && Score[1 - p.Team] == 0 ? 3 : 0);
            if (worth > most + 1e-9) (best, most) = (i, worth);
        }
        return best;
    }

    public const double WallDistance = 6, WallRange = 30;

    // a free kick within shooting range: three of the other side stand between ball and goal (footballmarks3d.js)
    private void Wall(int team, double x, double y)
    {
        var (dx, dy) = (-x, OwnGoal(1 - team) - y);
        var far = Math.Sqrt(dx * dx + dy * dy);
        if (far is <= WallDistance + 3 or > WallRange) return;
        (dx, dy) = (dx / far, dy / far);
        var placed = 0;
        foreach (var o in Players)
        {
            if (o.Team == team || o.SentOff || o.Human is not null || o.Role == Role.Keeper) continue;
            var side = (placed - 1) * 0.7;
            (o.X, o.Y) = (x + dx * WallDistance - dy * side, y + dy * WallDistance + dx * side);
            o.Heading = Math.Atan2(-dy, -dx);
            if (++placed == 3) return;
        }
    }

    private void Restart(RestartKind kind, int team, double x, double y)
    {
        for (var i = 0; i < Players.Length; i++)
            if (Players[i].Injured) Substitute(i);
        _offside.Clear();
        Phase = MatchPhase.Restart;
        (Restarting, RestartTeam) = (kind, team);
        _wait = kind == RestartKind.Kickoff ? 1.5 : 1;
        Ball.Place(x, y);
        var taker = -1;
        if (kind == RestartKind.Kickoff)
            foreach (var p in Players)
            {
                (p.X, p.Y) = Spot(p, false);
                p.Stun = 0;
            }
        var best = double.MaxValue;
        for (var i = 0; i < Players.Length; i++)
        {
            var p = Players[i];
            if (p.Team != team || p.SentOff || (p.Role == Role.Keeper) != (kind == RestartKind.GoalKick)) continue;
            var d = (p.X - x) * (p.X - x) + (p.Y - y) * (p.Y - y);
            if (kind is RestartKind.Penalty or RestartKind.Kickoff) d = -p.Index;
            if (d < best) (best, taker) = (d, i);
        }
        Owner = taker;
        if (taker < 0) { Phase = MatchPhase.Play; return; }
        var t = Players[taker];
        (t.X, t.Y, t.Held) = (x, y - Forward(team) * 0.4, 0);
        t.Heading = Forward(team) * Math.PI / 2;
        // the others keep their distance
        foreach (var o in Players)
        {
            if (o.Team == team) continue;
            var (dx, dy) = (o.X - x, o.Y - y);
            var d = Math.Sqrt(dx * dx + dy * dy);
            var keep = kind == RestartKind.Penalty && o.Role != Role.Keeper ? Pitch.BoxDepth : o.Role == Role.Keeper ? 0 : 4;
            if (d < keep) (o.X, o.Y) = (x + (d > 0.01 ? dx / d : 0) * keep, y + (d > 0.01 ? dy / d : Forward(team)) * keep);
        }
        if (kind == RestartKind.FreeKick) Wall(team, x, y);
    }

    public void Tick(double dt)
    {
        if (Phase == MatchPhase.Full) return;
        if (Phase == MatchPhase.HalfTime)
        {
            if ((_wait -= dt) > 0) return;
            Half = 2;
            _halfClock = 0;
            Restart(RestartKind.Kickoff, 1, 0, 0);
            Tell(MatchCall.Kickoff, RestartTeam);
            return;
        }
        if (Phase == MatchPhase.Goal)
        {
            Ball.Step(dt, Pitch);
            if ((_wait -= dt) <= 0) Restart(RestartKind.Kickoff, RestartTeam, 0, 0);
            return;
        }
        if (Phase == MatchPhase.Play)
        {
            _halfClock += dt;
            if (_halfClock >= Pitch.HalfSeconds) { EndHalf(); return; }
        }
        else _wait -= dt;

        for (var i = 0; i < Players.Length; i++)
        {
            var p = Players[i];
            if (p.SentOff) continue;
            p.Stun = Math.Max(0, p.Stun - dt);
            p.TackleWait = Math.Max(0, p.TackleWait - dt);
            p.Kicking = Math.Max(0, p.Kicking - dt);
            p.Decide = Math.Max(0, p.Decide - dt);
            p.Held = Owner == i ? p.Held + dt : 0;
            if (p.Stun > 0) continue;
            if (p.Human is { } h) Steer(i, p, h, dt);
            else Think(i, p, dt);
        }
        if (Phase == MatchPhase.Play) MoveBall(dt);
        CheckOffside();
    }

    /// <summary>Whether this player would be offside if a teammate at <paramref name="ballY"/> played the ball now.</summary>
    public bool Offside(int index, double ballY)
    {
        var p = Players[index];
        var forward = Forward(p.Team);
        var at = p.Y * forward;
        if (at <= 0 || at <= ballY * forward + 0.5) return false;
        // the keeper counts too, so two opponents at or beyond him keep him onside
        var covering = 0;
        foreach (var o in Players)
            if (o.Team != p.Team && !o.SentOff && o.Y * forward >= at - 0.5) covering++;
        return covering < 2;
    }

    // a flagged player who gets the ball is whistled; any opponent on the ball ends it
    private void CheckOffside()
    {
        if (_offside.Count == 0 || Phase != MatchPhase.Play || Owner < 0) return;
        var owner = Players[Owner];
        if (!_offside.Contains(Owner))
        {
            if (_offside.Any(i => Players[i].Team != owner.Team)) _offside.Clear();
            return;
        }
        var index = Owner;
        var team = 1 - owner.Team;
        Restart(RestartKind.FreeKick, team, Math.Clamp(owner.X, -Pitch.Width / 2 + 0.5, Pitch.Width / 2 - 0.5),
            Math.Clamp(owner.Y, -Pitch.Length / 2 + 0.5, Pitch.Length / 2 - 0.5));
        Tell(MatchCall.Offside, team, index);
    }

    private void EndHalf()
    {
        Owner = -1;
        if (Half == 1)
        {
            Phase = MatchPhase.HalfTime;
            _wait = 3;
            Tell(MatchCall.HalfTime, -1);
            RestTired();
        }
        else
        {
            Phase = MatchPhase.Full;
            Tell(MatchCall.FullTime, -1);
        }
    }

    private void Run(Footballer p, int index, double dx, double dy, bool sprint, double dt)
    {
        // whoever takes a restart stands still until the ball is gone
        if (Phase == MatchPhase.Restart && index == Owner) return;
        var length = Math.Sqrt(dx * dx + dy * dy);
        if (length < 1e-6) { p.Stamina = Math.Min(1, p.Stamina + 0.18 * dt); return; }
        var fast = sprint && p.Stamina > 0.12;
        p.Stamina = fast ? Math.Max(0, p.Stamina - 0.3 / p.Factors.Stamina * dt) : Math.Min(1, p.Stamina + 0.18 * dt);
        var speed = (p.Role == Role.Keeper && p.Human is null ? KeeperSpeed : fast ? SprintSpeed : Walk) * p.Factors.Sprint;
        if (p.Human is null) speed *= Tempo(p.Team);
        // an injured player limps until the dead ball
        if (p.Injured) speed *= 0.6;
        var k = Math.Min(1, length) / length * speed * dt;
        p.X = Math.Clamp(p.X + dx * k, -Pitch.Width / 2 - 1, Pitch.Width / 2 + 1);
        p.Y = Math.Clamp(p.Y + dy * k, -Pitch.Length / 2 - 1, Pitch.Length / 2 + 1);
        p.Heading = Math.Atan2(dy, dx);
    }

    // the stronger side reacts and runs a bit better
    private double Tempo(int team) => 0.94 + Math.Clamp(_level[team] - _level[1 - team], -30, 30) * 0.002;

    private void Steer(int index, Footballer p, IMatchControls h, double dt)
    {
        Run(p, index, h.MoveX, h.MoveY, h.Sprint, dt);
        var switching = h.Switch && !p.Switching;
        p.Switching = h.Switch;
        if (switching && SwitchControl(index)) return;
        var shoot = h.Shoot;
        // a short tap passes, holding the button sends a through ball (game/js/voetbalvingers.js)
        var tapped = !h.Pass && p.PassHeld > 0;
        var through = h.Pass && p.PassHeld > 0 && (p.PassHeld += dt) >= ThroughSeconds;
        if (h.Pass && !p.Passing && Owner == index) p.PassHeld = dt;
        var lob = h.LongBall;
        p.Passing = h.Pass;
        if (Owner == index)
        {
            if (Phase == MatchPhase.Restart && _wait > 0) return;
            // nobody may hold up the game: after a while the ball is played for them
            if (Phase == MatchPhase.Restart && _wait < -RestartPatience) { Pass(index, 0, Forward(p.Team), false); return; }
            if (shoot || lob) p.Charge = Math.Min(1, p.Charge + dt / ChargeSeconds);
            var (ax, ay) = Math.Abs(h.MoveX) + Math.Abs(h.MoveY) > 0.2 ? (h.MoveX, h.MoveY) : (0.0, (double)Forward(p.Team));
            if (tapped || through) Pass(index, ax, ay, false, through);
            else if (p.Shooting && !shoot) Shoot(index, h.MoveX * Pitch.GoalWidth * 0.45, Math.Max(0.35, p.Charge));
            else if (p.Longing && !lob) Kick(index, KickKind.Long, ax, ay, Math.Max(0.35, p.Charge));
        }
        else if (h.Tackle && !p.Tackling) Tackle(index);
        if (!h.Pass || Owner != index) p.PassHeld = 0;
        p.Shooting = shoot;
        p.Longing = lob;
        p.Tackling = h.Tackle;
        if (!shoot && !lob) p.Charge = 0;
    }

    /// <summary>Takes the controls to the free teammate nearest to the ball.</summary>
    private bool SwitchControl(int from)
    {
        var p = Players[from];
        var best = -1;
        var near = double.MaxValue;
        for (var i = 0; i < Players.Length; i++)
        {
            var q = Players[i];
            if (i == from || q.Team != p.Team || q.SentOff || q.Human is not null || q.Role == Role.Keeper) continue;
            var d = Distance(q, Ball.X, Ball.Y);
            if (d < near) (near, best) = (d, i);
        }
        if (best < 0) return false;
        (Players[best].Human, p.Human) = (p.Human, null);
        Players[best].Switching = true;
        Players[best].Passing = true;
        return true;
    }

    private static double Distance(Footballer p, double x, double y) => Math.Sqrt((p.X - x) * (p.X - x) + (p.Y - y) * (p.Y - y));

    private int Receiver(int from, double ax, double ay, out double score)
    {
        var p = Players[from];
        var length = Math.Max(0.001, Math.Sqrt(ax * ax + ay * ay));
        var best = -1;
        score = double.MinValue;
        for (var i = 0; i < Players.Length; i++)
        {
            var q = Players[i];
            if (i == from || q.Team != p.Team || q.SentOff) continue;
            var (dx, dy) = (q.X - p.X, q.Y - p.Y);
            var d = Math.Sqrt(dx * dx + dy * dy);
            if (d < 2 || d > Pitch.Length * 0.6) continue;
            var along = (dx * ax + dy * ay) / (d * length);
            var open = 6.0;
            foreach (var o in Players)
                if (o.Team != p.Team && !o.SentOff) open = Math.Min(open, Distance(o, p.X + dx * 0.8, p.Y + dy * 0.8));
            var s = along * 1.5 + open / 6 - d / Pitch.Length - (q.Role == Role.Keeper ? 1 : 0)
                - (OffsideRule && Offside(i, p.Y) ? 2 : 0);
            if (s > score) (score, best) = (s, i);
        }
        return best;
    }

    public const double ThroughSeconds = 0.3, SweetFrom = 0.62, SweetTo = 0.86;

    /// <summary>How high a shot flies for its charge: low and hard in the sweet spot, a lob before and a skier after.</summary>
    public static double ShotHeight(double charge)
    {
        var f = Math.Clamp(charge, 0, 1);
        if (f < SweetFrom) return 0.7 + 0.5 * (1 - f / SweetFrom);
        return f <= SweetTo ? 0.45 : 0.45 + 1.6 * ((f - SweetTo) / (1 - SweetTo));
    }

    private void Pass(int from, double ax, double ay, bool lofted, bool through = false)
    {
        var p = Players[from];
        var to = Receiver(from, ax, ay, out _);
        if (to < 0) { Kick(from, KickKind.Pass, ax, ay, 0.5); return; }
        var (dx, dy) = (Players[to].X - p.X, Players[to].Y - p.Y);
        // into the space the receiver runs into, not to the feet
        if (through) dy += Forward(p.Team) * Walk * 0.9;
        var d = Math.Sqrt(dx * dx + dy * dy);
        var far = lofted || d > Pitch.Length * 0.33;
        // enough to arrive against the friction of the grass
        Kick(from, far ? KickKind.Long : KickKind.Pass, dx, dy, far ? Math.Clamp(d / 40, 0.35, 1) : Math.Clamp(d / 22, 0.25, 1));
    }

    private void Shoot(int from, double atX, double power)
    {
        var p = Players[from];
        Kick(from, KickKind.Shot, atX - p.X, -OwnGoal(p.Team) - p.Y, power);
    }

    private void Kick(int from, KickKind kind, double dx, double dy, double power)
    {
        var p = Players[from];
        p.Kicking = 0.4;
        var length = Math.Sqrt(dx * dx + dy * dy);
        if (length < 1e-6) (dx, dy, length) = (0, Forward(p.Team), 1);
        // no offside from a throw, a corner or a goal kick
        _offside.Clear();
        if (OffsideRule && !(Phase == MatchPhase.Restart && Restarting is RestartKind.Throw or RestartKind.Corner or RestartKind.GoalKick))
            for (var i = 0; i < Players.Length; i++)
                if (i != from && Players[i].Team == p.Team && !Players[i].SentOff && Offside(i, p.Y)) _offside.Add(i);
        var spread = (kind == KickKind.Shot ? 0.09 / p.Factors.Shot : 0.05 / p.Factors.Control) * (_random.NextDouble() * 2 - 1);
        var angle = Math.Atan2(dy, dx) + spread;
        var speed = kind switch
        {
            KickKind.Shot => (14 + 10 * power) * p.Factors.Shot,
            KickKind.Long => 10 + 12 * power,
            _ => 7 + 12 * power,
        };
        Ball.Place(p.X + Math.Cos(angle) * 0.6, p.Y + Math.Sin(angle) * 0.6);
        Ball.Vx = Math.Cos(angle) * speed;
        Ball.Vy = Math.Sin(angle) * speed;
        Ball.Vz = kind switch { KickKind.Shot => (1.2 + 2.2 * power * _random.NextDouble()) * ShotHeight(power), KickKind.Long => 3 + 3 * power, _ => 0 };
        if (kind == KickKind.Shot) { p.Shots++; Tell(MatchCall.Shot, p.Team, from); }
        else p.Passes++;
        _lastPasser = kind == KickKind.Shot && _lastPasser >= 0 && Players[_lastPasser].Team == p.Team ? _lastPasser : from;
        _lastTouch = from;
        Owner = -1;
        p.Charge = 0;
        p.Decide = 0.35;
        if (Phase == MatchPhase.Restart) Phase = MatchPhase.Play;
    }

    private void Tackle(int index)
    {
        var p = Players[index];
        if (p.TackleWait > 0 || Phase != MatchPhase.Play || Owner < 0) return;
        var o = Players[Owner];
        if (o.Team == p.Team || Distance(p, o.X, o.Y) > 1.5) return;
        p.TackleWait = 1.2;
        var chance = Math.Clamp(0.5 * p.Factors.Defend / o.Factors.Control, 0.15, 0.85);
        if (_random.NextDouble() < chance)
        {
            p.Tackles++;
            o.Stun = 0.5;
            o.Decide = 0.6;
            Owner = index;
            _lastTouch = index;
        }
        else if (_random.NextDouble() < 0.35) Foul(index, Owner);
        else p.Stun = 0.6;
    }

    /// <summary>A foul by one player on another: a free kick or penalty, sometimes a card.</summary>
    public void Foul(int by, int on)
    {
        var p = Players[by];
        var victim = Players[on];
        Tell(MatchCall.Foul, p.Team, by);
        var card = _random.NextDouble();
        if (card < 0.04 || (card < 0.28 && p.Yellow))
        {
            // a keeper stays: there is no substitute for one
            if (p.Role != Role.Keeper)
            {
                p.SentOff = true;
                (p.X, p.Y) = (Pitch.Width / 2 + 3, 0);
                if (p.Human is not null) SwitchControl(by);
                Tell(MatchCall.Red, p.Team, by);
            }
        }
        else if (card < 0.28)
        {
            p.Yellow = true;
            Tell(MatchCall.Yellow, p.Team, by);
        }
        if (victim.Role != Role.Keeper && !victim.SentOff && _random.NextDouble() < 0.04) Injure(on);
        var team = victim.Team;
        if (InBox(p.Team, victim.X, victim.Y))
        {
            Restart(RestartKind.Penalty, team, 0, OwnGoal(p.Team) + Forward(p.Team) * Pitch.BoxDepth * 0.75);
            Tell(MatchCall.Penalty, team);
        }
        else Restart(RestartKind.FreeKick, team, victim.X, victim.Y);
    }

    /// <summary>The player limps and leaves at the next dead ball.</summary>
    public void Injure(int index)
    {
        Players[index].Injured = true;
        Tell(MatchCall.Injury, Players[index].Team, index);
    }

    private void Think(int index, Footballer p, double dt)
    {
        if (Owner == index) { Carry(index, p, dt); return; }
        var attacking = Owner >= 0 ? Players[Owner].Team == p.Team : _lastTouch >= 0 && Players[_lastTouch].Team == p.Team;
        var (x, y) = Spot(p, attacking);
        if (p.Role == Role.Keeper) { Keep(index, p, x, dt); return; }
        var sprint = false;
        if (Phase == MatchPhase.Play)
        {
            // the nearest of each team (and on the big pitch the next) goes for the ball
            var rank = 0;
            var mine = Distance(p, Ball.X, Ball.Y);
            for (var i = 0; i < Players.Length; i++)
            {
                var q = Players[i];
                if (i != index && q.Team == p.Team && !q.SentOff && q.Role != Role.Keeper && Distance(q, Ball.X, Ball.Y) < mine) rank++;
            }
            if (!(Owner >= 0 && attacking) && rank < (Size == 11 ? 2 : 1))
            {
                (x, y) = (Ball.X + Ball.Vx * 0.25, Ball.Y + Ball.Vy * 0.25);
                sprint = mine > 3;
                if (Owner >= 0 && mine < 1.4 && p.Decide <= 0)
                {
                    p.Decide = 0.4;
                    if (_random.NextDouble() < 0.45) Tackle(index);
                }
            }
        }
        var (dx, dy) = (x - p.X, y - p.Y);
        var far = Math.Sqrt(dx * dx + dy * dy);
        Run(p, index, far < 0.4 ? 0 : dx, far < 0.4 ? 0 : dy, sprint || far > 7, dt);
    }

    private void Keep(int index, Footballer p, double baseX, double dt)
    {
        var forward = Forward(p.Team);
        var goal = OwnGoal(p.Team);
        var x = Math.Clamp(Ball.X * 0.42, -Pitch.GoalWidth / 2 + 0.3, Pitch.GoalWidth / 2 - 0.3);
        var y = goal + forward * 1.2;
        var coming = Owner < 0 && Ball.Vy * forward < -3;
        if (coming)
        {
            var t = (y - Ball.Y) / Ball.Vy;
            if (t is > 0 and < 2) x = Math.Clamp(Ball.X + Ball.Vx * t, -Pitch.GoalWidth / 2, Pitch.GoalWidth / 2);
        }
        else if (Owner < 0 && InBox(p.Team, Ball.X, Ball.Y) && Ball.Speed < 5) (x, y) = (Ball.X, Ball.Y);
        Run(p, index, x - p.X, y - p.Y, true, dt);
    }

    private void Carry(int index, Footballer p, double dt)
    {
        var forward = Forward(p.Team);
        if (Phase == MatchPhase.Restart)
        {
            if (_wait > 0) return;
            if (Restarting == RestartKind.Penalty) Shoot(index, (_random.NextDouble() < 0.5 ? -1 : 1) * Pitch.GoalWidth * 0.36, 0.7);
            else Pass(index, 0, forward, Restarting is RestartKind.Corner or RestartKind.GoalKick);
            return;
        }
        if (p.Role == Role.Keeper)
        {
            if (p.Held > 1.1) Pass(index, 0, forward, false);
            return;
        }
        var goalY = -OwnGoal(p.Team);
        var toGoal = Math.Sqrt(p.X * p.X + (goalY - p.Y) * (goalY - p.Y));
        var pressure = 99.0;
        Footballer? near = null;
        foreach (var o in Players)
            if (o.Team != p.Team && !o.SentOff && Distance(o, p.X, p.Y) is var d && d < pressure) (pressure, near) = (d, o);
        if (p.Decide <= 0)
        {
            p.Decide = 0.2 + _random.NextDouble() * 0.2;
            if (toGoal < Pitch.Length * (Size == 11 ? 0.24 : 0.32) && Math.Abs(p.X) < Pitch.Width * 0.33
                && _random.NextDouble() < (toGoal < Pitch.Length * 0.15 ? 0.5 : 0.18))
            {
                Shoot(index, (_random.NextDouble() < 0.5 ? -1 : 1) * Pitch.GoalWidth * (0.25 + 0.2 * _random.NextDouble()), 0.6 + 0.4 * _random.NextDouble());
                return;
            }
            if (pressure < 2.6 || p.Held > 2.6 || _random.NextDouble() < 0.12)
            {
                var to = Receiver(index, 0, forward, out var score);
                if (to >= 0 && score > (pressure < 1.8 ? -0.3 : 0.45)) { Pass(index, Players[to].X - p.X, Players[to].Y - p.Y, false); return; }
            }
        }
        var x = Math.Clamp(p.X, -Pitch.Width / 2 + 2, Pitch.Width / 2 - 2) * 0.7;
        if (near is not null && pressure < 4.2 && (near.Y - p.Y) * forward > -0.5) x = p.X + (p.X >= near.X ? 4 : -4);
        x = Math.Clamp(x, -Pitch.Width / 2 + 1.5, Pitch.Width / 2 - 1.5);
        Run(p, index, x - p.X, goalY - p.Y, p.Stamina > 0.35 && pressure > 1.5, dt);
    }

    private void MoveBall(double dt)
    {
        if (Owner >= 0)
        {
            var o = Players[Owner];
            if (o.SentOff) Owner = -1;
            else
            {
                Possession[o.Team]++;
                (Ball.X, Ball.Y, Ball.Z) = (o.X + Math.Cos(o.Heading) * 0.55, o.Y + Math.Sin(o.Heading) * 0.55, 0);
                (Ball.Vx, Ball.Vy, Ball.Vz) = (0, 0, 0);
                // dribbling over a line
                if (Math.Abs(Ball.X) > Pitch.Width / 2) OutSide();
                else if (Math.Abs(Ball.Y) > Pitch.Length / 2 && !(Math.Abs(Ball.X) < Pitch.GoalWidth / 2)) OutEnd();
                else if (Math.Abs(Ball.Y) > Pitch.Length / 2) Goal(Ball.Y > 0 ? 0 : 1);
                return;
            }
        }
        switch (Ball.Step(dt, Pitch))
        {
            case BallNews.Goal: Goal(Ball.Net); return;
            case BallNews.Side: OutSide(); return;
            case BallNews.End: OutEnd(); return;
            case BallNews.Post: Tell(MatchCall.Post, -1); break;
        }
        for (var i = 0; i < Players.Length; i++)
        {
            var p = Players[i];
            if (p.SentOff || p.Stun > 0 || (i == _lastTouch && p.Decide > 0)) continue;
            var keeper = p.Role == Role.Keeper && InBox(p.Team, Ball.X, Ball.Y);
            var reach = keeper ? 1.25 : 0.7;
            if (Distance(p, Ball.X, Ball.Y) > reach || Ball.Z > (keeper ? 2.1 : 1.3)) continue;
            var shot = Ball.Speed > 13 && _lastTouch >= 0 && Players[_lastTouch].Team != p.Team;
            if (shot && keeper)
            {
                var hold = Math.Clamp(0.45 + _level[p.Team] * 0.004 - (Ball.Speed - 14) * 0.025, 0.2, 0.85);
                p.Saves++;
                Tell(MatchCall.Save, p.Team, i);
                if (_random.NextDouble() >= hold)
                {
                    // parried
                    Ball.Vx = (_random.NextDouble() * 2 - 1) * 8;
                    Ball.Vy = -Ball.Vy * 0.25;
                    _lastTouch = i;
                    p.Decide = 0.4;
                    return;
                }
            }
            else if (shot)
            {
                // a block: the ball comes off the player
                Ball.Vx *= -0.2;
                Ball.Vy *= 0.3;
                _lastTouch = i;
                p.Decide = 0.3;
                return;
            }
            Owner = i;
            _lastTouch = i;
            return;
        }
    }

    private void OutSide()
    {
        var team = _lastTouch >= 0 ? 1 - Players[_lastTouch].Team : 0;
        Restart(RestartKind.Throw, team, Math.Sign(Ball.X) * (Pitch.Width / 2 - 0.2), Math.Clamp(Ball.Y, -Pitch.Length / 2 + 0.5, Pitch.Length / 2 - 0.5));
        Tell(MatchCall.Throw, team);
    }

    private void OutEnd()
    {
        var end = Ball.Y > 0 ? 1 : -1;
        var defending = OwnGoal(0) * end > 0 ? 0 : 1;
        var touched = _lastTouch >= 0 ? Players[_lastTouch].Team : 1 - defending;
        if (touched == defending)
        {
            Restart(RestartKind.Corner, 1 - defending, Math.Sign(Ball.X) * (Pitch.Width / 2 - 0.3), end * (Pitch.Length / 2 - 0.3));
            Tell(MatchCall.Corner, 1 - defending);
        }
        else
        {
            Restart(RestartKind.GoalKick, defending, 0, end * (Pitch.Length / 2 - Pitch.BoxDepth * 0.4));
            Tell(MatchCall.GoalKick, defending);
        }
    }

    private void Goal(int team)
    {
        Score[team]++;
        var scorer = _lastTouch >= 0 && Players[_lastTouch].Team == team ? _lastTouch : -1;
        if (scorer >= 0)
        {
            Players[scorer].Goals++;
            if (_lastPasser >= 0 && _lastPasser != scorer && Players[_lastPasser].Team == team) Players[_lastPasser].Assists++;
        }
        Scorers.Add((team, scorer >= 0 ? Players[scorer].Name : "", Minute));
        Tell(MatchCall.Goal, team, scorer);
        Owner = -1;
        _lastTouch = _lastPasser = -1;
        Phase = MatchPhase.Goal;
        RestartTeam = 1 - team;
        _wait = 2.5;
    }
}
