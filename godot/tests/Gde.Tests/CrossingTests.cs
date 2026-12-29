using Gde.Core;
using Gde.Traffic;
using Gde.Transit;
using Gde.World;

namespace Gde.Tests;

public static class CrossingTests
{
    // a track that runs east, a road that crosses it northwards (angle 90 degrees)
    private static CrossingSite Site(params CrossingRoad[] roads) => new(0, 0, 0, roads);
    private static CrossingRoad Road(string category, double width, bool oneWay = false, string barrier = "") =>
        new(0, 0, Math.PI / 2, width, category, oneWay, -2, 2, barrier);

    private sealed class Level : ILevelCrossings
    {
        public bool Shut = true;
        // the road runs east, the track takes x 98..102
        public IReadOnlyList<CrossingRoadArea> Roads { get; } = [new(0, 100, 0, 0, -2, 2, 6)];
        public bool Closed(int crossing) => Shut;
    }

    [Test]
    public static void TrafficWaitsAtAClosedCrossing()
    {
        var graph = new NavGraph();
        for (var x = 0.0; x < 300; x += 10)
        {
            graph.AddEdge(new(x, 0), new(x + 10, 0), 10, 8.5, Access.Car | Access.Bike);
            graph.AddEdge(new(x + 10, 0), new(x, 0), 10, 8.5, Access.Car | Access.Bike);
        }
        var network = new TrafficNetwork(graph);
        var sim = new Simulation(3);
        var level = new Level();
        var traffic = new TrafficSystem(network, new TrafficSettings { CarsPerPlayer = 0, BikesPerPlayer = 0 }) { Crossings = level };
        sim.Add(traffic);
        sim.Join(new PlayerId(1), "p1");
        sim.Enqueue(new MoveCommand(new PlayerId(1), new WorldPos(100, 80), 0));
        sim.Step();
        var edge = Enumerable.Range(0, network.EdgeCount).First(e => network.Node(network.Edge(e).From) is { X: 20 } && network.Node(network.Edge(e).To) is { X: 30 });
        var id = traffic.Place(edge, 0, VehicleKind.Car, sim.Random);
        VehicleView Car() => traffic.Vehicles.ToArray().First(v => v.Id == id);
        for (var i = 0; i < 30 * 30; i++) sim.Step();
        Check.That(Car().Speed < 0.1 && Car().Position.X is > 85 and < 95, $"not waiting at the line: {Car().Position} {Car().Speed}");
        level.Shut = false;
        for (var i = 0; i < 30 * 10; i++) sim.Step();
        Check.That(Car().Position.X > 110, $"did not drive on: {Car().Position}");
    }

    [Test]
    public static void OnlyAStepIntoAClosedCrossingIsHeld()
    {
        var level = new Level();
        Check.That(CrossingGate.Entering(level, 94, 4, 97, 4), "walks into the closed crossing");
        Check.That(!CrossingGate.Entering(level, 97, 4, 99, 4), "whoever is on it walks off");
        Check.That(!CrossingGate.Entering(level, 94, 20, 97, 20), "not on this road");
        level.Shut = false;
        Check.That(!CrossingGate.Entering(level, 94, 4, 97, 4), "open");
    }

    [Test]
    public static void PostsStandRightOfTheTrafficBeforeTheTrack()
    {
        var posts = CrossingLayout.Posts(Site(Road("minor", 4)));
        Check.Equal(2, posts.Count);
        // northbound traffic (+y) meets the track at From - 3.4, its right hand side is -x
        Check.That(Math.Abs(posts[0].Y + 5.4) < 1e-9 && Math.Abs(posts[0].X + 2.55) < 1e-9, $"{posts[0].X} {posts[0].Y}");
        Check.That(Math.Abs(posts[1].Y - 5.4) < 1e-9 && Math.Abs(posts[1].X - 2.55) < 1e-9, $"{posts[1].X} {posts[1].Y}");
        Check.That(posts.All(p => p is { Boom: true, Light: true }) && Math.Abs(posts[0].BoomLength - 2.3) < 1e-9, "half barrier");
        // the boom points back over the road
        Check.That(Math.Cos(posts[0].BoomAngle) > 0.99, $"{posts[0].BoomAngle}");
    }

    [Test]
    public static void WideAndMajorRoadsGetFarSidePostsAndFullBarriers()
    {
        Check.Equal(4, CrossingLayout.Posts(Site(Road("normal", 7))).Count(p => p.Motor || p.Light));
        Check.Equal(2, CrossingLayout.Posts(Site(Road("normal", 7))).Count(p => p.Boom));
        Check.Equal(4, CrossingLayout.Posts(Site(Road("major", 7))).Count(p => p.Boom));
        Check.Equal(1, CrossingLayout.Posts(Site(Road("major", 7, oneWay: true))).Count);
        Check.Equal(0, CrossingLayout.Posts(Site(Road("major", 7, barrier: "no"))).Count(p => p.Boom));
    }

    [Test]
    public static void OneRoadNamedThreeTimesGetsOneSetOfPosts()
    {
        // as at the Stationsstraat: two entries without length, one with, four metres further along the road
        var roads = CrossingLayout.Merged([
            new CrossingRoad(0, 0, Math.PI / 2 + 0.05, 10, "major", false),
            new CrossingRoad(0, 4, -Math.PI / 2, 10, "major", false, 0, 3.9),
            new CrossingRoad(-8, 0, Math.PI / 2, 2, "cycle", false, 0, 4),
            new CrossingRoad(12, 0, Math.PI / 2, 10, "major", false),
        ]);
        Check.Equal(3, roads.Count);
        var main = roads.Single(r => r.Category == "major" && r.X == 0);
        Check.That(Math.Abs(main.From) < 1e-9 && Math.Abs(main.To - 4) < 1e-9, $"span {main.From}..{main.To}");
        Check.Equal(2, CrossingLayout.Merged([Road("normal", 7, oneWay: true), Road("normal", 7, oneWay: true)]).Count);
    }
}
