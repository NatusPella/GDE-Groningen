using System.Diagnostics;
using Gde.Core;
using Gde.Terrain;
using Gde.Vehicles;
using Gde.World;
using Surface = Gde.Vehicles.Surface;

namespace Gde.Tests;

public static class TerrainTests
{
    private static Point[] Rect(double x0, double y0, double x1, double y1) => [new(x0, y0), new(x1, y0), new(x1, y1), new(x0, y1)];

    private static Table Rows(params (string Key, object? Value)[][] rows)
    {
        var table = new Table(rows.Length);
        for (var r = 0; r < rows.Length; r++)
            foreach (var (key, value) in rows[r])
            {
                if (!table.Columns.TryGetValue(key, out var column)) table.Columns[key] = column = new object?[rows.Length];
                column[r] = value;
            }
        return table;
    }

    // tile (0, 0) starts at (330, 75)
    private static TerrainWorld World()
    {
        var tables = new Dictionary<int, Table>
        {
            [TerrainTile.Water] = Rows(
                [("pts", Rect(500, 100, 540, 900)), ("kind", "kanaal"), ("dp", 4.5), ("lv", -2.3)],
                [("pts", Rect(700, 100, 702, 900)), ("kind", "sloot"), ("dp", 0.6), ("lv", -0.8)]),
            [TerrainTile.Green] = Rows([("pts", Rect(560, 100, 690, 900)), ("kind", "grass")]),
            [TerrainTile.Roads] = Rows(
                [("pts", new Point[] { new(400, 500), new(650, 500) }), ("width", 6.0), ("gid", 1.0), ("surf", "asphalt")],
                [("pts", new Point[] { new(800, 300), new(800, 400), new(800, 500), new(800, 600) }), ("width", 6.0), ("gid", 2.0), ("surf", "sett")],
                [("pts", new Point[] { new(750, 450), new(850, 450) }), ("width", 6.0), ("gid", 3.0), ("type", "residential")]),
            [TerrainTile.Heights] = Rows([("gid", 2.0), ("z", new double[] { 0, 5, 5, 0 }), ("st", new double[] { 2, 1, 2 })]),
            [TerrainTile.Buildings] = Rows([("pts", Rect(400, 200, 440, 240)), ("hm", 8.0)]),
            [TerrainTile.Passages] = Rows([("pts", new Point[] { new(420, 195), new(420, 245) }), ("hw", "footway")]),
            [TerrainTile.Pois] = Rows([("_l", "fuel"), ("x", 450.0), ("y", 700.0)]),
        };
        var world = new TerrainWorld();
        world.Add(TerrainTile.Build(0, 0, tables));
        return world;
    }

    [Test]
    public static void TheTideLiftsTheSeaAndItsBoats()
    {
        var world = new TerrainWorld();
        world.Add(TerrainTile.Build(0, 0, new Dictionary<int, Table>
        {
            [TerrainTile.Water] = Rows(
                [("pts", Rect(500, 100, 540, 900)), ("kind", "zee"), ("lv", -2.3)],
                [("pts", Rect(600, 100, 640, 900)), ("kind", "kanaal"), ("lv", -2.3)]),
        }));
        world.SeaLift = (_, _) => 1.5;
        Check.That(Math.Abs(world.WaterLevel(520, 500) - (-0.8)) < 1e-9, "water level");
        Check.That(Math.Abs((world.FloatHeight(520, 500) ?? 0) - (-0.8)) < 1e-9, "water level");
        Check.That(Math.Abs((world.FloatHeight(620, 500) ?? 0) - (-2.3)) < 1e-9, "water level");
        Check.That(world.FloatHeight(560, 500) is null, "land floats nothing");
    }

    [Test]
    public static void SomeoneDroppedInABuildingStepsOut()
    {
        var world = World();
        var (x, y) = world.OutOfBuilding(410, 220);
        Check.That(!world.InBuilding(x, y) && Math.Abs(x - 410) + Math.Abs(y - 220) < 40, $"stepped out to {x:0},{y:0}");
        Check.That(world.OutOfBuilding(300, 300) == (300, 300), "outside nothing moves");
    }

