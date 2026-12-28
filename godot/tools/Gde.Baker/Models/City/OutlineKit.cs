using static Gde.Baker.Models.HeroKit;

namespace Gde.Baker.Models;

/// <summary>Options of RoofOn (roofOn in herooutline.js).</summary>
internal sealed record Roofing
{
    public double Over = 0.5, Inset = 6, Pitch = 1.2;
    public int Colour = SlateDark, Group = HeroBuilder.Tile, Coping = Stone;
    public bool Flat;
}

/// <summary>Options of WindowsOn (windowsOn in herooutline.js).</summary>
internal sealed record OutlineWindows
{
    public double W = 1.3, H = 2.2, Pitch = 3.2, SillH = 0.9, D = 0.16, MinEdge = 2.6, LitShare = 0.3;
    public int Floors = 3, Surround = Sandstone;
    public bool Cross = true;
    public Opening? Kind;
    public Func<int, double, int, Frame, bool>? Skip;
}

/// <summary>
/// The tools for a model that follows the BAG outline of its building (game/js/landmarks/herooutline.js). A ring is the plan
/// as V2(x, z) in the model's frame.
/// </summary>
internal static class OutlineKit
{
    private const int PlainG = HeroBuilder.Plain, BrickG = HeroBuilder.Brick, GlassG = HeroBuilder.Glass, TileG = HeroBuilder.Tile,
        LitG = HeroBuilder.Lit;

    /// <summary>outlineFor(id): the outline scaled from its table footprint to the one the model stands on.</summary>
    public static List<V2> Outline(string id, HeroInput p)
    {
        var (len, wid, points) = CityOutlines.Of(id);
        double sx = p.Len / len, sz = p.Wid / wid;
        return Ccw(points.Select(q => new V2(q.X * sx, q.Y * sz)).ToList());
    }

    public static double Area(IReadOnlyList<V2> ring)
    {
        double s = 0;
        for (var i = 0; i < ring.Count; i++)
        {
            V2 a = ring[i], b = ring[(i + 1) % ring.Count];
            s += a.X * b.Y - b.X * a.Y;
        }
        return s / 2;
    }

    public static List<V2> Ccw(IReadOnlyList<V2> ring) => Area(ring) < 0 ? ring.Reverse().ToList() : [.. ring];

    public static bool Inside(IReadOnlyList<V2> ring, double x, double z)
    {
        var c = false;
        for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
        {
            V2 a = ring[i], b = ring[j];
            if (a.Y > z != b.Y > z && x < (b.X - a.X) * (z - a.Y) / (b.Y - a.Y) + a.X) c = !c;
        }
        return c;
    }

    private static double SegmentDistance(V2 p, V2 a, V2 b)
    {
        double dx = b.X - a.X, dz = b.Y - a.Y, l2 = dx * dx + dz * dz;
        var t = l2 != 0 ? Math.Max(0, Math.Min(1, ((p.X - a.X) * dx + (p.Y - a.Y) * dz) / l2)) : 0;
        return Jm.Hypot(p.X - a.X - t * dx, p.Y - a.Y - t * dz);
    }

    private static List<V2> Peucker(List<V2> points, double tolerance)
    {
        if (points.Count < 3) return points;
        var k = -1;
        double far = 0;
        for (var i = 1; i < points.Count - 1; i++)
        {
            var d = SegmentDistance(points[i], points[0], points[^1]);
            if (d > far)
            {
                far = d;
                k = i;
            }
        }
        if (far <= tolerance) return [points[0], points[^1]];
        var head = Peucker(points.GetRange(0, k + 1), tolerance);
        return [.. head.Take(head.Count - 1), .. Peucker(points.GetRange(k, points.Count - k), tolerance)];
    }

    /// <summary>simplifyRing: Douglas-Peucker on a closed ring, split at the point farthest from the first.</summary>
    public static List<V2> Simplify(IReadOnlyList<V2> ring, double tolerance)
    {
        if (tolerance <= 0 || ring.Count < 5) return [.. ring];
        var far = 0;
        double most = 0;
        for (var i = 1; i < ring.Count; i++)
        {
            var d = Jm.Hypot(ring[i].X - ring[0].X, ring[i].Y - ring[0].Y);
            if (d > most)
            {
                most = d;
                far = i;
            }
        }
        var a = Peucker(ring.Take(far + 1).ToList(), tolerance);
        var b = Peucker([.. ring.Skip(far), ring[0]], tolerance);
        List<V2> result = [.. a.Take(a.Count - 1), .. b.Take(b.Count - 1)];
        return result.Count >= 3 ? result : [.. ring];
    }

