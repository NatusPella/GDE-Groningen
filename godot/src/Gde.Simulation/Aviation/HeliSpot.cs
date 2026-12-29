namespace Gde.Aviation;

/// <summary>Where the mission helicopter appears (helispawn.js): never through one that already stands there.</summary>
public static class HeliSpot
{
    public const double Clear = 13;

    public static (double X, double Y) Find(double x, double y, double angle, IReadOnlyList<(double X, double Y)> blockers)
    {
        bool Free(double px, double py) => blockers.All(b => (b.X - px) * (b.X - px) + (b.Y - py) * (b.Y - py) >= Clear * Clear);
        if (Free(x, y)) return (x, y);
        foreach (var r in (ReadOnlySpan<double>)[Clear + 2, Clear * 1.6, Clear * 2.2, Clear * 3])
            for (var k = 0; k < 12; k++)
            {
                var a = angle + Math.PI / 2 + (k % 2 == 1 ? 1 : -1) * Math.Ceiling(k / 2.0) * (Math.PI / 6);
                double px = x + Math.Cos(a) * r, py = y + Math.Sin(a) * r;
                if (Free(px, py)) return (px, py);
            }
        return (x, y);
    }
}
