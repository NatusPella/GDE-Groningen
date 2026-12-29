using System.Diagnostics;
using Gde.Core;
using Gde.Pedestrians;
using Gde.Police;
using Gde.Traffic;
using Gde.World;

namespace Gde.Tests;

public static class StreamingTests
{
    private static void Block(NavGraph graph, double x, double y, int size = 6, double step = 20)
    {
        for (var i = 0; i <= size; i++)
        for (var k = 0; k < size; k++)
        {
            Both(new(x + k * step, y + i * step), new(x + (k + 1) * step, y + i * step));
            Both(new(x + i * step, y + k * step), new(x + i * step, y + (k + 1) * step));
        }

        void Both(NavNode a, NavNode b)
        {
            graph.AddEdge(a, b, step, 8.5, Access.Car | Access.Bike | Access.Foot);
            graph.AddEdge(b, a, step, 8.5, Access.Car | Access.Bike | Access.Foot);
        }
    }

    [Test]
    public static void PartsFarApartAreBothDrivenWhenTheyLeadOut()
    {
        var graph = new NavGraph();
        Block(graph, 0, 0, 6);
        Block(graph, 5000, 0, 2);
        int Drivable(TrafficNetwork n) => Enumerable.Range(0, n.EdgeCount).Count(e => n.Drivable(e, VehicleKind.Car));
        var whole = new TrafficNetwork(graph);
        var area = new TrafficNetwork(graph, leadsOut: n => n.X is 0 or 5000);
        Check.That(Drivable(whole) < whole.EdgeCount, "without a way out only the largest part");
        Check.Equal(area.EdgeCount, Drivable(area), "both parts lead out");
    }

    [Test]
    public static void VehiclesAndWalkersKeepTheirRoadOnAnotherNetwork()
    {
        var both = new NavGraph();
        Block(both, 0, 0);
        Block(both, 3000, 0);
        // same roads, numbered differently, and the far block is gone
        var near = new NavGraph();
        Block(near, 20, 20, 5);
        Block(near, 0, 0);

        var sim = new Simulation(3);
        var traffic = new TrafficSystem(new TrafficNetwork(both, leadsOut: _ => true));
        var walkers = new PedestrianSystem(new WalkNetwork(both), new PedestrianEnvironment());
        sim.Add(traffic);
        sim.Add(walkers);
        sim.Join(new PlayerId(1), "a");
        sim.Join(new PlayerId(2), "b");
        sim.Enqueue(new MoveCommand(new PlayerId(1), new WorldPos(60, 60), 0));
        sim.Enqueue(new MoveCommand(new PlayerId(2), new WorldPos(3060, 60), 0));
        for (var i = 0; i < 90; i++) sim.Step();
        var before = traffic.Vehicles.ToArray().Where(v => v.Position.X < 1000).ToDictionary(v => v.Id, v => v.Position);
        Check.That(before.Count > 0 && traffic.Vehicles.Length > before.Count, "traffic in both blocks");
        var people = walkers.Count;

        var network = new TrafficNetwork(near, leadsOut: _ => true);
        traffic.Use(network);
        walkers.Use(new WalkNetwork(near));
        Check.Equal(before.Count, traffic.Vehicles.Length, "only the far block is gone");
        foreach (var v in traffic.Vehicles) Check.That(v.Position.DistanceTo(before[v.Id]) < 0.01, "a swap moves nobody");
        for (var i = 0; i < 90; i++) sim.Step();
        Check.That(walkers.Count > 0 && walkers.Count <= people, "walkers live on");
    }

    [Test]
    public static void SimplifiedRoadsKeepLengthAndOneWay()
    {
        var rows = new List<NavRow>();
        for (var i = 0; i < 100; i++)
        {
            // written from both sides of the chain, all one way towards the east
            var (a, b) = (new NavNode(i * 10, i % 2), new NavNode((i + 1) * 10, (i + 1) % 2));
            rows.Add(new NavRow(a, b, 10.05, 14, Access.Car, true, false, 1, 2, false));
        }
        rows.Reverse();
        var graph = ProvinceRouter.Simplify(rows, 6);
        Check.That(graph.Nodes.Count < 10, $"nodes left: {graph.Nodes.Count}");
        Check.That(Math.Abs(graph.Edges.Sum(e => e.Length) - 2 * 1005) < 0.01, "length is kept");
        foreach (var e in graph.Edges)
            Check.Equal(graph.Nodes[e.From].X > graph.Nodes[e.To].X, e.AgainstOneWay, "closed to the west");
    }

