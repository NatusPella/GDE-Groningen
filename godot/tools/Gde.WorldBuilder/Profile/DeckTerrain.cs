namespace Gde.WorldBuilder.Profile;

/// <summary>game/js/deckterrain.js: the terrain a bridge or tunnel is measured from. The sampler is passed in.</summary>
internal static class DeckTerrain
{
    private const double Deadband = 0.05;

    public readonly record struct Profile(double[] Cum, double Len, double A, double B);

    public static Profile Of(double[][] pts, Func<double, double, double> terrainAt)
    {
        var cum = new double[pts.Length];
        for (var i = 1; i < pts.Length; i++) cum[i] = cum[i - 1] + M.Hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        double[] p0 = pts[0], p1 = pts[^1];
        return new Profile(cum, cum[^1], terrainAt(p0[0], p0[1]), terrainAt(p1[0], p1[1]));
    }

    // the nearest segment of the polyline and the place on it
    private static (int I, double T, double L2) Segment(double[][] pts, double x, double y)
    {
        var best = double.PositiveInfinity;
        (int, double, double) at = (-1, 0, 0);
        for (var i = 0; i + 1 < pts.Length; i++)
        {
            double ax = pts[i][0], ay = pts[i][1], dx = pts[i + 1][0] - ax, dy = pts[i + 1][1] - ay, l2 = dx * dx + dy * dy;
            var t = l2 > 1e-9 ? M.Clamp01(((x - ax) * dx + (y - ay) * dy) / l2) : 0;
            var d = M.Hypot(x - ax - dx * t, y - ay - dy * t);
            if (d < best) { best = d; at = (i, t, l2); }
        }
        return at;
    }

    public static double ArcPosition(double[][] pts, double[] cum, double x, double y)
    {
        var (i, t, l2) = Segment(pts, x, y);
        return i < 0 ? 0 : cum[i] + t * Math.Sqrt(l2);
    }

    public static double DeckTerrainAt(double[][] pts, in Profile p, double x, double y, double ground)
    {
        var s = p.Len > 0 ? ArcPosition(pts, p.Cum, x, y) / p.Len : 0;
        var line = p.A + (p.B - p.A) * s;
        return line + Math.Max(0, ground - line - Deadband);
    }

    /// <summary>The terrain a road that is no deck is measured from: straight between its vertex heights.</summary>
    public static double RoadTerrainAt(double[][] pts, double[] heights, double x, double y)
    {
        var (i, t, _) = Segment(pts, x, y);
        return i < 0 ? heights[0] : heights[i] + (heights[i + 1] - heights[i]) * t;
    }

    /// <summary>The terrain every vertex of a deck is measured from.</summary>
    public static double[] DeckRefs(double[][] pts, Func<double, double, double> terrainAt)
    {
        var p = Of(pts, terrainAt);
        return pts.Select((q, i) =>
        {
            var line = p.Len > 0 ? p.A + (p.B - p.A) * (p.Cum[i] / p.Len) : p.A;
            return line + Math.Max(0, terrainAt(q[0], q[1]) - line - Deadband);
        }).ToArray();
    }
}
