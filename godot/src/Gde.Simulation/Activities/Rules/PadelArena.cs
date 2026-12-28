using Gde.Progress;
namespace Gde.Activities;

/// <summary>Padel scoring and rules (game/js/padelrules.js). Golden point at deuce; a short set of four games.</summary>
public sealed class PadelScore
{
    public const int GamesToWin = 4;
    private readonly int[] _points = new int[2];
    private readonly int[] _games = new int[2];

    public IReadOnlyList<int> Points => _points;
    public IReadOnlyList<int> Games => _games;
    public int? Winner => _games[0] >= GamesToWin ? 0 : _games[1] >= GamesToWin ? 1 : null;
    public int PointsPlayed { get; private set; }

    /// <returns>True when the point ends a game.</returns>
    public bool Point(int team)
    {
        if (Winner is not null || team is not (0 or 1)) return false;
        PointsPlayed++;
        var golden = _points[0] >= 3 && _points[1] >= 3;
        _points[team]++;
        if (!golden && _points[team] < 4) return false;
        _games[team]++;
        _points[0] = _points[1] = 0;
        return true;
    }
}

public sealed class PadelPlayer
{
    public int Team;
    public double U, V, Swing, Cooldown;
    public ArenaRun? Human;
    internal Buttons Last;
    internal bool Judged, Lets;
}

public struct PadelBall
{
    public double U, V, Z, Vu, Vv, Vz;
    public int Hitter, Bounces;
    public bool Live, Crossed, Serve;
}

/// <summary>A padel rally with the computer on every free seat. Team 0 plays the near half (v below zero).</summary>
public sealed class PadelRun : ArenaRun
{
    private readonly PadelScore _score;
    internal PadelRun(PadelScore score) => _score = score;
    public IReadOnlyList<int> Points => _score.Points;
    public IReadOnlyList<int> Games => _score.Games;
}

public sealed class PadelArena : ActivityArena
{
    public const double Width = 10, Length = 20, ServiceLine = 6.95, NetHeight = 0.92, WallHeight = 4, GlassHeight = 3, Waist = 1.0;
    private const double Gravity = 9.8, Reach = 1.45, ReachHeight = 2.4, HumanSpeed = 5.8, Pause = 1.5, MatchCap = 240;

    private readonly Random _random;
    private readonly double _miss, _error, _smash, _speed, _pace;
    private readonly double _rivalMiss, _rivalError, _rivalSmash, _rivalSpeed, _rivalPace;
    private double _wait = 2.6, _clock;
    private int _faults, _serveTeam, _server, _pointsInGame;
    private PadelBall _ball;

    public PadelArena(RunSetup setup)
    {
        _random = new Random(unchecked((int)setup.Seed));
        var relaxed = setup.Difficulty == Difficulty.Relaxed;
        var hard = setup.Difficulty == Difficulty.Hard;
        _miss = relaxed ? 0.09 : hard ? 0.017 : 0.03;
        _error = relaxed ? 0.08 : hard ? 0.03 : 0.05;
        _smash = relaxed ? 0.28 : hard ? 0.48 : 0.4;
        _speed = 4.3 * (relaxed ? 0.92 : hard ? 1.07 : 1);
        _pace = 1.4 * (relaxed ? 1.08 : hard ? 0.94 : 1);
        for (var i = 0; i < 4; i++) Players[i] = new PadelPlayer { Team = i / 2 };
        // the pair of a club evening plays in its own style, scaled by the difficulty like everybody else
        var rival = setup.Rival;
        (_rivalMiss, _rivalError, _rivalSmash, _rivalSpeed, _rivalPace) = rival is null ? (_miss, _error, _smash, _speed, _pace)
            : (rival.Miss * _miss / 0.03, rival.Error * _error / 0.05, rival.Smash * _smash / 0.4, rival.Speed * _speed / 4.3, rival.Pace * _pace / 1.4);
        Stand();
    }

    public PadelPlayer[] Players { get; } = new PadelPlayer[4];
    public PadelScore Score { get; } = new();
    private static readonly long[] SoloPrizes = [0, 0, 40, 60];
    private const long MatchWin = 80, MatchLoss = 40;
    private readonly int[] _pointsWon = new int[2];
    public PadelBall Ball => _ball;
    public bool Serving => !_ball.Live && _wait <= 0;
    public int Server => _server;

