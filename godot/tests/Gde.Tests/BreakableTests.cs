using System.Text.Json;
using Gde.Breakables;
using Gde.Core;
using Gde.Places;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

public static class BreakableTests
{
    private static readonly PlayerId One = new(1);

    private static (Simulation Sim, VehicleSystem Vehicles, BreakableSystem Breakables) New()
    {
        var sim = new Simulation(seed: 7);
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new VehicleTests.TestWorld());
        var breakables = new BreakableSystem(vehicles, new PropField());
        sim.Add(vehicles);
        sim.Add(breakables);
        sim.Join(One, "een");
        return (sim, vehicles, breakables);
    }

    private static Prop Put(BreakableSystem breakables, InstanceKind kind, double x, double y)
    {
        var prop = Prop.From(kind, x, y, new Instance(0, 0, 0, 1, 0))!.Value;
        breakables.Field.Add(prop);
        return prop;
    }

    private static Vehicle Drive(Simulation sim, VehicleSystem vehicles, double throttle)
    {
        var v = vehicles.Spawn("mug", 0, 0);
        sim.Find(One)!.Position = new WorldPos(0, 0);
        sim.Enqueue(new EnterVehicle(One, v.Id));
        sim.Step();
        sim.Enqueue(new DriveCommand(One, Throttle: throttle, Assist: false));
        return v;
    }

    private static void Run(Simulation sim, double seconds)
    {
        for (var i = 0; i < seconds / Simulation.TickSeconds; i++) sim.Step();
    }

    [Test]
    public static void AFastCarKnocksALampOverAndGoesOn()
    {
        var (sim, vehicles, breakables) = New();
        var lamp = Put(breakables, InstanceKind.Lamp, 40, 0);
        var v = Drive(sim, vehicles, 1);
        Run(sim, 6);
        Check.That(breakables.Broken.ContainsKey(lamp.Key), "still standing");
        Check.That(v.X > 41, "stopped by it");
    }

    [Test]
    public static void AHedgeSlowsTheCarAndStays()
    {
        var (sim, vehicles, breakables) = New();
        var hedge = Put(breakables, InstanceKind.GardenHedge, 40, 0);
        var v = Drive(sim, vehicles, 1);
        var fastest = 0.0;
        for (var i = 0; i < 6 / Simulation.TickSeconds && v.X < 41; i++)
        {
            sim.Step();
            if (v.X < 38) fastest = v.Speed;
        }
        Check.That(v.X >= 41 && v.Speed < fastest, $"not slowed: {v.Speed:0.0} from {fastest:0.0}");
        Check.That(!breakables.Broken.ContainsKey(hedge.Key), "a hedge does not break");
    }

    [Test]
    public static void OnlyALowTreeGivesWay()
    {
        Check.That(PropTable.TreeHeight(1, 2, 0.5f) <= PropTable.TreeSolidHeight, "low tree");
        Check.That(double.IsPositiveInfinity(PropTable.Tree(1, 2, 2f).BreakSpeed), "a tall tree fell");
        Check.That(!double.IsPositiveInfinity(PropTable.Tree(1, 2, 0.5f).BreakSpeed), "a sapling stood");
    }

    [Test]
    public static void ASolidPieceHoldsTheCar()
    {
        var (sim, vehicles, breakables) = New();
        var kiosk = Put(breakables, InstanceKind.Kiosk, 30, 0);
        var v = Drive(sim, vehicles, 1);
        Run(sim, 6);
        Check.That(!breakables.Broken.ContainsKey(kiosk.Key), "a kiosk fell");
        Check.That(v.X < 30, $"drove through, x {v.X:0.0}");
    }

    [Test]
    public static void WalkingIntoABinKicksItOverAndItStandsAgainLater()
    {
        var (sim, _, breakables) = New();
        var bin = Put(breakables, InstanceKind.Bin, 3, 0);
        var player = sim.Find(One)!;
        for (var x = 0.0; x < 4; x += 4 * Simulation.TickSeconds)
        {
            player.Position = new WorldPos(x, 0);
            sim.Step();
        }
        Check.That(breakables.Broken.ContainsKey(bin.Key), "still standing");
        Run(sim, 200);
        Check.That(breakables.Broken.Count == 1, "stood again under the player's eyes");
        player.Position = new WorldPos(1000, 0);
        Run(sim, 2);
        Check.Equal(0, breakables.Broken.Count);
    }

    [Test]
    public static void DrivingPastFurnitureDoesNotAllocate()
    {
        var (sim, _, breakables) = New();
        Put(breakables, InstanceKind.Bench, 5, 5);
        var context = new SimContext(sim);
        breakables.Tick(context);
        Check.Equal(0L, Check.Allocated(() => breakables.Tick(context)));
    }

    [Test]
    public static void AGuestShowsWhatTheHostSays()
    {
        var (_, _, breakables) = New();
        var seen = breakables.Version;
        breakables.Mirror([new BrokenProp(5, 1, 2, 1, 0, 8, 0)]);
        Check.That(breakables.Broken.ContainsKey(5) && breakables.Version > seen, "not taken over");
        seen = breakables.Version;
        breakables.Mirror([new BrokenProp(5, 1, 2, 1, 0, 8, 0)]);
        Check.Equal(seen, breakables.Version);
    }

    [Test]
    public static void EveryDrawnKindSaysHowItIsHit()
    {
        foreach (var kind in Enum.GetValues<InstanceKind>())
        {
            var tree = TreeSpecies.Of(kind) is not null;
            var solid = !tree && PropTable.Of(kind) is not null;
            var ways = (tree ? 1 : 0) + (solid ? 1 : 0) + (PropTable.Passable(kind) ? 1 : 0);
            Check.That(ways == 1, $"{kind}: name it once, in PropTable.Of or PropTable.Passable");
        }
    }

    [Test]
    public static void EveryThingTheGamePlacesSaysHowItIsHit()
    {
        var source = File.ReadAllText(Path.Combine(Root(), "src/Gde.Game/Services/ServiceMeshes.cs"));
        var drawn = System.Text.RegularExpressions.Regex.Matches(source, "case \"([a-z]+)\"").Select(m => m.Groups[1].Value).Distinct().ToList();
        Check.That(drawn.Count > 20, "the models were not found");
        foreach (var id in drawn) Check.That(PropTable.Things.ContainsKey(id), $"{id}: name it in PropTable.Things");
    }

    private static (double X, double Y) Walk(BreakableSystem breakables, double speed, double feet = 0)
    {
        var (x, y) = (0.0, 0.01);
        for (var i = 0; i < 200; i++)
        {
            x += speed * Simulation.TickSeconds;
            breakables.Push(ref x, ref y, feet, 0.3, speed, false);
        }
        return (x, y);
    }

    [Test]
    public static void SomebodyOnFootGoesRoundWhatIsSolid()
    {
        var (_, _, breakables) = New();
        Put(breakables, InstanceKind.Bollard, 2, 0);
        var walked = Walk(breakables, 1.4);
        Check.That(walked.Y > 0.35 || walked.X < 1.7, $"walked through, {walked}");
        Check.That(Walk(breakables, 1.4, 2).Y < 0.02, "a jump clears it");
    }

    [Test]
    public static void ALightThingDoesNotStopABriskWalkerAndAHedgeNeverDoes()
    {
        var (_, _, breakables) = New();
        Put(breakables, InstanceKind.Bin, 2, 0);
        Put(breakables, InstanceKind.GardenHedge, 4, 0);
        Check.That(Walk(breakables, 4).Y < 0.02, "stopped");
        Check.That(Walk(breakables, 1).Y > 0.02 || Walk(breakables, 1).X < 1.7, "a slow walker went through the bin");
    }

    [Test]
    public static void ALongPieceHoldsOverItsWholeLength()
    {
        var (_, _, breakables) = New();
        breakables.Field.Add(Prop.From(InstanceKind.MappedFence, 2, 0, new Instance(0, 0, 0, 2.5f, MathF.PI / 2))!.Value);
        var (x, y) = (0.0, 1.0);
        for (var i = 0; i < 200; i++)
        {
            x += 0.04;
            breakables.Push(ref x, ref y, 0, 0.3, 1.2, false);
        }
        Check.That(x < 2, $"walked through the fence, x {x:0.00}");
    }

    [Test]
    public static void MissionDressingBelongsToStagesThatExist()
    {
        var stages = new Dictionary<string, int>();
        for (var act = 1; act <= 8; act++)
        {
            var file = Path.Combine(Root(), $"data-src/story/act{act}.json");
            using var json = JsonDocument.Parse(File.ReadAllText(file));
            foreach (var step in json.RootElement.GetProperty("steps").EnumerateArray())
                stages[step.GetProperty("id").GetString()!] = step.GetProperty("stages").GetArrayLength();
        }
        foreach (var set in Dressing.All)
            Check.That(stages.TryGetValue(set.Mission, out var n) && set.FirstStage <= set.LastStage && set.LastStage < n, "no such stages: " + set.Mission);
        Check.That(new DoorCue(true, true) == DoorCue.For(false, true), "open shop");
        Check.That(DoorCue.For(true, false) is null, "a shut home shows nothing");
    }

    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent!;
        return dir.FullName;
    }
}
