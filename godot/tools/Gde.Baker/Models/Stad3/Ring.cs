namespace Gde.Baker.Models;

/// <summary>A wall frame of a ring edge or a run of it: u along the wall, n outward; A and B the ends of the edge.</summary>
internal sealed record OfficeWall(Frame F, double L, double Lo, double Hi, V2 A, V2 B);

/// <summary>stad3kit.js: the outline geometry of the office buildings (counter clockwise rings in x, z).</summary>
internal static class Ring
{
    public static double Area(IReadOnlyList<V2> r) => CityPlan.SignedArea(r);

    public static List<V2> Ccw(IReadOnlyList<V2> r) => Area(r) >= 0 ? [.. r] : r.Reverse().ToList();

    private static bool Collinear(List<V2> r, int i)
    {
        V2 a = r[(i + r.Count - 1) % r.Count], b = r[i], c = r[(i + 1) % r.Count];
        return Math.Abs((b.X - a.X) * (c.Y - a.Y) - (b.Y - a.Y) * (c.X - a.X)) < 1e-6;
    }

    private static void DropCollinear(List<V2> r)
    {
        for (var again = true; again && r.Count > 3;)
        {
            again = false;
            for (var i = 0; i < r.Count && r.Count > 3; i++)
                if (Collinear(r, i))
                {
                    r.RemoveAt(i);
                    i--;
                    again = true;
                }
        }
    }

