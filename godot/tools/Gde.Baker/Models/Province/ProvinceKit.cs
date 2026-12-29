namespace Gde.Baker.Models;

/// <summary>A wall of a polygon: its frame (n outward) and the edge it came from.</summary>
internal sealed record Edge(Frame F, V2 A, V2 B, double Len);

/// <summary>Helpers of the province families (game/js/landmarks/heroprovincie_kit.js).</summary>
internal static class ProvinceKit
{
    // IC
    public const int Concrete = 0xb7b3a7, ConcreteDark = 0x9a968a, ConcreteLight = 0xcfcbc0, White = 0xe6e4dc, OffWhite = 0xd9d8d0,
        Red = 0xb5362c, RedDark = 0x8e2a22, Steel = 0x8b9196, SteelDark = 0x5d6368, SteelLight = 0xa9afb3, Galv = 0xa7adb0,
        Black = 0x24262a, Grey = 0x7c8286, CladGrey = 0x9aa3a8, CladBlue = 0x6f8aa0, CladGreen = 0x7b8b7a, CladSand = 0xc2b894,
        CladWhite = 0xdad9d1, RoofGrey = 0x868b8e, Brick = 0x9c4a36, BrickDark = 0x7e3b2b, Yellow = 0xd8b13c, Orange = 0xc9692a,
        Glass = 0x2d3b44, Tar = 0x3a3c3e, Tile = 0x8f3f2c, Green = 0x4f7a52, Water = 0x4f6f86, Zinc = 0xb4b9bc;

    private const int PlainG = HeroBuilder.Plain, GlassG = HeroBuilder.Glass, MetalG = HeroBuilder.Metal, LitG = HeroBuilder.Lit;

    public static double SignedArea2(IReadOnlyList<V2> poly)
    {
        double a = 0;
        for (var i = 0; i < poly.Count; i++)
        {
            V2 p = poly[i], q = poly[(i + 1) % poly.Count];
            a += p.X * q.Y - q.X * p.Y;
        }
        return a;
    }

    public static List<V2> Ccw(IReadOnlyList<V2> poly) => SignedArea2(poly) < 0 ? poly.Reverse().ToList() : [.. poly];

    /// <summary>A cheap inset: every vertex moves along the bisector.</summary>
    public static List<V2> InsetPoly(IReadOnlyList<V2> poly, double d)
    {
        var n = poly.Count;
        var result = new List<V2>(n);
        for (var i = 0; i < n; i++)
        {
            V2 p = poly[(i + n - 1) % n], c = poly[i], q = poly[(i + 1) % n];
            V2 e1 = new(c.X - p.X, c.Y - p.Y), e2 = new(q.X - c.X, q.Y - c.Y);
            double l1 = Jm.Hypot(e1.X, e1.Y), l2 = Jm.Hypot(e2.X, e2.Y);
            if (l1 == 0) l1 = 1;
            if (l2 == 0) l2 = 1;
            V2 n1 = new(-e1.Y / l1, e1.X / l1), n2 = new(-e2.Y / l2, e2.X / l2);
            double bx = n1.X + n2.X, bz = n1.Y + n2.Y;
            var bl = Jm.Hypot(bx, bz);
            if (bl == 0) bl = 1;
            bx /= bl;
            bz /= bl;
            var cosHalf = Math.Max(0.3, bx * n1.X + bz * n1.Y);
            result.Add(new(c.X + bx * d / cosHalf, c.Y + bz * d / cosHalf));
        }
        return result;
    }

    /// <summary>One frame per edge, n outward, u along the wall.</summary>
    public static List<Edge> EdgeFrames(IReadOnlyList<V2> poly)
    {
        var ring = Ccw(poly);
        var result = new List<Edge>();
        for (var i = 0; i < ring.Count; i++)
        {
            V2 a = ring[i], b = ring[(i + 1) % ring.Count];
            var len = Jm.Hypot(b.X - a.X, b.Y - a.Y);
            if (len < 0.3) continue;
            V3 u = new((a.X - b.X) / len, 0, (a.Y - b.Y) / len);
            result.Add(new(new Frame(new(b.X, 0, b.Y), u, new(0, 1, 0), new(-u.Z, 0, u.X), len), a, b, len));
        }
        return result;
    }

    /// <summary>A prism on a polygon from y0 to y1.</summary>
    public static void Prism(HeroBuilder b, IReadOnlyList<V2> poly, double y0, double y1, int colour, int group = PlainG, double vary = 0) =>
        b.Ext(poly, Frame.Of(new(0, y1, 0), new(1, 0, 0), new(0, 0, 1)), 0, y1 - y0, colour, group, vary);

