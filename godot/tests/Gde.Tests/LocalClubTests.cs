using Gde.Activities;
using Gde.Core;
using Gde.Football;

namespace Gde.Tests;

public static class LocalClubTests
{
    private static (ActivityBed Bed, FootballCareerSystem Career) Start(string club)
    {
        var bed = new ActivityBed(players: 2);
        var career = new FootballCareerSystem(FootballTests.Data(), bed.Money);
        bed.Sim.Add(career);
        bed.System.Fixtures = career;
        bed.Send(new BeginFootballCareer(ActivityBed.One, "tammo", club));
        return (bed, career);
    }

    [Test]
    public static void TheLowerDivisionIsEightVillageClubsOnTheirOwnParks()
    {
        var data = FootballTests.Data();
        var local = data.Division("talent");
        Check.Equal(8, local.Length);
        Check.That(local.All(c => c.Park is { Place.Length: > 0 }), "a club without a park");
        Check.Equal(8, local.Select(c => (c.Park!.X, c.Park.Y)).Distinct().Count());
        Check.That(data.Find("lc9000001") is { Park: null }, "an older save lost its club");
    }

    [Test]
    public static void HomeAndAwayArePlayedOnThePitchOfTheHomeClub()
    {
        var club = FootballTests.Data().Division("talent")[0].Id;
        var (bed, career) = Start(club);
        var home = 0;
        for (var round = 0; round < 14; round++)
        {
            var venue = career.VenueFor(ActivityBed.One)!;
            var plan = career.PlanFor(ActivityBed.One);
            if (plan is not null) Check.Equal(venue.Park, plan.Park);
            if (venue.HomeClub == club) home++;
            else Check.Equal(career.NextOpponent(ActivityBed.One), venue.HomeClub);
            Check.That(venue.HomeClub != club || !venue.Travel, "a home match is no journey");
            bed.Send(new SimulateFixture(ActivityBed.One));
        }
        Check.Equal(7, home);
    }

    [Test]
    public static void AFarAwayMatchIsAJourneyFirst()
    {
        var data = FootballTests.Data();
        var local = data.Division("talent");
        // a second club far off, as a village club that was bid for
        var (bed, career) = Start(local[0].Id);
        var far = new MatchVenue(local[1].Id, new Park("Ver", 90000, 90000, 0), Travel: true);
        bed.System.Fixtures = new Fixed(career, far);
        bed.Send(new StartActivity(ActivityBed.One, "voetbal", Option: 2));
        Check.That(bed.Events.OfType<ActivityRefused>().Last().Reason.Id == "activities.refused.away", "kicked off from home");
        Check.That(!bed.System.IsBusy(ActivityBed.One), "busy");
        bed.Sim.Find(ActivityBed.One)!.Position = new WorldPos(90000, 90100);
        bed.Send(new StartActivity(ActivityBed.One, "voetbal", Option: 2));
        Check.That(bed.System.IsBusy(ActivityBed.One), "not started at the park");
    }

    private sealed class Fixed(IFootballFixtures plans, MatchVenue venue) : IFootballFixtures
    {
        public MatchPlan? PlanFor(PlayerId player) => plans.PlanFor(player);
        public MatchVenue? VenueFor(PlayerId player) => venue;
    }

    [Test]
    public static void AGuestSeesTheSamePitchAndThePanels()
    {
        var club = FootballTests.Data().Division("talent")[0];
        var (bed, _) = Start(club.Id);
        bed.Send(new StartActivity(ActivityBed.One, "voetbal", Option: 2));
        bed.Send(new AnswerInvite(ActivityBed.Two, true));
        var frame = new SceneFrame();
        frame.Capture("voetbal", bed.Run<FootballRun>(ActivityBed.Two), bed.System.Data, 0, 0);
        Check.Equal(2, frame.Marks.Count);
        using var stream = new MemoryStream();
        frame.Write(new BinaryWriter(stream));
        stream.Position = 0;
        var copy = new SceneFrame();
        Check.That(copy.Read(new BinaryReader(stream)) && copy.Marks[1] == frame.Marks[1], "the park did not travel");
        bed.Step(2);
        foreach (var player in new[] { ActivityBed.One, ActivityBed.Two })
            Check.That(bed.Events.OfType<ActivityCue>().Any(c => c.Player == player && c.Cue.StartsWith("board:lineup|")), "no lineup");
    }
}
