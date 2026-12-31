using Gde.Atlas;
using Gde.Core;
using Gde.Environment;
using Gde.Net;
using Gde.Story;
using Gde.Transit;

namespace Gde.Tests;

public static class TransportR16Tests
{
    private static readonly PlayerId Me = new(1), Other = new(2);

    private sealed class FixedClock : IClock
    {
        public int Day { get; set; } = 4;
        public double Hour { get; set; } = 8;
        public double DaySeconds => DayClock.ToDaySeconds(Hour);
    }

    private static string Data(params string[] parts) => Gde.World.SharedData.File(TransitTests.Root(), parts);

    private static RealTimetable Real() => RealTimetable.Load(Data("data", "dienstregeling_groningen.json"));

    [Test]
    public static void RealTimetableLoadsEveryStopLineAndTrip()
    {
        var real = Real();
        Check.Equal(2965, real.StopCount);
        Check.Equal(208, real.LineCount);
        Check.Equal(2109, real.PatternCount);
        Check.Equal(16384, real.Trips(DayType.Weekday) + real.Trips(DayType.Saturday) + real.Trips(DayType.Sunday));
    }

    [Test]
    public static void RealStopsShowDeparturesInOrderAndOverMidnight()
    {
        var real = Real();
        var stop = Enumerable.Range(0, real.StopCount).First(i => real.Name(i) == "Groningen, Hoofdstation");
        var (x, y) = real.Position(stop);
        var found = new List<int>();
        real.StopsNear(x, y, 150, found);
        Check.That(found.Contains(stop), "stop not found near itself");
        var rows = new RealDeparture[8];
        foreach (var hour in (double[])[8, 23.99, 0.1])
        {
            var count = real.Departures(found, 4, hour, rows);
            Check.Equal(8, count, $"at {hour}");
            for (var i = 1; i < count; i++) Check.That(rows[i].Time >= rows[i - 1].Time, "order");
            Check.That(rows[0].Time >= (int)(hour * 3600), "departed already");
            Check.Equal(count, rows.Take(count).Distinct().Count(), "double rows");
        }
    }

    [Test]
    public static void ALineOfTheWorldFollowsItsRealDepartures()
    {
        var path = Path.Combine(Check.World(), "provincie-bus.json");
        if (!File.Exists(path)) throw new Skip("no province");
        var lines = ServiceLine.LoadBusLines(File.ReadAllText(path));
        var real = Real();
        var clock = new FixedClock();
        var coupled = 0;
        foreach (var line in lines)
            if ((line.Schedule = real.Couple(line, clock)) is not null) coupled++;
        Console.WriteLine($"  dienstregeling: {coupled} van {lines.Count} lijnen gekoppeld");
        Check.That(coupled > 0, "no line coupled");
        var vehicles = new ServiceVehicle[64];
        var one = lines.Where(l => l.Schedule is not null).MaxBy(l => l.Schedule!.Departures(4, 1).Length)!;
        var start = one.Schedule!.Departures(4, 1)[3];
        var count = one.Active(start + 1, vehicles);
        Check.That(vehicles.Take(count).Any(v => v.Direction == 1 && v.AtStop && v.Stop == 0), "no bus leaves at its real time");
        Check.That(one.SecondsUntil(0, start - 10) is > 9.9 and < 10.1, "eta");
        Check.Equal(0L, Check.Allocated(() => one.Active(start + 1, vehicles)));
    }

    private static (Simulation Sim, MapSystem Map, JourneySystem Journeys, List<IEvent> Heard) Travel()
    {
        var sim = new Simulation();
        var map = new MapSystem { Rides = (from, to) => [new TravelOption(RideMode.Taxi, 5000, 5, 300, "", null)] };
        var journeys = new JourneySystem { Plan = (from, to, _) => new Route([(from.X, from.Y), (to.X, to.Y)]) };
        map.Journey = journeys.Start;
        sim.Add(new VoteSystem());
        sim.Add(map);
        sim.Add(journeys);
        var heard = new List<IEvent>();
        sim.Add(new Listener(heard));
        sim.Join(Me, "a").Position = new WorldPos(10, 10);
        sim.Join(Other, "b").Position = new WorldPos(20, 10);
        map.Destinations = new Dictionary<string, Destination> { ["s:Test"] = new("s:Test", "Test", 9000, 10, true) };
        sim.Enqueue(new StartParticipationCommand(Me, MapSystem.With(MapSystem.TravelTopic(map.Destinations["s:Test"]), RideMode.Taxi)));
        sim.Step();
        var vote = heard.OfType<VoteOpened>().Single();
        sim.Enqueue(new CastVoteCommand(Other, vote.Vote, true));
        sim.Step();
        sim.Step();
        return (sim, map, journeys, heard);
    }

