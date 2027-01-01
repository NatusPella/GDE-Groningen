using Gde.Core;
using Gde.Economy;
using Gde.Linked.Audio;
using Gde.Linked.Multiplayer;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>A flat tyre: where it comes from, how it drives, and that it is kept and sent.</summary>
public static class FlatTyreTests
{
    private static readonly PlayerId One = new(1);

    private sealed class Ground : IVehicleWorld
    {
        public readonly List<Obstacle> Walls = [];
        /// <summary>Beyond this y lies the pavement.</summary>
        public double KerbAt = double.PositiveInfinity;

        public int Obstacles(double x, double y, double radius, Span<Obstacle> found)
        {
            var n = 0;
            foreach (var wall in Walls)
                if (n < found.Length) found[n++] = wall;
            return n;
        }

        public bool Kerb(double fromX, double fromY, double x, double y) => fromY <= KerbAt && y > KerbAt;
    }

    private static (Simulation Sim, VehicleSystem Vehicles, Vehicle Car) Driving(Ground world, string spec = "mug", bool sit = true)
    {
        var sim = new Simulation(seed: 7);
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), world);
        sim.Add(vehicles);
        sim.Join(One, "een");
        var v = vehicles.Spawn(spec, 0, 0);
        if (!sit) return (sim, vehicles, v);
        sim.Find(One)!.Position = v.Position;
        sim.Enqueue(new EnterVehicle(One, v.Id));
        sim.Step();
        sim.Step();
        return (sim, vehicles, v);
    }

    private static void Run(Simulation sim, double seconds)
    {
        for (var i = 0; i < seconds / Simulation.TickSeconds; i++) sim.Step();
    }

    [Test]
    public static void CalmDrivingNeverCostsATyre()
    {
        var (sim, _, v) = Driving(new Ground());
        for (var i = 0; i < 40; i++)
        {
            sim.Enqueue(new DriveCommand(One, Throttle: i % 5 == 4 ? 0 : 0.6, Steer: i % 3 - 1, Brake: i % 11 == 10 ? 1 : 0));
            Run(sim, 1);
        }
        Check.Equal(FlatWheel.None, v.FlatWheel);
    }

    [Test]
    public static void AHardCrashFlattensTheWheelOnThatCorner()
    {
        foreach (var (offset, wheel) in new[] { (0.6, FlatWheel.FrontRight), (-0.6, FlatWheel.FrontLeft) })
        {
            var world = new Ground();
            var (sim, _, v) = Driving(world);
            // ahead, and off to one side: positive y is to the right of a car that heads east
            world.Walls.Add(Obstacle.Circle(6, offset, 0.4));
            v.Speed = 16;
            Run(sim, 1);
            Check.Equal(wheel, v.FlatWheel);
        }
    }

    [Test]
    public static void ASoftBumpKeepsTheTyres()
    {
        var world = new Ground();
        var (sim, _, v) = Driving(world);
        world.Walls.Add(Obstacle.Circle(5, 0.6, 0.4));
        v.Speed = 9;
        Run(sim, 1);
        Check.Equal(FlatWheel.None, v.FlatWheel);
        Check.That(v.X < 5, "it did hit");
    }

    [Test]
    public static void AnEmptyCarThatIsRunIntoKeepsItsTyres()
    {
        var (sim, vehicles, v) = Driving(new Ground());
        var parked = vehicles.Spawn("mug", 9, 0.5);
        v.Speed = 20;
        Run(sim, 1);
        Check.That(v.FlatWheel != FlatWheel.None, "the driven one");
        Check.Equal(FlatWheel.None, parked.FlatWheel);
    }

    [Test]
    public static void TheCornerFollowsWhereTheHitCameFrom()
    {
        Check.Equal(FlatWheel.FrontRight, Tyres.Corner(0, 2, 0.8, false));
        Check.Equal(FlatWheel.RearLeft, Tyres.Corner(0, -2, -0.8, true));
        // heading south: the right of the car is the west
        Check.Equal(FlatWheel.FrontRight, Tyres.Corner(Math.PI / 2, -0.8, 2, false));
        Check.Equal(FlatWheel.FrontLeft, Tyres.Corner(0, 2, 0, false));
        Check.Equal(FlatWheel.FrontRight, Tyres.Corner(0, 2, 0, true));
    }

    [Test]
    public static void AKerbTakenFastCostsATyreAndSlowlyNot()
    {
        foreach (var (speed, flat) in new[] { (12.0, false), (26.0, true) })
        {
            var world = new Ground { KerbAt = 2.5 };
            var (sim, _, v) = Driving(world);
            (v.Heading, v.Speed) = (0.35, speed);
            sim.Enqueue(new DriveCommand(One, Throttle: 1));
            Run(sim, 1.5);
            Check.That(v.Y > 2.5, "over the kerb");
            Check.Equal(flat, v.FlatTyre);
            if (flat) Check.That(v.FlatWheel.Front() && v.FlatWheel.Right(), "the wheel that got there first: " + v.FlatWheel);
        }
    }

    [Test]
    public static void AFlatPullsUnevenlyOnlyWhenMovingAndCanBeHeld()
    {
        Check.Equal(0.0, Tyres.Pull(FlatWheel.FrontRight, false, 0, 0, 1, 10, 20));
        Check.Equal(0.0, Tyres.Pull(FlatWheel.None, false, 20, 0, 1, 10, 20));
        double least = 9, most = -9, braking = 0, rolling = 0, slow = 0;
        for (var i = 0; i < 400; i++)
        {
            var pull = Tyres.Pull(FlatWheel.FrontRight, false, 20, 0, 1, i * 0.7, i * 0.3);
            (least, most) = (Math.Min(least, pull), Math.Max(most, pull));
            rolling += pull;
            braking += Tyres.Pull(FlatWheel.FrontRight, false, 20, 1, 1, i * 0.7, i * 0.3);
            slow += Tyres.Pull(FlatWheel.FrontRight, false, 4, 0, 1, i * 0.7, i * 0.3);
            Check.That(Math.Abs(pull) <= Tyres.MostPull, "bounded");
        }
        Check.That(rolling > 0 && most - least > 0.1, "to the right, and not the same everywhere");
        Check.That(braking > rolling && slow < rolling, "harder under braking, softer at walking pace");
        Check.That(Tyres.Pull(FlatWheel.FrontLeft, false, 20, 0, 1, 3, 3) < Tyres.Pull(FlatWheel.FrontRight, false, 20, 0, 1, 3, 3), "the other side");
        Check.That(Tyres.Pull(FlatWheel.FrontRight, false, 20, 0, 0.8, 3, 3) != Tyres.Pull(FlatWheel.FrontRight, false, 20, 0, 1, 3, 3), "the surface counts");

        var (sim, _, v) = Driving(new Ground());
        v.FlatWheel = FlatWheel.FrontRight;
        sim.Enqueue(new DriveCommand(One, Throttle: 1));
        Run(sim, 5);
        Check.That(v.Heading > 0.05, "drifts right with the hands off: " + v.Heading);
        var before = v.Heading;
        sim.Enqueue(new DriveCommand(One, Throttle: 1, Steer: -0.6));
        Run(sim, 0.5);
        Check.That(Physics_Turned(before, v.Heading) < -0.1, "steering left still goes left");

        static double Physics_Turned(double from, double to) => Math.IEEERemainder(to - from, Math.Tau);
    }

    [Test]
    public static void TheTopSpeedDropsAndTheCarEasesDownToIt()
    {
        var (sim, _, v) = Driving(new Ground());
        v.Speed = v.Spec.TopSpeed;
        v.FlatWheel = FlatWheel.RearLeft;
        sim.Enqueue(new DriveCommand(One, Throttle: 1));
        sim.Step();
        Check.That(v.Speed > v.Spec.TopSpeed * 0.9, "no sudden stop");
        Run(sim, 8);
        Check.That(Math.Abs(v.Speed - v.Spec.TopSpeed * Tyres.TopShare) < 0.5, "at the new top: " + v.Speed);
    }

    [Test]
    public static void TheWheelIsKeptInTheSaveOfTheVehicleAndOfTheGarage()
    {
        var world = new Ground();
        var (_, vehicles, v) = Driving(world);
        v.FlatWheel = FlatWheel.RearRight;
        var saved = vehicles.Save();
        var copy = new VehicleSystem(VehicleTests.Catalog(), world);
        copy.Load(saved);
        Check.Equal(FlatWheel.RearRight, copy.Vehicles[0].FlatWheel);
        // a save of before the wheel was kept
        saved["list"]![0]!.AsObject().Remove("flatWheel");
        copy.Load(saved);
        Check.That(copy.Vehicles[0].FlatWheel.Front(), "still flat");

        var sim = new Simulation(seed: 3);
        var economy = EconomyModule.AddTo(sim, EconomyCatalogFile());
        sim.Join(One, "een");
        economy.Garage.Import(One, "mug", [], false, null, 100, 0, false);
        sim.Publish(new VehicleDamaged(One, "mug", 80, 0, FlatWheel.RearLeft, false));
        sim.Step();
        sim.Step();
        Check.Equal(FlatWheel.RearLeft, economy.Garage.Find(One, "mug")!.Flat);
        var garage = economy.Garage.Save();
        economy.Garage.Load(garage);
        Check.Equal(FlatWheel.RearLeft, economy.Garage.Find(One, "mug")!.Flat);
        Check.That(economy.Garage.RepairCost(One, "mug") >= 15, "costs money");
    }

    private static EconomyCatalog EconomyCatalogFile()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent!;
        return EconomyCatalog.Load(Path.Combine(dir.FullName, "data-src/economy"));
    }

    [Test]
    public static void EveryCornerCrossesTheNetwork()
    {
        foreach (var wheel in Enum.GetValues<FlatWheel>())
        {
            // among the other bits of the same number
            var record = new VehicleRecord("mug", default, 0, 0, [], (ushort)(VehicleRecord.FlatBits(wheel) | 1 | 8192), 0, 0, 0, 0, 0);
            Check.Equal(wheel, record.Flat);
        }
    }

    [Test]
    public static void AGuestPredictsTheSamePullAsTheHostDrives()
    {
        var world = new Ground();
        var (sim, _, v) = Driving(world);
        var mirror = new VehicleSystem(VehicleTests.Catalog(), world);
        var own = new DrivePrediction(mirror);
        v.FlatWheel = FlatWheel.FrontLeft;
        own.Correct(v.Id, "mug", v.X, v.Y, v.Heading, 0);
        own.SetFlat(v.FlatWheel);
        sim.Enqueue(new DriveCommand(One, Throttle: 1));
        for (var i = 0; i < 120; i++)
        {
            sim.Step();
            own.Step(v.Input, Simulation.TickSeconds);
        }
        Check.That(v.Heading < -0.03, "pulled left");
        Check.That(own.Position.DistanceTo(v.Position) < 0.6, "same road: " + own.Position.DistanceTo(v.Position));
    }

    [Test]
    public static void NothingScrapesWhileStandingStill()
    {
        Check.Equal(0.0, RimSound.FlapLevel(0));
        Check.Equal(0.0, RimSound.ScrapeLevel(0));
        Check.That(RimSound.FlapPitch(30) > RimSound.FlapPitch(8) && RimSound.ScrapeLevel(20) > RimSound.ScrapeLevel(5), "follows the speed");
        foreach (var made in new[] { RimSound.Flap(), RimSound.Scrape() })
            for (var t = 0.0; t < RimSound.Seconds; t += 0.0007)
                Check.That(Math.Abs(made(t)) <= 1.3, "no clipping");
    }
}
