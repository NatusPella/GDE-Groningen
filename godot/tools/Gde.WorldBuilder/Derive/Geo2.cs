namespace Gde.WorldBuilder.Derive;

/// <summary>A feature of one pack as build_corridor.mjs features() makes it; Line is the waterway a water row came from.</summary>
internal sealed record PackFeature(string Kind, Row Row, Row? Line = null);

/// <summary>Row access and the small geometry the derivation shares (game/js/util.js, polygon.js, waterlevels.js).</summary>
internal static class Geo2
{
    public static double[][] Pts(this Row r) => (double[][])r["pts"]!;

    public static double? N(this Row r, string key) => r.Get(key) switch { double d => d, int i => i, long l => l, _ => null };

    public static bool Has(this Row r, string key) => Js.Truthy(r.Get(key));

    public static bool AnyAbsAbove(object? z, double limit) => z switch
    {
        double[] d => d.Any(v => Math.Abs(v) > limit),
        System.Collections.IEnumerable list => list.Cast<object?>().Any(v => v is double d && Math.Abs(d) > limit),
        _ => false,
    };

    public static double[] Bounds(double[][] p)
    {
        double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
        foreach (var q in p)
        {
            if (q[0] < x0) x0 = q[0];
            if (q[0] > x1) x1 = q[0];
            if (q[1] < y0) y0 = q[1];
            if (q[1] > y1) y1 = q[1];
        }
        return [x0, y0, x1, y1];
    }

    public static bool InRing(double x, double y, double[][] p) => Geometry.InRing(x, y, p);

    public static double PathLength(IReadOnlyList<double[]> p)
    {
        double l = 0;
        for (var i = 1; i < p.Count; i++) l += JsMath.Hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
        return l;
    }

    /// <summary>The squared distance to a segment as derive_tiles.mjs and road_facades.mjs write it.</summary>
    public static double SegDist2(double x, double y, double[] a, double[] b)
    {
        double dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
        if (l2 == 0) l2 = 1e-9;
        var t = Math.Max(0, Math.Min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2));
        double ex = a[0] + dx * t - x, ey = a[1] + dy * t - y;
        return ex * ex + ey * ey;
    }

    /// <summary>closestPointOnSegment of game/js/util.js.</summary>
    public static (double X, double Y, double T, double Dist2) Closest(double px, double py, double ax, double ay, double bx, double by)
    {
        double abx = bx - ax, aby = by - ay, len2 = abx * abx + aby * aby;
        var t = len2 > 1e-9 ? ((px - ax) * abx + (py - ay) * aby) / len2 : 0;
        t = t <= 0 ? 0 : t >= 1 ? 1 : t;
        double cx = ax + abx * t, cy = ay + aby * t, dx = px - cx, dy = py - cy;
        return (cx, cy, t, dx * dx + dy * dy);
    }

    /// <summary>waterPolyIn of game/js/waterlevels.js: the bounds it computes stay on the water row (and so end up in the tile).</summary>
    public static Row? WaterPolyIn(IEnumerable<Row> water, double x, double y)
    {
        foreach (var w in water)
        {
            var b = BoundsOnRow(w);
            if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
            if (InRing(x, y, w.Pts())) return w;
        }
        return null;
    }

    public static double[] BoundsOnRow(Row w)
    {
        if (w.Get("bounds") is double[] have) return have;
        var b = Bounds(w.Pts());
        w["bounds"] = b;
        return b;
    }

    // ---------------------------------------------------------------- ribbons

    private static double[]? SegCut(double[] a, double[] b, double[] c, double[] d)
    {
        double rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], den = rx * sy - ry * sx;
        if (Math.Abs(den) < 1e-9) return null;
        double t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
        return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6 ? [a[0] + rx * t, a[1] + ry * t] : null;
    }

    private static bool SelfIntersects(IReadOnlyList<double[]> p)
    {
        var n = p.Count - 1;
        if (n > 800) return false;
        for (var i = 0; i < n; i++)
            for (var j = i + 2; j < n; j++)
            {
                if (i == 0 && j == n - 1) continue;
                if (SegCut(p[i], p[i + 1], p[j], p[j + 1]) is not null) return true;
            }
        return false;
    }

    private static List<double[]> CutLoops(IEnumerable<double[]> line)
    {
        var result = line.ToList();
        for (var guard = 0; guard < 40; guard++)
        {
            var hit = false;
            for (var i = 0; i + 1 < result.Count && !hit; i++)
                for (var j = i + 2; j + 1 < result.Count; j++)
                {
                    if (SegCut(result[i], result[i + 1], result[j], result[j + 1]) is not { } x) continue;
                    result.RemoveRange(i + 1, j - i);
                    result.Insert(i + 1, [Js.R2(x[0]), Js.R2(x[1])]);
                    hit = true;
                    break;
                }
            if (!hit) break;
        }
        return result;
    }

    private static double Area(IReadOnlyList<double[]> q)
    {
        double t = 0;
        for (int i = 0, j = q.Count - 1; i < q.Count; j = i++) t += q[j][0] * q[i][1] - q[i][0] * q[j][1];
        return Math.Abs(t / 2);
    }

    /// <summary>repairRibbonRing of game/js/waterlevels.js.</summary>
    private static double[][] RepairRibbonRing(double[][] p)
    {
        if (p.Length < 7 || p.Length % 2 == 0 || !SelfIntersects(p)) return p;
        var n = (p.Length - 1) / 2;
        var left = CutLoops(p[..n]);
        var right = CutLoops(p[n..(2 * n)].Reverse());
        right.Reverse();
        List<double[]> ring = [.. left, .. right];
        ring.Add(ring[0]);
        if (!SelfIntersects(ring)) return ring.ToArray();
        var all = CutLoops(ring.Take(ring.Count - 1));
        all.Add(all[0]);
        return !SelfIntersects(all) && Area(all) >= 0.8 * Area(p) ? all.ToArray() : p;
    }

    /// <summary>A line as a polygon strip of half width hw (derive_tiles.mjs ribbon; hws: a half width per point).</summary>
    public static double[][] Strip(IReadOnlyList<double[]> p, Func<int, double> hw)
    {
        var left = new List<double[]>();
        var right = new List<double[]>();
        for (var i = 0; i < p.Count; i++)
        {
            double[] a = p[Math.Max(0, i - 1)], b = p[Math.Min(p.Count - 1, i + 1)];
            double dx = b[0] - a[0], dy = b[1] - a[1], l = JsMath.Hypot(dx, dy);
            if (l == 0 || double.IsNaN(l)) l = 1;
            double nx = -dy / l, ny = dx / l, h = hw(i);
            left.Add([Js.R2(p[i][0] + nx * h), Js.R2(p[i][1] + ny * h)]);
            right.Add([Js.R2(p[i][0] - nx * h), Js.R2(p[i][1] - ny * h)]);
        }
        right.Reverse();
        return [.. left, .. right, left[0]];
    }

    public static double[][] Ribbon(IReadOnlyList<double[]> p, double hw) => RepairRibbonRing(Strip(p, _ => hw));
}