    private static bool Cross(V2 a, V2 b, V2 c, V2 d)
    {
        double rx = b.X - a.X, ry = b.Y - a.Y, sx = d.X - c.X, sy = d.Y - c.Y;
        var den = rx * sy - ry * sx;
        if (Math.Abs(den) < 1e-12) return false;
        double t = ((c.X - a.X) * sy - (c.Y - a.Y) * sx) / den, u = ((c.X - a.X) * ry - (c.Y - a.Y) * rx) / den;
        return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6;
    }

    private static bool Simple(List<V2> ring)
    {
        var n = ring.Count;
        for (var i = 0; i < n; i++)
            for (var j = i + 2; j < n; j++)
            {
                if (i == 0 && j == n - 1) continue;
                if (Cross(ring[i], ring[(i + 1) % n], ring[j], ring[(j + 1) % n])) return false;
            }
        return true;
    }

    // a mitred offset of a CCW ring: d > 0 out, d < 0 in; null if it folds
    private static List<V2>? Offset(IReadOnlyList<V2> ring, double d)
    {
        var n = ring.Count;
        var result = new List<V2>(n);
        static V2 Normal(V2 a, V2 b)
        {
            var l = Jm.Hypot(b.X - a.X, b.Y - a.Y);
            if (l == 0) l = 1;
            return new((b.Y - a.Y) / l, -(b.X - a.X) / l);
        }
        for (var i = 0; i < n; i++)
        {
            V2 p = ring[(i + n - 1) % n], c = ring[i], q = ring[(i + 1) % n];
            V2 n0 = Normal(p, c), n1 = Normal(c, q);
            double mx = n0.X + n1.X, my = n0.Y + n1.Y, ml = n0.X * n1.X + n0.Y * n1.Y;
            var k = Math.Max(0.25, 1 + ml);
            result.Add(new(c.X + mx * d / k, c.Y + my * d / k));
        }
        for (var i = 0; i < n; i++)
        {
            V2 a = ring[i], b = ring[(i + 1) % n], a2 = result[i], b2 = result[(i + 1) % n];
            if ((b.X - a.X) * (b2.X - a2.X) + (b.Y - a.Y) * (b2.Y - a2.Y) <= 0) return null;
        }
        if (Area(result) <= 0 || !Simple(result)) return null;
        return result;
    }

    /// <summary>offsetSafe: an offset that always holds, thinner or of a simplified ring where the exact one folds.</summary>
    public static List<V2>? OffsetSafe(IReadOnlyList<V2> ring, double d)
    {
        foreach (var f in (ReadOnlySpan<double>)[1, 0.5, 0.25, 0.12])
            foreach (var tolerance in (ReadOnlySpan<double>)[0, 0.5, 1])
                if (Offset(tolerance != 0 ? Simplify(ring, tolerance) : ring, d * f) is { } r) return r;
        return null;
    }

    /// <summary>edgeFrame: the wall frame of edge i of a CCW ring, the normal out of the ring, origin at y0.</summary>
    public static Frame EdgeFrame(IReadOnlyList<V2> ring, int i, double y0 = 0)
    {
        V2 a = ring[i], b = ring[(i + 1) % ring.Count];
        var l = Jm.Hypot(b.X - a.X, b.Y - a.Y);
        if (l == 0) l = 1;
        double ox = (a.X + b.X) / 2 + (b.Y - a.Y) / l * 5, oz = (a.Y + b.Y) / 2 - (b.X - a.X) / l * 5;
        var f = WallFrame(a.X, a.Y, b.X, b.Y, new(2 * ((a.X + b.X) / 2) - ox, 2 * ((a.Y + b.Y) / 2) - oz));
        return f with { O = new(f.O.X, y0, f.O.Z) };
    }

    public static List<Frame> EdgeFrames(IReadOnlyList<V2> ring) => Enumerable.Range(0, ring.Count).Select(i => EdgeFrame(ring, i)).ToList();

    /// <summary>loftRings: a closed solid between two rings of the same length, heights one per point.</summary>
    public static void Loft(HeroBuilder b, IReadOnlyList<V2> low, IReadOnlyList<double> yLow, IReadOnlyList<V2> high, IReadOnlyList<double> yHigh,
        int colour, int group = PlainG, double vary = 0.03)
    {
        var t = new List<V3>();
        V3 Pa(int i) => new(low[i].X, yLow[i], low[i].Y);
        V3 Pb(int i) => new(high[i].X, yHigh[i], high[i].Y);
        var ta = Triangulate(low);
        var tb = Triangulate(high);
        foreach (var (i, j, k) in ta) t.AddRange([Pa(i), Pa(j), Pa(k)]);
        foreach (var (i, j, k) in tb) t.AddRange([Pb(i), Pb(k), Pb(j)]);
        var n = low.Count;
        for (var i = 0; i < n; i++)
        {
            var j = (i + 1) % n;
            t.AddRange([Pa(j), Pa(i), Pb(i), Pa(j), Pb(i), Pb(j)]);
        }
        b.Solid(t, HeroBuilder.Rgb(colour, low[0].X * 1.3 + yLow[0] * 2.1 + low[0].Y, vary), group);
    }

