using Gde.Core;
using Gde.Transit;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>Scheduled buses as vehicles of the world near players (ADR 0136).</summary>
public static class RealBusTests
{
    private sealed class Clock : IClock
    {
        public int Day => 1;
        public double Hour => 12;
        public double DaySeconds => 12 * 3600;
    }

    private sealed class Flat : IVehicleWorld
    {
        public int Obstacles(double x, double y, double radius, Span<Obstacle> found) => 0;
        public Surface SurfaceAt(double x, double y) => Surface.Road;
    }

    // a feed the test drives itself: one line, heading east
    private sealed class Feed : ILiveBuses
    {
        public readonly List<(int Run, double S, double Speed, bool Live)> Buses = [];
        public ServiceLine Line = null!;
        public bool Covers(int line) => true;
        public int Of(int line, Span<ServiceVehicle> into)
        {
            var n = 0;
            foreach (var (run, s, speed, live) in Buses)
            {
                var (at, heading) = Line.Route.At(s);
                into[n++] = new ServiceVehicle(run, 1, at, heading, speed == 0, 1, s, live);
            }
            return n;
        }
        public void Drive(double dt)
        {
            for (var i = 0; i < Buses.Count; i++) Buses[i] = Buses[i] with { S = Buses[i].S + Buses[i].Speed * dt };
        }
    }

    private sealed class Watch(Feed feed) : ISystem
    {
        public readonly List<IEvent> Events = [];
        public string Key => "test.watch";
        public void Tick(SimContext context) => feed.Drive(context.Delta);
        public void On(IEvent happened, SimContext context) => Events.Add(happened);
    }

    private sealed class World
    {
        public readonly Simulation Sim = new();
        public readonly ServiceLine Line = new("l10", "10", new Route([(0, 0), (3000, 0)]), [0, 500, 1000, 3000]);
        public readonly Feed Feed = new();
        public readonly BusSystem Buses;
        public readonly VehicleSystem Vehicles;
        public readonly RealBusSystem Real;
        public readonly LineShiftSystem Shifts;
        public readonly Watch Watch;
        public int Spawned;

        public World(double s = 100, double speed = 8.5)
        {
            Feed.Line = Line;
            Feed.Buses.Add((-1, s, speed, true));
            Buses = new BusSystem([Line], new Clock()) { Live = Feed };
            Vehicles = new VehicleSystem(VehicleTests.Catalog(), new Flat());
            Real = new RealBusSystem(Buses, Vehicles);
            Buses.Bodies = Real;
            Shifts = new LineShiftSystem(Buses, (at, h) => { Spawned++; return Vehicles.Spawn("streekbus", at.X, at.Y, h, lent: true).Id; },
                _ => true, (p, v) => Vehicles.Find(v)?.Driver == p, (_, _, _) => { });
            Watch = new Watch(Feed);
            Sim.Add(Vehicles);
            Sim.Add(Buses);
            Sim.Add(Real);
            Sim.Add(Shifts);
            Sim.Add(Watch);
        }

        public Player Join(int id, double x, double y)
        {
            var player = Sim.Join(new PlayerId(id), "p" + id);
            player.Position = new WorldPos(x, y);
            return player;
        }

        public void Run(double seconds)
        {
            for (var i = 0; i < seconds / Simulation.TickSeconds; i++) Sim.Step();
        }

        public Vehicle? Bus => Vehicles.Vehicles.FirstOrDefault(v => v.Spec.Id == "streekbus");
        public int Seen(double x = 500)
        {
            var into = new BusView[8];
            return Buses.Near(new WorldPos(x, 0), 100_000, into);
        }
    }

    [Test]
    public static void ABusIsAVehicleNearAPlayerAndOnlyLetGoFarFromEverybody()
    {
        var w = new World(s: 100, speed: 0);
        var player = w.Join(1, 100, 600);
        w.Run(1);
        Check.That(w.Bus is null, "far away it is only data");
        player.Position = new WorldPos(100, 100);
        w.Run(1);
        Check.That(w.Bus is not null, "near a player it is a vehicle");
        Check.Equal(1, w.Seen());
        var into = new BusView[8];
        w.Buses.Near(new WorldPos(100, 0), 50, into);
        Check.Equal(w.Bus!.Id.Value, into[0].Vehicle);
        player.Position = new WorldPos(100, 190);
        w.Run(1);
        Check.That(w.Bus is not null, "between the two distances it stays");
        var second = w.Join(2, 100, 20);
        player.Position = new WorldPos(100, 900);
        w.Run(1);
        Check.That(w.Bus is not null, "another player keeps it");
        second.Position = new WorldPos(100, 900);
        w.Run(1);
        Check.That(w.Bus is null, "far from everybody");
        Check.Equal(1, w.Seen());
    }