    protected override ArenaRun NewRun() => new PadelRun(Score);
    // partners first: two people play together against the computer
    protected override void Seated(ArenaRun run) => Players[Math.Min(run.Seat, 3)].Human = run;
    protected override void Vacated(ArenaRun run) => Players[Math.Min(run.Seat, 3)].Human = null;

    private void Stand()
    {
        var deuce = _pointsInGame % 2 == 0;
        _server = _serveTeam * 2 + (deuce ? 0 : 1);
        for (var i = 0; i < 4; i++)
        {
            var p = Players[i];
            var side = p.Team == 0 ? -1 : 1;
            p.U = i % 2 == 0 ? 2.5 * -side : -2.5 * -side;
            p.V = side * (i == _server ? 8 : i / 2 == _serveTeam ? 3 : 6);
        }
        _ball = new PadelBall { U = Players[_server].U, V = Players[_server].V, Z = 0.9, Hitter = _serveTeam };
    }

    public override void Tick(double dt)
    {
        if (Score.Winner is not null) return;
        _clock += dt;
        for (var i = 0; i < 4; i++)
        {
            var p = Players[i];
            p.Cooldown = Math.Max(0, p.Cooldown - dt);
            p.Swing = Math.Max(0, p.Swing - dt);
            if (p.Human is { } h)
            {
                // forward is towards the net for both teams
                var forward = p.Team == 0 ? 1 : -1;
                Move(p, p.U + h.AxisX * forward, p.V + h.AxisY * forward, HumanSpeed * Math.Min(1, Math.Sqrt(h.AxisX * h.AxisX + h.AxisY * h.AxisY)), dt);
                var pressed = h.Held & ~p.Last;
                p.Last = h.Held;
                if ((pressed & (Buttons.Primary | Buttons.Secondary)) != 0) p.Swing = 0.32;
            }
            else Think(i, p, dt);
        }
        if (_wait > 0) { _wait -= dt; return; }
        if (!_ball.Live) Serve();
        else Fly(dt);
    }

    private static void Move(PadelPlayer p, double u, double v, double speed, double dt)
    {
        var (du, dv) = (u - p.U, v - p.V);
        var d = Math.Sqrt(du * du + dv * dv);
        if (d > 1e-6)
        {
            var step = Math.Min(d, speed * dt);
            p.U += du / d * step;
            p.V += dv / d * step;
        }
        p.U = Math.Clamp(p.U, -Width / 2 + 0.3, Width / 2 - 0.3);
        p.V = p.Team == 0 ? Math.Clamp(p.V, -Length / 2 + 0.3, -0.4) : Math.Clamp(p.V, 0.4, Length / 2 - 0.3);
    }

    private void Think(int index, PadelPlayer p, double dt)
    {
        var side = p.Team == 0 ? -1 : 1;
        double u = index % 2 == 0 ? -2.5 : 2.5, v = side * 6;
        if (_ball.Live && _ball.Hitter != p.Team && Landing(out var lu, out var lv))
        {
            var mate = Players[index ^ 1];
            // the nearest of the pair takes the ball
            if (Math.Abs(p.U - lu) <= Math.Abs(mate.U - lu)) (u, v) = (lu, lv + side * 0.6);
        }
        Move(p, u, v, p.Team == 1 ? _rivalSpeed : _speed, dt);
    }

    // where the ball comes down on the first bounce
    private bool Landing(out double u, out double v)
    {
        var t = (_ball.Vz + Math.Sqrt(Math.Max(0, _ball.Vz * _ball.Vz + 2 * Gravity * _ball.Z))) / Gravity;
        if (_ball.Bounces > 0) t = 0.2;
        u = Math.Clamp(_ball.U + _ball.Vu * t, -Width / 2, Width / 2);
        v = Math.Clamp(_ball.V + _ball.Vv * t, -Length / 2, Length / 2);
        return true;
    }

    private void Hit(int team, double u, double v, double flight)
    {
        _ball.Vu = (u - _ball.U) / flight;
        _ball.Vv = (v - _ball.V) / flight;
        _ball.Vz = (-_ball.Z + 0.5 * Gravity * flight * flight) / flight;
        (_ball.Hitter, _ball.Bounces, _ball.Crossed, _ball.Live) = (team, 0, false, true);
        for (var i = 0; i < 4; i++) Players[i].Judged = false;
    }

