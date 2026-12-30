namespace Gde.WorldBuilder.City;

/// <summary>
/// game/js/rampartsynth.js (#1221): a foot or cycle path that runs as a ring round a monument gets a height profile of
/// its own, an earth wall with a ramp at both ends. The only monument area with one is Vesting Bourtange
/// (heritagearea.js).
/// </summary>
internal static class Rampart
{
    private const double X = 42470, Y = 22800, Radius = 235, Height = 2.8, RingMin = 95, RingMax = 175, MinLength = 40, Ramp = 14;

    /// <summary>The height of every point of the road, or null when it gets no wall.</summary>
    public static double[]? SynthProfile(Row road)
    {
        if (road.Str("cat") is not ("foot" or "cycle" or "path")) return null;
        var pts = Js.Points(road["pts"]);
        if (pts.Length < 2) return null;
        double mx = pts.Sum(p => p[0]) / pts.Length, my = pts.Sum(p => p[1]) / pts.Length;
        if (JsMath.Hypot(mx - X, my - Y) > Radius) return null;
        if (!pts.All(p => JsMath.Hypot(p[0] - X, p[1] - Y) is >= RingMin and <= RingMax)) return null;
        var along = new double[pts.Length];
        for (var i = 1; i < pts.Length; i++)
            along[i] = along[i - 1] + JsMath.Hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        var length = along[^1];
        if (length < MinLength || !IsRingPath(pts)) return null;
        var ramp = Math.Min(Ramp, length / 2);
        return along.Select(c =>
        {
            var t = Math.Max(0, Math.Min(1, ramp > 0 ? Math.Min(c, length - c) / ramp : 1));
            return Height * (t * t * (3 - 2 * t));
        }).ToArray();
    }

    // more along the ring than towards the centre: on average at least about 55 degrees from the radius
    private static bool IsRingPath(double[][] pts)
    {
        double tangent = 0, total = 0;
        for (var i = 1; i < pts.Length; i++)
        {
            double dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1], length = JsMath.Hypot(dx, dy);
            if (length < 1e-6) continue;
            double mx = (pts[i][0] + pts[i - 1][0]) / 2 - X, my = (pts[i][1] + pts[i - 1][1]) / 2 - Y, radius = JsMath.Hypot(mx, my);
            if (radius < 1e-6) continue;
            tangent += Math.Abs(dx * my - dy * mx) / (length * radius) * length;
            total += length;
        }
        return total > 0 && tangent / total >= 0.82;
    }
}
