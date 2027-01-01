using Gde.Core;
using Gde.Atlas;
using Gde.Net;

namespace Gde.Tests;

public static class MapTests
{
    private static (Simulation Sim, MapSystem Map) Session(params WorldPos[] players)
    {
        var sim = new Simulation();
        var map = new MapSystem();
        sim.Add(new VoteSystem());
        sim.Add(map);
        for (var i = 0; i < players.Length; i++) sim.Join(new PlayerId(i + 1), "p" + i).Position = players[i];
        return (sim, map);
    }

    private static void Steps(Simulation sim, int count)
    {
        for (var i = 0; i < count; i++) sim.Step();
    }

    // the guest froze here: after the opening films the engine drew a minimap that had no view yet (scale 0)
    [Test]
    public static void AViewWithoutScaleReachesNoCountryside()
    {
        foreach (var metres in new[] { double.PositiveInfinity, double.NaN, 250 / 0f + 210, 1e12 })
        {
            var (i0, i1, j0, j1) = MapCells.Around(0, 0, metres);
            Check.That(i1 < i0 && j1 < j0, "cells for an unbounded view: " + metres);
        }
        Check.Equal((-2, 0, -1, 0), MapCells.Around(100, 100, 900));
    }

    // water is outlined ring by ring, so tile cuts, island cuts and overlaps must be painted over by the fills
    [Test]
    public static void WaterEdgesLieUnderTheWater() => Check.That(MapLayer.WaterEdge < MapLayer.Water, "outlines show across the water");

    // a lake cut open to an island runs along its cut twice: the whole of it must still be filled
    [Test]
    public static void ARingCutOpenToAnIslandIsFilled()
    {
        System.Numerics.Vector2[] ring =
        [
            new(0, 0), new(50, 0), new(100, 0), new(100, 100), new(0, 100), new(0, 0),
            new(40, 40), new(40, 60), new(60, 60), new(60, 40), new(40, 40),
        ];
        var filled = Gde.World.Polygons.Triangulate(ring).Sum(t => Gde.World.Polygons.Cross(t.B - t.A, t.C - t.A) / 2);
        Check.That(Math.Abs(filled - 9600) < 1, "filled " + filled);
    }

    [Test]
    public static void NoPavingLiesOnThePondOfTheGroteMarkt()
    {
        // one ring cut open to its three islets: clipping along it leaves corners on one spot
        System.Numerics.Vector2[] ring =
        [
            new(862.8f, 964.2f), new(838.7f, 973.8f), new(840.7f, 978.7f), new(849.7f, 974.1f), new(848.7f, 971.6f), new(852.5f, 970.1f), new(853.5f, 972.6f),
            new(855.9f, 972.3f), new(855, 969.9f), new(856.9f, 969.2f), new(858.7f, 967.6f), new(860, 967.2f), new(860.8f, 969.3f), new(859.6f, 969.7f),
            new(858.7f, 967.6f), new(856.9f, 969.2f), new(857.8f, 971.4f), new(855.9f, 972.3f), new(853.5f, 972.6f), new(849.7f, 974.1f), new(840.7f, 978.7f),
            new(864.8f, 969.2f),
        ];
        var water = new Gde.World.TriangleSet();
        var area = 0f;
        foreach (var (a, b, c) in Gde.World.Polygons.Triangulate(ring))
        {
            water.Add(a, b, c);
            area += Gde.World.Polygons.Cross(b - a, c - a) / 2;
        }
        for (var step = 0; step < 20; step++)
        {
            System.Numerics.Vector2 o = new(820 + step * 0.7f, 945 + step * 0.3f);
            const float size = 60;
            var left = water.Carve([o, o + new System.Numerics.Vector2(size, 0), o + new System.Numerics.Vector2(size), o + new System.Numerics.Vector2(0, size)]);
            var paved = left.Sum(Gde.World.Polygons.Area);
            Check.That(Math.Abs(paved - (size * size - area)) < 1.5f, $"step {step}: {paved} of {size * size - area} m2 is left");
        }
    }

    [Test]
    public static void FogSurvivesEncoding()
    {
        var mask = new FogMask();
        Check.That(mask.Reveal(0, 0, 160) > 0, "nothing revealed");
        mask.Reveal(20000, 10000, 750);
        var copy = FogMask.Decode(mask.Encode())!;
        Check.Equal(mask.Count, copy.Count);
        Check.That(copy.IsRevealed(20000, 10000) && !copy.IsRevealed(-20000, 0), "wrong cells");
        Check.That(FogMask.Decode("nonsense!") is null && FogMask.Decode("AQ==") is null, "damaged data accepted");
    }

    // translucent mist: shapes that overlap or leave holes would show as darker or lighter patches
    [Test]
    public static void FogShapesCoverTheirAreaOnce()
    {
        const int width = 12, height = 9;
        var random = new Random(3);
        var set = new bool[width, height];
        for (var i = 0; i < width; i++)
        for (var j = 0; j < height; j++) set[i, j] = random.Next(3) > 0;
        var shapes = new List<(float X, float Y)[]>();
        FogContour.Trace(width, height, (i, j) => set[i, j], shapes.Add);
        static bool Inside((float X, float Y)[] shape, float x, float y)
        {
            for (var k = 0; k < shape.Length; k++)
            {
                var (a, b) = (shape[k], shape[(k + 1) % shape.Length]);
                if ((b.X - a.X) * (y - a.Y) - (b.Y - a.Y) * (x - a.X) <= 0) return false;
            }
            return true;
        }
        for (var i = 0; i < width; i++)
        for (var j = 0; j < height; j++)
        {
            var found = shapes.Count(s => Inside(s, i + 0.51f, j + 0.52f));
            Check.Equal(set[i, j] ? 1 : 0, found);
        }
    }

