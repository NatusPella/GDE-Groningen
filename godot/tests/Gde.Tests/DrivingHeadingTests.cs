using Gde.Core;
using Gde.Linked.Map;
using Gde.Linked.VehicleModels;
using Gde.Traffic;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

/// <summary>Wheels, map arrows and the way traffic takes a corner.</summary>
public static class DrivingHeadingTests
{
    private static string Source(string relative)
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !Directory.Exists(Path.Combine(dir.FullName, "src", "Gde.Game"))) dir = dir.Parent;
        return File.ReadAllText(Path.Combine(dir!.FullName, "src", "Gde.Game", relative));
    }

    [Test]
    public static void FrontWheelsPointTheWayTheVehicleTurns()
    {
        // positive steer turns the simulation right (heading goes up); the shader's positive angle points left
        foreach (var family in Enum.GetValues<VehicleFamily>())
        {
            Check.That(WheelAngle.FromSteer(1, 5, family) < 0, $"{family}: steering right turns the wheels left");
            Check.That(WheelAngle.FromSteer(-1, 5, family) > 0, $"{family}: steering left turns the wheels right");
        }
        Check.That(WheelAngle.FromPath(0.1, 1, 4) < 0, "a vehicle that turns right shows its wheels to the right");
        Check.That(WheelAngle.FromPath(-0.1, -1, 4) < 0, "backing with the nose going left has the wheels right");
        Check.Equal(0f, WheelAngle.FromPath(0.1, 0, 4), "standing still");
        // the fleet is the one place all vehicles pass: it may not hand the raw steering to the shader
        Check.That(Source("VehicleModels/VehicleFleet.cs").Contains("WheelAngle.FromSteer"), "the fleet converts the steering");
    }

    [Test]
    public static void MapArrowPointsWhereTheVehicleGoes()
    {
        foreach (var heading in new[] { 0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.4 })
        {
            // on the map x is right and y is down, so driving along (cos, sin) goes that way on screen
            var angle = MapHeading.Screen(heading, 0);
            Check.That(Math.Abs(Math.Cos(angle) - Math.Cos(heading)) < 1e-5 && Math.Abs(Math.Sin(angle) - Math.Sin(heading)) < 1e-5, $"arrow at {heading}");
            // a model angle counts from positive y
            var model = Math.PI / 2 - heading;
            Check.That(Math.Abs(Math.IEEERemainder(MapHeading.OfModel(model) - heading, Math.Tau)) < 1e-9, "model angle");
        }
        // a map that turns with the camera shows the camera's direction upwards
        var camera = 0.7;
        var up = MapHeading.Screen(MapHeading.OfModel(camera), (float)(camera - Math.PI));
        Check.That(Math.Abs(Math.IEEERemainder(up + Math.PI / 2, Math.Tau)) < 1e-5, "ahead is up");
        Check.That(Source("Map/MapPainter.cs").Contains("MapHeading.Screen"), "the arrow is drawn with this");
    }

    private static void Road(NavGraph graph, NavNode a, NavNode b)
    {
        var length = Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y));
        graph.AddEdge(a, b, length, 14, Access.Car | Access.Bike);
        graph.AddEdge(b, a, length, 14, Access.Car | Access.Bike);
    }

    // a square of streets with sides of 120 m, cut in pieces of the given length
    private static TrafficNetwork Ring(double piece)
    {
        var graph = new NavGraph();
        for (var k = 0.0; k < 120; k += piece)
        {
            var next = k + piece;
            Road(graph, new(k, 0), new(next, 0));
            Road(graph, new(120, k), new(120, next));
            Road(graph, new(120 - k, 120), new(120 - next, 120));
            Road(graph, new(0, 120 - k), new(0, 120 - next));
        }
        return new TrafficNetwork(graph);
    }

    [Test]
    public static void TrafficDrivesRoundCornersInACurve()
    {
        foreach (var kind in new[] { VehicleKind.Car, VehicleKind.Bike })
        foreach (var piece in new[] { 2.0, 10, 40 })
        {
            var network = Ring(piece);
            var sim = new Gde.Core.Simulation(3);
            var traffic = new TrafficSystem(network, new TrafficSettings { CarsPerPlayer = 0, BikesPerPlayer = 0 });
            sim.Add(traffic);
            sim.Join(new PlayerId(1), "a");
            sim.Enqueue(new MoveCommand(new PlayerId(1), new WorldPos(60, 60), 0));
            sim.Step();
            var edge = Enumerable.Range(0, network.EdgeCount).First(e => network.Edge(e) is var x
                && network.Node(x.From) is var a && network.Node(x.To) is var b && a.Y == 0 && b.Y == 0 && a.X < b.X && a.X >= 40);
            var id = traffic.Place(edge, 0.5, kind, new DeterministicRandom(5));
            Check.That(id != 0, "placed");
            VehicleView? before = null;
            var turned = 0.0;
            var cornerSpeed = 99.0;
            for (var i = 0; i < 60 / Gde.Core.Simulation.TickSeconds; i++)
            {
                sim.Step();
                VehicleView now = default;
                foreach (var v in traffic.Vehicles)
                    if (v.Id == id) now = v;
                Check.Equal(id, now.Id, "still there");
                if (before is { } was)
                {
                    var moved = now.Position.DistanceTo(was.Position);
                    var turn = Math.Abs(Math.IEEERemainder(now.Heading - was.Heading, Math.Tau));
                    turned += turn;
                    var radius = kind == VehicleKind.Car ? 3.0 : 1.5;
                    Check.That(turn <= moved / radius + 0.01, $"{kind} {piece}: turns {turn:0.00} rad over {moved:0.00} m");
                    Check.That(moved <= (was.Speed + 1) * Gde.Core.Simulation.TickSeconds * 1.25 + 0.03, $"{kind} {piece}: jumps {moved:0.00} m");
                    if (turn > moved * 0.1 && moved > 0) cornerSpeed = Math.Min(cornerSpeed, now.Speed);
                }
                before = now;
            }
            Check.That(turned > 3, $"{kind} {piece}: went round corners ({turned:0.0})");
            Check.That(cornerSpeed < 4.5, $"{kind} {piece}: slows down for a corner ({cornerSpeed:0.0})");
        }
    }

    [Test]
    public static void RouteCurvesAreContinuousAndKeepTheEnds()
    {
        var route = new Gde.Transit.Route([(0, 0), (60, 0), (60, 60)]);
        var (start, _) = route.At(0, 9);
        var previous = route.At(0, 9).Heading;
        for (var s = 0.5; s <= route.Length; s += 0.5)
        {
            var heading = route.At(s, 9).Heading;
            Check.That(Math.Abs(heading - previous) < 0.1, $"heading jumps at {s}");
            previous = heading;
        }
        Check.That(start.DistanceTo(new WorldPos(0, 0)) < 0.01, "the start stays");
    }
}