    private void Serve()
    {
        var server = Players[_server];
        if (server.Human is not null)
        {
            if (server.Swing <= 0) return;
            server.Swing = 0;
        }
        var other = server.Team == 0 ? 1 : -1;
        // into the diagonal service box
        var u = server.U >= 0 ? -2.5 : 2.5;
        var v = other * ServiceLine * 0.65;
        if (server.Human is { } h) u += h.AxisX * (server.Team == 0 ? 1 : -1) * 1.8;
        var wild = server.Human is null ? _random.NextDouble() < (server.Team == 1 ? _rivalError : _error) : Math.Abs(u - (server.U >= 0 ? -2.5 : 2.5)) > 1.6 && _random.NextDouble() < 0.4;
        if (wild) v = other * (ServiceLine + 1.5);
        _ball = new PadelBall { U = server.U, V = server.V, Z = 0.8, Hitter = server.Team, Serve = true };
        Hit(server.Team, u, v, 1.25);
        _ball.Serve = true;
    }

    private void Fly(double dt)
    {
        var before = _ball.V;
        _ball.Vz -= Gravity * dt;
        _ball.U += _ball.Vu * dt;
        _ball.V += _ball.Vv * dt;
        _ball.Z += _ball.Vz * dt;
        if (before * _ball.V <= 0 && before != _ball.V)
        {
            if (_ball.Z < NetHeight) { if (_ball.Serve) Fault(); else Point(1 - _ball.Hitter); return; }
            _ball.Crossed = true;
        }
        var half = _ball.V < 0 ? 0 : 1;
        if (_ball.Z <= 0)
        {
            _ball.Z = 0;
            if (_ball.Serve && !InServiceBox()) { Fault(); return; }
            _ball.Serve = false;
            if (half == _ball.Hitter) { Point(1 - _ball.Hitter); return; }
            if (++_ball.Bounces >= 2) { Point(_ball.Hitter); return; }
            _ball.Vz = -_ball.Vz * 0.7;
            _ball.Vu *= 0.8;
            _ball.Vv *= 0.8;
        }
        var wallU = Math.Abs(_ball.U) > Width / 2;
        var wallV = Math.Abs(_ball.V) > Length / 2;
        if (wallU || wallV)
        {
            if (_ball.Serve) { Fault(); return; }
            if (_ball.Z > WallHeight) { Point(_ball.Bounces > 0 ? _ball.Hitter : 1 - _ball.Hitter); return; }
            if (half != _ball.Hitter && _ball.Bounces == 0) { Point(1 - _ball.Hitter); return; }
            var rest = _ball.Z <= GlassHeight ? 0.72 : 0.4;
            if (wallU) { _ball.U = Math.Sign(_ball.U) * Width / 2; _ball.Vu *= -rest; }
            if (wallV) { _ball.V = Math.Sign(_ball.V) * Length / 2; _ball.Vv *= -rest; }
        }
        Strike(half);
    }

    private bool InServiceBox()
    {
        var server = Players[_server];
        var receiving = server.Team == 0 ? 1 : -1;
        return _ball.V * receiving >= 0 && _ball.V * receiving <= ServiceLine && (server.U >= 0 ? _ball.U <= 0 : _ball.U >= 0);
    }

