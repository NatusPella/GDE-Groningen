using Gde.Core;
using Gde.Environment;
using Gde.Transit;

namespace Gde.Tests;

public static class TransitTests
{
    public static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Gde.World.SharedData.File(dir.FullName, "trainschedule.json"))) dir = dir.Parent;
        return dir?.FullName ?? throw new Skip("game data not found");
    }

    private static string Data(string file) => Gde.World.SharedData.File(Root(), file);

    [Test]
    public static void BoardShowsTheNextDeparturesInOrderAndOverMidnight()
    {
        var timetable = TrainTimetable.Load(Data("trainschedule.json"));
        var station = timetable.StationIndex("Groningen Hoofdstation");
        var rows = new Departure[8];
        Check.Equal(8, timetable.Board(station, 4, 8.0, rows));
        for (var i = 1; i < rows.Length; i++) Check.That(rows[i].Time >= rows[i - 1].Time, "order");
        Check.That(rows[0].Time >= 8 * 3600 - 30 && rows.All(r => !r.Call.Terminates), "first row");
        Check.Equal(8, timetable.Board(station, 4, 23.99, rows));
        Check.That(rows[^1].Time > 86400, "next day");
    }

    [Test]
    public static void TrainsStandAndRun()
    {
        var timetable = TrainTimetable.Load(Data("trainschedule.json"));
        var trains = new List<TrainState>();
        timetable.Active(4, 8.0, trains);
        Check.That(trains.Any(t => t.AtPlatform) && trains.Any(t => !t.AtPlatform), $"{trains.Count} trains");
        Check.That(trains.All(t => t.Fraction is >= 0 and <= 1), "fraction");
        foreach (var run in timetable.Runs(DayType.Weekday))
            for (var i = 1; i < run.Calls.Count; i++) Check.That(run.Calls[i].Departure >= run.Calls[i - 1].Departure, run.Number);
    }

    [Test]
    public static void BusLinesRunOnTheirTimetable()
    {
        var line = ServiceLine.LoadBusLines("""{"bus":[{"id":1,"ref":"7","pts":[[0,0],[1000,0],[2000,0]],"stops":[{"x":0,"y":0},{"x":1000,"y":5},{"x":2000,"y":0}]}]}""").Single();
        Check.Equal(3, line.Stops.Count);
        var vehicles = new ServiceVehicle[8];
        Check.Equal(2, line.Active(1, vehicles));
        Check.That(vehicles[0].AtStop && vehicles[0].Position.X == 0 && vehicles[1].Position.X == 2000, "both ends");
        line.Active(line.Dwell + 10, vehicles);
        Check.That(Math.Abs(vehicles[0].Position.X - 85) < 0.001, $"{vehicles[0].Position.X}");
        Check.That(Math.Abs(line.SecondsUntil(1, 0) - (1000 / 8.5 + 9)) < 0.001, "eta");
        Check.Equal(line.Interval, line.NextDeparture(1).At);
    }

    [Test]
    public static void TourBoatSailsTheCityRing()
    {
        var line = TourBoat.Load(Data("vaarnet.json"));
        Check.That(line.Route.Length is > 3000 and < 15000, $"length {line.Route.Length}");
        Check.That(line.Route.Loop && line.Stops.Count > 20, $"stops {line.Stops.Count}");
        var boats = new ServiceVehicle[16];
        var count = line.Active(700, boats);
        Check.That(count >= 1, "no boat");
        for (var i = 0; i < count; i++) Check.That(Math.Abs(boats[i].Position.X) < 1500 && Math.Abs(boats[i].Position.Y) < 1500, "in the city");
    }

    private static (Simulation, BridgeSystem) Bridge()
    {
        var sim = new Simulation();
        var bridges = new BridgeSystem([new BridgeSpan(1, -6, 0, 6, 0, 4)]);
        sim.Add(bridges);
        sim.Join(new PlayerId(1), "een");
        sim.Find(new PlayerId(1))!.Position = new WorldPos(500, 500);
        return (sim, bridges);
    }

    private static void Run(Simulation sim, double seconds)
    {
        for (var i = 0; i < seconds / Simulation.TickSeconds; i++) sim.Step();
    }

    [Test]
    public static void HornOpensTheBridgeAndItClosesAgain()
    {
        var (sim, bridges) = Bridge();
        sim.Enqueue(new SoundHornCommand(new PlayerId(1), new BoatPose(7, 0, 30, -Math.PI / 2, 0, 4, true)));
        sim.Step();
        Check.Equal(BridgeState.Warn, bridges.View(0).State);
        Run(sim, 18);
        Check.That(bridges.View(0) is { State: BridgeState.Open, BoatsGreen: true, Passable: false }, $"{bridges.View(0).State}");
        Run(sim, 40);
        Check.Equal(BridgeState.Closed, bridges.View(0).State);
    }

    [Test]
    public static void ATallBoatOpensItAndHoldsItUntilItIsThrough()
    {
        var (sim, bridges) = Bridge();
        var y = 100.0;
        var opened = false;
        for (var i = 0; i < 100 / Simulation.TickSeconds && y > -80; i++)
        {
            bridges.Report(new BoatPose(7, 0, y, -Math.PI / 2, 4, 5, true));
            sim.Step();
            if (Math.Abs(y) < 8) Check.Equal(BridgeState.Open, bridges.View(0).State, $"at {y:0}");
            opened |= bridges.View(0).State == BridgeState.Open;
            y -= 4 * Simulation.TickSeconds;
        }
        Check.That(opened, "never opened");
        Run(sim, 20);
        Check.Equal(BridgeState.Closed, bridges.View(0).State);
    }

    [Test]
    public static void NobodyIsDroppedInTheCanal()
    {
        var (sim, bridges) = Bridge();
        sim.Find(new PlayerId(1))!.Position = new WorldPos(0, 0);
        sim.Enqueue(new SoundHornCommand(new PlayerId(1), new BoatPose(7, 0, 30, 0, 0, 4, true)));
        for (var i = 0; i < 70 / Simulation.TickSeconds; i++)
        {
            sim.Step();
            Check.That(bridges.View(0).Passable, "the leaf rose under a player");
        }
        Check.Equal(BridgeState.Closed, bridges.View(0).State);
    }

    [Test]
    public static void BridgeAndLockSurviveSaving()
    {
        var (sim, bridges) = Bridge();
        sim.Enqueue(new SoundHornCommand(new PlayerId(1), new BoatPose(7, 0, 30, 0, 0, 4, true)));
        Run(sim, 10);
        var other = new BridgeSystem([new BridgeSpan(1, -6, 0, 6, 0, 4)]);
        other.Load(System.Text.Json.Nodes.JsonNode.Parse(bridges.Save().ToJsonString())!);
        Check.Equal(bridges.View(0).State, other.View(0).State);
        Check.Equal(bridges.View(0).Open, other.View(0).Open);
    }

    [Test]
    public static void ALockTakesABoatToTheOtherLevel()
    {
        var locks = new LockSystem([new LockDefinition(5, "", 0, 0, 0, 40, 8, -2.3, -1)]);
        var sim = new Simulation();
        sim.Add(locks);
        var id = new PlayerId(1);
        sim.Join(id, "een");
        sim.Enqueue(new RequestLockCommand(id, 5, 0));
        sim.Enqueue(new EnterLockCommand(id, 5));
        Run(sim, 20);
        var saved = System.Text.Json.Nodes.JsonNode.Parse(locks.Save().ToJsonString())!;
        var copy = new LockSystem([new LockDefinition(5, "", 0, 0, 0, 40, 8, -2.3, -1)]);
        copy.Load(saved);
        Check.Equal(locks.View(0), copy.View(0) with { Lock = locks.View(0).Lock });
        Run(sim, 30);
        Check.That(locks.View(0) is { State: LockState.Ready, Side: 1, Level: -1, Gate1: 1, Gate0: 0 }, $"{locks.View(0)}");
    }

    [Test]
    public static void RealLocksLoad() => Check.That(LockSystem.LoadDefinitions(File.ReadAllText(Data("sluizen.json"))).Count > 40, "locks");

    [Test]
    public static void BridgesAndLocksDoNotAllocatePerTick()
    {
        var sim = new Simulation();
        var bridges = new BridgeSystem([new BridgeSpan(1, -6, 0, 6, 0, 4)]);
        var locks = new LockSystem(LockSystem.LoadDefinitions(File.ReadAllText(Data("sluizen.json"))));
        sim.Join(new PlayerId(1), "een");
        var context = new SimContext(sim);
        bridges.Report(new BoatPose(1, 0, 900, 0, 1, 4, true));
        Check.Equal(0L, Check.Allocated(() =>
        {
            bridges.Tick(context);
            locks.Tick(context);
        }));
    }
}
