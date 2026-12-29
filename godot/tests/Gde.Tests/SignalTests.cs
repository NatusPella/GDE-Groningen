using Gde.Traffic;
using Gde.World;

namespace Gde.Tests;

public static class SignalTests
{
    [Test]
    public static void APostOnThePavingMovesToTheNearestFreeSpotBesideItsTraffic()
    {
        // traffic drives to the north (-y) and looks at a face that looks south; the road runs from x = -3 to x = 3
        var post = new SignalPost(SignalPostKind.Car, 0, 0, 2, 0, 0, 1, true);
        var moved = SignalPlacement.OffRoad(post, (x, _) => Math.Abs(x) < 3);
        Check.That(moved.X >= 3 && moved.X < 4, $"x {moved.X}");
        Check.That(Math.Abs(moved.Y) < 0.001, $"y {moved.Y}");
        var free = SignalPlacement.OffRoad(moved, (x, _) => Math.Abs(x) < 3);
        Check.Equal(moved, free);
    }

    private const double Step = 0.25, Clearance = 1.2;

    private sealed record Stream(int Edge, int Controller, bool Left, double X, double Y, double Ux, double Uy, double Reach);

    private static List<Stream> Streams(TrafficNetwork network)
    {
        var signals = network.Signals;
        var streams = new List<Stream>();
        for (var c = 0; c < signals.Controllers.Count; c++)
            foreach (var e in signals.Approaches(c))
            {
                if (!network.Drivable(e, VehicleKind.Car)) continue;
                var edge = network.Edge(e);
                var (from, to) = (network.Node(edge.From), network.Node(edge.To));
                double dx = to.X - from.X, dy = to.Y - from.Y, length = Math.Max(1e-6, Math.Sqrt(dx * dx + dy * dy));
                (dx, dy) = (dx / length, dy / length);
                var back = network.StopDistance(e);
                for (var turn = 0; turn < (signals.HasLeftArrow(e) ? 2 : 1); turn++)
                    streams.Add(new(e, c, turn == 1, to.X - dx * back, to.Y - dy * back, dx, dy, back * 2));
            }
        return streams;
    }

    // do two streams of traffic cross one another? Parallel and opposite ones pass; a left turn crosses the other side
    private static bool Cross(Stream a, Stream b)
    {
        var dot = a.Ux * b.Ux + a.Uy * b.Uy;
        if (a.Controller == b.Controller)
        {
            if (dot > 0.8) return false;
            if (dot < -0.55) return a.Left != b.Left;
            return true;
        }
        // two controllers: only where the paths straight on really meet
        var turn = a.Ux * b.Uy - a.Uy * b.Ux;
        if (Math.Abs(turn) < 0.6) return false;
        double wx = b.X - a.X, wy = b.Y - a.Y;
        double along = (wx * b.Uy - wy * b.Ux) / turn, other = (wx * a.Uy - wy * a.Ux) / turn;
        return along > 0 && along < a.Reach && other > 0 && other < b.Reach;
    }

