using Gde.Terrain;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

/// <summary>Which decks belong to a movable leaf, the bridge corrections and the bike passage through the museum.</summary>
public static class BridgeDeckTests
{
    private static Table Roads(params (string Category, bool Bridge, string? Movable, Point[] Points)[] rows)
    {
        var table = new Table(rows.Length);
        table.Columns["cat"] = [.. rows.Select(r => (object?)r.Category)];
        table.Columns["bridge"] = [.. rows.Select(r => (object?)r.Bridge)];
        table.Columns["movable"] = [.. rows.Select(r => (object?)r.Movable)];
        table.Columns["pts"] = [.. rows.Select(r => (object?)r.Points)];
        return table;
    }

    [Test]
    public static void TheLeafTakesItsSidePathAndWhatRidesOnIt()
    {
        var roads = Roads(
            ("normal", true, "bascule", [new(0, 0), new(20, 0)]),
            ("cycle", true, null, [new(0, 8), new(20, 8)]),
            ("normal", false, null, [new(1, 1), new(19, 1)]),
            ("normal", false, null, [new(-30, 0), new(40, 0)]),
            ("normal", false, null, [new(10, -20), new(10, 20)]));
        Check.Equal("bascule,bascule,,,", string.Join(',', MovableDecks.Kinds(roads)));
        Check.Equal("True,True,True,False,False", string.Join(',', MovableDecks.OnLeaf(roads, _ => false)));
        Check.Equal("True,True,False,False,False", string.Join(',', MovableDecks.OnLeaf(roads, _ => true)));
    }

    [Test]
    public static void EveryBridgeCorrectionIsUnderstood()
    {
        Check.That(BridgeFixes.All.Length >= 12, $"fixes {BridgeFixes.All.Length}");
        foreach (var fix in BridgeFixes.All)
        {
            Check.Equal("straat", fix.Profile);
            Check.That(fix is { X: not null, Y: not null }, $"no place for {fix.Gid}");
            var points = new Point[fix.Points];
            for (var i = 0; i < points.Length; i++) points[i] = new(fix.X!.Value - 5 + 10.0 * i / (points.Length - 1), fix.Y!.Value);
            Check.That(BridgeFixes.Flattens(-1, points), $"not found at its place: {fix.Gid}");
        }
    }

    [Test]
    public static void CarsStopAtTheMuseumPassageAndBikesDoNot()
    {
        var terrain = TerrainWorld.Open(Check.World());
        Span<Obstacle> found = stackalloc Obstacle[8];
        foreach (var way in LandmarkWays.All)
        {
            Check.Equal(1, terrain.Gates(way.Points[0].X, way.Points[0].Y, 3, found), "gate at the first end");
            Check.Equal(1, terrain.Gates(way.Points[^1].X, way.Points[^1].Y, 3, found), "gate at the last end");
            Check.Equal(0, terrain.Obstacles(way.Points[0].X, way.Points[0].Y, 0.7, found), "no wall for walkers and bikes");
        }
    }
}