    private void Strike(int half)
    {
        if (half == _ball.Hitter || (_ball.Serve && _ball.Bounces == 0)) return;
        for (var i = 0; i < 4; i++)
        {
            var p = Players[i];
            if (p.Team != half || p.Cooldown > 0) continue;
            var (du, dv) = (_ball.U - p.U, _ball.V - p.V);
            if (du * du + dv * dv > Reach * Reach || _ball.Z > ReachHeight || _ball.Z < 0.08) continue;
            var target = half == 0 ? 1 : -1;
            if (p.Human is { } h)
            {
                if (p.Swing <= 0) continue;
                p.Swing = 0;
                var lob = (h.Held & Buttons.Secondary) != 0;
                var aim = h.AxisX * (p.Team == 0 ? 1 : -1) * 3.5;
                var sloppy = Math.Sqrt(du * du + dv * dv) / Reach;
                aim += (_random.NextDouble() - 0.5) * 2.5 * sloppy * sloppy;
                var smashed = !lob && _ball.Z > 1.8;
                Return(p, aim, target * (lob ? 8.5 : 6), lob ? 2.0 : _ball.Z > 1.8 ? 0.8 : p.Team == 1 ? _rivalPace : _pace);
                // how clean the hit was goes along (balgevoel.js)
                h.Say(smashed ? "smash" : "pala", Math.Clamp(1 - sloppy, 0, 1));
            }
            else
            {
                if (!p.Judged) { p.Judged = true; p.Lets = _random.NextDouble() < (p.Team == 1 ? _rivalMiss : _miss); }
                // the computer waits for the bounce unless the ball is high enough to punish
                if (p.Lets || (_ball.Bounces == 0 && !(_ball.Z > 1.8 && _random.NextDouble() < (p.Team == 1 ? _rivalSmash : _smash)))) continue;
                var smash = _ball.Z > 1.8;
                var u = (_random.NextDouble() * 2 - 1) * 4;
                var v = target * (4 + _random.NextDouble() * 4.5);
                if (_random.NextDouble() < (p.Team == 1 ? _rivalError : _error)) v = target * (_random.NextDouble() < 0.5 ? 11.5 : -0.5);
                Return(p, u, v, smash ? 0.75 : p.Team == 1 ? _rivalPace : _pace);
            }
            return;
        }
    }

    private void Return(PadelPlayer p, double u, double v, double flight)
    {
        p.Cooldown = 0.4;
        // long enough to clear the net from here
        for (var i = 0; i < 6; i++)
        {
            var toNet = _ball.V / (_ball.V - v) * flight;
            var vz = (-_ball.Z + 0.5 * Gravity * flight * flight) / flight;
            if (Math.Abs(v) > Length / 2 || v * p.Team < 0 || toNet <= 0 || _ball.Z + vz * toNet - 0.5 * Gravity * toNet * toNet > NetHeight + 0.15) break;
            flight += 0.15;
        }
        Hit(p.Team, u, v, flight);
        _ball.Serve = false;
    }

    private void Fault()
    {
        if (++_faults >= 2) { Point(1 - _serveTeam); return; }
        foreach (var seat in Seats) seat.Say("fault");
        _wait = 1;
        Stand();
    }

    /// <summary>Ends the rally for a team.</summary>
    public void Point(int team)
    {
        var game = Score.Point(team);
        _pointsWon[team]++;
        _faults = 0;
        if (game) { _serveTeam = 1 - _serveTeam; _pointsInGame = 0; }
        else _pointsInGame++;
        foreach (var seat in Seats)
        {
            var mine = Players[Math.Min(seat.Seat, 3)].Team;
            seat.Say(game ? "game" : "point", team == mine ? 0 : 1);
            seat.Live(Score.Games[mine] - Score.Games[1 - mine]);
        }
        var winner = Score.Winner;
        // a match that drags on is decided by the next games
        if (winner is null && _clock >= MatchCap && Score.Games[0] != Score.Games[1]) winner = Score.Games[0] > Score.Games[1] ? 0 : 1;
        if (winner is { } w)
            foreach (var seat in Seats)
            {
                var mine = Players[Math.Min(seat.Seat, 3)].Team;
                if (w == mine && Score.Games[1 - mine] == 0 && Score.Games[mine] >= 2) seat.Tell(new AchievementEarned(seat.Player, "padel_goud"));
                var (ours, theirs) = (Score.Games[mine], Score.Games[1 - mine]);
                // padel.js medalOf; with more people at the net the match pays per place (padelmatch.js)
                var medal = ours > theirs ? theirs == 0 ? 3 : 2 : ours == theirs && w == mine ? 2 : ours > 0 || _pointsWon[mine] >= 4 ? 1 : 0;
                var money = Seats.Count > 1 ? w == mine ? MatchWin : MatchLoss : SoloPrizes[medal];
                seat.Complete(ours - theirs, medal, money: money);
            }
        _wait = Pause;
        _ball.Live = false;
        Stand();
    }
}
