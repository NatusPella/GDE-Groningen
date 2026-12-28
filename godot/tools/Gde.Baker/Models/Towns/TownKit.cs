using System.Text.Json;

namespace Gde.Baker.Models;

/// <summary>A wall of a ring: its frame, length and how much of its start belongs to the previous wall (a convex corner).</summary>
internal sealed record TownEdge(Frame F, double Len, double A0, int I);

/// <summary>A rectilinear outline wound so that every wall frame faces outward.</summary>
internal sealed record TownRing(List<V2> Points, List<TownEdge> Edges);

/// <summary>One height level of the walls: a window wall, or a closed wall with courses or ribs.</summary>
internal sealed record TownLevel(double Y0, double Y1, Wall Spec, double Ribs = 0);

/// <summary>The shared parts of the large buildings outside the city (herosteden_kit.js). A ground point is (x, z) in a V2.</summary>
internal static class TownKit
{
    private const int PlainG = HeroBuilder.Plain, BrickG = HeroBuilder.Brick, GlassG = HeroBuilder.Glass, MetalG = HeroBuilder.Metal, LitG = HeroBuilder.Lit;

    private static double Distance(V2 a, V2 b) => Jm.Hypot(a.X - b.X, a.Y - b.Y);

    public static TownRing EdgesOf(IReadOnlyList<V2> ring, double t = 0.5)
    {
        var pts = new List<V2>();
        foreach (var p in ring)
            if (pts.Count == 0 || Distance(p, pts[^1]) > 0.05) pts.Add(p);
        if (pts.Count > 2 && Distance(pts[0], pts[^1]) <= 0.05) pts.RemoveAt(pts.Count - 1);
        double a2 = 0;
        for (var i = 0; i < pts.Count; i++)
        {
            var q = pts[(i + 1) % pts.Count];
            a2 += pts[i].X * q.Y - q.X * pts[i].Y;
        }
        if (a2 > 0) pts.Reverse();
        var n = pts.Count;
        var edges = new List<TownEdge>(n);
        for (var i = 0; i < n; i++)
        {
            V2 p = pts[i], q = pts[(i + 1) % n];
            var len = Jm.Hypot(q.X - p.X, q.Y - p.Y);
            V3 u = new((q.X - p.X) / len, 0, (q.Y - p.Y) / len);
            edges.Add(new(new Frame(new(p.X, 0, p.Y), u, new(0, 1, 0), new(-u.Z, 0, u.X), len), len, 0, i));
        }
        var cut = new List<TownEdge>(n);
        for (var i = 0; i < n; i++)
        {
            TownEdge prev = edges[(i + n - 1) % n], e = edges[i];
            var convex = prev.F.U.X * e.F.N.X + prev.F.U.Z * e.F.N.Z > 0.5;
            cut.Add(e with { A0 = convex ? t : 0 });
        }
        return new(pts, cut);
    }

    /// <summary>The ring moved inward by d.</summary>
    public static List<V2> InsetRing(TownRing ring, double d)
    {
        var n = ring.Points.Count;
        var result = new List<V2>(n);
        for (var i = 0; i < n; i++)
        {
            V3 pe = ring.Edges[(i + n - 1) % n].F.N, e = ring.Edges[i].F.N;
            var k = d / Math.Max(0.3, 1 + pe.X * e.X + pe.Z * e.Z);
            result.Add(new(ring.Points[i].X - k * (pe.X + e.X), ring.Points[i].Y - k * (pe.Z + e.Z)));
        }
        return result;
    }

    /// <summary>A slab over a polygon in (x, z) from y0 up by th.</summary>
    public static void Slab(HeroBuilder b, IReadOnlyList<V2> pts, double y0, double th, int colour, int group = PlainG, double vary = 0.03)
    {
        var f = Frame.Of(new(0, y0, 0), new(1, 0, 0), new(0, 0, -1));
        b.Ext(pts.Select(p => new V2(p.X, -p.Y)).ToList(), f, 0, th, colour, group, vary);
    }

