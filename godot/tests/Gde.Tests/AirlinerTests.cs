using Gde.Core;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>The airliner of Tureluur Air that is flown from Eelde (#1988).</summary>
public static class AirlinerTests
{
    private const string Id = "lijnvliegtuig";
    private static readonly PlayerId One = new(1), Two = new(2);
    private static readonly Stand Apron = new(480, 11260, 1.047);

    private sealed class Heard : ISystem
    {
        public readonly List<AirlinerReturned> Towed = [];
        public string Key => "test.heard";
        public void Tick(SimContext context) { }
        public void On(IEvent happened, SimContext context)
        {
            if (happened is AirlinerReturned r) Towed.Add(r);
        }
    }

    private static (Simulation Sim, VehicleSystem Vehicles, Vehicle Plane, Heard Heard) New(VehicleTests.TestWorld world)
    {
        var sim = new Simulation(seed: 7);
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), world) { AirlinerStand = Apron };
        var heard = new Heard();
        sim.Add(vehicles);
        sim.Add(heard);
        sim.Join(One, "een");
        var plane = vehicles.Spawn(Id, 0, 0, lent: true);
        Board(sim, plane, One);
        return (sim, vehicles, plane, heard);
    }

    private static void Board(Simulation sim, Vehicle plane, PlayerId who)
    {
        var door = Boarding.Door(plane.Spec, 0);
        var (side, along) = (door.Approach.Right, door.Along);
        double c = Math.Cos(plane.Heading), s = Math.Sin(plane.Heading);
        sim.Find(who)!.Position = new WorldPos(plane.X + c * along - s * side, plane.Y + s * along + c * side);
        sim.Enqueue(new EnterVehicle(who, plane.Id));
        sim.Step();
    }

    private static void Run(Simulation sim, double seconds)
    {
        for (var i = 0; i < seconds / Simulation.TickSeconds; i++) sim.Step();
    }

    // how far a plane rolls with full throttle before it is off the ground
    private static double TakeOffRun(string id)
    {
        var sim = new Simulation(seed: 7);
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new VehicleTests.TestWorld { AllRunway = true });
        sim.Add(vehicles);
        sim.Join(One, "een");
        var v = vehicles.Spawn(id, 0, 0);
        Board(sim, v, One);
        sim.Enqueue(new DriveCommand(One, Throttle: 1));
        for (var i = 0; i < 1800 && v.OnGround; i++) sim.Step();
        Check.That(!v.OnGround, id + " never left the ground");
        return v.X;
    }

    [Test]
    public static void ItNeedsALongerRunThanASmallPlaneButFitsOnTheRunwayOfEelde()
    {
        double small = TakeOffRun("kist"), big = TakeOffRun(Id);
        Check.That(big > small * 1.5 && big < 900, $"small {small:0} m, airliner {big:0} m");
    }

    [Test]
    public static void ItIsBoardedByTheDoorAheadOfTheLeftWing()
    {
        var (_, _, plane, _) = New(new VehicleTests.TestWorld { AllRunway = true });
        Check.Equal((PlayerId?)One, plane.Driver);
        var door = Boarding.Door(plane.Spec, 0);
        Check.Equal(-1, door.Side);
        Check.That(door.Along > 8 && door.Sill > 1.5, "not at the front door");
    }

    [Test]
    public static void ACrashTowsItHomeWithEverybodyAboardAndNothingBroken()
    {
        var world = new VehicleTests.TestWorld { AllRunway = true };
        var (sim, _, plane, heard) = New(world);
        sim.Enqueue(new DriveCommand(One, Throttle: 1));
        Run(sim, 25);
        Check.That(!plane.OnGround, "not airborne");
        world.AllRunway = false;
        sim.Enqueue(new DriveCommand(One, Pitch: -1, Assist: false));
        Run(sim, 60);
        Check.Equal(1, heard.Towed.Count);
        Check.Equal(false, heard.Towed[0].Water);
        Check.Equal((PlayerId?)One, plane.Driver);
        Check.That(!plane.Wrecked && !plane.Disabled && plane.Health == 100, $"broken: {plane.Health}");
    }

    [Test]
    public static void AWetLandingTowsItHomeToo()
    {
        var world = new VehicleTests.TestWorld();
        var (sim, _, plane, heard) = New(world);
        world.AllWater = true;
        Run(sim, 2);
        Check.Equal(1, heard.Towed.Count);
        Check.Equal(true, heard.Towed[0].Water);
        Check.That(plane.X == Apron.X && plane.Y == Apron.Y && plane.Heading == Apron.Heading && plane.OnGround, "not on the stand");
        Check.That(!plane.Wrecked && plane.Sink == SinkPhase.None, "sinking");
    }

    [Test]
    public static void AnEmptyOneLeftFarAwayGoesBackToTheApron()
    {
        var (sim, _, plane, _) = New(new VehicleTests.TestWorld());
        sim.Enqueue(new ExitVehicle(One));
        sim.Step();
        Check.Equal((PlayerId?)null, plane.Driver);
        (plane.X, plane.Y) = (5000, 5000);
        sim.Find(One)!.Position = new WorldPos(5000, 5010);
        Run(sim, 4);
        Check.Equal(5000.0, plane.X);
        sim.Find(One)!.Position = new WorldPos(0, 0);
        Run(sim, 4);
        Check.Equal(Apron.X, plane.X);
    }

    [Test]
    public static void ASaveKeepsWhereItStands()
    {
        var (sim, vehicles, plane, _) = New(new VehicleTests.TestWorld { AllRunway = true });
        sim.Enqueue(new DriveCommand(One, Throttle: 1));
        Run(sim, 8);
        var (x, y) = (plane.X, plane.Y);
        var saved = vehicles.Save();
        vehicles.Load(saved);
        var loaded = vehicles.Vehicles.Single(v => v.Spec.Id == Id);
        Check.That(Math.Abs(loaded.X - x) < 0.1 && Math.Abs(loaded.Y - y) < 0.1, $"{loaded.X} {loaded.Y}");
    }

    [Test]
    public static void SamenSpelenOneFliesAndTheOthersRideAlongAlsoWhoJoinsLate()
    {
        var (sim, _, plane, _) = New(new VehicleTests.TestWorld { AllRunway = true });
        sim.Enqueue(new DriveCommand(One, Throttle: 0.2));
        Run(sim, 1);
        // joins while it is already rolling slowly and gets a seat beside the pilot
        sim.Join(Two, "twee");
        plane.Speed = 1;
        Board(sim, plane, Two);
        Check.Equal((PlayerId?)One, plane.Driver);
        Check.Equal(1, Array.IndexOf(plane.Occupants, Two));
        // the passenger has nothing to say about where it goes
        var heading = plane.Heading;
        sim.Enqueue(new DriveCommand(Two, Steer: 1, Throttle: 1));
        Run(sim, 1);
        Check.That(Math.Abs(plane.Heading - heading) < 1e-9, "the passenger steered");
        // nobody steps out in the air
        sim.Enqueue(new DriveCommand(One, Throttle: 1));
        Run(sim, 25);
        Check.That(!plane.OnGround, "not airborne");
        sim.Enqueue(new ExitVehicle(Two));
        sim.Step();
        Check.Equal(1, Array.IndexOf(plane.Occupants, Two));
    }
}