    // the in-plane axes across a segment
    private static (V3 U, V3 V, V3 Along, double Length)? Section(V3 p0, V3 p1)
    {
        var d = p1 - p0;
        var len = Jm.Hypot(d.X, d.Y, d.Z);
        if (len < 1e-4) return null;
        V3 along = new(d.X / len, d.Y / len, d.Z / len);
        var helper = Math.Abs(along.Y) > 0.9 ? new V3(1, 0, 0) : new V3(0, 1, 0);
        var u = V3.Cross(helper, along);
        var ul = Jm.Hypot(u.X, u.Y, u.Z);
        u = new(u.X / ul, u.Y / ul, u.Z / ul);
        return (u, V3.Cross(along, u), along, len);
    }

    /// <summary>A round prism between two points, radius r, n sides.</summary>
    public static void Pipe(HeroBuilder b, V3 p0, V3 p1, double r, int n, int colour, int group = MetalG, double vary = 0)
    {
        if (Section(p0, p1) is not var (u, v, along, len)) return;
        var poly = new List<V2>(n);
        for (var i = 0; i < n; i++)
        {
            var a = (double)i / n * Jm.Pi * 2;
            poly.Add(new(Jm.Cos(a) * r, Jm.Sin(a) * r));
        }
        b.Ext(poly, new Frame(p0, u, v, along), 0, len, colour, group, vary);
    }

    /// <summary>A thin box between two points, square section s.</summary>
    public static void Strut(HeroBuilder b, V3 p0, V3 p1, double s, int colour, int group = MetalG)
    {
        if (Section(p0, p1) is not var (u, v, along, len)) return;
        V3 o = new(p0.X - u.X * s / 2 - v.X * s / 2, p0.Y - u.Y * s / 2 - v.Y * s / 2, p0.Z - u.Z * s / 2 - v.Z * s / 2);
        b.Ext([new(0, 0), new(s, 0), new(s, s), new(0, s)], new Frame(o, u, v, along), 0, len, colour, group);
    }

    /// <summary>A ring of struts round a vertical axis.</summary>
    public static void Hoop(HeroBuilder b, double cx, double y, double cz, double r, int n, double s, int colour, int group = MetalG, double from = 0, double to = Jm.Tau)
    {
        var steps = Math.Max(6, n);
        for (var i = 0; i < steps; i++)
        {
            double a0 = from + (to - from) * i / steps, a1 = from + (to - from) * (i + 1) / steps;
            Strut(b, new(cx + Jm.Cos(a0) * r, y, cz + Jm.Sin(a0) * r), new(cx + Jm.Cos(a1) * r, y, cz + Jm.Sin(a1) * r), s, colour, group);
        }
    }

    /// <summary>A vertical ladder with a cage up a round shaft.</summary>
    public static void ShaftLadder(HeroBuilder b, double cx, double cz, double radius, double angle, double y0, double y1,
        double pitch = 0.3, double hoopPitch = 0.9, double width = 0.5, int colour = SteelDark, bool cage = true, bool rungs = true)
    {
        double c = Jm.Cos(angle), s = Jm.Sin(angle);
        double tx = -s, tz = c;
        var rr = radius + 0.12;
        foreach (var side in (ReadOnlySpan<int>)[-1, 1])
            Strut(b, new(cx + c * rr + tx * side * width / 2, y0, cz + s * rr + tz * side * width / 2),
                new(cx + c * rr + tx * side * width / 2, y1, cz + s * rr + tz * side * width / 2), 0.05, colour);
        if (rungs && b.Hero)
            for (var y = y0 + pitch; y < y1; y += pitch)
                Strut(b, new(cx + c * rr - tx * width / 2, y, cz + s * rr - tz * width / 2), new(cx + c * rr + tx * width / 2, y, cz + s * rr + tz * width / 2), 0.03, colour);
        if (!cage || !b.Hero) return;
        for (var y = y0 + 2.2; y < y1; y += hoopPitch)
        {
            double a0 = angle - 0.5, a1 = angle + 0.5;
            for (var k = 0; k < 3; k++)
            {
                double t0 = a0 + (a1 - a0) * k / 3, t1 = a0 + (a1 - a0) * (k + 1) / 3;
                Strut(b, new(cx + Jm.Cos(t0) * (radius + 0.52), y, cz + Jm.Sin(t0) * (radius + 0.52)),
                    new(cx + Jm.Cos(t1) * (radius + 0.52), y, cz + Jm.Sin(t1) * (radius + 0.52)), 0.04, colour);
            }
        }
    }

    /// <summary>A ladder up a flat wall at u = a.</summary>
    public static void WallLadder(HeroBuilder b, Frame f, double a, double y0, double y1, double pitch = 0.3, int colour = SteelDark, bool cage = true, double off = 0.18, double width = 0.5)
    {
        b.Fbox(f, a - width / 2 - 0.03, a - width / 2 + 0.03, y0, y1, off, off + 0.06, colour, MetalG);
        b.Fbox(f, a + width / 2 - 0.03, a + width / 2 + 0.03, y0, y1, off, off + 0.06, colour, MetalG);
        if (!b.Hero) return;
        for (var y = y0 + pitch; y < y1; y += pitch) b.Fbox(f, a - width / 2, a + width / 2, y, y + 0.03, off + 0.015, off + 0.045, colour, MetalG);
        if (!cage) return;
        for (var y = y0 + 2.4; y < y1; y += 1.0)
        {
            b.Fbox(f, a - width / 2 - 0.1, a - width / 2 - 0.05, y, y + 0.04, off, off + 0.55, colour, MetalG);
            b.Fbox(f, a + width / 2 + 0.05, a + width / 2 + 0.1, y, y + 0.04, off, off + 0.55, colour, MetalG);
            b.Fbox(f, a - width / 2 - 0.1, a + width / 2 + 0.1, y, y + 0.04, off + 0.5, off + 0.55, colour, MetalG);
        }
    }