    public static void WallShell(HeroBuilder b, TownRing ring, List<TownLevel> levels, int colour, int group, double plinth, int stone, int? ledge, double minWin)
    {
        const double t = 0.5;
        foreach (var e in ring.Edges)
        {
            var f = e.F;
            double a0 = e.A0, a1 = f.Len;
            if (a1 - a0 < 0.3) continue;
            if (plinth > 0) b.Fbox(f, a0, a1, 0, plinth, -t, 0.1, stone, PlainG, 0.04);
            var first = true;
            foreach (var level in levels)
            {
                var y0 = level.Y0 + (first ? plinth : 0);
                first = false;
                var spec = level.Spec;
                if (spec.Plain || a1 - a0 < minWin)
                {
                    b.Fbox(f, a0, a1, y0, level.Y1, -t, 0, spec.Color ?? colour, group, 0.05);
                    if (level.Ribs != 0 && b.Hero)
                        for (var a = a0 + level.Ribs; a < a1 - 0.3; a += level.Ribs) b.Fbox(f, a, a + 0.07, y0, level.Y1, 0, 0.05, HeroKit.Steel, MetalG, 0.05);
                    else if (a1 - a0 >= minWin) HeroKit.Courses(b, f, a0 + 0.2, a1 - 0.2, y0, level.Y1, step: 1.0, colour: HeroKit.BrickDark);
                }
                else
                {
                    var walls = (int)Math.Max(1, Jm.Round((a1 - a0) / 30));
                    for (var k = 0; k < walls; k++)
                    {
                        double s0 = a0 + (a1 - a0) * k / walls, s1 = a0 + (a1 - a0) * (k + 1) / walls;
                        var sp = spec with
                        {
                            T = spec.T ?? t,
                            Color = spec.Color ?? colour,
                            Group = spec.Group ?? group,
                            Stone = spec.Stone ?? stone,
                            W = Math.Min(spec.W, s1 - s0 - 0.9),
                        };
                        var floors = sp.Floors ?? 1;
                        var parts = floors > 6 ? (int)Math.Ceiling(floors / 4.0) : 1;
                        for (var q = 0; q < parts; q++)
                        {
                            int f0 = (int)Jm.Round((double)floors * q / parts), f1 = (int)Jm.Round((double)floors * (q + 1) / parts);
                            var fh = (level.Y1 - y0) / floors;
                            HeroKit.WindowWall(b, f, s0, s1, y0 + f0 * fh, y0 + f1 * fh, sp with { Floors = f1 - f0 });
                        }
                    }
                }
                if (ledge is { } band && b.Hero && level.Y1 - level.Y0 > 1) HeroKit.Band(b, f, a0, a1, level.Y1 - 0.06, level.Y1 + 0.06, 0.07, band);
            }
        }
    }

    public static void Parapet(HeroBuilder b, TownRing ring, double yTop, double h, int colour, int group, int coping)
    {
        const double t = 0.4;
        foreach (var e in ring.Edges)
        {
            var f = e.F;
            double a0 = e.A0, a1 = f.Len;
            if (a1 - a0 < 0.3) continue;
            b.Fbox(f, a0, a1, yTop, yTop + h - 0.12, -t, 0, colour, group, 0.04);
            b.Fbox(f, a0, a1, yTop + h - 0.12, yTop + h, -t - 0.02, 0.08, coping, PlainG, 0.03);
        }
    }

    public static void Balconies(HeroBuilder b, Frame f, List<double> centres, List<double> ys, double w, double d, int colour, int railColour)
    {
        const double rail = 1.0;
        foreach (var y in ys)
            foreach (var a in centres)
            {
                b.Fbox(f, a - w / 2, a + w / 2, y, y + 0.16, 0, d, colour, PlainG, 0.04);
                if (b.Hero)
                {
                    b.Fbox(f, a - w / 2, a + w / 2, y + rail - 0.05, y + rail + 0.04, d - 0.06, d, railColour, MetalG);
                    b.Fbox(f, a - w / 2, a - w / 2 + 0.05, y + 0.16, y + rail, d - 0.06, d, railColour, MetalG);
                    b.Fbox(f, a + w / 2 - 0.05, a + w / 2, y + 0.16, y + rail, d - 0.06, d, railColour, MetalG);
                    for (var x = a - w / 2 + 0.3; x < a + w / 2 - 0.1; x += 0.3) b.Fbox(f, x, x + 0.025, y + 0.16, y + rail - 0.05, d - 0.05, d - 0.02, railColour, MetalG);
                }
                else b.Fbox(f, a - w / 2, a + w / 2, y + 0.16, y + rail, d - 0.05, d, railColour, PlainG);
            }
    }