    // keep the part where nx*x + nz*z <= c
    private static List<V2> Clip(IReadOnlyList<V2> ring, double nx, double nz, double c)
    {
        var result = new List<V2>();
        double D(V2 p) => nx * p.X + nz * p.Y - c;
        for (var i = 0; i < ring.Count; i++)
        {
            V2 p = ring[i], q = ring[(i + 1) % ring.Count];
            double dp = D(p), dq = D(q);
            if (dp <= 0) result.Add(p);
            if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0))
            {
                var t = dp / (dp - dq);
                result.Add(new(p.X + (q.X - p.X) * t, p.Y + (q.Y - p.Y) * t));
            }
        }
        var kept = new List<V2>();
        foreach (var p in result)
            if (kept.Count == 0 || Jm.Hypot(kept[^1].X - p.X, kept[^1].Y - p.Y) > 1e-4) kept.Add(p);
        if (kept.Count > 1 && Jm.Hypot(kept[0].X - kept[^1].X, kept[0].Y - kept[^1].Y) < 1e-4) kept.RemoveAt(kept.Count - 1);
        return kept;
    }

    /// <summary>sliceAxis: the slice lo..hi of a ring along axis 0 (x) or 1 (z), as a list of simple rings.</summary>
    public static List<List<V2>> SliceAxis(IReadOnlyList<V2> ring, int axis, double lo, double hi)
    {
        double nx = axis == 0 ? 1 : 0, nz = axis == 0 ? 0 : 1;
        var clipped = Clip(Clip(ring, nx, nz, hi), -nx, -nz, -lo);
        var result = new List<List<V2>>();
        if (clipped.Count < 3) return result;
        double Along(V2 p) => axis == 0 ? p.X : p.Y;
        double Cross(V2 p) => axis == 0 ? p.Y : p.X;
        var edges = clipped.Select((p, i) => (P: p, Q: clipped[(i + 1) % clipped.Count])).ToList();
        double[] lines = [lo, hi];
        bool OnLine((V2 P, V2 Q) e, double c) =>
            Math.Abs(Along(e.P) - c) < 1e-6 && Math.Abs(Along(e.Q) - c) < 1e-6 && Math.Abs(Cross(e.Q) - Cross(e.P)) > 1e-9;
        var keep = edges.Where(e => !lines.Any(c => OnLine(e, c))).ToList();
        V2 Point(double c, double u) => axis == 0 ? new(c, u) : new(u, c);
        foreach (var c in lines)
        {
            var on = edges.Where(e => OnLine(e, c)).ToList();
            if (on.Count == 0) continue;
            var zs = on.SelectMany(e => (double[])[Cross(e.P), Cross(e.Q)]).Select(v => Jm.Round(v * 1e6) / 1e6).Distinct().OrderBy(v => v).ToList();
            for (var i = 0; i + 1 < zs.Count; i++)
            {
                var net = 0;
                double a0 = zs[i], a1 = zs[i + 1], mid = (a0 + a1) / 2;
                foreach (var e in on)
                {
                    double m0 = Math.Min(Cross(e.P), Cross(e.Q)), m1 = Math.Max(Cross(e.P), Cross(e.Q));
                    if (mid > m0 && mid < m1) net += Cross(e.Q) > Cross(e.P) ? 1 : -1;
                }
                if (net > 0) keep.Add((Point(c, a0), Point(c, a1)));
                else if (net < 0) keep.Add((Point(c, a1), Point(c, a0)));
            }
        }
        // relink the directed edges into loops
        (long, long) Key(V2 p) => ((long)Jm.Round(p.X * 1e4), (long)Jm.Round(p.Y * 1e4));
        var from = new Dictionary<(long, long), List<int>>();
        for (var i = 0; i < keep.Count; i++)
        {
            var k = Key(keep[i].P);
            if (!from.TryGetValue(k, out var list)) from[k] = list = [];
            list.Add(i);
        }
        var used = new bool[keep.Count];
        for (var start = 0; start < keep.Count; start++)
        {
            if (used[start]) continue;
            List<V2> loop = [keep[start].P];
            var e = start;
            for (var guard = 0; guard < keep.Count + 2; guard++)
            {
                used[e] = true;
                var next = -1;
                if (from.TryGetValue(Key(keep[e].Q), out var list))
                    foreach (var i in list)
                        if (!used[i])
                        {
                            next = i;
                            break;
                        }
                if (next < 0) break;
                loop.Add(keep[next].P);
                e = next;
            }
            var r = loop.Where((p, i) => i == 0 || Jm.Hypot(p.X - loop[i - 1].X, p.Y - loop[i - 1].Y) > 1e-4).ToList();
            DropCollinear(r);
            if (r.Count >= 3 && Area(r) > 0.05) result.Add(r);
        }
        return result;
    }

    /// <summary>The miter offset of a ring by d metres (positive grows), the miter capped.</summary>
    public static List<V2> Grow(IReadOnlyList<V2> ring, double d)
    {
        var n = ring.Count;
        var result = new List<V2>(n);
        for (var i = 0; i < n; i++)
        {
            V2 a = ring[(i + n - 1) % n], b = ring[i], c = ring[(i + 1) % n];
            double e1x = b.X - a.X, e1y = b.Y - a.Y, e2x = c.X - b.X, e2y = c.Y - b.Y;
            double l1 = Jm.Hypot(e1x, e1y), l2 = Jm.Hypot(e2x, e2y);
            if (l1 == 0) l1 = 1;
            if (l2 == 0) l2 = 1;
            double n1x = e1y / l1, n1y = -e1x / l1, n2x = e2y / l2, n2y = -e2x / l2;
            double bx = n1x + n2x, bz = n1y + n2y;
            var k = 1 + n1x * n2x + n1y * n2y;
            if (k < 0.3)
            {
                bx = n2x * 2;
                bz = n2y * 2;
                result.Add(new(b.X + bx * d * 0.5, b.Y + bz * d * 0.5));
                continue;
            }
            result.Add(new(b.X + bx / k * d, b.Y + bz / k * d));
        }
        return result;
    }

    /// <summary>The ring set back by d, or null when that is no longer a simple ring.</summary>
    public static List<V2>? SafeInset(IReadOnlyList<V2> ring, double d)
    {
        var g = Grow(ring, -d);
        double a0 = Math.Abs(Area(ring)), a1 = Area(g);
        if (a1 < 0.35 * a0 || a1 <= 0.3) return null;
        return HeroKit.Triangulate(g.Select(p => new V2(p.Y, p.X)).ToList()).Count == g.Count - 2 ? g : null;
    }

    public static bool Contains(double x, double z, IReadOnlyList<V2> ring)
    {
        var inside = false;
        for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
        {
            V2 a = ring[i], b = ring[j];
            if ((a.Y > z) != (b.Y > z) && x < (b.X - a.X) * (z - a.Y) / (b.Y - a.Y) + a.X) inside = !inside;
        }
        return inside;
    }

    /// <summary>edgeFrames: u runs along the wall from the end of the edge back to its start.</summary>
    public static List<(Frame F, V2 A, V2 B, double L)> Edges(IReadOnlyList<V2> ring)
    {
        var result = new List<(Frame, V2, V2, double)>();
        for (var i = 0; i < ring.Count; i++)
        {
            V2 a = ring[i], b = ring[(i + 1) % ring.Count];
            double dx = b.X - a.X, dz = b.Y - a.Y, len = Jm.Hypot(dx, dz);
            if (len < 0.8) continue;
            result.Add((new Frame(new(b.X, 0, b.Y), new(-dx / len, 0, -dz / len), new(0, 1, 0), new(dz / len, 0, -dx / len), len), a, b, len));
        }
        return result;
    }

    /// <summary>The part u0.. of a wall frame, len long.</summary>
    public static Frame Run(Frame f, double u0, double len) => f with { O = new(f.O.X + f.U.X * u0, f.O.Y, f.O.Z + f.U.Z * u0), Len = len };
}
