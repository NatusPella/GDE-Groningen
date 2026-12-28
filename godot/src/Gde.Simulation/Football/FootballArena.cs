using Gde.Progress;
using Gde.Activities;
using Gde.Core;

namespace Gde.Football;

/// <summary>A player's seat in a match. Y is forward, Primary shoot, Secondary pass, Extra long ball, Grab tackle, Jump sprint, Left switch.</summary>
public sealed class FootballRun : ArenaRun, IMatchControls
{
    double IMatchControls.MoveX => AxisX;
    double IMatchControls.MoveY => AxisY;
    bool IMatchControls.Sprint => Holding(Buttons.Jump);
    bool IMatchControls.Shoot => Holding(Buttons.Primary);
    bool IMatchControls.Pass => Holding(Buttons.Secondary);
    bool IMatchControls.LongBall => Holding(Buttons.Extra);
    bool IMatchControls.Tackle => Holding(Buttons.Grab);
    bool IMatchControls.Switch => Holding(Buttons.Left);

    public Match Match => ((FootballArena)Arena!).Match;
    internal bool Switching => Holding(Buttons.Left);
}

/// <summary>
/// A match as an activity; all participants play in the home team. Option 0: five a side, 1: eleven a side,
/// 2: the career fixture of whoever started, 3: coaching that fixture (the computer plays, the seat changes the style
/// with Left, at most six times with forty seconds in between).
/// </summary>
public sealed class FootballArena : ActivityArena
{
    private readonly bool _career;
    private readonly string _home, _away;
    private bool _over;
    private const double CoachWait = 40;
    private const int CoachChanges = 6;
    private static readonly double[] Styles = [0, 0.08, -0.08];
    private readonly bool _coach;
    private double _sinceChange = CoachWait;
    private int _changes, _style;
    private bool _pressed;
    private readonly Commentator? _commentator;
    private readonly List<CommentLine> _spoken = new(4);

    private readonly bool _fiveASide;
    private bool _started;

    public FootballArena(FootballData data, RunSetup setup)
    {
        _coach = setup.Option == 3 && setup.Fixtures?.CanCoach(setup.Starter) == true;
        var plan = setup.Option == 2 || _coach ? setup.Fixtures?.PlanFor(setup.Starter) : null;
        _career = plan is not null;
        var random = new DeterministicRandom(setup.Seed);
        _fiveASide = setup.Option == 0;
        var pitch = _fiveASide ? Pitch.Small : Pitch.Big;
        if (plan is null)
        {
            var opponents = data.Division("terp");
            var away = opponents[random.Below(opponents.Length)];
            var level = setup.FootballAi switch
            {
                "ontspannen" => Difficulty.Relaxed,
                "standaard" => Difficulty.Normal,
                "uitdagend" => Difficulty.Hard,
                _ => setup.Difficulty,
            };
            var strength = away.Strength + (level == Difficulty.Relaxed ? -15 : level == Difficulty.Hard ? 15 : 0);
            plan = new MatchPlan("stadjers", away.Id, new MatchSide([], [], 55), new MatchSide([], [], strength));
        }
        // voetbalrules.js: a short half is half as long
        if (setup.FootballDuration == "kort") pitch = pitch with { HalfSeconds = pitch.HalfSeconds / 2 };
        (_home, _away) = (plan.HomeClub, plan.AwayClub);
        foreach (var club in data.Clubs)
        {
            if (club.Id == _home) (HomeKit, HomeStripes) = ((club.Shirt, club.Shorts, club.Keeper), (club.Pattern, club.Accent));
            if (club.Id == _away) (AwayKit, AwayStripes) = ((club.Shirt, club.Shorts, club.Keeper), (club.Pattern, club.Accent));
        }
        Park = plan.Park;
        Match = new Match(pitch, data.Formation(pitch.Size), plan.Home, plan.Away, random.Next())
        {
            // the option of the difficulty, or the switch of one's own career
            OffsideRule = setup.FootballOffside == "aan" || setup.Fixtures?.Offside(setup.Starter) == true,
        };
        if (data.Commentary is { } commentary) _commentator = new Commentator(commentary, random.Next());
    }