    public static void Canopy(HeroBuilder b, Frame f, double a, double w, double y, double d, int colour = HeroKit.Steel)
    {
        b.Fbox(f, a - w / 2, a + w / 2, y, y + 0.22, 0, d, colour, MetalG, 0.03);
        if (!b.Hero) return;
        foreach (var s in (ReadOnlySpan<int>)[-1, 1])
        {
            double px = f.O.X + f.U.X * (a + s * (w / 2 - 0.2)) + f.N.X * (d - 0.2), pz = f.O.Z + f.U.Z * (a + s * (w / 2 - 0.2)) + f.N.Z * (d - 0.2);
            b.Frus(px, 0, pz, 0.09, 0.09, y, b.Sides(8), colour, MetalG);
        }
    }

    public static void Entrance(HeroBuilder b, Frame f, double a, double w = 2.6, double h = 2.7, bool step = true, double canopyDepth = 2.2)
    {
        const int colour = HeroKit.Steel;
        b.Fbox(f, a - w / 2, a + w / 2, 0.1, 0.1 + h, -0.28, -0.2, HeroKit.GlassColour, LitG);
        if (b.Hero)
        {
            foreach (var m in (ReadOnlySpan<double>)[-w / 2, -w / 4, 0, w / 4, w / 2 - 0.05]) b.Fbox(f, a + m, a + m + 0.05, 0.1, 0.1 + h, -0.2, -0.12, colour, MetalG);
            b.Fbox(f, a - w / 2, a + w / 2, 0.1 + h - 0.05, 0.1 + h + 0.05, -0.2, -0.12, colour, MetalG);
        }
        if (step) b.Fbox(f, a - w / 2 - 0.3, a + w / 2 + 0.3, 0, 0.14, 0, 1.0, HeroKit.Stone, PlainG, 0.04);
        if (canopyDepth > 0) Canopy(b, f, a, w + 1.2, h + 0.5, canopyDepth, colour);
    }

    public static void Plant(HeroBuilder b, double x, double z, double y, double sx, double sz, double h, int colour = HeroKit.Stone)
    {
        b.Blk(x, y, z, sx, h, sz, 0, colour, PlainG, 0.05);
        if (!b.Hero) return;
        double c = Jm.Cos(0), s = Jm.Sin(0);
        for (var k = -1; k <= 1; k++)
            b.Blk(x + c * k * sx * 0.28 + s * (sz / 2 + 0.03), y + h * 0.35, z + s * k * sx * 0.28 - c * (sz / 2 + 0.03), sx * 0.2, h * 0.3, 0.06, 0,
                HeroKit.Charcoal, MetalG);
    }

    public static void Mast(HeroBuilder b, double x, double z, double y, double h)
    {
        b.Frus(x, y, z, 0.08, 0.05, h, b.Sides(6), HeroKit.Steel, MetalG);
        if (b.Hero) b.Frus(x, y + h, z, 0.1, 0.1, 0.12, 6, 0xd04030, LitG);
    }

    public static void Skylights(HeroBuilder b, double x0, double x1, double z, double y, double n, double w = 1.6, double d = 2.4, double h = 0.5)
    {
        for (var i = 0; i < n; i++)
        {
            var x = x0 + (i + 0.5) / n * (x1 - x0);
            b.Blk(x, y, z, w, h * 0.5, d, 0, HeroKit.Steel, MetalG);
            b.Blk(x, y + h * 0.5, z, w * 0.85, h * 0.5, d * 0.85, 0, HeroKit.GlassLight, GlassG);
        }
    }

    public static void FarRing(HeroBuilder b, IReadOnlyList<V2> ring, double h, int colour, int group)
    {
        var r = ring;
        for (double m = 1; r.Count > 10 && m < 30; m += 1.5) r = SimplifyRing(ring, m, m * 2);
        var edges = EdgesOf(r);
        Slab(b, edges.Points, 0, h - 0.4, colour, group, 0.05);
        Slab(b, edges.Points, h - 0.4, 0.4, HeroKit.SlateDark, PlainG);
    }