    private sealed class Listener(List<IEvent> heard) : ISystem
    {
        public string Key => "test.listener";
        public void Tick(SimContext context) { }
        public void On(IEvent happened, SimContext context) => heard.Add(happened);
    }

    [Test]
    public static void AJourneyIsDrivenThroughTheWorldAndEveryoneSkipsForThemselves()
    {
        var (sim, _, journeys, heard) = Travel();
        Check.Equal(RideMode.Taxi, journeys.Of(Me)!.Value);
        Check.Equal(2, heard.OfType<JourneyStarted>().Count());
        var x = sim.Find(Me)!.Position.X;
        for (var i = 0; i < 90; i++) sim.Step();
        Check.That(sim.Find(Me)!.Position.X > x && sim.Find(Me)!.Position.X < 9000, "not under way");
        sim.Enqueue(new SkipRideCommand(Me));
        sim.Step();
        sim.Step();
        Check.That(journeys.Of(Me) is null && journeys.Of(Other) is not null, "skip is for one");
        Check.Equal(9000.0, sim.Find(Me)!.Position.X);
        for (var i = 0; i < 30 * 20; i++) sim.Step();
        Check.That(journeys.Of(Other) is null && sim.Find(Other)!.Position.X == 9001.5, "arrived");
        Check.Equal(2, heard.OfType<JourneyEnded>().Count());
    }

    [Test]
    public static void ASavedJourneyArrivesAfterLoading()
    {
        var (sim, _, journeys, _) = Travel();
        var saved = journeys.Save();
        var loaded = new JourneySystem();
        loaded.Load(saved);
        Check.Equal(RideMode.Taxi, loaded.Of(Other)!.Value);
        var next = new Simulation();
        next.Add(loaded);
        next.Join(Other, "b");
        next.Step();
        Check.That(loaded.Of(Other) is null && next.Find(Other)!.Position.X == 9001.5, "not arrived");
    }

    [Test]
    public static void TheMiddleOfALongJourneyIsSkipped()
    {
        Check.Equal(18.0, JourneySystem.Duration(20_000, RideMode.Taxi));
        Check.That(JourneySystem.Duration(220, RideMode.Taxi) == 10, "short way");
        Check.That(Math.Abs(JourneySystem.Along(8.99, 20_000, RideMode.Taxi) - 197.78) < 0.1, "start");
        Check.That(Math.Abs(JourneySystem.Along(18, 20_000, RideMode.Taxi) - 20_000) < 0.1, "end");
    }

    [Test]
    public static void TravelStepsEndWithSomethingToDo()
    {
        var content = StoryContent.Load(Path.Combine(TransitTests.Root(), "godot", "data-src", "story"));
        var acts = content.Steps.Where(s => s.Stages is [.., { Kind: StageKind.Hold, NoFact: StoryFacts.Driving }]).ToList();
        // h1x-flat no longer ends in an action at the door: walking in is the action
        Check.Equal(19, acts.Count);
        var texts = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, string>>(
            File.ReadAllText(Path.Combine(TransitTests.Root(), "godot", "text", "story.arrivals.nl.json")))!;
        foreach (var step in acts)
            Check.That(texts.ContainsKey(step.Stages[^1].Label!) && texts.ContainsKey(step.Stages[^1].Reason!), step.Id);
    }

    [Test]
    public static void PeopleGetOnAndOffTheSameEverywhere()
    {
        var seed = Boarding.Seed(100, 200, 4, 8.1);
        Check.Equal(seed, Boarding.Seed(100, 200, 4, 8.2), "same quarter");
        Check.That(Enumerable.Range(0, 200).All(i => Boarding.Waiting(seed + i, 3) is >= 0 and <= 3), "count");
        var door = new Door(0, 0, 0, 1);
        var spot = Boarding.Spot(seed, 0, 0, 3, 1, 0, 0, 1);
        Check.That(Boarding.GettingOn(door, spot, 0, 0).Seen, "waits");
        Check.That(!Boarding.GettingOn(door, spot, 0, 30).Seen, "inside");
        Check.That(!Boarding.GettingOff(door, seed, 0, 0).Seen && Boarding.GettingOff(door, seed, 0, 2).Seen, "gets off");
        Check.That(!Boarding.GettingOff(door, seed, 0, 60).Seen, "gone");
    }
}
