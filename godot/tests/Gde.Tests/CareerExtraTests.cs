using Gde.Core;
using Gde.Football;

namespace Gde.Tests;

public static class CareerExtraTests
{
    private static readonly PlayerId One = ActivityBed.One;

    private static (ActivityBed Bed, FootballCareerSystem Football, FootballCareer Career) New()
    {
        var bed = new ActivityBed();
        var football = new FootballCareerSystem(FootballTests.Data(), bed.Money);
        bed.Sim.Add(football);
        bed.System.Fixtures = football;
        bed.Send(new BeginFootballCareer(One, "tessa", "wadlopers"));
        return (bed, football, football.Career(One)!);
    }

    private static void PlayUntilSeason(ActivityBed bed, FootballCareer c, int season)
    {
        for (var i = 0; i < 60 && c.Season < season; i++) bed.Send(new SimulateFixture(One));
        bed.Step(2);
    }

    [Test]
    public static void SponsorsPayOnceWhenTheGoalIsMet()
    {
        var (bed, _, c) = New();
        Check.That(c.Sponsors.Count is 2 or 3, "slots");
        for (var i = 0; i < c.Sponsors.Count; i++) bed.Send(new AcceptSponsor(One, i));
        PlayUntilSeason(bed, c, 3);
        var paid = bed.Events.OfType<FootballSponsorPaid>().ToList();
        Check.That(paid.All(p => p.Amount is >= 250 and <= 800), "amount");
        Check.That(bed.Events.OfType<FootballSeasonEnded>().Count() == 2, "two seasons");
    }

    [Test]
    public static void TheCupStartsInTheSecondSeasonAndComesBetweenTheRounds()
    {
        var (bed, football, c) = New();
        Check.That(c.Cup is null, "no cup in season one");
        PlayUntilSeason(bed, c, 2);
        Check.That(c.Cup is { Alive.Count: 16 }, "sixteen clubs");
        var round = c.Round;
        while (football.DueTie(c) is null) bed.Send(new SimulateFixture(One));
        Check.Equal(3, c.Round);
        bed.Send(new SimulateFixture(One));
        bed.Step(2);
        Check.That(bed.Events.OfType<FootballCupTie>().Count() == 1 && c.Round == 3 && round == 0, "a tie does not use a league round");
        Check.That(c.Cup!.Alive.Count is 8 or 1, "the round was not played");
    }

    [Test]
    public static void ScoutingCostsMoneyAndTheTipIsOncePerSeason()
    {
        var (bed, football, c) = New();
        bed.Money.Give(One, 200);
        var target = football.Market(One)[3];
        bed.Send(new ScoutFootballer(One, target.Id));
        var before = bed.Money.Balance(One);
        bed.Send(new ScoutFootballer(One, target.Id));
        bed.Send(new ScoutFootballer(One, "", Free: true));
        bed.Send(new ScoutFootballer(One, "", Free: true));
        bed.Step(2);
        Check.Equal(before, bed.Money.Balance(One));
        Check.Equal(2, c.Scouted.Count);
        Check.That(bed.Events.OfType<FootballScouted>().All(s => s.Ceiling >= s.Rating), "ceiling");
    }

    [Test]
    public static void ExtrasSurviveASave()
    {
        var (bed, football, c) = New();
        PlayUntilSeason(bed, c, 2);
        bed.Send(new AcceptSponsor(One, 0));
        bed.Send(new ScoutFootballer(One, "", Free: true));
        bed.Step(2);
        var saved = football.Save().ToJsonString();
        var other = new FootballCareerSystem(FootballTests.Data(), bed.Money);
        other.Load(System.Text.Json.Nodes.JsonNode.Parse(saved)!);
        Check.Equal(saved, other.Save().ToJsonString());
        Check.That(other.Career(One) is { Cup.Alive.Count: 16, Scouted.Count: 1 } o && o.Sponsors[0].Accepted, "lost");
    }

    [Test]
    public static void ACoachDoesNotPlayButTheResultCounts()
    {
        var (bed, football, c) = New();
        Check.That(!football.CanCoach(One), "too early");
        PlayUntilSeason(bed, c, 4);
        var matches = c.Matches;
        bed.GoTo(One, "voetbal");
        bed.Send(new Gde.Activities.StartActivity(One, "voetbal", Option: 3));
        var run = bed.Run<FootballRun>(One);
        Check.That(run.Match.Players.All(p => p.Human is null), "the coach is on the pitch");
        bed.Send(new Gde.Activities.ActivityControls(One, 0, 0, Gde.Activities.Buttons.Left));
        bed.Step(3);
        Check.That(run.Match.Push[0] > 0, "style");
        for (var i = 0; i < 30 * 900 && !run.Done; i++) bed.Step(1);
        bed.Step(3);
        Check.Equal(matches + 1, c.Matches);
    }
}
