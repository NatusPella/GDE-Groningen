using System.Numerics;
using System.Runtime.CompilerServices;
using Gde.World;

namespace Gde.Tests;

public static class GreenTests
{
    private static void Square(List<Vector3> corners, List<GreenKind> kinds, float x0, float z0, float x1, float z1, float y, GreenKind kind)
    {
        corners.AddRange([new(x0, y, z0), new(x1, y, z0), new(x1, y, z1), new(x0, y, z0), new(x1, y, z1), new(x0, y, z1)]);
        kinds.Add(kind);
        kinds.Add(kind);
    }

    // a meadow with a road across it
    private static GreenScatter.Ground Meadow()
    {
        List<Vector3> corners = [];
        List<GreenKind> kinds = [];
        Square(corners, kinds, 0, 0, 250, 250, 0, GreenKind.Meadow);
        Square(corners, kinds, 6, 0, 10, 250, 0.05f, GreenKind.Blocked);
        return GreenScatter.Split([.. corners], [.. kinds], 0, 0)[0];
    }

    [Test]
    public static void GrassGrowsOnGreenAndNotOnTheRoad()
    {
        var plants = new List<Plant>();
        GreenScatter.Plan(Meadow(), 0, 0, 1000, 2000, 1, 6, plants);
        var tufts = plants.Where(p => p.Type == GreenType.Grass).ToList();
        // about 244 square metres, a quarter of it road, at most six tufts per square metre
        Check.That(tufts.Count > 400 && tufts.Count < 1500, $"tufts {tufts.Count}");
        Check.That(tufts.All(p => p.X <= 6.3f || p.X >= 9.7f), "no grass on the road");
        Check.That(plants.Any(p => p.Type == GreenType.Flower), "flowers in a meadow");
    }

    [Test]
    public static void UnmappedGroundGetsShortGrassThatFollowsThePhoto()
    {
        List<Vector3> corners = [];
        List<GreenKind> kinds = [];
        Square(corners, kinds, 0, 0, 250, 250, 0, GreenKind.Bare);
        Square(corners, kinds, 6, 0, 10, 250, 0.05f, GreenKind.Blocked);
        var plants = new List<Plant>();
        GreenScatter.Plan(GreenScatter.Split([.. corners], [.. kinds], 0, 0)[0], 0, 0, 1000, 2000, 1, 6, plants);
        Check.That(plants.Count > 100, $"tufts {plants.Count}");
        Check.That(plants.All(p => p.Type == GreenType.Grass && (p.Colour & GreenScatter.WhereGreen) != 0), "only marked tufts");
        Check.That(plants.All(p => p.Height < 0.3f), "mown short, also along the kerb");
        Check.That(plants.All(p => p.X <= 6.3f || p.X >= 9.7f), "no grass on the road");
    }

    [Test]
    public static void TheSamePatchGivesTheSamePlants()
    {
        List<Plant> one = [], two = [];
        GreenScatter.Plan(Meadow(), 0, 0, 1000, 2000, 1, 6, one);
        GreenScatter.Plan(Meadow(), 0, 0, 1000, 2000, 1, 6, two);
        Check.That(one.SequenceEqual(two), "deterministic");
        two.Clear();
        GreenScatter.Plan(Meadow(), 0, 0, 1000, 2000, 0.45f, 0, two);
        Check.That(two.All(p => p.Type == GreenType.Shrub), "only shrubs in the outer ring");
    }

    // runs for every cell that streams in: only what it keeps may be new, not a growing list per patch
    [Test]
    public static void SplittingACellAllocatesLittleMoreThanItKeeps()
    {
        List<Vector3> corners = [];
        List<GreenKind> kinds = [];
        for (var x = 0; x < 100; x++)
        for (var z = 0; z < 100; z++)
            Square(corners, kinds, x * 2.5f, z * 2.5f, x * 2.5f + 2.4f, z * 2.5f + 2.4f, 0, GreenKind.Meadow);
        Vector3[] all = [.. corners];
        GreenKind[] of = [.. kinds];
        GreenScatter.Ground[] split = [];
        var allocated = Check.Allocated(() => split = GreenScatter.Split(all, of, 0, 0));
        var kept = split[0].Corners.Length * 12 + split[0].Kinds.Length * Unsafe.SizeOf<GreenKind>() + split.Sum(p => p.Triangles.Length * 4);
        Check.That(allocated < kept + 64 * 1024, $"allocated {allocated} bytes for {kept} kept");
    }

    [Test]
    public static void EverySpeciesHasItsOwnKind()
    {
        Check.Equal(15, TreeSpecies.All.Length);
        Check.Equal(15, TreeSpecies.All.Select(s => s.Kind).Distinct().Count());
        for (var i = 0; i < 100; i++)
            Check.That(TreeSpecies.Summer(TreeSpecies.Cherry, i / 100f) is 0 or 1 or 5 or 11, "summer cherry");
        Check.Equal(7, TreeSpecies.Summer(7, 0.5f));
        foreach (var s in TreeSpecies.All)
        {
            var d = TreeSpecies.Dims(s, s.ReferenceHeight, 0.5f);
            Check.That(d.Radius > 1 && d.Vertical > 0 && d.Trunk < d.Height, s.Id);
        }
        // a young plane keeps a narrow crown above head height
        var small = TreeSpecies.Dims(TreeSpecies.All[TreeSpecies.Plane], 7.5f, 0.5f);
        Check.That(small.Radius < 3.5f && small.Centre - small.Vertical > 2.8f, "small plane");
    }
}