    [Test]
    public static void TerrainSurfaces()
    {
        var world = World();
        Check.Equal(Surface.Road, world.SurfaceAt(450, 500), "road");
        Check.Equal(Surface.Road, world.SurfaceAt(520, 500), "bridge over the canal");
        Check.Equal(Surface.OpenWater, world.SurfaceAt(520, 400), "canal");
        Check.That(world.Floatable(520, 500), "a boat passes under the bridge");
        Check.Equal(Surface.Grass, world.SurfaceAt(600, 300), "green");
        Check.Equal(Surface.Grass, world.SurfaceAt(701, 300), "a ditch does not sink a car");
        Check.That(world.IsWater(701, 300), "a ditch is water");
        Check.Equal(Surface.Road, world.SurfaceAt(420, 260), "paving next to a building");
        Check.Equal(Surface.Grass, world.SurfaceAt(1200, 1000), "unmapped country");
        Check.Equal(GroundKind.Paving, world.KindAt(800, 350), "sett");
        Check.Equal(1.0, world.Grip(450, 500), "asphalt");
        Check.Equal(0.85, world.Grip(600, 300), "grass");
        world.GripModel = (_, _, kind) => kind == GroundKind.Grass ? 0.6 : 0.9;
        Check.Equal(0.6, world.Grip(600, 300), "wet grass");
    }

    [Test]
    public static void TerrainViaductHeights()
    {
        var world = World();
        Check.Equal(2.5, world.GroundHeight(800, 350, 2.0), "climbing the ramp");
        Check.Equal(5.0, world.GroundHeight(800, 450, 5.0), "stays on the deck");
        Check.Equal(0.0, world.GroundHeight(800, 450, 0.0), "street under the deck");
        Check.Equal(0.0, world.GroundHeight(800, 450), "without a height: the street");
        Check.Equal(5.0, world.GroundHeight(800, 420), "without a height: the deck where nothing else is");
    }

    [Test]
    public static void TerrainWallsAndWalking()
    {
        var world = World();
        Span<Obstacle> found = stackalloc Obstacle[16];
        Check.Equal(1, world.Obstacles(440, 220, 3, found), "one wall in reach");
        Check.Equal(8.0, found[0].Top, "roof");
        Check.That(!world.Clear(390, 220, 410, 220), "through a wall");
        Check.That(world.Clear(420, 190, 420, 250), "through the passage");
        Check.That(world.InBuilding(405, 220), "inside");
        Check.That(!world.InBuilding(420, 220), "in the passage");
        Check.That(!world.CanStand(520, 400), "deep water");
        Check.That(world.CanStand(520, 500), "on the bridge");
        Check.That(world.CanStand(701, 300), "wading a ditch");
        Check.That(!world.CanWalk(498, 400, 502, 400), "off the quay");
        Check.That(world.CanWalk(502, 400, 498, 400), "back out of the water");
    }

    [Test]
    public static void TerrainFacadeCountsForAGoalInsideABuilding()
    {
        var world = World();
        var reach = Gde.Story.GoalReach.Reach;
        Check.That(world.OutlineDistance(405, 220, 405, 220) < reach, "inside, next to a wall");
        Check.That(world.OutlineDistance(405, 220, 395, 220) < reach, "outside the near wall, away from the pin's direction too");
        Check.That(world.OutlineDistance(405, 220, 300, 220) > reach, "too far from the building");
        Check.That(double.IsPositiveInfinity(world.OutlineDistance(300, 220, 301, 220)), "a pin in no building");
    }

    [Test]
    public static void TerrainFuel()
    {
        var world = World();
        Check.Equal(world.PricePerLitre, world.FuelPrice(455, 705), "at the pump");
        Check.Equal(0.0, world.FuelPrice(600, 700), "elsewhere");
        var centre = FuelStations.ToWorld(53.2195, 6.565);
        Check.That(Math.Abs(centre.X) < 2 && Math.Abs(centre.Y) < 2, $"origin {centre}");
    }

