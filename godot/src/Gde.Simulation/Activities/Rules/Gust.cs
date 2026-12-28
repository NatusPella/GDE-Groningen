namespace Gde.Activities;

/// <summary>Gusts drifting over the water as darker bands (game/js/zeilwedstrijd.js): value noise of place and time.</summary>
public static class Gust
{
    public const double Min = 0.72, Max = 1.38, Size = 90, Drift = 0.8, Dark = 1.1;

    private static double Hash(int i, int j)
    {
        var h = unchecked(i * 374761393 + j * 668265263);
        h = unchecked((h ^ (int)((uint)h >> 13)) * 1274126177);
        return (uint)(h ^ (int)((uint)h >> 16)) / 4294967296.0;
    }

    private static double Smooth(double t) => t * t * (3 - 2 * t);

    private static double Noise(double x, double y)
    {
        int i = (int)Math.Floor(x), j = (int)Math.Floor(y);
        double fx = Smooth(x - i), fy = Smooth(y - j);
        double a = Hash(i, j), b = Hash(i + 1, j), c = Hash(i, j + 1), d = Hash(i + 1, j + 1);
        return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
    }

    /// <summary>Share of the wind speed at a spot; the pattern moves with the wind.</summary>
    public static double Factor(double x, double y, double time, Wind wind)
    {
        var to = wind.From + Math.PI;
        var v = wind.Speed * Drift;
        double px = x - Math.Cos(to) * v * time, py = y - Math.Sin(to) * v * time;
        var n = 0.65 * Noise(px / Size, py / Size) + 0.35 * Noise(px / (Size * 0.37) + 31, py / (Size * 0.37) + 17);
        return Min + (Max - Min) * n;
    }
}
