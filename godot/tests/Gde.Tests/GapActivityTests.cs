using Gde.Aviation;
using Gde.Breakables;
using Gde.Combat;
using Gde.Core;
using Gde.Progress;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

public static class GapActivityTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    // ---- the story gate

    private static StoryGate Gate(Func<PlayerId, int> reached) => new(
        new UnlockData([new("lucht", "M12"), new("voetbal", "T1")], new() { ["voetbal"] = "voetbal" }, new() { ["taxi"] = "lucht" }, []),
        step => step == "M12" ? 100 : 50)
    { Reached = reached };

    [Test]
    public static void AWorldOpensWithTheOwnStoryOrWhatWasBegun()
    {
        var gate = Gate(p => p == One ? 60 : 0);
        Check.That(gate.Open(One, "voetbal") && !gate.Open(Two, "voetbal") && !gate.Open(One, "lucht"), "every player by their own story");
        Check.Equal("unlock.lucht", gate.Job(One, "taxi")!.Value.Id);
        Check.That(gate.Activity(One, "carbid") is null && gate.Open(Two, "unknown"), "what has no world is never closed");
        gate.Begun = (_, world) => world == "lucht";
        Check.That(gate.Open(Two, "lucht"), "what was begun stays open");
        gate.Begun = null;
        gate.OpenEverything(Two);
        var loaded = Gate(_ => 0);
        loaded.Load(gate.Save());
        Check.That(loaded.Open(Two, "lucht") && !loaded.Open(One, "lucht"), "an old game keeps everything after a load");
    }

    [Test]
    public static void TheUnlockTableNamesKnownSteps()
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !File.Exists(Path.Combine(root.FullName, "data-src", "progress", "unlock.json"))) root = root.Parent;
        Check.That(root is not null, "data-src not found");
        var data = UnlockData.Parse(File.ReadAllText(Path.Combine(root!.FullName, "data-src", "progress", "unlock.json")));
        var steps = string.Join(' ', Directory.GetFiles(Path.Combine(root.FullName, "data-src", "story"), "act*.json").Select(File.ReadAllText));
        foreach (var world in data.Worlds) Check.That(steps.Contains($"\"{world.Step}\""), "unknown step " + world.Step);
        foreach (var world in data.Activities.Values.Concat(data.Jobs.Values))
            Check.That(data.Worlds.Any(w => w.Id == world), "unknown world " + world);
    }

    // ---- helicopter runs

    private sealed class Heli
    {
        public readonly Simulation Sim = new(seed: 5);
        public readonly VehicleSystem Vehicles;
        public readonly HeliRunSystem Runs;
        public readonly List<IEvent> Seen = [];

        public Heli(int players = 1)
        {
            Vehicles = new VehicleSystem(VehicleTests.Catalog(), new VehicleTests.TestWorld(), null);
            Runs = new HeliRunSystem(Vehicles, (_, _) => 0);
            Sim.Add(Vehicles);
            Sim.Add(Runs);
            for (var i = 1; i <= players; i++)
            {
                Sim.Join(new PlayerId(i), "p" + i);
                Sim.Find(new PlayerId(i))!.Position = new WorldPos(HeliPlan.PadX + i, HeliPlan.PadY);
            }
        }

        public void Step(ICommand? command = null)
        {
            if (command is not null) Sim.Enqueue(command);
            Sim.Step();
            Seen.AddRange(Sim.LastEvents);
        }

        // the heli is carried to a point, as if flown there
        public void Put(PlayerId player, double x, double y, double z, bool ground = false)
        {
            var v = Vehicles.VehicleOf(player)!;
            (v.X, v.Y, v.Z, v.OnGround, v.DriftX, v.DriftY, v.VerticalSpeed) = (x, y, z, ground, 0, 0, 0);
            Step();
        }
    }

    [Test]
    public static void TheAerialWorkFliesRingsAHoldAndALanding()
    {
        var rig = new Heli();
        rig.Step(new StartHeliRun(One, "ambulance"));
        Check.That(rig.Runs.Flying(One) && rig.Vehicles.VehicleOf(One) is { OnGround: false }, "starts airborne in a heli");
        var plan = HeliPlan.Build("ambulance")!;
        foreach (var ring in plan.Legs[0].Rings) rig.Put(One, ring.X, ring.Y, ring.Z);
        var hold = plan.Legs[1];
        for (var i = 0; i < 400; i++) rig.Put(One, hold.X, hold.Y, hold.Z);
        for (var i = 0; i < 5 && rig.Runs.Flying(One); i++) rig.Put(One, HeliPlan.PadX, HeliPlan.PadY, 0, true);
        var end = rig.Seen.OfType<HeliRunEnded>().Single();
        Check.That(end is { Success: true, Rings: 3, RingsTotal: 3, Medal: 3 }, end.ToString());
        Check.That(rig.Vehicles.VehicleOf(One) is null && rig.Vehicles.Vehicles.Count == 0, "the lent heli goes back");
        Check.That(rig.Seen.OfType<AchievementEarned>().Any(a => a.Id == "umcg_heli"), "achievement");
    }

    [Test]
    public static void ARaceIsFlownSideBySideAndMissesCost()
    {
        var rig = new Heli(2);
        rig.Step(new StartHeliRun(One, Race: true));
        Check.That(rig.Seen.OfType<HeliRaceInvited>().Single().Player == Two && !rig.Runs.Flying(One), "the other is asked first");
        rig.Step(new JoinHeliRace(Two, true));
        Check.That(rig.Runs.Flying(One) && rig.Runs.Flying(Two), "both fly");
        foreach (var ring in HeliPlan.Build(HeliPlan.Tour)!.Legs[0].Rings) rig.Put(One, ring.X, ring.Y, ring.Z);
        var first = rig.Seen.OfType<HeliRunEnded>().Single();
        Check.That(first is { Player.Value: 1, Success: true, Place: 1 }, first.ToString());
        rig.Step(new StopHeliRun(Two));
        Check.That(!rig.Runs.Flying(Two) && rig.Seen.OfType<HeliRunEnded>().Last() is { Success: false, Place: 0 }, "stopping ends the own run");
    }

    [Test]
    public static void ARunStartsOnlyAtThePadAndThroughTheGate()
    {
        var rig = new Heli();
        rig.Runs.Locked = _ => new TextKey("unlock.lucht");
        rig.Step(new StartHeliRun(One));
        Check.That(!rig.Runs.Flying(One), "gate");
        rig.Runs.Locked = null;
        rig.Sim.Find(One)!.Position = new WorldPos(0, 0);
        rig.Step(new StartHeliRun(One));
        Check.That(!rig.Runs.Flying(One), "too far");
    }

    [Test]
    public static void ARingIsHitThroughItsHoopAndMissedBeyondIt()
    {
        HeliRing[] rings = [new(0, 0, 50, 0), new(200, 0, 50, 0)];
        Check.Equal((bool?)true, HeliPlan.Pass(rings, 0, (-5, 10, 50), 5, 10, 50));
        Check.Equal((bool?)false, HeliPlan.Pass(rings, 0, (-5, 30, 50), 8, 30, 50));
        Check.Equal((bool?)null, HeliPlan.Pass(rings, 0, null, -60, 0, 50));
    }

    // ---- throwables

    [Test]
    public static void WaterPutsOutAFireAndCarbideBattersWhatStandsNear()
    {
        var rig = new Heli();
        var car = rig.Vehicles.Spawn(VehicleTests.Catalog().All.First(v => v.Family == VehicleFamily.Car).Id, 500, 500);
        var context = new SimContext(rig.Sim);
        car.Disabled = true;
        car.BurnLeft = 8;
        for (var i = 0; i < 28; i++) rig.Vehicles.On(new VehicleDoused(One, car.Id), context);
        Check.That(!car.Disabled && car.Health > 0, "the fire is out");
        rig.Vehicles.On(new Explosion(One, new WorldPos(501, 500), true), context);
        Check.That(car.Wrecked || car.Health < 38, "the blast hurts it");
        Check.That(car.DriftX < 0, "and shoves it away");
    }

    // ---- boats

    // a to b: under a low fixed bridge, or the long way through a lock
    private const string Water = """
        {"nodes":[[0,0,"kruising",""],[1000,0,"kruising",""],[500,400,"sluis",""]],
         "edges":[[0,1,1000,4,12],[0,2,640,4,-1],[2,1,640,4,-1]]}
        """;

    [Test]
    public static void ABoatTakesTheWayItFitsAndWaitsAtTheLock()
    {
        var net = VaarNet.Parse(Water);
        var canoe = net.Route(new Point(10, 0), new Point(990, 0), BoatShape.Of("kano"))!;
        Check.That(canoe.Wait == 0 && Math.Abs(canoe.LengthM - 980) < 1, $"under the bridge: {canoe.LengthM} m");
        var barge = net.Route(new Point(8, 6), new Point(992, 6), BoatShape.Of("boot-spits"))!;
        Check.That(barge.Wait == VaarNet.LockWait && barge.LengthM > 1200, $"through the lock: {barge.LengthM} m, {barge.Wait} s");
        Check.That(barge.Seconds > barge.LengthM / VaarNet.DefaultSpeed, "the wait is part of the time");
        Check.That(net.Route(new Point(5000, 5000), new Point(0, 0), BoatShape.Of("kano")) is null, "no water near");
    }

    [Test]
    public static void TheProvinceNetJoinsTheCityToTheSea()
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !File.Exists(Gde.World.SharedData.File(root.FullName, "vaarnet.json"))) root = root.Parent;
        if (root is null) throw new Skip("no vaarnet.json");
        var net = VaarNet.Load(Gde.World.SharedData.File(root.FullName, "vaarnet.json"));
        // the hubs "Binnenstad Groningen" and "Zoutkamp"
        var way = net.Route(new Point(48, -302), new Point(-17862, -12747), BoatShape.Of("sloep"));
        Check.That(way is { LengthM: > 20000 }, "no way from the city to Zoutkamp");
    }
}
