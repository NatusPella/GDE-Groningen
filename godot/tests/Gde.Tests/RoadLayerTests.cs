using Gde.Core;
using Gde.Services;
using Gde.Terrain;
using Gde.Traffic;
using Gde.Transit;
using Gde.World;

namespace Gde.Tests;

/// <summary>What follows a road stands on that road: on the deck of a viaduct, and on the street that passes under it.</summary>
public static class RoadLayerTests
{
    private const double Deck = 5, DeckY = 500, StreetX = 1326;

    private static Table Roads(params (double Gid, double Width, Point[] Points)[] roads)
    {
        var table = new Table(roads.Length);
        table.Columns["gid"] = [.. roads.Select(r => (object)r.Gid)];
        table.Columns["width"] = [.. roads.Select(r => (object)r.Width)];
        table.Columns["pts"] = [.. roads.Select(r => (object)r.Points)];
        table.Columns["bridge"] = [.. roads.Select(r => (object)(r.Gid < 3))];
        return table;
    }

    // a viaduct that is cut at the border of two tiles (x = 1330), a street under it and a cycle path under its edge
    private static TerrainWorld World()
    {
        var heights = new Table(2);
        heights.Columns["gid"] = [1.0, 2.0];
        heights.Columns["z"] = [new[] { Deck, Deck }, new[] { Deck, Deck }];
        heights.Columns["st"] = [new[] { 1.0 }, new[] { 1.0 }];
        var world = new TerrainWorld();
        world.Add(TerrainTile.Build(0, 0, new Dictionary<int, Table>
        {
            [TerrainTile.Heights] = heights,
            [TerrainTile.Roads] = Roads((1, 9, [new(1100, DeckY), new(1330, DeckY)]), (3, 6, [new(StreetX, 100), new(StreetX, 900)]),
                (4, 3, [new(1150, DeckY + 3), new(1250, DeckY + 3)])),
        }));
        world.Add(TerrainTile.Build(1, 0, new Dictionary<int, Table>
        {
            [TerrainTile.Heights] = heights,
            [TerrainTile.Roads] = Roads((2, 9, [new(1330, DeckY), new(1500, DeckY)])),
        }));
        return world;
    }

    [Test]
    public static void TheHeadingTellsTheViaductFromTheStreetBelow()
    {
        var world = World();
        Check.That(world.GroundHeight(StreetX, DeckY) < 1, "without a heading it is the street");
        for (var x = 1110.0; x < 1490; x += 2)
            foreach (var heading in new[] { 0, Math.PI })
                Check.That(Math.Abs(world.RoadHeight(x, DeckY, heading)!.Value - Deck) < 0.2, $"on the deck at {x}: {world.RoadHeight(x, DeckY, heading)}");
        for (var y = 410.0; y < 590; y += 2)
            Check.That(Math.Abs(world.RoadHeight(StreetX, y, Math.PI / 2)!.Value) < 0.2, $"on the street at {y}");
    }

    [Test]
    public static void TheLastHeightDecidesBetweenWaysThatRunTheSameWay()
    {
        var world = World();
        Check.That(world.RoadHeight(1200, DeckY + 2.5, 0, Deck) > Deck - 0.2, "who drives on the deck stays there");
        Check.That(world.RoadHeight(1200, DeckY + 2.5, 0, 0) < 0.2, "who cycles under it stays there");
        // a crossing way that is not on the map: nobody hops onto the deck
        Check.That(world.RoadHeight(1200, DeckY, Math.PI / 2, 0) < 0.2, "under the deck on no road");
    }

    private sealed class Clock : IClock
    {
        public int Day => 1;
        public double DaySeconds { get; init; }
        public double Hour => 12;
    }

    [Test]
    public static void BusesAndTheirPassengersRideOnTheDeck()
    {
        var world = World();
        var line = ServiceLine.LoadBusLines("""{"bus":[{"id":1,"ref":"7","pts":[[1111,500],[1490,500],[1490,900]],"stops":[{"x":1111,"y":500},{"x":1490,"y":900}]}]}""").Single();
        var clock = new Clock { DaySeconds = 30 };
        var buses = new BusSystem([line], clock);
        var near = new BusView[8];
        Check.That(buses.Near(new WorldPos(1300, DeckY), 190, near) > 0 && near[0].Position.Height == 0, "no surface, no height");
        buses.Surface = (x, y, heading, from) => world.RoadHeight(x, y, heading, from);
        var count = buses.Near(new WorldPos(1300, DeckY), 190, near);
        Check.That(count > 0, "no bus");
        for (var i = 0; i < count; i++)
        {
            Check.That(Math.Abs(near[i].Position.Height - Deck) < 0.2, $"bus at {near[i].Position}");
            Check.That(buses.Find(near[i].Id)!.Value.Position.Height == near[i].Position.Height, "the passenger gets the same height");
        }
    }

