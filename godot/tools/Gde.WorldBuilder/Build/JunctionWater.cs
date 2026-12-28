namespace Gde.WorldBuilder;

/// <summary>The water bitten back at a junction of car roads at ground level (worldbuilder.js clearJunctionWater).</summary>
internal static class JunctionWater
{
    private const double Bank = 1;

    private sealed class End
    {
        public double X, Y, N, W;
        public bool Raised;
    }

    private static bool AtGround(Row r, int end)
    {
        if (r.Get("z") is not { } z) return true;
        var h = z is double[] d ? (end < d.Length ? d[end] : double.NaN) : end < ((List<object?>)z).Count ? ((List<object?>)z)[end] as double? ?? double.NaN : double.NaN;
        return !double.IsFinite(h) || (h >= -1 && h <= 1.5);
    }

    private static List<(double X, double Y, double R)> Disks(IEnumerable<Row> roads)
    {
        var ends = new OrderedDictionary<(double, double), End>();
        foreach (var r in roads)
        {
            if (r.Str("cat") is not ("major" or "normal" or "minor") || r.Get("pts") is not double[][] pts || pts.Length < 2) continue;
            foreach (var end in new[] { 0, pts.Length - 1 })
            {
                var p = pts[end];
                // (+ 0.0 turns -0 into 0: JavaScript's key writes both as "0")
                var key = (JsMath.Round(p[0]) + 0.0, JsMath.Round(p[1]) + 0.0);
                if (!ends.TryGetValue(key, out var e)) ends[key] = e = new End { X = p[0], Y = p[1] };
                e.N++;
                e.W = Math.Max(e.W, r.Dbl("width") is { } w && w != 0 ? w : 6);
                if (Js.Truthy(r.Get("bridge")) || Js.Truthy(r.Get("tunnel")) || (r.Dbl("layer") ?? 0) > 0 || !AtGround(r, end)) e.Raised = true;
            }
        }
        return ends.Values.Where(e => e.N >= 3 && !e.Raised).Select(e => (e.X, e.Y, e.W / 2 + Bank)).ToList();
    }

    private static double[][]? Bite(double[][] p, (double X, double Y, double R) d)
    {
        var result = new List<double[]>();
        var moved = false;
        double? lastA = null;
        var rr = d.R + 0.02;
        void Push(double x, double y)
        {
            double[] q = [Js.R2(x), Js.R2(y)];
            if (result.Count == 0 || result[^1][0] != q[0] || result[^1][1] != q[1]) result.Add(q);
        }
        void Put(double x, double y)
        {
            double dx = x - d.X, dy = y - d.Y;
            if (JsMath.Hypot(dx, dy) >= d.R) { lastA = null; Push(x, y); return; }
            moved = true;
            var a = FdLibm.Atan2(dy, dx);
            if (lastA is { } from)
            {
                var da = a - from;
                if (da > Math.PI) da -= 2 * Math.PI;
                else if (da < -Math.PI) da += 2 * Math.PI;
                var n = Math.Ceiling(Math.Abs(da) * rr / 0.5);
                for (var k = 1; k < n; k++)
                {
                    var t = from + da * k / n;
                    Push(d.X + FdLibm.Cos(t) * rr, d.Y + FdLibm.Sin(t) * rr);
                }
            }
            lastA = a;
            Push(d.X + FdLibm.Cos(a) * rr, d.Y + FdLibm.Sin(a) * rr);
        }
        for (var i = 0; i < p.Length - 1; i++)
        {
            double[] a = p[i], b = p[i + 1];
            if (Geometry.SegDist(d.X, d.Y, a[0], a[1], b[0], b[1]) >= d.R) { lastA = null; Push(a[0], a[1]); continue; }
            Put(a[0], a[1]);
            double ex = b[0] - a[0], ey = b[1] - a[1], fx = a[0] - d.X, fy = a[1] - d.Y;
            double qa = ex * ex + ey * ey, qb = 2 * (fx * ex + fy * ey), qc = fx * fx + fy * fy - d.R * d.R, disc = qb * qb - 4 * qa * qc;
            if (qa < 1e-12 || disc <= 0) continue;
            double t0 = Math.Max(0, (-qb - Math.Sqrt(disc)) / (2 * qa)), t1 = Math.Min(1, (-qb + Math.Sqrt(disc)) / (2 * qa));
            if (t1 <= t0) continue;
            var steps = Math.Max(1, Math.Ceiling(Math.Sqrt(qa) * (t1 - t0) / 0.5));
            for (var k = 0; k <= steps; k++)
            {
                var t = t0 + (t1 - t0) * k / steps;
                if (t > 0 && t < 1) Put(a[0] + ex * t, a[1] + ey * t);
            }
        }
        if (!moved) return null;
        var s = p[0];
        if (lastA is not null && JsMath.Hypot(s[0] - d.X, s[1] - d.Y) < d.R) Put(s[0], s[1]);
        double[] first = result[0], last = result[^1];
        if (first[0] != last[0] || first[1] != last[1]) result.Add([first[0], first[1]]);
        return result.Count >= 4 ? result.ToArray() : null;
    }

    public static int Clear(IEnumerable<Row> roads, IReadOnlyList<Row> water)
    {
        var disks = Disks(roads);
        if (disks.Count == 0 || water.Count == 0) return 0;
        var bitten = 0;
        foreach (var w in water)
        {
            if (w.Get("pts") is not double[][] pts || pts.Length < 4) continue;
            double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
            foreach (var p in pts)
            {
                if (p[0] < x0) x0 = p[0];
                if (p[0] > x1) x1 = p[0];
                if (p[1] < y0) y0 = p[1];
                if (p[1] > y1) y1 = p[1];
            }
            var hit = false;
            foreach (var d in disks)
            {
                if (d.X + d.R < x0 || d.X - d.R > x1 || d.Y + d.R < y0 || d.Y - d.R > y1) continue;
                var ring = (double[][])w["pts"]!;
                if (Geometry.InRing(d.X, d.Y, ring)) continue;
                if (Bite(ring, d) is { } cut) { w["pts"] = cut; hit = true; }
            }
            if (hit) bitten++;
        }
        return bitten;
    }
}
