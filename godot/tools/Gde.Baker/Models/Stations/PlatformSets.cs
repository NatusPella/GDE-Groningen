namespace Gde.Baker;

/// <summary>A canopy with a clock on a platform: its middle, the height of the platform floor and its size.</summary>
internal readonly record struct PlatformSpot(double X, double Y, double Z, double Angle, double Len, double Wid);

/// <summary>
/// herostations_platform.js: where the platform sets stand on the platform strips of the map (#1740). A row of a strip is
/// [x, y, half width, height of the floor]. A roof stays 0.55 m inside the platform edge, so it never reaches the track,
/// keeps out of the ends (ramps and stairs) and out of the roofs and station buildings that already have a model.
/// </summary>
internal static class PlatformSets
{
    public const double Height = 4.4, Margin = 0.55, EndKeep = 8;
    private const double Step = 32;

    public static List<PlatformSpot> On(IEnumerable<(string Id, double[][] Line)> rows)
    {
        var spots = new List<PlatformSpot>();
        var fixedRects = StationData.Buildings.Concat(StationData.Roofs).ToArray();
        foreach (var (id, line) in rows)
        {
            var length = 0.0;
            for (var i = 0; i + 1 < line.Length; i++) length += double.Hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]);
            if (line.Length < 2 || length < 24) continue;
            var halt = id.StartsWith("halte-", StringComparison.Ordinal);
            var len = halt ? 10.0 : 12;
            var usable = length - 2 * EndKeep;
            var n = halt ? 2 : (int)Math.Clamp(Math.Floor(usable / Step + 0.5), 1, 8);
            for (var k = 0; k < n; k++)
            {
                var s = halt ? length * (k == 0 ? 0.2 : 0.8) : EndKeep + (k + 0.5) * usable / n;
                var c = At(line, s);
                // the narrowest half width under the set
                var half = Math.Min(c.Half, Math.Min(At(line, Math.Max(0, s - len / 2)).Half, At(line, Math.Min(length, s + len / 2)).Half));
                var wid = Math.Floor((half - Margin) * 4) / 2;
                if (wid < 1.5 || fixedRects.Any(r => Over(r, c.X, c.Y, len / 2 + 1))) continue;
                spots.Add(new(c.X, c.Y, c.Z, c.Angle, len, Math.Min(4.5, wid)));
            }
        }
        return spots;
    }

    private static bool Over(StationRect r, double x, double y, double margin)
    {
        double c = Math.Cos(r.Angle), s = Math.Sin(r.Angle), dx = x - r.X, dy = y - r.Y;
        return Math.Abs(c * dx + s * dy) <= r.Len / 2 + margin && Math.Abs(-s * dx + c * dy) <= r.Wid / 2 + margin;
    }

    // the point at distance s along a strip
    private static (double X, double Y, double Half, double Z, double Angle) At(double[][] p, double s)
    {
        var done = 0.0;
        for (var i = 0; ; i++)
        {
            double[] a = p[i], b = p[i + 1];
            var l = double.Hypot(b[0] - a[0], b[1] - a[1]);
            if (i + 2 < p.Length && (l < 1e-6 || s > done + l))
            {
                done += l;
                continue;
            }
            var t = l < 1e-6 ? 0 : Math.Clamp((s - done) / l, 0, 1);
            double Mix(int k) => a[k] + (b[k] - a[k]) * t;
            return (Mix(0), Mix(1), Mix(2), Mix(3), Math.Atan2(b[1] - a[1], b[0] - a[0]));
        }
    }
}
