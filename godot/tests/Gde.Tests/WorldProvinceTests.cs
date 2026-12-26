using System.Numerics;
using Gde.World;

namespace Gde.Tests;

public static class WorldProvinceTests
{
    private static Table Buildings(params (double X, double Height)[] rows)
    {
        var table = new Table(rows.Length);
        table.Columns["pts"] = rows.Select(r => (object?)new Point[] { new(r.X, 0), new(r.X + 5, 0), new(r.X, 5) }).ToArray();
        table.Columns["hm"] = rows.Select(r => (object?)r.Height).ToArray();
        return table;
    }

    [Test]
    public static void OverlayRowsTheCityAlreadyHasAreLeftOut()
    {
        var city = Buildings((10, 6), (20, 7));
        var overlay = Buildings((20, 7), (30, 8));
        overlay.Columns["landmark"] = ["a", "b"];
        var both = city.Concat(overlay);
        Check.Equal(3, both.Rows);
        Check.Equal(8.0, both.Number("hm", 2, 0));
        Check.Equal("b", both.Text("landmark", 2));
        Check.Equal("", both.Text("landmark", 0));
    }

    [Test]
    public static void HugeWaterDoesNotFillTheGridBeyondTheTile()
    {
        var holes = new TriangleSet();
        // a lake of 40 km: the lookup only tells the tile and its rim apart
        holes.Add(new(-20000, -20000), new(20000, -20000), new(0, 500));
        Check.That(holes.Contains(new(100, 100)), "inside");
        Check.That(!holes.Contains(new(100, 900)), "outside");
        Check.That(holes.Touches(new(0, 0), new(250, 250)), "touches");
        Check.That(!holes.Touches(new(0, 600), new(250, 850)), "clear of the lake");
    }

    [Test]
    public static void ASliverBesideAPolygonDoesNotShredIt()
    {
        var holes = new TriangleSet();
        // its edges, produced, run across the square; the triangle itself does not reach it
        holes.Add(new(10.5f, 5), new(30, 4), new(30, 6));
        var left = holes.Carve([new(0, 0), new(10, 0), new(10, 10), new(0, 10)]);
        Check.Equal(1, left.Count);
    }
}
