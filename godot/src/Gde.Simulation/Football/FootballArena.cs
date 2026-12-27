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
}

/// <summary>
/// A match as an activity; all participants play in the home team. Option 0: five a side, 1: eleven a side,
/// 2: the career fixture of whoever started.
/// </summary>
public sealed class FootballArena : ActivityArena
{
    private readonly bool _career;
    private readonly string _home, _away;
    private bool _over;
    private readonly Commentator? _commentator;
    private readonly List<CommentLine> _spoken = new(4);

    public FootballArena(FootballData data, RunSetup setup)
    {
        var plan = setup.Option == 2 ? setup.Fixtures?.PlanFor(setup.Starter) : null;
        _career = plan is not null;
        var random = new DeterministicRandom(setup.Seed);
        var pitch = setup.Option == 0 ? Pitch.Small : Pitch.Big;
        if (plan is null)
        {
            var opponents = data.Division("terp");
            var away = opponents[random.Below(opponents.Length)];
            var strength = away.Strength + (setup.Difficulty == Difficulty.Relaxed ? -15 : setup.Difficulty == Difficulty.Hard ? 15 : 0);
            plan = new MatchPlan("stadjers", away.Id, new MatchSide([], [], 55), new MatchSide([], [], strength));
        }
        (_home, _away) = (plan.HomeClub, plan.AwayClub);
        Match = new Match(pitch, data.Formation(pitch.Size), plan.Home, plan.Away, random.Next());
        if (data.Commentary is { } commentary) _commentator = new Commentator(commentary, random.Next());
    }

    public Match Match { get; }

    protected override ArenaRun NewRun() => new FootballRun();

    protected override void Seated(ArenaRun run)
    {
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

    public override void Tick(double dt)
    {
        if (_over) return;
        Match.News.Clear();
        Match.Tick(dt);
        foreach (var news in Match.News)
            foreach (var seat in Seats) seat.Say("football." + Name(news.Call), news.Team);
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
            seat.Tell(new FootballMatchFinished(seat.Player, _career && seat.Seat == 0, _home, _away, goals, against,
                own, mine?.Shots ?? 0, mine?.Passes ?? 0, mine?.Assists ?? 0, mine?.Tackles ?? 0, Match.Played / 60));
            seat.Complete(Math.Max(0, goals - against), medal);
        }
    }

    // every player hears the same two voices; the line carries what the subtitle needs
    private void Comment(double dt)
    {
        if (_commentator is not { } c) return;
        var scorer = "";
        foreach (var news in Match.News)
        {
            if (news.Player >= 0 && news.Call is MatchCall.Goal or MatchCall.Yellow or MatchCall.Red) scorer = Match.Players[news.Player].Name;
            switch (news.Call)
            {
                case MatchCall.Kickoff when Match.Half == 1: c.Kickoff(); break;
                case MatchCall.Kickoff: c.SecondHalf(); break;
                case MatchCall.Goal: c.Goal(news.Team, Match.Score[0], Match.Score[1]); break;
                case MatchCall.Save: c.Say("redding"); break;
                case MatchCall.Post: c.Say("paal"); break;
                case MatchCall.Shot: c.Say("schot"); break;
                case MatchCall.Foul: c.Say("overtreding"); break;
                case MatchCall.Yellow: c.Say("geel"); break;
                case MatchCall.Red: c.Say("rood"); break;
                case MatchCall.Penalty: c.Say("strafschop"); break;
                case MatchCall.Corner: c.Say("hoek"); break;
                case MatchCall.Throw: c.Say("ingooi"); break;
                case MatchCall.GoalKick: c.Say("doelschop"); break;
                case MatchCall.HalfTime: c.Say("rust"); break;
                case MatchCall.FullTime: c.End(); break;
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
        MatchCall.Foul => "foul", MatchCall.Yellow => "yellow", MatchCall.Red => "red", MatchCall.Penalty => "penalty",
        MatchCall.Corner => "corner", MatchCall.Throw => "throw", MatchCall.GoalKick => "goalkick",
        MatchCall.HalfTime => "halftime", MatchCall.Shot => "shot", _ => "fulltime",
    };
}
