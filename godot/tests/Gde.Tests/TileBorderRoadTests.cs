using Gde.Baker;
using Gde.Core;
using Gde.Places;
using Gde.World;

namespace Gde.Tests;

/// <summary>
/// Roads are cut at the border of a tile. Every piece has to be drawn by exactly the tile that holds it, whichever way it
/// runs, and the cut itself is not the end of the road.
/// </summary>
public static class TileBorderRoadTests
{
    private const double X0 = 330, Y0 = 75, Size = 1000;

    private static TileBaker Tile(int i, int j, Point[] road, bool neighbours = true, IReadOnlyList<EdgeLine>? border = null)
    {
        var table = new Table(1);
        void Set(string key, object value) => table.Columns[key] = [value];
        Set("pts", road);
        Set("cat", "major");
        Set("type", "primary");
        Set("name", "Testweg");
        Set("width", 7.0);
        Set("lanes", 2.0);
        var baker = new TileBaker(X0 + Size * i, Y0 + Size * j, null, new Dictionary<long, Profile>(), null!, null!, null!, null!, new Dictionary<(int, int), TerrainRaster>())
        {
            Border = border, NeighbourTile = (_, _) => neighbours,
        };
        baker.ReadRoads(table);
        return baker;
    }

    private static int Drawn(TileBaker baker)
    {
        baker.Roads();
        return baker.Cells.Sum(c => c.Meshes.Sum(m => m.Positions.Count));
    }

    [Test]
    public static void APieceCutAtAnyBorderIsDrawnByItsOwnTileAlone()
    {
        Point middle = new(X0 + 500, Y0 + 500);
        foreach (var (edge, i, j) in new (Point, int, int)[]
        {
            (new(X0 + Size, Y0 + 500), 1, 0), (new(X0 + 500, Y0 + Size), 0, 1), (new(X0, Y0 + 500), -1, 0), (new(X0 + 500, Y0), 0, -1),
        })
            foreach (var road in new[] { new[] { edge, middle }, [middle, edge] })
            {
                Check.That(Drawn(Tile(0, 0, road)) > 0, $"the tile does not draw its own piece from {road[0]} to {road[1]}");
                // some tables hold a piece in both tiles: then it may not be drawn double
                Check.That(Drawn(Tile(i, j, road)) == 0, $"the next tile draws the piece from {road[0]} to {road[1]} too");
            }
    }

    [Test]
    public static void ACutAtTheNextTileIsNotTheEndOfTheRoad()
    {
        // a land border west of the tile, the tile well past it
        IReadOnlyList<EdgeLine> border = [new([new(X0 - 200, Y0 - 5000), new(X0 - 200, Y0 + 5000)], "land", -1)];
        int Barriers(Point[] road, bool neighbours)
        {
            var baker = Tile(0, 0, road, neighbours, border);
            baker.BorderEnds();
            return baker.Cells.Sum(c => c.Meshes.Sum(m => m.Positions.Count));
        }
        // from border to border, so that only the cuts can be ends
        Point[] through = [new(X0, Y0 + 500), new(X0 + 999.97, Y0 + 500)];
        Check.That(Barriers(through, true) == 0, "a barrier stands across a road that goes on in the next tile");
        Check.That(Barriers(through, false) > 0, "no barrier where the world ends");
        Check.That(Barriers([new(X0, Y0 + 500), new(X0 + 500, Y0 + 500)], true) > 0, "no barrier where the road itself ends");
    }
}