    public static double[] Level(int n, double y) => Enumerable.Repeat(y, n).ToArray();

    public static void Prism(HeroBuilder b, IReadOnlyList<V2> ring, double y0, double y1, int colour, int group = PlainG, double vary = 0.03) =>
        Loft(b, ring, Level(ring.Count, y0), ring, Level(ring.Count, y1), colour, group, vary);

    /// <summary>A slab round the ring, d wider (a plinth, a band, a cornice).</summary>
    public static void Slab(HeroBuilder b, IReadOnlyList<V2> ring, double d, double y0, double y1, int colour, int group = PlainG)
    {
        if (OffsetSafe(ring, d) is { } r) Prism(b, r, y0, y1, colour, group);
    }

    /// <summary>roofOn: a distance roof on the ring (or a flat one with a coping); returns the top.</summary>
    public static double RoofOn(HeroBuilder b, IReadOnlyList<V2> ring, double eave, Roofing o)
    {
        if (o.Flat)
        {
            Slab(b, ring, 0.25, eave - 0.5, eave + 0.25, o.Coping);
            return eave + 0.25;
        }
        var plan = OffsetSafe(ring, o.Over) ?? [.. ring];
        var tris = Triangulate(plan);
        double longest = 0;
        foreach (var (i, j, k) in tris)
            foreach (var (p, q) in (ReadOnlySpan<(int, int)>)[(i, j), (j, k), (k, i)])
                longest = Math.Max(longest, Jm.Hypot(plan[q].X - plan[p].X, plan[q].Y - plan[p].Y));
        var n = b.Hero
            ? (int)Math.Min(10, Math.Max(4, Math.Ceiling(longest / 2.5)))
            : (int)Math.Min(3, Math.Max(2, Math.Ceiling(longest / 8)));
        var t = new List<V3>();
        double H(double x, double z) => eave + o.Pitch * Math.Min(o.Inset, EdgeDistance(plan, x, z));
        var top = eave;
        foreach (var (ia, ib, ic) in tris)
        {
            V2 a = plan[ia], bp = plan[ib], c = plan[ic];
            var points = new Dictionary<int, V3>();
            V3 At(int i, int j)
            {
                var key = i * 64 + j;
                if (points.TryGetValue(key, out var p)) return p;
                double x = a.X + ((bp.X - a.X) * i + (c.X - a.X) * j) / n, z = a.Y + ((bp.Y - a.Y) * i + (c.Y - a.Y) * j) / n;
                p = new(x, H(x, z), z);
                points[key] = p;
                if (p.Y > top) top = p.Y;
                return p;
            }
            for (var i = 0; i < n; i++)
                for (var j = 0; j < n - i; j++)
                {
                    t.AddRange([At(i, j), At(i, j + 1), At(i + 1, j)]);
                    if (i + j < n - 1) t.AddRange([At(i + 1, j), At(i, j + 1), At(i + 1, j + 1)]);
                }
        }
        var yb = eave - 0.15;
        foreach (var (i, j, k) in tris) t.AddRange([new(plan[i].X, yb, plan[i].Y), new(plan[j].X, yb, plan[j].Y), new(plan[k].X, yb, plan[k].Y)]);
        for (var i = 0; i < plan.Count; i++)
        {
            V2 a = plan[i], c = plan[(i + 1) % plan.Count];
            V3 ab = new(a.X, yb, a.Y), bb = new(c.X, yb, c.Y);
            V3 Edge(int k) => new(a.X + (c.X - a.X) * k / n, eave, a.Y + (c.Y - a.Y) * k / n);
            for (var k = 0; k < n; k++) t.AddRange([ab, Edge(k), Edge(k + 1)]);
            t.AddRange([ab, Edge(n), bb]);
        }
        b.Solid(t, HeroBuilder.Rgb(o.Colour, plan[0].X * 1.3 + eave * 2.1 + plan[0].Y, 0.04), o.Group);
        return top;
    }