    /// <summary>Douglas-Peucker on a closed ring, then edges shorter than minEdge are merged away (herosteden_ortho.js).</summary>
    public static List<V2> SimplifyRing(IReadOnlyList<V2> pts, double tol = 0.5, double minEdge = 1.2)
    {
        List<int> Chain(int a, int b, List<V2> list)
        {
            var index = -1;
            var max = tol;
            double ax = list[a].X, az = list[a].Y, bx = list[b].X, bz = list[b].Y;
            var l = Jm.Hypot(bx - ax, bz - az);
            if (l == 0) l = 1e-9;
            for (var i = a + 1; i < b; i++)
            {
                var d = Math.Abs((list[i].X - ax) * (bz - az) - (list[i].Y - az) * (bx - ax)) / l;
                if (d > max)
                {
                    max = d;
                    index = i;
                }
            }
            if (index < 0) return [a, b];
            var left = Chain(a, index, list);
            left.RemoveAt(left.Count - 1);
            left.AddRange(Chain(index, b, list));
            return left;
        }
        int i0 = 0, i1 = 0;
        double far = -1;
        for (var i = 0; i < pts.Count; i++)
            for (var j = i + 1; j < pts.Count; j++)
            {
                var d = Distance(pts[i], pts[j]);
                if (d > far)
                {
                    far = d;
                    i0 = i;
                    i1 = j;
                }
            }
        var one = pts.Skip(i0).Take(i1 + 1 - i0).ToList();
        var two = pts.Skip(i1).Concat(pts.Take(i0 + 1)).ToList();
        var ka = Chain(0, one.Count - 1, one).Select(k => one[k]).ToList();
        var kb = Chain(0, two.Count - 1, two).Select(k => two[k]).ToList();
        var r = ka.Take(ka.Count - 1).Concat(kb.Take(kb.Count - 1)).ToList();
        for (var g = 0; g < 20; g++)
        {
            var k = -1;
            var m = minEdge;
            for (var i = 0; i < r.Count; i++)
            {
                var d = Distance(r[(i + 1) % r.Count], r[i]);
                if (d < m && r.Count > 4)
                {
                    m = d;
                    k = i;
                }
            }
            if (k < 0) break;
            V2 a = r[k], q = r[(k + 1) % r.Count];
            r[(k + 1) % r.Count] = new((a.X + q.X) / 2, (a.Y + q.Y) / 2);
            r.RemoveAt(k);
        }
        return r;
    }

    public static int LongestEdge(TownRing ring, int dirZ = 1)
    {
        var best = -1;
        double length = 0;
        foreach (var e in ring.Edges)
            if (e.F.N.Z * dirZ > 0.7 && e.Len > length)
            {
                length = e.Len;
                best = e.I;
            }
        return best >= 0 ? best : ring.Edges.Aggregate(0, (b, e) => e.Len > ring.Edges[b].Len ? e.I : b);
    }

    public static List<double> BayCentres(double a0, double a1, double pitch, double margin)
    {
        var result = new List<double>();
        var walls = (int)Math.Max(1, Jm.Round((a1 - a0) / 30));
        for (var k = 0; k < walls; k++)
        {
            double s0 = a0 + (a1 - a0) * k / walls, s1 = a0 + (a1 - a0) * (k + 1) / walls;
            var cols = (int)Math.Max(1, Math.Floor((s1 - s0 - margin) / pitch));
            var span = (s1 - s0) / cols;
            for (var c = 0; c < cols; c++) result.Add(s0 + span * (c + 0.5));
        }
        return result;
    }