    public Match Match { get; }
    private readonly List<Incident> _incidents = [];
    /// <summary>Goals and cards so far, in order.</summary>
    public IReadOnlyList<Incident> Incidents => _incidents;
    /// <summary>The colours of both clubs as RGB: shirt, shorts and the keeper's shirt.</summary>
    public (int Shirt, int Shorts, int Keeper) HomeKit { get; } = (0x1a8c40, 0xf2f2f2, 0xf2bf1a);
    public (int Shirt, int Shorts, int Keeper) AwayKit { get; } = (0xd93326, 0x14171f, 0xf2bf1a);
    public (string Pattern, int Accent) HomeStripes { get; } = ("effen", 0);
    public (string Pattern, int Accent) AwayStripes { get; } = ("effen", 0);
    /// <summary>The village pitch of this match; null is the stadium.</summary>
    public Park? Park { get; }

    protected override ArenaRun NewRun() => new FootballRun();

    protected override void Seated(ArenaRun run)
    {
        if (_coach) return;
        // forwards first; a career player takes the first place of the plan
        var size = Match.Players.Length / 2;
        for (var i = size - 1; i > 0; i--)
        {
            var index = _career && run.Seat == 0 ? CareerIndex(size) : i;
            if (Match.Players[index].Human is not null) continue;
            Match.Players[index].Human = (FootballRun)run;
            return;
        }
    }

    // the career player is listed last in the plan: the foremost attacker
    private static int CareerIndex(int size) => size - 1;

    protected override void Vacated(ArenaRun run)
    {
        foreach (var p in Match.Players)
            if (ReferenceEquals(p.Human, run)) p.Human = null;
    }

    // the panels of the broadcast travel as cues, so a guest gets the same ones
    private void Board(string cue)
    {
        foreach (var seat in Seats) seat.Say(cue);
    }

    public override void Tick(double dt)
    {
        if (_over) return;
        if (_coach) Coach(dt);
        Match.News.Clear();
        if (!_started)
        {
            _started = true;
            Board(MatchSheet.Lineup(Match, _home, _away));
            _commentator?.Kickoff();
        }
        Match.Tick(dt);
        foreach (var news in Match.News)
        {
            foreach (var seat in Seats) seat.Say("football." + Name(news.Call), news.Team);
            Incident(news);
            if (news.Call == MatchCall.HalfTime) Board(MatchSheet.HalfTime(Match, _home, _away, _incidents));
            if (news.Call == MatchCall.FullTime) Board(MatchSheet.FullTime(Match, _home, _away, _incidents));
        }
        Comment(dt);
        if (Match.Phase != MatchPhase.Full)
        {
            foreach (var seat in Seats) seat.Live(Match.Score[0] - Match.Score[1]);
            return;
        }
        _over = true;
        var (goals, against) = (Match.Score[0], Match.Score[1]);
        foreach (var seat in Seats)
        {
            if (seat.Gone) continue;
            Footballer? mine = null;
            foreach (var p in Match.Players)
                if (ReferenceEquals(p.Human, seat)) mine = p;
            var own = mine?.Goals ?? 0;
            var medal = goals <= against ? 0 : own >= 3 ? 3 : against == 0 ? 2 : 1;
            if (_coach)
            {
                // the trainer did not play: the result counts, the hero does not grow from it
                seat.Tell(new FootballMatchFinished(seat.Player, seat.Seat == 0, _home, _away, goals, against, 0, 0, 0, 0, 0, 0));
                seat.Complete(Math.Max(0, goals - against), goals > against ? 1 : 0);
                continue;
            }
            seat.Tell(new FootballMatchFinished(seat.Player, _career && seat.Seat == 0, _home, _away, goals, against,
                own, mine?.Shots ?? 0, mine?.Passes ?? 0, mine?.Assists ?? 0, mine?.Tackles ?? 0, Match.Played / 60));
            if (_fiveASide && goals > against) seat.Tell(new AchievementEarned(seat.Player, "voetbal_winst"));
            if (own >= 3) seat.Tell(new AchievementEarned(seat.Player, "voetbal_hattrick"));
            // voetbalrules.js voetbalBeloning: a win 40 (+10 with a clean sheet), a draw 15, a loss 5
            var money = goals > against ? against == 0 ? 50 : 40 : goals == against ? 15 : 5;
            seat.Complete(Math.Max(0, goals - against), medal, money: money);
        }
    }

    // the banner of a goal or a card, as a cue so a guest gets it too
    private void Incident(MatchNews news)
    {
        var kind = news.Call switch { MatchCall.Goal => "goal", MatchCall.Yellow => "yellow", MatchCall.Red => "red", _ => null };
        if (kind is null) return;
        var name = news.Player >= 0 ? MatchSheet.NameOf(Match, news.Player) : "";
        var minute = MatchSheet.Minute(Match);
        _incidents.Add(new Incident(kind, news.Team, name, minute));
        var cue = string.Create(System.Globalization.CultureInfo.InvariantCulture, $"incident:{kind}|{(news.Team == 0 ? _home : _away)}|{name}|{minute}");
        foreach (var seat in Seats) seat.Say(cue);
    }

