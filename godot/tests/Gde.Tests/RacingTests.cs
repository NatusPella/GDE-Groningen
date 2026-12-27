using Gde.Core;
using Gde.Racing;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>Car meet, tuned cars, race ladder and stoplight sprint.</summary>
public static class RacingTests
{
    private static int Day(Func<int, bool> fits) => Enumerable.Range(1, 2000).First(fits);

    [Test]
    public static void SiteMeetIsRareAndRunsFromSevenToOne()
    {
        var days = Enumerable.Range(1, 2000).Count(d => CarMeet.SiteOfDay(d) is not null);
        Check.That(days is > 80 and < 250, "about one day in twelve: " + days);
        var day = Day(d => CarMeet.SiteOfDay(d) is not null && CarMeet.SiteOfDay(d - 1) is null);
        Check.That(CarMeet.SiteNow(day, 18.9) is null, "too early");
        Check.Equal(CarMeet.SiteOfDay(day), CarMeet.SiteNow(day, 19));
        Check.Equal(CarMeet.SiteOfDay(day), CarMeet.SiteNow(day + 1, 0.5));
        Check.That(CarMeet.SiteNow(day, 0.5) is null, "the night belongs to the day before");
    }

    [Test]
    public static void TuningIsTheSameForEveryoneAndRare()
    {
        Check.Equal(2166136261u, CarMeet.Seed(""));
        var tuned = Enumerable.Range(1, 20000).Count(i => CarMeet.Traffic(TrafficLooks.Variant(i * 2654435, 0, 20)) is not null);
        Check.That(tuned > 0 && tuned < 20000 * CarMeet.MaxShare, "traffic: " + tuned);
        var variant = TrafficLooks.Variant(987654, 1, 20);
        Check.Equal(CarMeet.Traffic(variant), CarMeet.Traffic(variant));
        Check.That(CarMeet.Parked(90000, 90000, 1) is null, "never in the far countryside");
    }

    [Test]
    public static void VisitorsAndOwnersSpeakToEachPlayerAlone()
    {
        var one = new PlayerId(1);
        var day = Day(d => CarMeet.SiteOfDay(d)?.Id == "haren");
        var site = CarMeet.Sites[0];
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new VehicleTests.TestWorld());
        var meet = new CarMeetSystem(vehicles, () => day, () => 20);
        var sim = new Core.Simulation(seed: 2);
        sim.Add(vehicles);
        sim.Add(meet);
        sim.Join(one, "een");
        sim.Join(new PlayerId(2), "twee");
        sim.Enqueue(new MoveCommand(one, new WorldPos(site.X, site.Y), 0));
        sim.Enqueue(new MoveCommand(new PlayerId(2), new WorldPos(site.X + 2000, site.Y), 0));
        var tuned = 0;
        for (var i = 0; i < 60 && tuned < 3; i++)
        {
            var v = vehicles.Spawn("mug", site.X + 1 + i * 0.5, site.Y, 0, foreign: true);
            meet.Dress(v);
            if (v.Tuning != TuningParts.None) tuned++;
        }
        Check.That(tuned >= 3, "no meet cars");
        var said = new List<CarMeetSaid>();
        for (var i = 0; i < 60 * 60; i++)
        {
            sim.Step();
            said.AddRange(sim.LastEvents.OfType<CarMeetSaid>());
        }
        Check.Equal("racing.meet.notice", said[0].Text.Id);
        Check.Equal(1, said.Count(s => s.Text.Id == "racing.meet.notice"), "one notice");
        Check.That(said.Any(s => s.Text.Id.StartsWith("racing.meet.owner.", StringComparison.Ordinal)
            || s.Text.Id.StartsWith("racing.meet.visitor.", StringComparison.Ordinal)), "nobody speaks");
        Check.That(said.All(s => s.Player == one), "the player far away hears nothing");
    }

    [Test]
    public static void LadderStaysClosedUntilARouteIsDrawnAndPaysOnce()
    {
        var best = new Dictionary<string, int>();
        var first = RaceLadder.Races[0].Id;
        Check.Equal(LadderBlock.NotDrawn, RaceLadder.Check(RaceLadder.Races, best, first, 9));
        var drawn = RaceLadder.Races.Select(r => r with { Route = [new WorldPos(0, 0), new WorldPos(1, 1)] }).ToList();
        Check.Equal(LadderBlock.None, RaceLadder.Check(drawn, best, first, 1));
        Check.Equal(LadderBlock.Locked, RaceLadder.Check(drawn, best, drawn[1].Id, 9));
        Check.Equal(90, RaceLadder.Finish(best, first, 3));
        Check.Equal(LadderBlock.Tune, RaceLadder.Check(drawn, best, drawn[1].Id, 1));
        Check.Equal(0, RaceLadder.Finish(best, first, 3));
        Check.Equal(210, RaceLadder.Finish(best, first, 1));
        Check.Equal(0, RaceLadder.Finish(best, first, 2));
    }

    [Test]
    public static void StoplightSprintRewardsAGoodRun()
    {
        static StoplightSprint Run(double total, int shifts = 0)
        {
            var sprint = new StoplightSprint();
            const double delta = 0.02;
            var driven = 0.0;
            for (var i = 0; i < 5000 && sprint.Phase != SprintPhase.Done; i++)
            {
                var gas = sprint.Phase is SprintPhase.Green or SprintPhase.Driving;
                if (gas) driven += delta;
                sprint.Step(delta, gas ? 1 : 0, Math.Max(0, StoplightSprint.Length / (total * total) * driven * driven - 0.01));
                if (shifts-- > 0) sprint.Shift(true);
                else if (sprint.Phase == SprintPhase.Driving) shifts = 0;
            }
            return sprint;
        }
        var good = Run(12);
        Check.That(good.Won && good.Prize >= 150, "a fast run wins");
        var slow = Run(30);
        Check.That(!slow.Won && slow.Prize == 0, "a slow run pays nothing");
        Check.That(StoplightSprint.RivalTime(99) == StoplightSprint.RivalMin, "rival floor");
        var early = new StoplightSprint();
        early.Step(0.1, 1, 2);
        Check.That(early.FalseStart, "false start");
    }
}
