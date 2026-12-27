using Gde.Traffic;
using Gde.World;

namespace Gde.Tests;

public static class TrafficLawTests
{
    private const Access All = Access.Foot | Access.Bike | Access.Car | Access.Bus;

    private static void Road(NavGraph graph, params (double X, double Y)[] points)
    {
        for (var i = 1; i < points.Length; i++)
        {
            var (a, b) = (new NavNode(points[i - 1].X, points[i - 1].Y), new NavNode(points[i].X, points[i].Y));
            var length = Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y));
            graph.AddEdge(a, b, length, 8, All);
            graph.AddEdge(b, a, length, 8, All);
        }
    }

    [Test]
    public static void ClosureShutsTheStretchForVehiclesOnly()
    {
        var graph = new NavGraph();
        Road(graph, (0, 0), (10, 2), (20, 0));
        Road(graph, (20, 0), (40, 0));
        Road(graph, (0, 0), (0, 20), (20, 20), (20, 0));
        var closures = new RoadClosures([new RoadClosure("x", 0.4, 0.3, 20, 0, [])]);
        Check.Equal(1, closures.Apply(graph));
        foreach (var edge in graph.Edges)
        {
            var (a, b) = (graph.Nodes[edge.From], graph.Nodes[edge.To]);
            var onStretch = a.Y is 0 or 2 && b.Y is 0 or 2 && a.X <= 20 && b.X <= 20;
            Check.Equal(onStretch ? Access.Foot : All, edge.Access, $"{a} {b}");
        }
    }

    [Test]
    public static void TheListHasAllClosedRoads()
    {
        var closures = RoadClosures.Load(Path.Combine(RulesSource.Godot, "data-src"));
        Check.Equal(74, closures.All.Count);
        Check.That(closures.All.Sum(c => c.Bars.Length) > 50, "barriers missing");
    }

    [Test]
    public static void ClosedRoadsOfTheWorldAreFound()
    {
        var graph = NavGraph.Load(Check.World());
        var closures = RoadClosures.Load(Path.Combine(RulesSource.Godot, "data-src"));
        var found = closures.Apply(graph);
        Check.That(found >= 70, $"only {found} of {closures.All.Count} closed roads found in the world");
    }
}