    /// <summary>0 balanced, 1 attacking, 2 defending.</summary>
    public int Style => _style;

    private void Coach(double dt)
    {
        _sinceChange += dt;
        var press = false;
        foreach (var seat in Seats) press |= seat.Seat == 0 && ((FootballRun)seat).Switching;
        var wants = press && !_pressed;
        _pressed = press;
        if (!wants || Match.Phase is MatchPhase.Goal or MatchPhase.Full) return;
        if (_changes >= CoachChanges || (Match.Phase != MatchPhase.HalfTime && _sinceChange < CoachWait))
        {
            foreach (var seat in Seats) seat.Say("coach_wait", Math.Max(0, Math.Ceiling(CoachWait - _sinceChange)));
            return;
        }
        _style = (_style + 1) % Styles.Length;
        _changes++;
        _sinceChange = 0;
        Match.Push[0] = Styles[_style];
        foreach (var seat in Seats) seat.Say("coach_style_" + _style, CoachChanges - _changes);
    }

    // every player hears the same two voices; the line carries what the subtitle needs
    private void Comment(double dt)
    {
        if (_commentator is not { } c) return;
        var scorer = "";
        foreach (var news in Match.News)
        {
            if (news.Player >= 0 && news.Call is MatchCall.Goal or MatchCall.Yellow or MatchCall.Red or MatchCall.Injury or MatchCall.Substitution) scorer = Match.Players[news.Player].Name;
            switch (news.Call)
            {
                case MatchCall.Kickoff when Match.Half == 1: break;
                case MatchCall.Kickoff: c.SecondHalf(); break;
                case MatchCall.Goal:
                    c.Goal(news.Team, Match.Score[0], Match.Score[1]);
                    foreach (var seat in Seats) seat.Say($"goals:{news.Team}|{Match.Score[0]}-{Match.Score[1]}|{Match.ScorerLine(0)}|{Match.ScorerLine(1)}");
                    break;
                case MatchCall.Save: c.Say("redding"); break;
                case MatchCall.Post: c.Say("paal"); break;
                case MatchCall.Shot: c.Say("schot"); break;
                case MatchCall.Foul or MatchCall.Offside: c.Say("overtreding"); break;
                case MatchCall.Yellow: c.Say("geel"); break;
                case MatchCall.Red: c.Say("rood"); break;
                case MatchCall.Penalty: c.Say("strafschop"); break;
                case MatchCall.Injury: c.Say("blessure"); break;
                case MatchCall.Substitution: c.Say("wissel"); break;
                case MatchCall.Corner: c.Say("hoek"); break;
                case MatchCall.Offside: c.Say("vrij"); break;
                case MatchCall.Throw: c.Say("ingooi"); break;
                case MatchCall.GoalKick: c.Say("doelschop"); break;
                case MatchCall.HalfTime: c.Say("rust"); break;
                case MatchCall.FullTime:
                    c.End();
                    c.Say("manOfTheMatch");
                    scorer = Match.Players[Match.ManOfTheMatch()].Name;
                    break;
            }
        }
        _spoken.Clear();
        c.Tick(dt, Match.Phase == MatchPhase.Play, Match.Half, Match.TimeLeft, Match.Pitch.HalfSeconds, _spoken);
        foreach (var line in _spoken)
        {
            var cue = $"say:{line.Id}|{scorer}|{_home}|{_away}|{Match.Score[0]}-{Match.Score[1]}";
            foreach (var seat in Seats) seat.Say(cue);
        }
    }

    private static string Name(MatchCall call) => call switch
    {
        MatchCall.Kickoff => "kickoff", MatchCall.Goal => "goal", MatchCall.Save => "save", MatchCall.Post => "post",
        MatchCall.Foul or MatchCall.Offside => "foul", MatchCall.Yellow => "yellow", MatchCall.Red => "red", MatchCall.Penalty => "penalty",
        MatchCall.Corner => "corner", MatchCall.Throw => "throw", MatchCall.GoalKick => "goalkick",
        MatchCall.HalfTime => "halftime", MatchCall.Shot => "shot",
        MatchCall.Injury => "injury", MatchCall.Substitution => "substitution", MatchCall.Offside => "offside", _ => "fulltime",
    };
}