    /// <summary>Every pair of crossing streams over two minutes: never both moving, and a clearance in between.</summary>
    private static (int Pairs, List<string> Conflicts) Check_(TrafficNetwork network)
    {
        var signals = network.Signals;
        var streams = Streams(network);
        var cells = new Dictionary<(int, int), List<int>>();
        for (var i = 0; i < streams.Count; i++)
        {
            var key = ((int)Math.Floor(streams[i].X / 120), (int)Math.Floor(streams[i].Y / 120));
            (cells.TryGetValue(key, out var list) ? list : cells[key] = []).Add(i);
        }
        var samples = (int)(120 / Step);
        var moving = streams.Select(s => Enumerable.Range(0, samples).Select(k => signals.Colour(s.Edge, k * Step, VehicleKind.Car, s.Left) != SignalColour.Red).ToArray()).ToArray();
        var pairs = 0;
        var conflicts = new List<string>();
        var gap = (int)Math.Round(Clearance / Step);
        foreach (var ((x, y), list) in cells)
            foreach (var i in list)
                for (var dx = -1; dx <= 1; dx++)
                for (var dy = -1; dy <= 1; dy++)
                {
                    if (!cells.TryGetValue((x + dx, y + dy), out var near)) continue;
                    foreach (var j in near)
                    {
                        if (j <= i || !Cross(streams[i], streams[j])) continue;
                        pairs++;
                        for (var k = 0; k < samples; k++)
                        {
                            if (!moving[i][k]) continue;
                            var close = false;
                            for (var d = -gap; d <= gap && !close; d++) close = k + d >= 0 && k + d < samples && moving[j][k + d];
                            if (!close) continue;
                            conflicts.Add($"{streams[i].X:F0},{streams[i].Y:F0} and {streams[j].X:F0},{streams[j].Y:F0} (controllers {streams[i].Controller}/{streams[j].Controller})");
                            break;
                        }
                    }
                }
        return (pairs, conflicts);
    }

    private static void BikesAndWalkersHaveTheirOwnPhase(TrafficNetwork network)
    {
        var signals = network.Signals;
        for (var c = 0; c < signals.Controllers.Count; c++)
        {
            var walked = false;
            for (var t = 0.0; t < 120; t += Step)
            {
                if (signals.PedestrianColour(c, t) != SignalColour.Green) continue;
                walked = true;
                foreach (var e in signals.Approaches(c))
                    if (network.Drivable(e, VehicleKind.Car))
                        Check.That(signals.Colour(e, t) == SignalColour.Red && signals.Colour(e, t, VehicleKind.Car, true) == SignalColour.Red,
                            $"cars move while people cross at {signals.Controllers[c].X:F0},{signals.Controllers[c].Y:F0}");
            }
            Check.That(walked, $"no phase to cross at {signals.Controllers[c].X:F0},{signals.Controllers[c].Y:F0}");
        }
    }

    /// <summary>The traffic network of every tile of a built world, not only the middle of the city.</summary>
    public static TrafficNetwork Whole(string world)
    {
        var keys = WorldIndex.Open(world).Tiles.Values.Select(t => t.Key).ToList();
        return new TrafficNetwork(NavGraph.Load(world, keys), TrafficMap.Load(world, keys));
    }

    [Test]
    public static void CrossingStreetsNeverHaveGreenTogether()
    {
        var graph = new NavGraph();
        var map = new TrafficMap();
        var centre = new NavNode(0, 0);
        foreach (var (x, y, rank) in new[] { (60, 0, 3), (-60, 0, 3), (0, 60, 2), (0, -60, 2) })
        {
            var end = new NavNode(x, y);
            graph.AddEdge(end, centre, 60, 14, Access.Car | Access.Bike);
            graph.AddEdge(centre, end, 60, 14, Access.Car | Access.Bike);
            map.AddSegment(end, centre, rank, (byte)rank);
            map.AddArm(centre, rank, ArmRule.Signal, 8);
        }
        var network = new TrafficNetwork(graph, map);
        var (pairs, conflicts) = Check_(network);
        Check.That(pairs > 0, "no crossing streams");
        Check.That(conflicts.Count == 0, string.Join("; ", conflicts.Take(3)));
        BikesAndWalkersHaveTheirOwnPhase(network);
    }

    [Test]
    public static void NoJunctionOfTheBuiltWorldHasConflictingGreens()
    {
        var world = Check.World();
        var network = Whole(world);
        var (pairs, conflicts) = Check_(network);
        Console.WriteLine($"  {network.Signals.Controllers.Count} controllers, {pairs} crossing pairs of streams, {conflicts.Count} with a conflict");
        foreach (var line in conflicts.Take(8)) Console.WriteLine($"    {line}");
        Check.Equal(0, conflicts.Count, "pairs of crossing streams with green together");
        BikesAndWalkersHaveTheirOwnPhase(network);
    }
}