    [Test]
    public static void EveryPlayerExploresTheirOwnMapAndItIsSaved()
    {
        var (sim, map) = Session(new WorldPos(1000, 1000), new WorldPos(20000, 1000));
        Steps(sim, 31);
        var (a, b) = (new PlayerId(1), new PlayerId(2));
        Check.That(map.Fog(a)!.IsRevealed(1000, 1000) && !map.Fog(a)!.IsRevealed(20000, 1000), "player 1");
        Check.That(map.Fog(b)!.IsRevealed(20000, 1000), "player 2");
        map.Handle(new SetWaypoint(a, 5, 6), null!);
        var loaded = new MapSystem();
        loaded.Load(map.Save());
        Check.Equal(map.Fog(a)!.Count, loaded.Fog(a)!.Count);
        Check.Equal(new WorldPos(5, 6), loaded.Waypoint(a)!.Value);
    }

    [Test]
    public static void AHighPlaceStaysOnTheMapOfThatPlayer()
    {
        var map = new MapSystem();
        map.RememberHighPlace(new PlayerId(1), 1000, 2000);
        map.RememberHighPlace(new PlayerId(1), 1000.2, 2000);
        var loaded = new MapSystem();
        loaded.Load(map.Save());
        Check.Equal(1, loaded.HighPlaces(new PlayerId(1)).Count, "once");
        Check.Equal(0, loaded.HighPlaces(new PlayerId(2)).Count, "per player");
        Check.That(loaded.Fog(new PlayerId(1)) is not null, "the land around it is shown");
    }

    [Test]
    public static void ExploringDoesNotAllocatePerTick()
    {
        var (sim, map) = Session(new WorldPos(1000, 1000));
        Steps(sim, 31);
        var context = new SimContext(sim);
        Check.Equal(0L, Check.Allocated(() => map.Tick(context)));
    }

    [Test]
    public static void GroupTravelMovesEveryoneAfterTheVote()
    {
        var (sim, map) = Session(new WorldPos(10, 10), new WorldPos(50, 50), new WorldPos(90, 90));
        var station = new Destination("s:Test", "Test", 9000, 8000, true);
        map.Destinations = new Dictionary<string, Destination> { [station.Id] = station };
        sim.Enqueue(new StartParticipationCommand(new PlayerId(1), MapSystem.TravelTopic(station)));
        Steps(sim, 2);
        Check.Equal(10.0, sim.Players[0].Position.X, "moved without a majority");
        sim.Enqueue(new CastVoteCommand(new PlayerId(2), 1, true));
        sim.Enqueue(new CastVoteCommand(new PlayerId(3), 1, true));
        Steps(sim, 3);
        foreach (var player in sim.Players) Check.That(Math.Abs(player.Position.X - 9000) < 5 && player.Position.Y == 8000, "not moved");
    }

    [Test]
    public static void BlockedPlayerStaysBehind()
    {
        var (sim, map) = Session(new WorldPos(10, 10));
        map.TravelBlock = _ => new TextKey("map.travel.unknown");
        sim.Enqueue(new StartParticipationCommand(new PlayerId(1), MapSystem.TravelToSpotTopic(500, 500)));
        Steps(sim, 3);
        Check.Equal(10.0, sim.Players[0].Position.X);
    }

    [Test]
    public static void ProvinceDataLoads()
    {
        var world = Check.World();
        var province = ProvinceData.Load(world);
        if (province.Pyramid is not { } pyramid) throw new Skip("world without province");
        Check.That(province.Settlements.Count > 300 && province.Destinations.Values.Any(d => d.Station), "places");
        Check.That(province.Settlements[0].Kind == SettlementKind.City, "city first");
        Check.Equal(0, pyramid.LevelFor(0.005));
        Check.Equal(pyramid.Levels.Count - 1, pyramid.LevelFor(1));
        foreach (var (x, y) in pyramid.Levels[0].Tiles) Check.That(File.Exists(pyramid.File(0, x, y)), "missing image");
        Check.That(province.Outline.Count > 0 && province.Sea.Length > 100, "shape");
        Check.That(province.IsProvinceLand(0, 0) && !province.IsSea(0, 0), "the city is land");
        Check.That(province.IsSea(0, -40000) && !province.IsProvinceLand(0, -40000), "the Waddenzee is sea");
        Check.That(!province.IsSea(0, 30000) && !province.IsProvinceLand(0, 30000), "Drenthe is neighbouring land");
        var signs = Signposts.Load(world);
        Check.That(signs.Count > 1000, "signposts");
        Check.Equal(signs.Count, signs.In(-60000, -60000, 80000, 80000).Count());
    }
}
