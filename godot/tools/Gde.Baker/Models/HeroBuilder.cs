namespace Gde.Baker.Models;

/// <summary>A wall frame of herokit.js: origin, in-plane axes u and v, front normal n and length along u.</summary>
internal sealed record Frame(V3 O, V3 U, V3 V, V3 N, double Len = 0)
{
    /// <summary>frame(o, u, v): n = u x v.</summary>
    public static Frame Of(V3 o, V3 u, V3 v) => new(o, u, v, V3.Cross(u, v));

    /// <summary>at(F, a, b, d).</summary>
    public V3 At(double a, double b, double d = 0) =>
        new(O.X + U.X * a + V.X * b + N.X * d, O.Y + U.Y * a + V.Y * b + N.Y * d, O.Z + U.Z * a + V.Z * b + N.Z * d);
}

/// <summary>
/// HeroBuilder of game/js/landmarks/herokit.js: a landmark as a stack of closed solids in six materials. Lod 0 is the hero
/// level, 1 the mass level. The parts on it are in HeroKit.
/// </summary>
internal sealed class HeroBuilder(int lod = 0) : GeoBuilder(GroupCount)
{
    public const int Plain = 0, Brick = 1, Glass = 2, Metal = 3, Tile = 4, Lit = 5, GroupCount = 6;

    public int Lod { get; } = lod;

    public bool Hero => Lod == 0;

    /// <summary>A part placed on the plan: turned by yaw about y (cosine C, sine S), then moved.</summary>
    public (double Cx, double Cz, double C, double S)? Xf { get; set; }

    /// <summary>The triangle range of each closed solid inside its group.</summary>
    public List<(int Group, int From, int To)> Solids { get; } = [];

    /// <summary>Sides of a round part: full at the hero level, about half at the mass level.</summary>
    public int Sides(int n) => Lod == 0 ? n : (int)Math.Max(6, Math.Ceiling(n / 2.2));

    /// <summary>The one place a closed solid enters: corners of triangles, wound so the volume is positive.</summary>
    public void Solid(List<V3> corners, Lin colour, int group)
    {
        if (Xf is var (cx, cz, c, s))
            for (var i = 0; i < corners.Count; i++)
            {
                var v = corners[i];
                corners[i] = new(cx + v.X * c - v.Z * s, v.Y, cz + v.X * s + v.Z * c);
            }
        double volume = 0;
        for (var i = 0; i + 2 < corners.Count; i += 3) volume += V3.Dot(corners[i], V3.Cross(corners[i + 1], corners[i + 2]));
        var flip = volume < 0;
        var from = Count(group);
        for (var i = 0; i + 2 < corners.Count; i += 3)
        {
            if (flip) Push(group, corners[i], corners[i + 2], corners[i + 1], colour);
            else Push(group, corners[i], corners[i + 1], corners[i + 2], colour);
        }
        Solids.Add((group, from, Count(group)));
    }

    /// <summary>_rgb: the colour of a hex, varied by at most amt/2 by a hash of the key.</summary>
    public static Lin Rgb(int hex, double key, double amount = 0)
    {
        var rgb = Colour.Linear(hex);
        return amount == 0 ? rgb : rgb.Times(1 + (Jm.Hash2(key * 12.9898, key * 4.1414 + 7) - 0.5) * amount);
    }

    private static double Area2(IReadOnlyList<V2> poly)
    {
        double area = 0;
        for (var i = 0; i < poly.Count; i++)
        {
            V2 a = poly[i], b = poly[(i + 1) % poly.Count];
            area += a.X * b.Y - b.X * a.Y;
        }
        return area;
    }

    /// <summary>An extruded profile in a frame, from depth d0 to d1 along n. Closed.</summary>
    public void Ext(IReadOnlyList<V2> poly, Frame f, double d0, double d1, int colour, int group = Plain, double vary = 0)
    {
        if (d1 - d0 < 1e-4 || poly.Count < 3) return;
        var ring = Counter(poly);
        var key = f.O.X * 3.1 + f.O.Z * 1.7 + d0 * 5 + ring[0].X * 2.3 + ring[0].Y;
        Extrude(ring, f, d0, d1, Rgb(colour, key, vary), group);
    }

    /// <summary>ext() with a colour already in linear light (the JavaScript passed an array).</summary>
    public void Ext(IReadOnlyList<V2> poly, Frame f, double d0, double d1, Lin colour, int group = Plain)
    {
        if (d1 - d0 < 1e-4 || poly.Count < 3) return;
        Extrude(Counter(poly), f, d0, d1, colour, group);
    }

