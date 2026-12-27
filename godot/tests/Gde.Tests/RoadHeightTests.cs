using Gde.World;

namespace Gde.Tests;

public static class RoadHeightTests
{
    // a bump of 2 m halfway a road of 100 m
    private static double Bump(double x, double y) => Math.Max(0, 2 - Math.Abs(x - 380) / 10);

    [Test]
    public static void RoadFollowsABump()
    {
        Point[] road = [new(330, 80), new(430, 80)];
        foreach (var profile in (double[]?[])[null, [0, 0]])
        {
            var line = RoadHeights.Drape(road, profile, null, false, 3, Bump);
            for (var x = 330.0; x <= 430; x += 1)
            {
                var i = 1;
                while (line.Points[i].X < x) i++;
                double a = line.Points[i - 1].X, b = line.Points[i].X;
                var height = line.Height[i - 1] + (line.Height[i] - line.Height[i - 1]) * (x - a) / (b - a);
                Check.That(height >= RoadHeights.Ground(Bump, x, 80) - 0.03, $"under the ground at {x}");
            }
            Check.Equal(0, line.Original[0], "first");
            Check.Equal(line.Points.Length - 1, line.Original[1], "last");
        }
    }

    [Test]
    public static void RoadProfileIsAboveTheTerrain()
    {
        static double Flat(double x, double y) => 4;
        var line = RoadHeights.Drape([new(330, 80), new(430, 80), new(530, 80)], [0, 5, 0], [2, 2], false, 3, Flat);
        Check.Equal(9f, line.Height[line.Original[1]], "embankment on high ground");
        Check.Equal(5f, line.Above[line.Original[1]], "the profile");
        var level = RoadHeights.Drape([new(330, 80), new(430, 80)], null, null, false, 3, (_, _) => 0);
        Check.Equal(2, level.Points.Length, "flat land needs no extra vertices");
    }

    /// <summary>Over the tiles of GDE_BAKED (a baker output directory): no road or track under the ground.</summary>
    [Test]
    public static void RoadsLieOnTheBakedGround()
    {
        var directory = Environment.GetEnvironmentVariable("GDE_BAKED") is { Length: > 0 } dir ? dir : throw new Skip("GDE_BAKED not set");
        var total = new BuriedRoads.Result();
        var worstTiles = new List<(long Buried, string Tile)>();
        foreach (var file in Directory.GetFiles(directory, "*.gtl"))
        {
            var result = BuriedRoads.Count(BakedTileFile.Read(file));
            total += result;
            worstTiles.Add((result.Buried, Path.GetFileNameWithoutExtension(file)));
        }
        Console.WriteLine($"road points {total.Vertices}, under the ground {total.Buried}, deepest {total.Worst:0.00} m; "
            + string.Join(", ", worstTiles.OrderByDescending(t => t.Buried).Take(5).Select(t => $"{t.Tile}: {t.Buried}")));
        Check.That(total.Vertices > 0, "no road found");
        Check.That(total.Buried <= total.Vertices / 1000, $"{total.Buried} road points under the ground");
    }
}
