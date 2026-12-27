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
        Match = new Match(pitch, data.Formation(pitch.Size), plan.Home, plan.Away, random.Next());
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
            // voetbalrules.js voetbalBeloning: a win 40 (+10 with a clean sheet), a draw 15, a loss 5
            var money = goals > against ? against == 0 ? 50 : 40 : goals == against ? 15 : 5;
            seat.Complete(Math.Max(0, goals - against), medal, money: money);
        }
    }

    private static string Name(MatchCall call) => call switch
    {
        MatchCall.Kickoff => "kickoff", MatchCall.Goal => "goal", MatchCall.Save => "save", MatchCall.Post => "post",
        MatchCall.Foul => "foul", MatchCall.Yellow => "yellow", MatchCall.Red => "red", MatchCall.Penalty => "penalty",
        MatchCall.Corner => "corner", MatchCall.Throw => "throw", MatchCall.GoalKick => "goalkick",
        MatchCall.HalfTime => "halftime", _ => "fulltime",
    };
}