    [Test]
    public static void TrafficStaysOnItsOwnRoad()
    {
        var world = World();
        var graph = new NavGraph();
        for (var x = 1110; x < 1490; x += 10) Both(graph, new(x, DeckY), new(x + 10, DeckY));
        for (var y = 105; y < 895; y += 10) Both(graph, new(StreetX, y), new(StreetX, y + 10));
        // round by the next corner, or the smaller of the two would be left out as an island
        for (var y = 500; y < 890; y += 10) Both(graph, new(1490, y), new(1490, y + 10));
        graph.AddEdge(new(1490, 890), new(StreetX, 895), 164, 13.9, Access.Car | Access.Bike);
        graph.AddEdge(new(StreetX, 895), new(1490, 890), 164, 13.9, Access.Car | Access.Bike);
        var traffic = new TrafficSystem(new TrafficNetwork(graph)) { Surface = (x, y, heading, from) => world.RoadHeight(x, y, heading, from) };
        var sim = new Simulation(5);
        sim.Add(traffic);
        sim.Join(new PlayerId(1), "een").Position = new WorldPos(1300, 480);
        int above = 0, below = 0;
        for (var i = 0; i < 30 * 60; i++)
        {
            sim.Step();
            foreach (var v in traffic.Vehicles)
            {
                // turning round at the end of a road is neither
                if (v.Position.X is < 1120 or > 1480 || v.Position.Y is < 115 or > 885) continue;
                if (Math.Abs(Math.Cos(v.Heading)) > 0.99 && Math.Abs(v.Position.Y - DeckY) < 4)
                {
                    above++;
                    Check.That(Math.Abs(v.Position.Height - Deck) < 0.3, $"{v.Kind} on the deck at {v.Position}");
                }
                else if (Math.Abs(Math.Sin(v.Heading)) > 0.99 && Math.Abs(v.Position.X - StreetX) < 2.9)
                {
                    below++;
                    Check.That(Math.Abs(v.Position.Height) < 0.3, $"{v.Kind} on the street at {v.Position}");
                }
            }
        }
        Check.That(above > 0 && below > 0, $"{above} on the deck, {below} below");
    }

    private static void Both(NavGraph graph, NavNode a, NavNode b)
    {
        graph.AddEdge(a, b, 10, 13.9, Access.Car | Access.Bike);
        graph.AddEdge(b, a, 10, 13.9, Access.Car | Access.Bike);
    }

    private sealed class Town : IServiceSurroundings
    {
        public int Day => 1;
        public double Hour => 14;
        public bool TryFindSpot(SpotKind kind, WorldPos near, DeterministicRandom random, out WorldPos spot, out double angle)
        {
            (spot, angle) = (near, 0);
            return true;
        }
    }

    [Test]
    public static void AnAmbulanceStandsOnItsRoad()
    {
        var emergency = new EmergencySystem(new Town()) { Surface = (_, _, _, _) => Deck };
        var sim = new Simulation(1);
        sim.Add(emergency);
        sim.Join(new PlayerId(1), "een");
        sim.Publish(new IncidentReported(ServiceKind.Ambulance, new WorldPos(60, 0), new TextKey("services.call.medical")));
        for (var i = 0; i < 60; i++) sim.Step();
        Check.That(emergency.Units.Length > 0, "nobody comes");
        foreach (var unit in emergency.Units) Check.Equal(Deck, unit.Position.Height);
    }

    /// <summary>The bus that drove inside the embankment of the Europaweg, and every other line that runs there.</summary>
    [Test]
    public static void TheBusesOnTheRealEuropawegDriveOnTheDeck()
    {
        var directory = Check.World();
        var world = TerrainWorld.Open(directory);
        world.Preload(3300, 1668);
        world.Preload(3340, 1668);
        int above = 0, below = 0;
        foreach (var line in ServiceLine.LoadBusLines(File.ReadAllText(Path.Combine(directory, "provincie-bus.json"))))
        {
            double? last = null;
            for (var s = 0.0; s < line.Route.Length; s += 1)
            {
                var (at, heading) = line.Route.At(s);
                if (at.DistanceTo(new WorldPos(3316, 1675)) > 28) { last = null; continue; }
                last = world.RoadHeight(at.X, at.Y, heading, last)!.Value;
                // the Europaweg runs east-south-east here, the Winschoterweg crosses it
                var onDeck = Math.Abs(Math.Cos(heading + 0.39)) > 0.9;
                Check.That(onDeck ? last > 4 : last < 0.5, $"line {line.Ref} at {at}, heading {heading:F2}: {last:F2}");
                if (onDeck) above++; else below++;
            }
        }
        Check.That(above > 100 && below > 20, $"{above} on the deck, {below} below");
    }
}
