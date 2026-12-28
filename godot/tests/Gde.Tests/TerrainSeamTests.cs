using Gde.World;

namespace Gde.Tests;

public static class TerrainSeamTests
{
    private static TerrainRaster Flat(int i, float height)
    {
        var values = new float[200 * 200];
        Array.Fill(values, height);
        return new TerrainRaster(200, 200, 5, 330 + 1000.0 * i, 75, values);
    }

    [Test]
    public static void SeamStepBecomesARamp()
    {
        var rasters = new Dictionary<(int I, int J), TerrainRaster> { [(0, 0)] = Flat(0, 6), [(1, 0)] = Flat(1, 0) };
        var changed = TerrainSeams.Level(rasters);
        Check.That(changed.Count == 1 && changed.Contains((1, 0)), "only the lower tile changes");
        var low = rasters[(1, 0)];
        Check.That(Math.Abs(low.Sample(1332.5, 500) - 6) < 0.01, "level with the neighbour on the edge");
        double last = 6;
        for (var x = 1337.5; x < 1600; x += 5)
        {
            double now = low.Sample(x, 500);
            Check.That(now <= last + 1e-3 && last - now <= 5 * TerrainSeams.Grade + 0.01, "a gentle fall away from the edge");
            last = now;
        }
        Check.That(low.Sample(2000, 500) == 0, "flat again far from the edge");
    }

    [Test]
    public static void SeamSmallSlopeStays()
    {
        var rasters = new Dictionary<(int I, int J), TerrainRaster> { [(0, 0)] = Flat(0, 0.8f), [(1, 0)] = Flat(1, 0) };
        Check.That(TerrainSeams.Level(rasters).Count == 0, "under a metre is a slope, not a step");
    }
}