    // counter-clockwise, so caps and sides wind the same way
    private static IReadOnlyList<V2> Counter(IReadOnlyList<V2> poly) => Area2(poly) < 0 ? poly.Reverse().ToList() : poly;

    private void Extrude(IReadOnlyList<V2> poly, Frame f, double d0, double d1, Lin colour, int group)
    {
        V3 P(V2 p, double d) => f.At(p.X, p.Y, d);
        var t = new List<V3>();
        foreach (var (i, j, k) in HeroKit.Triangulate(poly))
        {
            t.AddRange([P(poly[i], d1), P(poly[j], d1), P(poly[k], d1)]);
            t.AddRange([P(poly[i], d0), P(poly[k], d0), P(poly[j], d0)]);
        }
        for (var i = 0; i < poly.Count; i++)
        {
            V2 a = poly[i], b = poly[(i + 1) % poly.Count];
            if (Jm.Hypot(a.X - b.X, a.Y - b.Y) < 1e-9) continue;
            t.AddRange([P(a, d0), P(b, d0), P(b, d1), P(a, d0), P(b, d1), P(a, d1)]);
        }
        Solid(t, colour, group);
    }

    /// <summary>A rectangle in a frame: u in [a0, a1], v in [b0, b1], depth d0..d1.</summary>
    public void Fbox(Frame f, double a0, double a1, double b0, double b1, double d0, double d1, int colour, int group = Plain, double vary = 0)
    {
        if (a1 - a0 < 1e-4 || b1 - b0 < 1e-4) return;
        Ext([new(a0, b0), new(a1, b0), new(a1, b1), new(a0, b1)], f, d0, d1, colour, group, vary);
    }

    /// <summary>An oriented box on the ground plan (yaw about y): centre, size, base height.</summary>
    public void Blk(double cx, double y0, double cz, double sx, double sy, double sz, double yaw, int colour, int group = Plain, double vary = 0)
    {
        double c = Jm.Cos(yaw), s = Jm.Sin(yaw);
        var f = Frame.Of(new(0, 0, 0), new(c, 0, s), new(0, 1, 0));
        var n = f.N; // (-s, 0, c)
        f = f with { O = new(cx - sx / 2 * c - sz / 2 * n.X, y0, cz - sx / 2 * s - sz / 2 * n.Z) };
        Fbox(f, 0, sx, 0, sy, 0, sz, colour, group, vary);
    }

    /// <summary>A frustum (cylinder when r1 = r0, cone when r1 = 0) with n sides on a vertical axis; closed.</summary>
    public void Frus(double cx, double y0, double cz, double r0, double r1, double h, int n, int colour, int group = Plain, double rot = 0, double vary = 0)
    {
        var t = new List<V3>();
        V3[] Ring(double r, double y)
        {
            var o = new V3[n];
            for (var i = 0; i < n; i++)
            {
                var a = rot + (double)i / n * Jm.Pi * 2;
                o[i] = new(cx + Jm.Cos(a) * r, y, cz + Jm.Sin(a) * r);
            }
            return o;
        }
        var low = Ring(r0, y0);
        var high = r1 > 1e-6 ? Ring(r1, y0 + h) : null;
        V3 top = new(cx, y0 + h, cz), bottom = new(cx, y0, cz);
        for (var i = 0; i < n; i++)
        {
            var j = (i + 1) % n;
            t.AddRange([bottom, low[j], low[i]]);
            if (high is not null) t.AddRange([low[i], low[j], high[j], low[i], high[j], high[i], top, high[i], high[j]]);
            else t.AddRange([low[i], low[j], top]);
        }
        Solid(t, Rgb(colour, cx * 7.1 + cz * 3.3 + y0 * 1.9 + r0, vary), group);
    }

    /// <summary>A pyramid on a regular n-gon ring with radii rx, rz.</summary>
    public void Pyr(double cx, double y0, double cz, double rx, double rz, double h, int n, int colour, int group = Plain, double rot = Jm.Pi / 4, double vary = 0)
    {
        var t = new List<V3>();
        var ring = new V3[n];
        for (var i = 0; i < n; i++)
        {
            var a = rot + (double)i / n * Jm.Pi * 2;
            ring[i] = new(cx + Jm.Cos(a) * rx, y0, cz + Jm.Sin(a) * rz);
        }
        V3 top = new(cx, y0 + h, cz), bottom = new(cx, y0, cz);
        for (var i = 0; i < n; i++)
        {
            var j = (i + 1) % n;
            t.AddRange([bottom, ring[j], ring[i], ring[i], ring[j], top]);
        }
        Solid(t, Rgb(colour, cx * 5.1 + cz * 2.3 + y0, vary), group);
    }