    /// <summary>windowsOn: windows on every edge of the ring, floors from y0 to y1.</summary>
    public static void WindowsOn(HeroBuilder b, IReadOnlyList<V2> ring, double y0, double y1, OutlineWindows o)
    {
        double w = o.W, h = o.H, d = o.D;
        var surround = o.Surround;
        var fh = (y1 - y0) / o.Floors;
        for (var i = 0; i < ring.Count; i++)
        {
            var f = EdgeFrame(ring, i);
            var len = f.Len;
            if (len < o.MinEdge) continue;
            var cols = (int)Math.Max(1, Math.Floor((len - 0.8) / o.Pitch));
            var span = len / cols;
            for (var floor = 0; floor < o.Floors; floor++)
            {
                var sy = y0 + floor * fh + Math.Min(o.SillH, fh - h - 0.3);
                if (!b.Hero)
                {
                    if (len >= 4) b.Fbox(f, 0.6, len - 0.6, sy, sy + h, 0, 0.05, GlassColour, GlassG);
                    continue;
                }
                for (var c = 0; c < cols; c++)
                {
                    var a = span * (c + 0.5) - w / 2;
                    if (o.Skip is { } skip && skip(i, a + w / 2, floor, f)) continue;
                    if (o.Kind is { } kind)
                    {
                        WindowPane(b, f, a, sy, w, h, kind, -0.09, sill: true, sillColour: surround);
                        continue;
                    }
                    var on = Jm.Hash2(a * 0.37 + i * 3.1, floor * 1.7 + 5) < o.LitShare;
                    b.Fbox(f, a, a + w, sy, sy + h, 0.02, 0.06, GlassColour, on ? LitG : GlassG);
                    b.Fbox(f, a - 0.18, a + w + 0.18, sy - 0.14, sy, 0, d + 0.04, surround, PlainG, 0.03);
                    b.Fbox(f, a - 0.18, a, sy, sy + h, 0, d, surround, PlainG, 0.03);
                    b.Fbox(f, a + w, a + w + 0.18, sy, sy + h, 0, d, surround, PlainG, 0.03);
                    b.Fbox(f, a - 0.18, a + w + 0.18, sy + h, sy + h + 0.2, 0, d, surround, PlainG, 0.03);
                    if (o.Cross)
                    {
                        b.Fbox(f, a + w / 2 - 0.05, a + w / 2 + 0.05, sy, sy + h, 0.06, 0.1, surround);
                        b.Fbox(f, a, a + w, sy + h * 0.62 - 0.05, sy + h * 0.62 + 0.05, 0.06, 0.1, surround);
                    }
                }
            }
        }
    }

    /// <summary>deepestPoint: the point deepest inside the ring, with its distance to the edge.</summary>
    public static (double X, double Z, double D) Deepest(IReadOnlyList<V2> ring)
    {
        double x0 = double.PositiveInfinity, x1 = double.NegativeInfinity, z0 = double.PositiveInfinity, z1 = double.NegativeInfinity;
        foreach (var (x, z) in ring)
        {
            x0 = Math.Min(x0, x);
            x1 = Math.Max(x1, x);
            z0 = Math.Min(z0, z);
            z1 = Math.Max(z1, z);
        }
        V2 best = default;
        double most = -1;
        void Probe(double x, double z)
        {
            if (!Inside(ring, x, z)) return;
            var d = EdgeDistance(ring, x, z);
            if (d > most)
            {
                most = d;
                best = new(x, z);
            }
        }
        for (var x = x0 + 1; x < x1; x += 2)
            for (var z = z0 + 1; z < z1; z += 2)
                Probe(x, z);
        var (cx, cz) = best;
        for (var x = cx - 1.5; x <= cx + 1.5; x += 0.5)
            for (var z = cz - 1.5; z <= cz + 1.5; z += 0.5)
                Probe(x, z);
        return (best.X, best.Y, most);
    }

    public static double EdgeDistance(IReadOnlyList<V2> ring, double x, double z)
    {
        var d = double.PositiveInfinity;
        for (var i = 0; i < ring.Count; i++) d = Math.Min(d, SegmentDistance(new(x, z), ring[i], ring[(i + 1) % ring.Count]));
        return d;
    }