    /// <summary>A handrail along a wall frame: posts and rails.</summary>
    public static void Railing(HeroBuilder b, Frame f, double a0, double a1, double y, double d, double h = 1.1, double post = 1.5, int colour = SteelDark)
    {
        b.Fbox(f, a0, a1, y + h - 0.05, y + h, d, d + 0.05, colour, MetalG);
        if (b.Hero) b.Fbox(f, a0, a1, y + h * 0.5, y + h * 0.5 + 0.04, d, d + 0.04, colour, MetalG);
        var n = (int)Math.Max(1, Jm.Round((a1 - a0) / post));
        for (var i = 0; i <= n; i++)
        {
            var a = a0 + (a1 - a0) * i / n;
            b.Fbox(f, a - 0.03, a + 0.03, y, y + h, d, d + 0.06, colour, MetalG);
        }
    }

    /// <summary>A rooftop air handling unit with a fan.</summary>
    public static void HvacUnit(HeroBuilder b, double x, double y, double z, double w, double h, double d, double yaw, int colour = CladGrey)
    {
        b.Blk(x, y, z, w, h, d, yaw, colour, PlainG, 0.04);
        if (!b.Hero) return;
        b.Frus(x, y + h, z, Math.Min(w, d) * 0.34, Math.Min(w, d) * 0.34, 0.12, b.Sides(14), Black, MetalG);
        for (var k = 0; k < 3; k++)
            Strut(b, new(x - Jm.Cos(yaw) * w * 0.3, y + h + 0.13 + k * 0.02, z - Jm.Sin(yaw) * w * 0.3),
                new(x + Jm.Cos(yaw) * w * 0.3, y + h + 0.13 + k * 0.02, z + Jm.Sin(yaw) * w * 0.3), 0.03, SteelLight);
    }

    /// <summary>A cylinder with weld seam rings every step metres.</summary>
    public static void PlatedShell(HeroBuilder b, double cx, double cz, double r0, double r1, double y0, double h, int n, double step, int colour,
        int seam = SteelDark, int group = PlainG, double vary = 0.04)
    {
        var k = (int)Math.Max(1, Jm.Round(h / step));
        for (var i = 0; i < k; i++)
        {
            double t0 = (double)i / k, t1 = (double)(i + 1) / k;
            double ra = r0 + (r1 - r0) * t0, rb = r0 + (r1 - r0) * t1;
            b.Frus(cx, y0 + h * t0, cz, ra, rb, h / k, n, colour, group, 0, vary);
            if (b.Hero && i > 0) b.Frus(cx, y0 + h * t0 - 0.06, cz, ra + 0.05, ra + 0.05, 0.14, n, seam, group);
        }
    }

    public static void WarnLights(HeroBuilder b, double cx, double y, double cz, double r, int count = 3)
    {
        for (var i = 0; i < count; i++)
        {
            var a = (double)i / count * Jm.Pi * 2;
            b.Blk(cx + Jm.Cos(a) * r, y, cz + Jm.Sin(a) * r, 0.28, 0.34, 0.28, a, Red, LitG);
        }
    }

    public static void WindowBand(HeroBuilder b, Frame f, double a0, double a1, double y, double h, double w, double pitch, double depth = 0.1)
    {
        for (var a = a0; a + w <= a1; a += pitch)
        {
            var lit = Jm.Hash2(a * 0.77 + y, f.O.X * 0.31 + f.O.Z * 0.53) < 0.3;
            b.Fbox(f, a, a + w, y, y + h, -depth, 0.02, Glass, lit ? LitG : GlassG);
            if (b.Hero) b.Fbox(f, a - 0.06, a + w + 0.06, y - 0.08, y, 0, 0.1, SteelLight, PlainG);
        }
    }

    /// <summary>Vertical sheet ribs across a wall.</summary>
    public static void SheetRibs(HeroBuilder b, Frame f, double a0, double a1, double y0, double y1, double step, int colour,
        double d = 0.07, double w = 0.12, Func<double, double, bool>? skip = null)
    {
        for (var a = a0 + step / 2; a + w < a1; a += step)
            if (skip is null || !skip(a - 0.03, a + w + 0.03)) b.Fbox(f, a, a + w, y0, y1, 0, d, colour, PlainG, 0.03);
    }
}