    // the twelve triangles over eight corners (bottom 0..3, top 4..7) of the roof ribs and ridge caps
    private static readonly int[] Prism =
    [
        0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0,
    ];

    /// <summary>
    /// A gable roof over x0..x1, z0..z1: eave height y0, ridge h above it, ridge along x (or z with alongZ), an overhang on all
    /// sides; at the hero level with tile ribs on both slopes.
    /// </summary>
    public void Gable(double x0, double x1, double z0, double z1, double y0, double h, int colour,
        bool alongZ = false, double over = 0.4, bool ribs = true, int? ribColour = null, double ribStep = 0.5)
    {
        double bx0 = x0 - (alongZ ? over * 0.5 : over), bx1 = x1 + (alongZ ? over * 0.5 : over);
        double bz0 = z0 - (alongZ ? over : over * 0.5), bz1 = z1 + (alongZ ? over : over * 0.5);
        double len = alongZ ? bz1 - bz0 : bx1 - bx0, wid = alongZ ? bx1 - bx0 : bz1 - bz0;
        var mid = wid / 2;
        V2[] section = [new(0, 0), new(wid, 0), new(mid, h)]; // (across, up)
        V3 Pt(double across, double up, double along) =>
            alongZ ? new(bx1 - across, y0 + up, bz0 + along) : new(bx0 + along, y0 + up, bz0 + across);
        var t = new List<V3>();
        for (var e = 0; e < 3; e++)
        {
            V2 a = section[e], b = section[(e + 1) % 3];
            t.AddRange([Pt(a.X, a.Y, 0), Pt(b.X, b.Y, 0), Pt(b.X, b.Y, len), Pt(a.X, a.Y, 0), Pt(b.X, b.Y, len), Pt(a.X, a.Y, len)]);
        }
        t.AddRange([Pt(section[0].X, section[0].Y, 0), Pt(section[2].X, section[2].Y, 0), Pt(section[1].X, section[1].Y, 0)]);
        t.AddRange([Pt(section[0].X, section[0].Y, len), Pt(section[1].X, section[1].Y, len), Pt(section[2].X, section[2].Y, len)]);
        Solid(t, Rgb(colour, bx0 * 1.3 + bz0 * 2.9 + y0, 0.04), colour is HeroKit.Slate or HeroKit.SlateDark ? Plain : Tile);
        if (!Hero || !ribs) return;
        // ribs: thin slabs up each slope every ribStep metres (tile or slate lines), a ridge cap on top
        var slope = Jm.Hypot(mid, h);
        double sx = mid / slope, sy = h / slope;
        var rib = ribColour ?? colour;
        for (var side = 0; side < 2; side++)
        {
            var steps = (int)Math.Max(1, Math.Floor(len / ribStep));
            for (var i = 0; i < steps; i++)
            {
                var al = (i + 0.5) * (len / steps) - 0.03;
                var a0 = side != 0 ? wid : 0;
                double dirA = side != 0 ? -1 : 1;
                double nrmA = -sy * dirA, nrmB = sx; // slope normal in (across, up)
                const double w = 0.07, th = 0.045, s0 = 0.02, s1 = 0.98;
                V3 Q(double s, double u, double wd) => Pt(a0 + dirA * (mid * s) + nrmA * u, h * s + nrmB * u, al + wd);
                V3[] v =
                [
                    Q(s0, 0, -w / 2), Q(s0, 0, w / 2), Q(s1, 0, w / 2), Q(s1, 0, -w / 2),
                    Q(s0, th, -w / 2), Q(s0, th, w / 2), Q(s1, th, w / 2), Q(s1, th, -w / 2),
                ];
                Solid(Prism.Select(k => v[k]).ToList(), Rgb(rib, al * 3.1 + side + y0, 0.18), Tile);
            }
        }
        const double rcw = 0.22;
        V3[] cap =
        [
            Pt(mid - rcw, h - 0.05, 0.1), Pt(mid + rcw, h - 0.05, 0.1), Pt(mid + rcw, h - 0.05, len - 0.1), Pt(mid - rcw, h - 0.05, len - 0.1),
            Pt(mid - rcw * 0.4, h + 0.14, 0.1), Pt(mid + rcw * 0.4, h + 0.14, 0.1), Pt(mid + rcw * 0.4, h + 0.14, len - 0.1), Pt(mid - rcw * 0.4, h + 0.14, len - 0.1),
        ];
        Solid(Prism.Select(k => cap[k]).ToList(), Rgb(rib, y0 + len, 0.1), Tile);
    }
}