    /// <summary>churchOn: a brick church body on its outline.</summary>
    public static void ChurchOn(HeroBuilder b, IReadOnlyList<V2> ring, double eave, double inset = 12, double pitch = 1.15, double winH = 9,
        double winY = 2.6, double winW = 2.2, double minWin = 4.2, Opening kind = Opening.Pointed, Func<Frame, double, bool>? skip = null)
    {
        Slab(b, ring, 0.15, 0, 0.9, Stone);
        Prism(b, ring, 0.5, eave - 0.3, BrickColour, BrickG);
        Slab(b, ring, 0.35, eave - 0.6, eave + 0.05, Stone);
        RoofOn(b, Simplify(ring, 1.2), eave, new() { Over = 0.5, Inset = inset, Pitch = pitch, Colour = HeroKit.Slate, Group = TileG });
        for (var i = 0; i < ring.Count; i++)
        {
            var f = EdgeFrame(ring, i);
            if (f.Len < minWin) continue;
            var cols = (int)Math.Max(1, Math.Floor(f.Len / 6.2));
            for (var c = 0; c < cols; c++)
            {
                var a = f.Len / cols * (c + 0.5);
                if (skip is not null && skip(f, a)) continue;
                WindowPane(b, f, a - winW / 2, winY, winW, Math.Min(winH, eave - winY - 1.2), kind, -0.09, sill: true, sillColour: Stone);
            }
        }
    }

    /// <summary>centreOf: the area centroid of a ring.</summary>
    public static (double X, double Z) Centroid(IReadOnlyList<V2> ring)
    {
        double a = 0, x = 0, z = 0;
        for (var i = 0; i < ring.Count; i++)
        {
            V2 p = ring[i], q = ring[(i + 1) % ring.Count];
            var c = p.X * q.Y - q.X * p.Y;
            a += c;
            x += (p.X + q.X) * c;
            z += (p.Y + q.Y) * c;
        }
        return (x / (3 * a), z / (3 * a));
    }

    /// <summary>clipX: the part of a ring between x0 and x1; null when nothing is left.</summary>
    public static List<V2>? ClipX(IReadOnlyList<V2> ring, double x0, double x1)
    {
        static List<V2> Cut(IReadOnlyList<V2> p, Func<double, bool> keep, double xc)
        {
            var result = new List<V2>();
            for (var i = 0; i < p.Count; i++)
            {
                V2 a = p[i], b = p[(i + 1) % p.Count];
                bool ia = keep(a.X), ib = keep(b.X);
                if (ia) result.Add(a);
                if (ia != ib)
                {
                    var t = (xc - a.X) / (b.X - a.X);
                    result.Add(new(xc, a.Y + t * (b.Y - a.Y)));
                }
            }
            return result;
        }
        var part = Cut(ring, x => x >= x0, x0);
        if (part.Count >= 3) part = Cut(part, x => x <= x1, x1);
        return part.Count >= 3 && Math.Abs(Area(part)) > 0.5 ? Ccw(part) : null;
    }

    /// <summary>fitPlan: shrinks a built model in plan until its mass above 1 m fits its footprint.</summary>
    public static Action<HeroBuilder, HeroInput> FitPlan(Action<HeroBuilder, HeroInput> build) => (b, p) =>
    {
        var from = Enumerable.Range(0, HeroBuilder.GroupCount).Select(b.Count).ToArray();
        var first = b.Solids.Count;
        build(b, p);
        double x0 = double.PositiveInfinity, x1 = double.NegativeInfinity, z0 = double.PositiveInfinity, z1 = double.NegativeInfinity;
        foreach (var (group, a, z) in b.Solids.Skip(first))
        {
            double sx0 = double.PositiveInfinity, sx1 = double.NegativeInfinity, sz0 = double.PositiveInfinity, sz1 = double.NegativeInfinity;
            foreach (var v in b.Corners(group, a, z))
            {
                if (v.Y <= 1) continue;
                if (v.X < sx0) sx0 = v.X;
                if (v.X > sx1) sx1 = v.X;
                if (v.Z < sz0) sz0 = v.Z;
                if (v.Z > sz1) sz1 = v.Z;
            }
            if (!(sx1 >= sx0)) continue;
            double dx = sx1 - sx0, dz = sz1 - sz0;
            if (dx * dz < 1 && Math.Max(dx, dz) < 3) continue;
            if (sx0 < x0) x0 = sx0;
            if (sx1 > x1) x1 = sx1;
            if (sz0 < z0) z0 = sz0;
            if (sz1 > z1) z1 = sz1;
        }
        if (!(x1 > x0) || !(z1 > z0)) return;
        double fx = Math.Min(1, p.Len / (x1 - x0)), fz = Math.Min(1, p.Wid / (z1 - z0));
        double cx = fx < 1 ? (x0 + x1) / 2 : 0, cz = fz < 1 ? (z0 + z1) / 2 : 0;
        if (fx == 1 && fz == 1) return;
        for (var g = 0; g < HeroBuilder.GroupCount; g++) b.Move(g, from[g], v => new((v.X - cx) * fx, v.Y, (v.Z - cz) * fz));
    };
}
