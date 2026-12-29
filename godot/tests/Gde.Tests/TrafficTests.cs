using System.Diagnostics;
using Gde.Core;
using Gde.Traffic;
using Gde.World;

namespace Gde.Tests;

public static class TrafficTests
{
    private const double Block = 100, Segment = 10;

    /// <summary>A square grid of two-way streets, cut into short edges like the real NAV data.</summary>
    private static NavGraph Grid(int blocks = 6, double originX = 0, NavGraph? graph = null)
    {
        graph ??= new NavGraph();
        var steps = (int)(blocks * Block / Segment);
        for (var line = 0; line <= blocks; line++)
        for (var k = 0; k < steps; k++)
        {
            var (a, b, at) = (k * Segment, (k + 1) * Segment, line * Block);
            Road(graph, new(originX + a, at), new(originX + b, at));
            Road(graph, new(originX + at, a), new(originX + at, b));
        }
        return graph;
    }

    private static void Road(NavGraph graph, NavNode a, NavNode b, double speed = 8.5)
    {
        var length = Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y));
        graph.AddEdge(a, b, length, speed, Access.Car | Access.Bike);
        graph.AddEdge(b, a, length, speed, Access.Car | Access.Bike);
    }

    private static (Simulation Sim, TrafficSystem Traffic) Start(TrafficNetwork network, TrafficSettings? settings = null, ulong seed = 7)
    {
        var sim = new Simulation(seed);
        var traffic = new TrafficSystem(network, settings);
        sim.Add(traffic);
        return (sim, traffic);
    }

    private static void Put(Simulation sim, int player, double x, double y)
    {
        sim.Join(new PlayerId(player), "p" + player);
        sim.Enqueue(new MoveCommand(new PlayerId(player), new WorldPos(x, y), 0));
    }

    private static void Run(Simulation sim, double seconds)
    {
        for (var i = 0; i < seconds / Simulation.TickSeconds; i++) sim.Step();
    }

    private static int Near(TrafficSystem traffic, double x, double y, double radius, VehicleKind? kind = null)
    {
        var count = 0;
        foreach (var v in traffic.Vehicles)
            if ((kind is null || v.Kind == kind) && v.Position.DistanceTo(new WorldPos(x, y)) < radius) count++;
        return count;
    }

    private static int EdgeAt(TrafficNetwork network, double fromX, double fromY, double toX, double toY)
    {
        for (var e = 0; e < network.EdgeCount; e++)
        {
            var edge = network.Edge(e);
            var (a, b) = (network.Node(edge.From), network.Node(edge.To));
            if (Math.Abs(a.X - fromX) < 0.1 && Math.Abs(a.Y - fromY) < 0.1 && Math.Abs(b.X - toX) < 0.1 && Math.Abs(b.Y - toY) < 0.1) return e;
        }
        throw new InvalidOperationException($"no edge {fromX},{fromY} -> {toX},{toY}");
    }

    [Test]
    public static void ACarStaysBehindTheHorses()
    {
        var network = new TrafficNetwork(Grid());
        var (sim, traffic) = Start(network, new TrafficSettings { CarsPerPlayer = 0, BikesPerPlayer = 0 });
        // a bridleway along the lane of the car, and a fine afternoon
        var life = new Gde.Leisure.OutdoorLife(new Gde.Leisure.OutdoorData
        {
            Spots = [],
            Routes = [new Gde.Leisure.OutdoorRoute("test", "horse", [100, 100, 500, 100])],
        });
        var sky = new Gde.Leisure.Outing(3, 14, 0, 0.1, 24);
        var seconds = 0.0;
        traffic.Skies = (_, _) => sky;
        traffic.Herds = (life, () => seconds);
        var horses = new List<(double X, double Y)>();
        // a moment at which somebody is on the way out, a bit up the road
        for (; seconds < 2000 && !(horses.Count > 0 && horses.All(h => h.X is > 130 and < 160 && h.Y > 100)); seconds++)
        {
            horses.Clear();
            life.Horses(traffic.Skies, seconds, 150, 130, horses);
        }
        Check.That(seconds < 2000, "no horses on the way");
        Put(sim, 1, 150, 130);
        var id = traffic.Place(EdgeAt(network, 100, 100, 110, 100), 0, VehicleKind.Car, new DeterministicRandom(3));
        var rear = horses.Min(h => h.X);
        Run(sim, 8);
        Check.That(View(traffic, id).Position.X < rear, "drove through the horses");
    }

    [Test]
    public static void ACarOfTheTrafficKnocksOverWhatStandsInItsLane()
    {
        var network = new TrafficNetwork(Grid());
        var (sim, traffic) = Start(network, new TrafficSettings { CarsPerPlayer = 0, BikesPerPlayer = 0 });
        var breakables = new Gde.Breakables.BreakableSystem(
            new Gde.Vehicles.VehicleSystem(VehicleTests.Catalog(), new VehicleTests.TestWorld()), new Gde.Breakables.PropField()) { Traffic = traffic };
        sim.Add(breakables);
        Put(sim, 1, 100, 130);
        var id = traffic.Place(EdgeAt(network, 100, 100, 110, 100), 0, VehicleKind.Car, new DeterministicRandom(3));
        sim.Step();
        var car = View(traffic, id);
        var (x, y) = (car.Position.X + Math.Cos(car.Heading) * 4, car.Position.Y + Math.Sin(car.Heading) * 4);
        var bin = Gde.Breakables.Prop.From(InstanceKind.Bin, x, y, new Instance(0, 0, 0, 1, 0))!.Value;
        breakables.Field.Add(bin);
        Run(sim, 3);
        Check.That(breakables.Broken.ContainsKey(bin.Key), "drove through it");
    }

    private static VehicleView View(TrafficSystem traffic, long id)
    {
        foreach (var v in traffic.Vehicles)
            if (v.Id == id) return v;
        throw new InvalidOperationException($"vehicle {id} is gone");
    }

    [Test]
    public static void FillsRoundEveryPlayerAndCleansUp()
    {
        var graph = Grid();
        Grid(originX: 5000, graph: graph);
        // two separate towns: join them so both belong to the drivable network
        for (var x = 600.0; x < 5000; x += 100) Road(graph, new(x, 0), new(x + 100, 0), 25);
        var (sim, traffic) = Start(new TrafficNetwork(graph));
        Put(sim, 1, 300, 300);
        Run(sim, 5);
        Check.That(Near(traffic, 300, 300, 260, VehicleKind.Car) >= 20, "few cars round the first player");
        Check.Equal(0, Near(traffic, 5300, 300, 500), "traffic without a player");

        Put(sim, 2, 5300, 300); // joins later, far away
        Run(sim, 2);
        foreach (var x in new[] { 300.0, 5300.0 })
        {
            Check.That(Near(traffic, x, 300, 260, VehicleKind.Car) >= 20, $"few cars at {x}");
            Check.That(Near(traffic, x, 300, 260, VehicleKind.Bike) >= 8, $"few bikes at {x}");
        }

        sim.Leave(new PlayerId(1));
        Run(sim, 1);
        Check.Equal(0, Near(traffic, 300, 300, 1000), "traffic left behind");
        sim.Leave(new PlayerId(2));
        Run(sim, 1);
        Check.Equal(0, traffic.Vehicles.Length, "traffic without players");
    }

    [Test]
    public static void CeilingsAreSharedBetweenPlayers()
    {
        var (sim, traffic) = Start(new TrafficNetwork(Grid(12)), new TrafficSettings { MaxCars = 40, MaxBikes = 10 });
        Put(sim, 1, 150, 150);
        Put(sim, 2, 1050, 1050);
        Run(sim, 10);
        int cars = 0, bikes = 0;
        foreach (var v in traffic.Vehicles)
            if (v.Kind == VehicleKind.Car) cars++;
            else bikes++;
        Check.That(cars <= 40 && bikes <= 10, $"ceiling broken: {cars} cars, {bikes} bikes");
        Check.That(Near(traffic, 150, 150, 260, VehicleKind.Car) >= 10, "first player starved");
        Check.That(Near(traffic, 1050, 1050, 260, VehicleKind.Car) >= 10, "second player starved");
    }

    [Test]
    public static void SameSeedSameTraffic()
    {
        var network = new TrafficNetwork(Grid());
        VehicleView[] Play()
        {
            var (sim, traffic) = Start(network);
            Put(sim, 1, 300, 300);
            Run(sim, 30);
            return traffic.Vehicles.ToArray();
        }
        Check.That(Play().SequenceEqual(Play()), "not deterministic");
    }

    [Test]
    public static void GridKeepsMovingAndCarsDoNotDriveThroughEachOther()
    {
        var (sim, traffic) = Start(new TrafficNetwork(Grid()));
        Put(sim, 1, 350, 350); // inside a block, out of everyone's way
        int samples = 0, overlaps = 0, moving = 0;
        for (var i = 0; i < 180 * 30; i++)
        {
            sim.Step();
            if (i % 30 != 29) continue;
            var all = traffic.Vehicles;
            for (var a = 0; a < all.Length; a++)
            {
                if (all[a].Kind != VehicleKind.Car) continue;
                samples++;
                if (all[a].Speed > 1) moving++;
                for (var b = a + 1; b < all.Length; b++)
                    if (all[b].Kind == VehicleKind.Car && all[a].Position.DistanceTo(all[b].Position) < 1.5) overlaps++;
            }
        }
        Console.WriteLine($"  grid: {100.0 * moving / samples:F0}% of car samples moving, {overlaps} overlaps in {samples}");
        Check.That(moving > samples * 0.55, "traffic jams up");
        Check.That(overlaps < samples * 0.01, "cars drive through each other");
    }

    [Test]
    public static void StopsForAPlayerThenGoesRound()
    {
        var graph = new NavGraph();
        for (var x = 0.0; x < 400; x += Segment) Road(graph, new(x, 0), new(x + Segment, 0));
        var network = new TrafficNetwork(graph);
        var (sim, traffic) = Start(network, new TrafficSettings { CarsPerPlayer = 0, BikesPerPlayer = 0 });
        Put(sim, 1, 100, 1.5); // standing in the right-hand lane
        sim.Step();
        var car = traffic.Place(EdgeAt(network, 40, 0, 50, 0), 0, VehicleKind.Car, sim.Random);
        var stopped = false;
        for (var i = 0; i < 30 * 25 && View(traffic, car).Position.X < 130; i++)
        {
            sim.Step();
            var v = View(traffic, car);
            if (v.Speed < 0.1 && v.Position.X is > 85 and < 97) stopped = true;
            Check.That(v.Position.DistanceTo(new WorldPos(100, 1.5)) > 1.8, $"ran into the player at {v.Position}");
        }
        Check.That(stopped, "did not stop for the player");
        Check.That(View(traffic, car).Position.X >= 130, "never went round");
    }

    [Test]
    public static void SomebodyStandingInAStreetDoesNotPileUpTraffic()
    {
        var (sim, traffic) = Start(new TrafficNetwork(Grid()));
        Put(sim, 1, 300, 330);
        Run(sim, 180);
        int cars = 0, moving = 0;
        foreach (var v in traffic.Vehicles)
        {
            if (v.Kind != VehicleKind.Car) continue;
            cars++;
            if (v.Speed > 1) moving++;
        }
        Check.That(cars > 15 && moving > cars / 2, $"stuck round the player: {moving} of {cars} moving");
    }

    [Test]
    public static void RightBeforeLeft()
    {
        var graph = new NavGraph();
        for (var k = -100.0; k < 100; k += Segment)
        {
            Road(graph, new(k, 0), new(k + Segment, 0));
            Road(graph, new(0, k), new(0, k + Segment));
        }
        var network = new TrafficNetwork(graph);
        var (sim, traffic) = Start(network, new TrafficSettings { CarsPerPlayer = 0, BikesPerPlayer = 0 });
        Put(sim, 1, 60, 60);
        sim.Step();
        // east-bound and north-bound (y points south): the north-bound car comes from the east-bound car's right
        var east = traffic.Place(EdgeAt(network, -40, 0, -30, 0), 0, VehicleKind.Car, sim.Random);
        var north = traffic.Place(EdgeAt(network, 0, 40, 0, 30), 0, VehicleKind.Car, sim.Random);
        double eastAt = 0, northAt = 0;
        for (var i = 1; i < 30 * 30 && (eastAt == 0 || northAt == 0); i++)
        {
            sim.Step();
            var (a, b) = (View(traffic, east).Position, View(traffic, north).Position);
            Check.That(a.DistanceTo(b) > 2, "collision on the junction");
            if (eastAt == 0 && a.DistanceTo(new WorldPos(0, 0)) < 3) eastAt = i;
            if (northAt == 0 && b.DistanceTo(new WorldPos(0, 0)) < 3) northAt = i;
        }
        Check.That(northAt > 0 && eastAt > northAt, $"right of way ignored: east {eastAt}, north {northAt}");
    }

    [Test]
    public static void WalkersWaitForRedCars()
    {
        var (network, _) = SignalCross();
        var signals = network.Signals;
        // just before the stop line of the approach from the east (driving west), stepping onto the road from the side
        var held = 0;
        var free = 0;
        for (var t = 0.0; t < 60; t += 0.5)
        {
            var wait = signals.WalkerWaits(7, 5, 7, 3, t);
            if (wait) held++;
            else free++;
            var approach = Enumerable.Range(0, network.EdgeCount).First(e => signals.ControllerOf(e) >= 0
                && network.Node(network.Edge(e).To) is { X: 0, Y: 0 } && network.Node(network.Edge(e).From).X > 1);
            var red = signals.Colour(approach, t) == SignalColour.Red && signals.Colour(approach, t, VehicleKind.Car, true) == SignalColour.Red;
            Check.That(wait != red, $"walker and cars at {t}: wait {wait}, red {red}");
        }
        Check.That(held > 0 && free > 0, "never changes");
        Check.That(!signals.WalkerWaits(7, 1, 7, -1, 0), "already on the road");
    }

    private static (TrafficNetwork Network, TrafficMap Map) SignalCross()
    {
        var graph = new NavGraph();
        var map = new TrafficMap();
        var road = 0;
        foreach (var (dx, dy) in new[] { (1, 0), (-1, 0), (0, 1), (0, -1) })
        {
            road++;
            for (var k = 0.0; k < 150; k += Segment)
            {
                var (a, b) = (new NavNode(dx * k, dy * k), new NavNode(dx * (k + Segment), dy * (k + Segment)));
                Road(graph, a, b);
                map.AddSegment(a, b, road, 2);
            }
            map.AddArm(new NavNode(0, 0), road, ArmRule.Signal, 6);
        }
        return (new TrafficNetwork(graph, map), map);
    }

    [Test]
    public static void SignalsNeverGiveCrossingStreamsGreen()
    {
        var (network, _) = SignalCross();
        var signals = network.Signals;
        Check.Equal(1, signals.Controllers.Count);
        Check.Equal(2, signals.Controllers[0].Axes);
        var seen = 0;
        for (var t = 0.0; t < 100; t += 0.1)
        {
            var open = signals.Approaches(0).Where(e => signals.Colour(e, t) != SignalColour.Red).ToList();
            var horizontal = open.Count(e => Math.Abs(network.Node(network.Edge(e).From).Y) < 0.1);
            Check.That(horizontal == 0 || horizontal == open.Count, $"crossing streams open at {t}");
            if (open.Count > 0) seen |= horizontal > 0 ? 1 : 2;
        }
        Check.Equal(3, seen, "an axis never gets green");
    }

    [Test]
    public static void WaitsAtTheRedLight()
    {
        var (network, _) = SignalCross();
        var (sim, traffic) = Start(network, new TrafficSettings { CarsPerPlayer = 0, BikesPerPlayer = 0 });
        Put(sim, 1, 60, 60);
        sim.Step();
        var edge = EdgeAt(network, -80, 0, -70, 0);
        var line = EdgeAt(network, -10, 0, 0, 0);
        // start while the axis is red, long enough to reach the line
        while (network.Signals.Colour(line, sim.TickCount * Simulation.TickSeconds) != SignalColour.Red
               || network.Signals.Colour(line, sim.TickCount * Simulation.TickSeconds + 10) != SignalColour.Red) sim.Step();
        var car = traffic.Place(edge, 0, VehicleKind.Car, sim.Random);
        var waited = false;
        for (var i = 0; i < 30 * 60 && View(traffic, car).Position.DistanceTo(new WorldPos(0, 0)) > 6; i++)
        {
            sim.Step();
            var v = View(traffic, car);
            var colour = network.Signals.Colour(line, sim.TickCount * Simulation.TickSeconds);
            if (colour == SignalColour.Red && v.Speed < 0.1) waited = true;
            if (!waited) Check.That(v.Position.X < -6, $"ran the red light at {v.Position.X:F1}");
        }
        Check.That(waited, "never waited");
        Check.That(View(traffic, car).Position.DistanceTo(new WorldPos(0, 0)) <= 6, "never crossed on green");
    }

    [Test]
    public static void DrivesRoundAClosedRoad()
    {
        var network = new TrafficNetwork(Grid(3));
        var (sim, traffic) = Start(network, new TrafficSettings { CarsPerPlayer = 0, BikesPerPlayer = 0 });
        Put(sim, 1, 150, 150);
        sim.Step();
        var cars = new List<long>();
        for (var x = 0; x < 8; x++) cars.Add(traffic.Place(EdgeAt(network, 10 + x * 10, 100, 20 + x * 10, 100), 5, VehicleKind.Car, sim.Random));
        var closed = new WorldPos(150, 100);
        sim.Publish(new RoadClosureChanged(closed, 20, true));
        for (var i = 0; i < 30 * 60; i++)
        {
            sim.Step();
            if (i < 2) continue;
            foreach (var id in cars)
                Check.That(View(traffic, id).Position.DistanceTo(closed) > 17, "drove into the closed road");
        }
    }

    [Test]
    public static void SaveAndLoadKeepClosuresAndDensity()
    {
        var network = new TrafficNetwork(Grid());
        var (sim, _) = Start(network);
        Put(sim, 1, 300, 300);
        sim.Publish(new RoadClosureChanged(new WorldPos(300, 300), 50, true));
        sim.Publish(new TrafficDensityChanged(0, 1));
        Run(sim, 1);
        var (loaded, traffic) = Start(network);
        loaded.Load(sim.Save());
        Put(loaded, 1, 300, 300);
        Run(loaded, 5);
        int cars = 0;
        foreach (var v in traffic.Vehicles)
        {
            if (v.Kind == VehicleKind.Car) cars++;
            Check.That(v.Position.DistanceTo(new WorldPos(300, 300)) > 45, "closure forgotten");
        }
        Check.Equal(0, cars, "density forgotten");
    }

    [Test]
    public static void TickDoesNotAllocate()
    {
        var (sim, _) = Start(new TrafficNetwork(Grid(12)));
        Put(sim, 1, 300, 300);
        Put(sim, 2, 900, 900);
        Run(sim, 20);
        Check.Equal(0L, Check.Allocated(() => Run(sim, 10)), "bytes per 300 ticks");
    }

    [Test]
    public static void RealCity()
    {
        var world = Check.World();
        var clock = Stopwatch.StartNew();
        var graph = NavGraph.Load(world);
        var map = TrafficMap.Load(world);
        var network = new TrafficNetwork(graph, map);
        Console.WriteLine($"  city: load and prepare {clock.Elapsed.TotalSeconds:F1} s, {network.EdgeCount} edges, {network.Signals.Controllers.Count} signal controllers");
        Check.That(network.Signals.Controllers.Count > 20, "no signals in the city");

        // four places far apart with plenty of road
        var spots = new List<(double X, double Y)>();
        var cells = from i in Enumerable.Range(-110, 620) from j in Enumerable.Range(-180, 390)
                    let c = network.CellAt(i, j) where c is not null
                    // well inside what is loaded: at the rim the roads stop and there is no room for the traffic of a player
                    where Math.Sqrt((double)i * i + (double)j * j) * TrafficNetwork.CellSize < WorldIndex.CoreM - 1500
                    orderby c.CarMetres descending, i, j
                    select (X: (i + 0.5) * TrafficNetwork.CellSize, Y: (j + 0.5) * TrafficNetwork.CellSize);
        foreach (var cell in cells)
        {
            if (spots.All(s => Math.Abs(s.X - cell.X) + Math.Abs(s.Y - cell.Y) > 1200)) spots.Add(cell);
            if (spots.Count == 4) break;
        }

        var (sim, traffic) = Start(network, new TrafficSettings { CarsPerPlayer = 35, BikesPerPlayer = 15, MaxCars = 140, MaxBikes = 60 });
        for (var p = 0; p < spots.Count; p++) Put(sim, p + 1, spots[p].X, spots[p].Y);
        Run(sim, 30);
        var times = new double[30 * 90];
        int moving = 0, samples = 0, overlaps = 0;
        for (var i = 0; i < times.Length; i++)
        {
            var start = Stopwatch.GetTimestamp();
            sim.Step();
            times[i] = Stopwatch.GetElapsedTime(start).TotalMilliseconds;
            if (i % 60 != 0) continue;
            var all = traffic.Vehicles;
            for (var a = 0; a < all.Length; a++)
            {
                samples++;
                if (all[a].Speed > 0.5) moving++;
                Check.That(double.IsFinite(all[a].Position.X) && double.IsFinite(all[a].Speed), "not a number");
                for (var b = a + 1; b < all.Length; b++)
                    if (all[a].Kind == VehicleKind.Car && all[b].Kind == VehicleKind.Car && all[a].Position.DistanceTo(all[b].Position) < 1.5) overlaps++;
            }
        }
        Array.Sort(times);
        Console.WriteLine($"  city: {traffic.Vehicles.Length} vehicles, tick mean {times.Average():F3} ms, p99 {times[times.Length * 99 / 100]:F3} ms, max {times[^1]:F3} ms; " +
                          $"{100.0 * moving / samples:F0}% moving, {overlaps} car overlaps in {samples} samples");
        Check.That(traffic.Vehicles.Length >= 180, "fewer vehicles than asked");
        foreach (var (x, y) in spots) Check.That(Near(traffic, x, y, 260) >= 25, $"empty round a player at {x},{y}");
        Check.That(moving > samples * 0.5, "the city jams up");
    }

    private sealed class Open : Gde.Vehicles.IVehicleWorld
    {
        public int Obstacles(double x, double y, double radius, Span<Gde.Vehicles.Obstacle> found) => 0;
        public Gde.Vehicles.Surface SurfaceAt(double x, double y) => Gde.Vehicles.Surface.Road;
    }

    private sealed class Crimes : ISystem
    {
        public readonly List<CrimeKind> Seen = [];
        public readonly List<Gde.Police.Offence> Reports = [];
        public readonly List<Gde.Combat.CyclistDown> Falls = [];
        public string Key => "test.crimes";
        public void Tick(SimContext context) { }
        public void On(IEvent happened, SimContext context)
        {
            if (happened is CrimeCommitted crime) Seen.Add(crime.Kind);
            if (happened is Gde.Police.PoliceOffence offence) Reports.Add(offence.Kind);
            if (happened is Gde.Combat.CyclistDown down) Falls.Add(down);
        }
    }

    [Test]
    public static void ACyclistFallsWhenDrivenIntoOrStruckAndNotBefore()
    {
        var network = new TrafficNetwork(Grid(), new TrafficMap());
        var (sim, traffic) = Start(network, new TrafficSettings { CarsPerPlayer = 0, BikesPerPlayer = 0 });
        var vehicles = new Gde.Vehicles.VehicleSystem(VehicleTests.Catalog(), new Open());
        var crimes = new Crimes();
        sim.Add(vehicles);
        sim.Add(new Gde.Combat.CyclistSystem(traffic, vehicles));
        sim.Add(crimes);
        var one = new PlayerId(1);
        Put(sim, 1, 0, 0);
        sim.Step();
        var bike = traffic.Place(EdgeAt(network, 40, 0, 50, 0), 5, VehicleKind.Bike, sim.Random);
        Run(sim, 0.5);
        Check.Equal(0, crimes.Falls.Count);

        // struck with a fist from just behind
        var at = View(traffic, bike).Position;
        sim.Enqueue(new MoveCommand(one, new WorldPos(at.X - 1, at.Y), 0));
        sim.Publish(new Gde.Combat.MeleeSwung(one, "fists", Math.Atan2(0, 1)));
        Run(sim, 0.2);
        Check.That(crimes.Falls is [{ Melee: true }] && crimes.Reports is [Gde.Police.Offence.PedHit] && Near(traffic, at.X, at.Y, 30) == 0, "punched off");

        // run into with a car
        var second = traffic.Place(EdgeAt(network, 40, 0, 50, 0), 5, VehicleKind.Bike, sim.Random);
        var there = View(traffic, second).Position;
        var car = vehicles.Spawn("mug", there.X - 15, there.Y, 0);
        sim.Enqueue(new MoveCommand(one, car.Position, 0));
        sim.Enqueue(new Gde.Vehicles.EnterVehicle(one, car.Id));
        sim.Enqueue(new Gde.Vehicles.DriveCommand(one, Throttle: 1));
        Run(sim, 6);
        Check.Equal(2, crimes.Falls.Count);
        var hit = crimes.Falls[1];
        var injury = Gde.Combat.CombatMath.Rider(hit.BikeSpeed, hit.Closing, hit.Melee, true);
        Check.That(!hit.Melee && injury.Blood > 0, $"run over at {hit.Closing}");
        var expected = injury.Tier == Gde.Combat.RiderTier.Dead ? Gde.Police.Offence.PedKill : Gde.Police.Offence.PedHit;
        Check.That(crimes.Reports.Count == 2 && crimes.Reports[1] == expected && crimes.Seen.Count == 0, "one report, not also a collision");
        Check.Equal(0.0, Gde.Combat.CombatMath.Rider(hit.BikeSpeed, hit.Closing, false, false).Blood);
    }

    [Test]
    public static void DrivenIntoCyclistsAreNoSolidTraffic()
    {
        var network = new TrafficNetwork(Grid(), new TrafficMap());
        var (sim, traffic) = Start(network, new TrafficSettings { CarsPerPlayer = 0, BikesPerPlayer = 0 });
        Put(sim, 1, 0, 0);
        sim.Step();
        traffic.Place(EdgeAt(network, 40, 0, 50, 0), 5, VehicleKind.Bike, sim.Random);
        var car = traffic.Place(EdgeAt(network, 40, 0, 50, 0), 20, VehicleKind.Car, sim.Random);
        sim.Step();
        var solids = new WorldPos[8];
        Check.Equal(1, Gde.Linked.GameSession.SolidTraffic(traffic.Vehicles, solids));
        Check.That(solids[0].DistanceTo(View(traffic, car).Position) < 0.01, "the car is the solid one");
    }

    private sealed class Purse : IWallet
    {
        public long Money;
        public long Balance(PlayerId player) => Money;
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) => Money += amount;
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context) => false;
    }

    [Test]
    public static void AnAngryDriverShovesGivesUpAndPaysWhenFloored()
    {
        var network = new TrafficNetwork(Grid(), new TrafficMap());
        var (sim, traffic) = Start(network, new TrafficSettings { CarsPerPlayer = 0, BikesPerPlayer = 0 });
        var vehicles = new Gde.Vehicles.VehicleSystem(VehicleTests.Catalog(), new Open());
        var purse = new Purse();
        var rage = new RoadRageSystem(traffic, vehicles, purse);
        var hurt = new List<double>();
        sim.Add(vehicles);
        sim.Add(rage);
        sim.Add(new Listen(e => { if (e is Gde.Combat.DamagePlayer d) hurt.Add(d.Amount); }));
        var one = new PlayerId(1);
        Put(sim, 1, 60, 3);
        sim.Step();
        var car = traffic.Place(EdgeAt(network, 40, 0, 50, 0), 5, VehicleKind.Car, sim.Random);
        sim.Add(new Listen(_ => { }, context => { if (rage.Rages.Count == 0 && context.Tick == 3) rage.Start(one, View(traffic, car), null, context); }, "test.start"));
        Run(sim, 8);
        Check.That(rage.Rages.Count == 1 && hurt.Count > 0, "gets out and shoves");
        Check.That(View(traffic, car).Speed == 0, "the car stands");
        var there = rage.Rages[0].Position;
        sim.Enqueue(new MoveCommand(one, new WorldPos(there.X - 1, there.Y), 0));
        for (var i = 0; i < 3; i++) sim.Publish(new Gde.Combat.MeleeSwung(one, "fists", 0));
        Run(sim, 8);
        Check.That(purse.Money is >= 20 and <= 40 && rage.Rages.Count == 0, $"paid {purse.Money}");
    }

    private sealed class Listen(Action<IEvent> on, Action<SimContext>? tick = null, string key = "test.listen") : ISystem
    {
        public string Key => key;
        public void Tick(SimContext context) => tick?.Invoke(context);
        public void On(IEvent happened, SimContext context) => on(happened);
    }
}