    [Test]
    public static void ItDrivesWithItsRunWithoutJumpingAndOpensItsDoorsAtAStop()
    {
        var w = new World(s: 400);
        var player = w.Join(1, 450, 30);
        w.Run(0.5);
        var (x, doors, furthest) = (w.Bus!.X, false, 0.0);
        for (var i = 0; i < 1500; i++)
        {
            w.Sim.Step();
            player.Position = new WorldPos(w.Bus!.X, 30);
            var step = w.Bus.X - x;
            Check.That(step is >= -0.001 and < 1, $"jumped {step}");
            x = w.Bus.X;
            if (w.Bus.DoorsOpen && Math.Abs(x - 500) < 2) doors = true;
            furthest = Math.Max(furthest, x);
        }
        Check.That(doors, "halted at 500 with open doors");
        Check.That(furthest > 600, $"drove on: {furthest}");
        Check.That(w.Bus!.X > w.Feed.Buses[0].S - LiveSlack, "caught up with the run");
        Check.Equal(1, w.Vehicles.Vehicles.Count);
    }

    private const double LiveSlack = 60;

    [Test]
    public static void ItStopsForAPlayerOnTheRoadAndDropsTheLiveSign()
    {
        var w = new World(s: 100);
        var player = w.Join(1, 100, 40);
        w.Run(1);
        var into = new BusView[8];
        w.Buses.Near(new WorldPos(100, 0), 100, into);
        Check.That(into[0].Live, "on time: live");
        player.Position = new WorldPos(160, RealBusSystem.Lane);
        w.Run(20);
        var nose = w.Bus!.X + w.Bus.Spec.Length / 2;
        Check.That(nose < 159.6 && nose > 150, $"stands before them: {nose}");
        Check.That(w.Bus.Rolling < 0.01, "stands");
        w.Buses.Near(new WorldPos(160, 0), 100, into);
        Check.That(!into[0].Live, "held up: no longer live");
        player.Position = new WorldPos(160, 30);
        var x = w.Bus.X;
        w.Run(3);
        Check.That(w.Bus.X > x + 2, "drives on");
    }

    [Test]
    public static void WalkersAndOtherThingsAreWaitedFor()
    {
        var w = new World(s: 100);
        w.Real.Around = (_, list) => list.Add(new Hindrance(150, RealBusSystem.Lane, 0.4));
        w.Join(1, 100, 40);
        w.Run(20);
        Check.That(w.Bus!.X + w.Bus.Spec.Length / 2 < 149.6, $"{w.Bus.X}");
    }

    [Test]
    public static void ACarRunningIntoItShovesItAndItDrivesOn()
    {
        var w = new World(s: 100, speed: 0);
        var player = w.Join(1, 100, 30);
        w.Run(1);
        var car = w.Vehicles.Spawn("mug", 100, 14, -Math.PI / 2);
        player.Position = car.Position;
        w.Sim.Enqueue(new EnterVehicle(player.Id, car.Id));
        w.Sim.Enqueue(new DriveCommand(player.Id, Throttle: 1));
        var y = w.Bus!.Y;
        var closest = double.MaxValue;
        var moved = 0.0;
        for (var i = 0; i < 90; i++)
        {
            w.Sim.Step();
            closest = Math.Min(closest, car.Y - w.Bus.Y);
            moved = Math.Max(moved, Math.Abs(w.Bus.Y - y));
        }
        Check.That(closest > 1, $"the car went through the bus: {closest}");
        Check.That(moved > 0.05, "the bus felt it");
        w.Sim.Enqueue(new ExitVehicle(player.Id));
        w.Vehicles.Remove(car.Id);
        player.Position = new WorldPos(100, 30);
        w.Feed.Buses[0] = (-1, 100, 8.5, true);
        var x = w.Bus.X;
        w.Run(12);
        Check.That(w.Bus!.X > x + 20, "back on its way");
    }

    [Test]
    public static void TakingTheWheelIsTheftAndTheRunBecomesTheirs()
    {
        var w = new World(s: 500, speed: 0);
        var player = w.Join(1, 500, 30);
        var guest = w.Join(2, 500, 40);
        w.Run(1);
        var bus = w.Bus!;
        player.Position = bus.SeatPosition(0);
        w.Sim.Enqueue(new EnterVehicle(player.Id, bus.Id, 0));
        w.Run(0.2);
        Check.That(bus.Driver == player.Id && !bus.Passing, "behind the wheel");
        Check.That(w.Watch.Events.OfType<CrimeCommitted>().Any(c => c.Kind == CrimeKind.Theft), "theft, as for any car");
        Check.That(w.Watch.Events.OfType<LineShiftStarted>().Single().Vehicle == bus.Id, "the run goes on in this bus");
        Check.That(w.Shifts.Status(player.Id) is { Stop.X: > 500 }, "next stop ahead");
        Check.Equal(0, w.Seen());
        // the feed renumbers it, and later live is switched off: still not there a second time
        w.Feed.Buses[0] = (-7, 520, 8.5, true);
        w.Run(1);
        Check.Equal(0, w.Seen());
        w.Feed.Buses[0] = (3, 540, 8.5, false);
        w.Run(1);
        Check.Equal(0, w.Seen());
        Check.Equal(1, w.Vehicles.Vehicles.Count);
        w.Sim.Leave(guest.Id);
        w.Sim.Enqueue(new StopLineShift(player.Id));
        w.Run(0.2);
        Check.That(w.Vehicles.Find(bus.Id) is not null, "the stolen bus stays");
    }

