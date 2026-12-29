using Gde.Activities;
using Gde.Core;
using Gde.Football;

namespace Gde.Tests;

public static class FootballTests
{
    internal static FootballData Data() => FootballData.Load(Path.Combine(ActivityBed.Root(), "data-src", "football"));

    private static Match Play(int size, ulong seed)
    {
        var pitch = size == 5 ? Pitch.Small : Pitch.Big;
        var match = new Match(pitch, Data().Formation(size), new MatchSide([], [], 60), new MatchSide([], [], 60), seed);
        for (var i = 0; i < 30 * 800 && match.Phase != MatchPhase.Full; i++) match.Tick(Simulation.TickSeconds);
        return match;
    }

    [Test]
    public static void ComputerMatchesEndWithGoalsAndRestarts()
    {
        foreach (var size in new[] { 5, 11 })
        {
            int goals = 0, shots = 0;
            for (ulong seed = 1; seed <= 6; seed++)
            {
                var match = Play(size, seed);
                Check.Equal(MatchPhase.Full, match.Phase, $"size {size} seed {seed}");
                goals += match.Score[0] + match.Score[1];
                shots += match.Players.Sum(p => p.Shots);
            }
            Check.That(goals >= 3 && goals <= 80, $"size {size}: {goals} goals and {shots} shots in six matches");
        }
    }

    [Test]
    public static void SameSeedSameMatch()
    {
        var (a, b) = (Play(5, 7), Play(5, 7));
        Check.Equal((a.Score[0], a.Score[1]), (b.Score[0], b.Score[1]));
        Check.Equal(a.Ball.X, b.Ball.X);
    }

    [Test]
    public static void EveryGoalIsInTheScorerList()
    {
        var match = new Match(Pitch.Big, Data().Formation(11), new MatchSide([], [], 80), new MatchSide([], [], 40), 7);
        for (var i = 0; i < 60000 && match.Phase != MatchPhase.Full; i++) match.Tick(Simulation.TickSeconds);
        Check.Equal(match.Score[0] + match.Score[1], match.Scorers.Count);
        Check.That(match.Scorers.All(g => g.Minute is >= 1 and <= 90), "minutes of a match");
    }

    [Test]
    public static void TheRestOfASeasonPlaysOutAtOnce()
    {
        var (bed, career) = Career();
        var money = bed.Money.Balance(ActivityBed.One);
        bed.Send(new SimulateSeason(ActivityBed.One));
        bed.Step(2);
        Check.Equal(2, career.Career(ActivityBed.One)!.Season);
        Check.Equal(money, bed.Money.Balance(ActivityBed.One), "simulating a season is no income");
    }

    [Test]
    public static void TickDoesNotAllocateOnQuietPlay()
    {
        var match = new Match(Pitch.Big, Data().Formation(11), new MatchSide([], [], 60), new MatchSide([], [], 60), 3);
        for (var i = 0; i < 300; i++) match.Tick(Simulation.TickSeconds);
        match.News.Capacity = 64;
        var bytes = Check.Allocated(() => { match.News.Clear(); for (var i = 0; i < 30; i++) match.Tick(Simulation.TickSeconds); });
        Check.That(bytes < 2000, $"{bytes} bytes in a second of play");
    }

    private static (ActivityBed Bed, FootballCareerSystem Career) Career()
    {
        var bed = new ActivityBed();
        var career = new FootballCareerSystem(Data(), bed.Money);
        bed.Sim.Add(career);
        bed.System.Fixtures = career;
        bed.Send(new BeginFootballCareer(ActivityBed.One, "tessa", "wadlopers"));
        return (bed, career);
    }

    [Test]
    public static void SeasonsPlayOutWithPayTrainingAndRecovery()
    {
        var (bed, career) = Career();
        var c = career.Career(ActivityBed.One)!;
        var pace = c.Attributes[0];
        var money = bed.Money.Balance(ActivityBed.One);
        bed.Send(new TrainFootball(ActivityBed.One, 0, 1.5));
        bed.Send(new TrainFootball(ActivityBed.One, 0));
        Check.That(c.Attributes[0] > pace && bed.Events.OfType<FootballRefused>().Last().Reason.Id == "football.refused.trained", "one training a day");
        for (var i = 0; i < 14; i++) bed.Send(new SimulateFixture(ActivityBed.One));
        bed.Step(2);
        Check.Equal(2, c.Season);
        Check.Equal(1, bed.Events.OfType<FootballSeasonEnded>().Count());
        Check.Equal(14, c.Matches);
        Check.Equal(money, bed.Money.Balance(ActivityBed.One), "a simulated match pays nothing");
        bed.Step((int)Gde.Economy.EconomyMath.DayTicks);
        Check.That(!c.TrainedToday, "not rested");
    }

    [Test]
    public static void CareerMatchIsBookedAndSurvivesSaving()
    {
        var (bed, career) = Career();
        var c = career.Career(ActivityBed.One)!;
        var opponent = career.NextOpponent(ActivityBed.One)!;
        bed.Send(new StartActivity(ActivityBed.One, "voetbal", Option: 2));
        Check.That(bed.Run<FootballRun>(ActivityBed.One).Match.Players[10].Name == "Tessa", "hero not on the pitch");
        for (var i = 0; i < 30 * 800 && bed.System.IsBusy(ActivityBed.One); i++) bed.Step();
        bed.Step(2);
        var played = bed.Events.OfType<FootballMatchFinished>().Single();
        Check.Equal(opponent, played.AwayClub);
        Check.Equal(1, c.Round);
        bed.Money.Give(ActivityBed.One, 1_000_000);
        bed.Send(new BuyFootballClub(ActivityBed.One));
        bed.Send(new SellFootballer(ActivityBed.One, "wadlopers:3"));
        bed.Send(new SignFootballer(ActivityBed.One, career.Market(ActivityBed.One).MinBy(p => p.Price)!.Id));
        Check.Equal(18, career.Squad(ActivityBed.One, "wadlopers").Count);

        var copy = new FootballCareerSystem(Data(), bed.Money);
        copy.Load(System.Text.Json.Nodes.JsonNode.Parse(career.Save().ToJsonString())!);
        Check.Equal(career.Save().ToJsonString(), copy.Save().ToJsonString());
    }

    [Test]
    public static void ActivityMatchRunsToAResultAndSurvivesALeaver()
    {
        var bed = new ActivityBed(players: 2);
        bed.Send(new StartActivity(ActivityBed.One, "voetbal"));
        bed.Send(new AnswerInvite(ActivityBed.Two, true));
        var run = bed.Run<FootballRun>(ActivityBed.One);
        Check.Equal(2, run.Match.Players.Count(p => p.Human is not null));
        bed.Send(new ActivityControls(ActivityBed.One, 0, 1, Buttons.Jump));
        bed.Sim.Leave(ActivityBed.Two);
        bed.Step(2);
        Check.Equal(1, run.Match.Players.Count(p => p.Human is not null));
        for (var i = 0; i < 30 * 500 && bed.System.IsBusy(ActivityBed.One); i++) bed.Step();
        Check.That(bed.Finished(ActivityBed.One) is not null, "no result");
        Check.Equal(1, bed.Events.OfType<FootballMatchFinished>().Count());
    }
}