    [Test]
    public static void AWalkAcrossTheProvinceKeepsTilesAndMemoryBounded()
    {
        var index = WorldIndex.Open(Check.World());
        if (index.Tiles.Values.All(t => WorldIndex.InCore(t.I, t.J))) throw new Skip("no tiles beyond the start");
        var builds = new List<double>();
        var sim = new Simulation(11);
        var streamer = new WorldStreamer<Tuple<TrafficNetwork, WalkNetwork, RoadRouter>>(index, area =>
        {
            var watch = Stopwatch.StartNew();
            var graph = area.Graph();
            var map = new TrafficMap();
            foreach (var tile in area.Tiles) map.Add(tile);
            var built = Tuple.Create(new TrafficNetwork(graph, map, area.LeadsOut), new WalkNetwork(graph), new RoadRouter(graph));
            builds.Add(watch.Elapsed.TotalMilliseconds);
            return built;
        });

        // from the city centre to Delfzijl by car, a second player stays behind
        var (from, to) = (new Point(0, 0), new Point(23009, -13018));
        var load = Stopwatch.StartNew();
        var start = streamer.LoadNow([from]);
        var firstMs = load.Elapsed.TotalMilliseconds;
        var traffic = new TrafficSystem(start.Item1);
        var walkers = new PedestrianSystem(start.Item2, new PedestrianEnvironment());
        sim.Add(traffic);
        sim.Add(walkers);
        sim.Join(new PlayerId(1), "rijder");
        sim.Join(new PlayerId(2), "thuis");

        var baseline = GC.GetTotalMemory(true);
        var (length, speed) = (Router.Distance(from, to), 40.0);
        var ticks = (int)(length / speed / Simulation.TickSeconds);
        var (maxTiles, maxSwap, maxTick, swaps, peak) = (0, 0.0, 0.0, 0, 0L);
        var spots = new Point[2];
        var watchTick = new Stopwatch();
        for (var i = 0; i < ticks; i++)
        {
            var f = (double)i / ticks;
            var at = new Point(from.X + (to.X - from.X) * f, from.Y + (to.Y - from.Y) * f);
            (spots[0], spots[1]) = (at, from);
            sim.Enqueue(new MoveCommand(new PlayerId(1), new WorldPos(at.X, at.Y), 0));
            sim.Enqueue(new MoveCommand(new PlayerId(2), new WorldPos(from.X, from.Y), 0));
            watchTick.Restart();
            sim.Step();
            maxTick = Math.Max(maxTick, watchTick.Elapsed.TotalMilliseconds);
            // ticks run flat out here; in the game a build has a second
            streamer.Wait();
            watchTick.Restart();
            var next = streamer.Update(spots, sim.TickCount);
            if (next is { } n)
            {
                traffic.Use(n.Item1);
                walkers.Use(n.Item2);
                swaps++;
                maxSwap = Math.Max(maxSwap, watchTick.Elapsed.TotalMilliseconds);
            }
            maxTiles = Math.Max(maxTiles, streamer.LoadedTiles);
            if (i % 600 == 599) peak = Math.Max(peak, GC.GetTotalMemory(true) - baseline);
        }
        spots[0] = to;
        for (var i = 0; i < 4; i++)
        {
            streamer.Update(spots, sim.TickCount + i * 100);
            streamer.Wait();
        }
        Check.Equal(0L, Check.Allocated(() => streamer.Update(spots, sim.TickCount + 1000)), "a check without changes allocates nothing");
        var cars = 0;
        foreach (var v in traffic.Vehicles)
            if (v.Position.DistanceTo(new WorldPos(to.X, to.Y)) < 300) cars++;
        Console.WriteLine($"  first load {firstMs:0} ms, {builds.Count} builds (median {builds.Order().ElementAt(builds.Count / 2):0} ms, slowest {builds.Max():0} ms), {swaps} swaps (slowest on the game thread {maxSwap:0.0} ms), " +
            $"slowest tick {maxTick:0.0} ms, at most {maxTiles} tiles, at most {peak / 1e6:0} MB above the start, {cars} vehicles at the goal");
        Check.That(maxTiles <= 25, $"{maxTiles} tiles loaded");
        Check.That(peak < 250e6, $"{peak / 1e6:0} MB");
        Check.That(swaps > 10, "the world followed the car");
        Check.That(cars > 0, "traffic at the far end");
    }

    [Test]
    public static void RoutesReachTheCornersOfTheProvince()
    {
        var index = WorldIndex.Open(Check.World());
        if (index.Tiles.Values.All(t => WorldIndex.InCore(t.I, t.J))) throw new Skip("no tiles beyond the start");
        var before = GC.GetTotalMemory(true);
        var watch = Stopwatch.StartNew();
        var router = ProvinceRouter.Load(index);
        var loadMs = watch.Elapsed.TotalMilliseconds;
        Console.WriteLine($"  main roads: load {loadMs:0} ms, {router.MainRoads.Nodes.Count} nodes, {router.MainRoads.Edges.Count} edges, {(GC.GetTotalMemory(true) - before) / 1e6:0} MB");
        (string Name, double X, double Y)[] places =
        [
            ("Delfzijl", 23009, -13018), ("Ter Apel", 34069, 37758), ("Zoutkamp", -17791, -12815), ("Uithuizen", 6853, -21038),
            ("Bellingwolde", 40416, 10469), ("Leek", -12463, 6451), ("Stadskanaal", 27095, 24744),
        ];
        var centre = new Point(0, 0);
        // the first question per mode also finds the connected parts of the network
        foreach (var mode in new[] { TravelMode.Car, TravelMode.Bike, TravelMode.Bus })
        foreach (var place in places)
        {
            var goal = new Point(place.X, place.Y);
            foreach (var (a, b) in new[] { (centre, goal), (goal, centre) })
            {
                watch.Restart();
                var route = router.Find(a, b, mode);
                var ms = watch.Elapsed.TotalMilliseconds;
                Check.That(route is not null, $"no {mode} route {(a == centre ? "to" : "from")} {place.Name}");
                var straight = Router.Distance(a, b);
                var off = Router.Distance(route!.Points[^1], b);
                if (a == centre) Console.WriteLine($"  {mode} {place.Name}: {route.LengthM / 1000:0.0} km (straight {straight / 1000:0.0}), ends {off:0} m off, {ms:0} ms");
                Check.That(route.LengthM >= straight * 0.98 && route.LengthM < straight * 2.2, $"{mode} {place.Name}: {route.LengthM:0} m for {straight:0} m");
                Check.That(off < 500, $"{mode} {place.Name}: ends {off:0} m from the goal");
            }
        }
    }
}