    [Test]
    public static void TakingOverTheRunAtTheDoorUsesTheBusThatStandsThere()
    {
        var w = new World(s: 500, speed: 0);
        var player = w.Join(1, 506, 2);
        w.Run(1);
        var bus = w.Bus!;
        var into = new BusView[8];
        w.Buses.Near(player.Position, 20, into);
        w.Sim.Enqueue(new StartLineShift(player.Id, into[0].Id));
        w.Run(0.5);
        Check.Equal(0, w.Spawned);
        Check.Equal(1, w.Vehicles.Vehicles.Count);
        Check.That(!bus.Foreign && !bus.Passing, "lent to the driver");
        Check.Equal(0, w.Seen());
    }

    [Test]
    public static void ARenumberedRunIsTheSameBus()
    {
        var w = new World(s: 100, speed: 0);
        w.Join(1, 100, 30);
        w.Run(1);
        var id = w.Bus!.Id;
        w.Feed.Buses[0] = (4, 130, 0, false);
        w.Run(1);
        Check.Equal(1, w.Vehicles.Vehicles.Count);
        Check.Equal(id, w.Bus!.Id);
        Check.Equal(1, w.Seen());
        var into = new BusView[8];
        w.Buses.Near(new WorldPos(100, 0), 100, into);
        Check.That(into[0].Id.Run == 4 && !into[0].Live, "timetable: no live sign");
    }

    [Test]
    public static void ANewHostAndAGuestSeeTheSameBus()
    {
        var w = new World(s: 100, speed: 0);
        w.Join(1, 100, 30);
        w.Run(1);
        var (x, y) = (w.Bus!.X, w.Bus.Y);

        var other = new World(s: 100, speed: 0);
        other.Join(2, 100, 30);
        other.Real.Load(w.Real.Save()!);
        Check.That(Math.Abs(other.Bus!.X - x) < 0.5 && Math.Abs(other.Bus.Y - y) < 0.5, "same spot after a host change");
        other.Run(1);
        Check.Equal(1, other.Vehicles.Vehicles.Count);

        var guest = new World(s: 100, speed: 0);
        guest.Real.Mirror(w.Real.States());
        var into = new BusView[8];
        Check.Equal(1, guest.Buses.Near(new WorldPos(100, 0), 500, into));
        Check.That(into[0].Vehicle == w.Bus.Id.Value && into[0].Live, "the vehicle and the live sign of the host");
        Check.That(Math.Abs(into[0].Position.Y) < 0.01, "in the frame of the timetable bus");
    }

    [Test]
    public static void LoadingASaveKeepsTheNumberOfTheBus()
    {
        var w = new World(s: 100, speed: 0);
        w.Join(1, 100, 30);
        w.Run(1);
        var id = w.Bus!.Id;
        var (vehicles, buses) = (w.Vehicles.Save().ToJsonString(), w.Real.Save()!.ToJsonString());
        w.Vehicles.Load(System.Text.Json.Nodes.JsonNode.Parse(vehicles)!);
        w.Real.Load(System.Text.Json.Nodes.JsonNode.Parse(buses)!);
        Check.Equal(id, w.Bus!.Id);
        Check.Equal(vehicles, w.Vehicles.Save().ToJsonString());
        Check.Equal(buses, w.Real.Save()!.ToJsonString());
    }

    [Test]
    public static void ItNeverAppearsOnTopOfACarAndStopsShortOfIt()
    {
        var w = new World(s: 300);
        var player = w.Join(1, 300, RealBusSystem.Lane);
        var car = w.Vehicles.Spawn("mug", 300, RealBusSystem.Lane);
        player.Position = car.Position;
        w.Sim.Enqueue(new EnterVehicle(player.Id, car.Id));
        w.Run(15);
        var gap = car.X - car.Spec.Length / 2 - (w.Bus!.X + w.Bus.Spec.Length / 2);
        Check.That(gap > 0 && gap < 6, $"stands behind the car: {gap}");
        Check.That(Math.Abs(car.X - 300) < 0.1, "the car was not pushed");
    }

    [Test]
    public static void TheFeedSaysLiveOnlyWhileItIsFresh()
    {
        Check.That(LiveBuses.LiveAge <= 150_000 && LiveBuses.LiveMargin == RealBusSystem.LiveNear, "one margin for all");
    }
}