    [Test]
    public static void TerrainQueriesDoNotAllocate()
    {
        var world = World();
        world.Preload(600, 500);
        Check.Equal(0L, Check.Allocated(() => Ask(world, 300, 200, 600)), "bytes");
    }

    private static void Ask(TerrainWorld world, double x0, double y0, double span)
    {
        Span<Obstacle> found = stackalloc Obstacle[32];
        for (var k = 0; k < 400; k++)
        {
            double x = x0 + span * (k % 20) / 20, y = y0 + span * (k / 20) / 20;
            world.SurfaceAt(x, y);
            world.Grip(x, y);
            world.GroundHeight(x, y);
            world.GroundHeight(x, y, 0);
            world.FuelPrice(x, y);
            world.Obstacles(x, y, 3, found);
            world.CanWalk(x, y, x + 1, y + 1);
        }
    }

    [Test]
    public static void TerrainReadAheadGivesTheSameGround()
    {
        var (ahead, asked) = (TerrainWorld.Open(Check.World()), TerrainWorld.Open(Check.World()));
        for (var i = -1; i <= 1; i++)
        for (var j = -1; j <= 1; j++)
            ahead.Request(i, j);
        Check.Equal(9, ahead.Requested, "asked for");
        // the query does not wait to be told that the reads are done: it takes them over
        for (var x = -900.0; x < 900; x += 37)
            Check.Equal(asked.SurfaceAt(x, x / 3), ahead.SurfaceAt(x, x / 3), $"surface at {x}");
        ahead.TakeRequested();
        Check.Equal(0, ahead.Requested, "left over");
        Check.Equal(asked.LoadedTiles, ahead.LoadedTiles, "tiles");
        ahead.Request(0, 0);
        Check.Equal(0, ahead.Requested, "a tile that is in is not read again");
    }

    [Test]
    public static void TerrainTrimKeepsTheBlockOfADestination()
    {
        var world = TerrainWorld.Open(Check.World());
        world.Preload(0, 0);
        world.Trim([new WorldPos(20000, 20000)], blocks: [new WorldPos(0, 0)]);
        Check.Equal(9, world.LoadedTiles, "the tiles a query there takes");
        world.Trim([new WorldPos(20000, 20000)]);
        Check.Equal(0, world.LoadedTiles, "no longer a destination");
    }

    [Test]
    public static void TerrainBuiltWorld()
    {
        var clock = Stopwatch.StartNew();
        var world = TerrainWorld.Open(Check.World());
        var open = clock.Elapsed.TotalMilliseconds;
        world.Preload(0, 0);
        var load = clock.Elapsed.TotalMilliseconds - open;
        Check.That(world.LoadedTiles == 9, $"tiles {world.LoadedTiles}");

        var counts = new int[5];
        var walls = 0;
        Span<Obstacle> found = stackalloc Obstacle[32];
        for (var x = -500.0; x < 500; x += 5)
        for (var y = -500.0; y < 500; y += 5)
        {
            counts[(int)world.SurfaceAt(x, y)]++;
            walls += world.Obstacles(x, y, 3, found) > 0 ? 1 : 0;
        }
        Check.That(counts[(int)Surface.Road] > 10000 && counts[(int)Surface.Grass] > 500 && counts[(int)Surface.Water] + counts[(int)Surface.OpenWater] > 500,
            $"centre: {string.Join(' ', counts)}");
        Check.That(walls > 1000, $"walls {walls}");
        Check.Equal(0L, Check.Allocated(() => Ask(world, -300, -300, 600)), "bytes");

        clock.Restart();
        for (var k = 0; k < 20; k++) Ask(world, -300, -300, 600);
        Console.WriteLine($"  terrain: index {open:F0} ms, 9 tiles {load:F0} ms, {clock.Elapsed.TotalMilliseconds * 1000 / (20 * 400 * 7):F2} us per query");
        Check.That(world.ProfiledTiles > 0, "profiles read");
        world.Trim([new WorldPos(20000, 20000)]);
        Check.Equal(0, world.LoadedTiles, "trimmed");
        Check.Equal(0, world.ProfiledTiles, "profiles let go with their tiles");
    }
}