    public static void Colonnade(HeroBuilder b, Frame f, double a0, double a1, JsonElement o, double h)
    {
        double spacing = o.Num("spacing") ?? 6, r = o.Num("r") ?? 0.4, reach = o.Num("out") ?? 2.2;
        int colour = o.Int("color") ?? HeroKit.WhiteStone, slab = o.Int("slabColor") ?? HeroKit.WhiteStone;
        var n = (int)Math.Max(1, Jm.Round((a1 - a0) / spacing));
        for (var i = 0; i <= n; i++)
        {
            var a = a0 + (a1 - a0) * i / n;
            HeroKit.Column(b, f.O.X + f.U.X * a + f.N.X * reach, f.O.Z + f.U.Z * a + f.N.Z * reach, r, 0, h, colour);
        }
        b.Fbox(f, a0 - 0.2, a1 + 0.2, h - 0.1, h + 0.5, 0, reach + r + 0.3, slab, PlainG, 0.03);
    }

    public static void Tent(HeroBuilder b, double x, double z, double r, double h)
    {
        b.Pyr(x, 3.0, z, r, r, h, 4, HeroKit.White, PlainG, Jm.Pi / 4, 0.02);
        if (!b.Hero) return;
        foreach (var (dx, dz) in (ReadOnlySpan<(int, int)>)[(1, 1), (-1, 1), (1, -1), (-1, -1)])
            b.Frus(x + dx * r * 0.68, 0, z + dz * r * 0.68, 0.07, 0.07, 3.1, b.Sides(6), HeroKit.Steel, MetalG);
    }

    public static void Awnings(HeroBuilder b, Frame f, double a0, double a1, double y, JsonElement o)
    {
        double pitch = o.Num("pitch") ?? 4, w = o.Num("w") ?? 3.4, d = o.Num("d") ?? 1.3;
        var colour = o.Int("color") ?? 0xc65a2a;
        var n = (int)Math.Max(1, Math.Floor((a1 - a0) / pitch));
        for (var i = 0; i < n; i++)
        {
            var a = a0 + (a1 - a0) * (i + 0.5) / n;
            b.Fbox(f, a - w / 2, a + w / 2, y, y + 0.14, 0, d, colour, PlainG, 0.06);
        }
    }

    // no two edges cross
    private static bool IsSimple(List<V2> p)
    {
        static double Ccw(V2 a, V2 b, V2 c) => (b.X - a.X) * (c.Y - a.Y) - (b.Y - a.Y) * (c.X - a.X);
        var n = p.Count;
        for (var i = 0; i < n; i++)
        {
            V2 a = p[i], b = p[(i + 1) % n];
            if (Jm.Hypot(b.X - a.X, b.Y - a.Y) < 1e-3) return false;
            for (var j = i + 2; j < n; j++)
            {
                if (i == 0 && j == n - 1) continue;
                V2 c = p[j], d = p[(j + 1) % n];
                if (Ccw(a, b, c) * Ccw(a, b, d) < 0 && Ccw(c, d, a) * Ccw(c, d, b) < 0) return false;
            }
        }
        return true;
    }

    public static void RoofDeck(HeroBuilder b, TownRing ring, double y0, double th, int colour)
    {
        foreach (var d in (ReadOnlySpan<double>)[0.4, 0.25, 0.12])
        {
            var r = InsetRing(ring, d);
            if (!IsSimple(r)) continue;
            Slab(b, r, y0, th, colour, PlainG, 0.04);
            return;
        }
    }

    /// <summary>The wall of the entrance and, when the street point gives one, the place of the door along it.</summary>
    public static (TownEdge Edge, double? Front) PickFront(TownRing ring, V2? front, int? frontEdge)
    {
        if (frontEdge is { } index) return (ring.Edges[index], null);
        if (front is { } point)
        {
            (double Dist, TownEdge E, double T)? best = null;
            foreach (var e in ring.Edges)
            {
                if (e.Len < 5) continue;
                var f = e.F;
                double vx = f.U.X, vz = f.U.Z, t = (point.X - f.O.X) * vx + (point.Y - f.O.Z) * vz, c = Math.Max(0, Math.Min(e.Len, t));
                var dist = Jm.Hypot(f.O.X + vx * c - point.X, f.O.Z + vz * c - point.Y);
                if (best is null || dist < best.Value.Dist) best = (dist, e, c);
            }
            if (best is var (_, edge, at)) return (edge, Math.Max(edge.A0 + 3, Math.Min(edge.Len - 3, at)));
        }
        return (ring.Edges[LongestEdge(ring)], null);
    }
}
