using Gde.World;

namespace Gde.Tests;

public static class RouteTests
{
    private const Access All = Access.Foot | Access.Bike | Access.Car;

    private static void Road(NavGraph g, (double X, double Y) a, (double X, double Y) b, bool oneWay = false, Access access = All, double kmh = 30)
    {
        var (p, q) = (new NavNode(a.X, a.Y), new NavNode(b.X, b.Y));
        var length = Router.Distance(new Point(a.X, a.Y), new Point(b.X, b.Y));
        g.AddEdge(p, q, length, kmh, access);
        g.AddEdge(q, p, length, kmh, access, oneWay);
    }

    /// <summary>A square of 100 m; the top side is one way from west to east.</summary>
    private static NavGraph Square()
    {
        var g = new NavGraph();
        Road(g, (0, 0), (100, 0), oneWay: true);
        Road(g, (100, 0), (100, 100));
        Road(g, (100, 100), (0, 100));
        Road(g, (0, 100), (0, 0));
        return g;
    }

    [Test]
    public static void DrivingRespectsOneWayWalkingDoesNot()
    {
        var router = new Router(Square());
        Point east = new(90, 0), west = new(10, 0);
        Check.Equal(80, (int)Math.Round(router.Find(west, east, TravelMode.Car)!.LengthM), "with the one way");
        Check.Equal(320, (int)Math.Round(router.Find(east, west, TravelMode.Car)!.LengthM), "around");
        Check.Equal(80, (int)Math.Round(router.Find(east, west, TravelMode.Foot)!.LengthM), "on foot");
    }

    [Test]
    public static void RouteRunsFromStartOverTheRoadToTheGoal()
    {
        var route = new Router(Square()).Find(new Point(50, -10), new Point(100, 50), TravelMode.Car)!;
        Check.Equal(new Point(50, -10), route.Points[0]);
        Check.Equal(new Point(50, 0), route.Points[1]);
        Check.Equal(new Point(100, 0), route.Points[2]);
        Check.Equal(new Point(100, 50), route.Points[^1]);
        Check.Equal(110, (int)Math.Round(route.LengthM));
    }

    [Test]
    public static void FasterRoadWins()
    {
        var g = new NavGraph();
        Road(g, (0, 0), (200, 0), kmh: 15);
        Road(g, (0, 0), (100, 50), kmh: 80);
        Road(g, (100, 50), (200, 0), kmh: 80);
        Check.That(new Router(g).Find(new Point(0, 0), new Point(200, 0), TravelMode.Car)!.Points.Contains(new Point(100, 50)), "car takes the fast road");
        Check.That(!new Router(g).Find(new Point(0, 0), new Point(200, 0), TravelMode.Foot)!.Points.Contains(new Point(100, 50)), "walking takes the short road");
    }

    [Test]
    public static void ACarGoesAroundAClosure()
    {
        var g = new NavGraph();
        Road(g, (0, 0), (200, 0), kmh: 15);
        Road(g, (0, 0), (100, 50), kmh: 80);
        Road(g, (100, 50), (200, 0), kmh: 80);
        var router = new Router(g) { Closure = (x, y) => y > 25 ? 600 : 0 };
        Check.That(!router.Find(new Point(0, 0), new Point(200, 0), TravelMode.Car)!.Points.Contains(new Point(100, 50)), "drives into the closure");
    }

    [Test]
    public static void GoalNextToAnIslandSnapsToTheReachableNetwork()
    {
        var g = Square();
        Road(g, (300, 40), (320, 40));
        var route = new Router(g).Find(new Point(0, 50), new Point(290, 40), TravelMode.Car);
        Check.That(route is not null && route.Points[^1].X <= 100, "ends on the square");
    }

    [Test]
    public static void StartNeverOnAOneWayStub()
    {
        var g = Square();
        Road(g, (50, 140), (50, 100), oneWay: true);
        var route = new Router(g).Find(new Point(50, 138), new Point(0, 50), TravelMode.Car);
        Check.That(route is not null, "leaves from the square");
        Check.That(new Router(g).Find(new Point(0, 50), new Point(50, 138), TravelMode.Car) is not null, "and can be reached from it");
    }

    [Test]
    public static void NothingNearbyGivesNoRoute() =>
        Check.That(new Router(Square()).Find(new Point(5000, 5000), new Point(0, 0), TravelMode.Car) is null, "too far from any road");

    [Test]
    public static void TrackerCountsDownReplansAndArrives()
    {
        var tracker = new RouteTracker(new Router(Square()));
        tracker.Head(new Point(100, 100));
        tracker.Update(new Point(0, 100), TravelMode.Foot, 0);
        Check.Equal(100, (int)Math.Round(tracker.RemainingM));
        tracker.Update(new Point(40, 100), TravelMode.Foot, 1);
        Check.Equal(60, (int)Math.Round(tracker.RemainingM));
        var before = tracker.Route;
        tracker.Update(new Point(40, 60), TravelMode.Foot, 1.5);
        Check.That(ReferenceEquals(before, tracker.Route), "not replanned within two seconds");
        tracker.Update(new Point(40, 60), TravelMode.Foot, 3);
        Check.That(!ReferenceEquals(before, tracker.Route), "replanned after straying");
        Check.That(tracker.Update(new Point(96, 100), TravelMode.Foot, 9), "arrived");
        Check.That(tracker.Target is null && tracker.Route is null, "cleared");
    }

    [Test]
    public static void RoutesInTheBuiltCity()
    {
        var graph = NavGraph.Load(Check.World());
        var router = new Router(graph);
        var random = new Gde.Core.DeterministicRandom(7);
        int asked = 40, found = 0;
        var clock = System.Diagnostics.Stopwatch.StartNew();
        for (var i = 0; i < asked; i++)
        {
            var (a, b) = (graph.Nodes[random.Below(graph.Nodes.Count)], graph.Nodes[random.Below(graph.Nodes.Count)]);
            if (router.Find(new Point(a.X, a.Y), new Point(b.X, b.Y), (TravelMode)(i % 3)) is { } route)
            {
                found++;
                Check.That(route.LengthM >= Router.Distance(route.Points[1], route.Points[^1]) * 0.99, "not shorter than the straight line");
            }
        }
        Console.WriteLine($"city: {graph.Nodes.Count} nodes, {found}/{asked} routes, {clock.Elapsed.TotalMilliseconds / asked:0.0} ms each");
        Check.That(found >= asked * 0.85, $"only {found} of {asked} routes found");
    }
}
