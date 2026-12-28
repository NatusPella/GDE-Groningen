namespace Gde.Baker.Models;

/// <summary>landmarks/herocity2_geom.js: plan geometry of clockwise polygons in the frame of a model (x, z).</summary>
internal static class CityPlan
{
    public static double SignedArea(IReadOnlyList<V2> p)
    {
        double a = 0;
        for (var i = 0; i < p.Count; i++)
        {
            var q = p[(i + 1) % p.Count];
            a += p[i].X * q.Y - q.X * p[i].Y;
        }
        return a / 2;
    }

    public static double Area(IReadOnlyList<V2> p) => Math.Abs(SignedArea(p));

    public static bool PointInPoly(double x, double z, IReadOnlyList<V2> p)
    {
        var inside = false;
        for (int i = 0, j = p.Count - 1; i < p.Count; j = i++)
        {
            V2 a = p[i], b = p[j];
            if ((a.Y > z) != (b.Y > z) && x < (b.X - a.X) * (z - a.Y) / (b.Y - a.Y) + a.X) inside = !inside;
        }
        return inside;
    }

    private static double Cross(V2 a, V2 b, V2 c) => (b.X - a.X) * (c.Y - a.Y) - (b.Y - a.Y) * (c.X - a.X);

    private static bool SegCross(V2 a, V2 b, V2 c, V2 d)
    {
        double d1 = Cross(a, b, c), d2 = Cross(a, b, d), d3 = Cross(c, d, a), d4 = Cross(c, d, b);
        return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9));
    }

    public static bool IsSimple(IReadOnlyList<V2> p)
    {
        var n = p.Count;
        if (n < 3) return false;
        for (var i = 0; i < n; i++)
        {
            V2 a = p[i], b = p[(i + 1) % n];
            for (var j = i + 2; j < n; j++)
            {
                if (i == 0 && j == n - 1) continue;
                if (SegCross(a, b, p[j], p[(j + 1) % n])) return false;
            }
        }
        return true;
    }

    /// <summary>Douglas-Peucker on a closed ring, then without near-straight corners and tiny edges.</summary>
    public static List<V2> SimplifyRing(IReadOnlyList<V2> p, double tol = 0.35, double minEdge = 0.8)
    {
        if (p.Count <= 4) return [.. p];
        int i0 = 0, i1 = 0;
        double best = -1;
        for (var i = 0; i < p.Count; i++)
            for (var j = i + 1; j < p.Count; j++)
            {
                var d = (p[i].X - p[j].X) * (p[i].X - p[j].X) + (p[i].Y - p[j].Y) * (p[i].Y - p[j].Y);
                if (d > best) (best, i0, i1) = (d, i, j);
            }

        List<V2> Dp(List<V2> pts)
        {
            if (pts.Count <= 2) return pts.Take(Math.Max(0, pts.Count - 1)).ToList();
            V2 a = pts[0], b = pts[^1];
            double md = -1;
            var mi = -1;
            var len = Jm.Hypot(b.X - a.X, b.Y - a.Y);
            if (len == 0) len = 1e-9;
            for (var i = 1; i < pts.Count - 1; i++)
            {
                var d = Math.Abs(Cross(a, b, pts[i])) / len;
                if (d > md) (md, mi) = (d, i);
            }
            if (md <= tol) return [a];
            return [.. Dp(pts.GetRange(0, mi + 1)), .. Dp(pts.GetRange(mi, pts.Count - mi))];
        }

        var r = p.Skip(i0).Concat(p.Take(i0)).ToList();
        var k = (i1 - i0 + p.Count) % p.Count;
        var first = r.GetRange(0, k + 1);
        List<V2> second = [.. r.GetRange(k, r.Count - k), r[0]];
        List<V2> result = [.. Dp(first), .. Dp(second)];
        var changed = true;
        while (changed && result.Count > 3)
        {
            changed = false;
            for (var i = 0; i < result.Count; i++)
            {
                V2 a = result[(i + result.Count - 1) % result.Count], b = result[i], c = result[(i + 1) % result.Count];
                double l1 = Jm.Hypot(b.X - a.X, b.Y - a.Y), l2 = Jm.Hypot(c.X - b.X, c.Y - b.Y);
                var product = l1 * l2;
                var sin = Math.Abs(Cross(a, b, c)) / (product == 0 ? 1e-9 : product);
                if (sin < 0.02 || l2 < minEdge)
                {
                    result.RemoveAt(i);
                    changed = true;
                    break;
                }
            }
        }
        return result;
    }

    /// <summary>Mitre offset (d &gt; 0 outward); null when the result is no simple polygon of the same orientation.</summary>
    public static List<V2>? Offset(IReadOnlyList<V2> p, double d)
    {
        var n = p.Count;
        var normals = new V2[n];
        for (var i = 0; i < n; i++)
        {
            V2 a = p[i], b = p[(i + 1) % n];
            var len = Jm.Hypot(b.X - a.X, b.Y - a.Y);
            if (len == 0) len = 1e-9;
            normals[i] = new(-(b.Y - a.Y) / len, (b.X - a.X) / len);
        }
        var result = new List<V2>(n);
        for (var i = 0; i < n; i++)
        {
            V2 m = normals[(i + n - 1) % n], k = normals[i];
            var den = 1 + m.X * k.X + m.Y * k.Y;
            if (den < 0.12) return null;
            result.Add(new(p[i].X + d * (m.X + k.X) / den, p[i].Y + d * (m.Y + k.Y) / den));
        }
        if (!IsSimple(result)) return null;
        double a0 = SignedArea(p), a1 = SignedArea(result);
        if (a0 * a1 <= 0 || (d < 0 && Math.Abs(a1) >= Math.Abs(a0))) return null;
        for (var i = 0; i < n; i++)
        {
            V2 a = p[i], b = p[(i + 1) % n], c = result[i], e = result[(i + 1) % n];
            if ((b.X - a.X) * (e.X - c.X) + (b.Y - a.Y) * (e.Y - c.Y) <= 0) return null;
        }
        return result;
    }

    /// <summary>edgeFrames: the edges of a clockwise polygon as wall frames, with the number of the edge.</summary>
    public static List<(int I, Frame F)> EdgeFrames(IReadOnlyList<V2> p, double y = 0)
    {
        var result = new List<(int, Frame)>(p.Count);
        for (var i = 0; i < p.Count; i++)
        {
            V2 a = p[i], b = p[(i + 1) % p.Count];
            var len = Jm.Hypot(b.X - a.X, b.Y - a.Y);
            if (len < 1e-6) continue;
            double ux = (b.X - a.X) / len, uz = (b.Y - a.Y) / len;
            result.Add((i, new Frame(new(a.X, y, a.Y), new(ux, 0, uz), new(0, 1, 0), new(-uz, 0, ux), len)));
        }
        return result;
    }

    /// <summary>Deterministic spots for a w x d box with clearance from every edge.</summary>
    public static List<V2> RoofSpots(IReadOnlyList<V2> p, double w, double d, double clear, int n, double seed = 1)
    {
        double x0 = double.PositiveInfinity, x1 = double.NegativeInfinity, z0 = double.PositiveInfinity, z1 = double.NegativeInfinity;
        foreach (var q in p)
        {
            x0 = Math.Min(x0, q.X);
            x1 = Math.Max(x1, q.X);
            z0 = Math.Min(z0, q.Y);
            z1 = Math.Max(z1, q.Y);
        }
        bool Fits(double x, double z) =>
            PointInPoly(x - (w / 2 + clear), z - (d / 2 + clear), p) && PointInPoly(x + (w / 2 + clear), z - (d / 2 + clear), p)
            && PointInPoly(x + (w / 2 + clear), z + (d / 2 + clear), p) && PointInPoly(x - (w / 2 + clear), z + (d / 2 + clear), p);
        var result = new List<V2>();
        var s = (seed * 9301 + 49297) % 233280;
        double Next()
        {
            s = (s * 9301 + 49297) % 233280;
            return s / 233280;
        }
        for (var t = 0; t < 400 && result.Count < n; t++)
        {
            var x = x0 + Next() * (x1 - x0);
            var z = z0 + Next() * (z1 - z0);
            if (!Fits(x, z)) continue;
            if (result.Any(q => Math.Abs(q.X - x) < w + 1.2 && Math.Abs(q.Y - z) < d + 1.2)) continue;
            result.Add(new(x, z));
        }
        return result;
    }
}
