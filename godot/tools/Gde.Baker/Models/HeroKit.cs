namespace Gde.Baker.Models;

internal enum Opening
{
    Flat,
    Round,
    Pointed,
}

/// <summary>A window wall of a rectBox face (the spec of windowWall in herokit.js).</summary>
internal sealed record Wall
{
    public double W { get; init; } = 1.2;
    public double H { get; init; } = 2.2;
    public double SillH { get; init; } = 0.9;
    public Opening Kind { get; init; } = Opening.Flat;
    public double Pitch { get; init; } = 2.6;
    public double Margin { get; init; } = 1.0;
    public double? T { get; init; }
    public int? Color { get; init; }
    public double Depth { get; init; } = 0.3;
    public int? Stone { get; init; }
    public int? Group { get; init; }
    public int? Cols { get; init; }
    public int? Floors { get; init; }
    public double? FirstY { get; init; }
    public bool Pediment { get; init; }

    /// <summary>plain: true of a rectBox face: a closed wall with courses, no windows.</summary>
    public bool Plain { get; init; }
}

/// <summary>The options of a rectBox.</summary>
internal sealed record Box3(double T = 0.5, int Color = HeroKit.BrickColour, int Group = HeroBuilder.Brick, double Plinth = 0.9, int Stone = HeroKit.Stone);

/// <summary>One face of a rectBox: false Draw is the null of the JavaScript (the face abuts another volume); no Spec, default windows.</summary>
internal readonly record struct Face(bool Skip, Wall? Spec)
{
    public static Face None => new(true, null);

    public static implicit operator Face(Wall? spec) => new(false, spec);
}

/// <summary>The library of building parts of game/js/landmarks/herokit.js: functions on a HeroBuilder and a wall frame.</summary>
internal static class HeroKit
{
    // HC
    public const int BrickColour = 0xa3503a, BrickDark = 0x86402f, BrickRed = 0x9c4531, BrickYellow = 0xc4a066, Stone = 0xd9ccae,
        Sandstone = 0xcdb58a, WhiteStone = 0xe6e0d4, Slate = 0x4d5561, SlateDark = 0x3d434b, Lead = 0x7a8186, Copper = 0x7fae98,
        CopperDark = 0x5f8a78, Gold = 0xf0c24e, GlassColour = 0x2d3b44, GlassLight = 0x5d7480, FrameColour = 0xe6dfcf, Dark = 0x2b2926,
        Door = 0x3a2a20, White = 0xe9e5dc, Steel = 0x8b9196, Charcoal = 0x3c4044, TileColour = 0x8f3f2c, TileDark = 0x74301f,
        Wood = 0x6b4a32, Green = 0x3a7a4a, Black = 0x1d1c1a;

    private const int PlainG = HeroBuilder.Plain, BrickG = HeroBuilder.Brick, GlassG = HeroBuilder.Glass, MetalG = HeroBuilder.Metal,
        LitG = HeroBuilder.Lit;

    /// <summary>triangulate2: ear clipping of a simple polygon; index triples into the polygon, counter-clockwise.</summary>
    public static List<(int, int, int)> Triangulate(IReadOnlyList<V2> poly)
    {
        double area = 0;
        for (var i = 0; i < poly.Count; i++)
        {
            V2 a = poly[i], b = poly[(i + 1) % poly.Count];
            area += a.X * b.Y - b.X * a.Y;
        }
        var idx = Enumerable.Range(0, poly.Count).ToList();
        if (area < 0) idx.Reverse();
        var result = new List<(int, int, int)>();
        static double Cr(V2 a, V2 b, V2 c) => (b.X - a.X) * (c.Y - a.Y) - (b.Y - a.Y) * (c.X - a.X);
        var guard = idx.Count * idx.Count + 10;
        while (idx.Count > 3 && guard-- > 0)
        {
            var clipped = false;
            for (var k = 0; k < idx.Count; k++)
            {
                int i0 = idx[(k + idx.Count - 1) % idx.Count], i1 = idx[k], i2 = idx[(k + 1) % idx.Count];
                V2 a = poly[i0], b = poly[i1], c = poly[i2];
                if (Cr(a, b, c) <= 1e-12) continue;
                var inside = false;
                foreach (var j in idx)
                {
                    if (j == i0 || j == i1 || j == i2) continue;
                    var p = poly[j];
                    if (Cr(a, b, p) >= -1e-12 && Cr(b, c, p) >= -1e-12 && Cr(c, a, p) >= -1e-12)
                    {
                        inside = true;
                        break;
                    }
                }
                if (inside) continue;
                result.Add((i0, i1, i2));
                idx.RemoveAt(k);
                clipped = true;
                break;
            }
            if (!clipped) break; // degenerate: leave the rest
        }
        if (idx.Count == 3) result.Add((idx[0], idx[1], idx[2]));
        return result;
    }

    /// <summary>wallFrame: from (x0, z0) to (x1, z1) on the plan, n facing away from the centre.</summary>
    public static Frame WallFrame(double x0, double z0, double x1, double z1, V2 centre = default)
    {
        var len = Jm.Hypot(x1 - x0, z1 - z0);
        V3 u = new((x1 - x0) / len, 0, (z1 - z0) / len), o = new(x0, 0, z0), up = new(0, 1, 0);
        var n = V3.Cross(u, up);
        double mx = (x0 + x1) / 2 - centre.X, mz = (z0 + z1) / 2 - centre.Y;
        if (n.X * mx + n.Z * mz < 0)
        {
            o = new(x1, 0, z1);
            u = new(-u.X, 0, -u.Z);
            n = V3.Cross(u, up);
        }
        return new(o, u, up, n, len);
    }

    /// <summary>A window profile in (u, v) from its lower left corner: flat, round (semicircle) or pointed (lancet).</summary>
    public static List<V2> WindowProfile(double w, double h, Opening kind = Opening.Flat, int seg = 8)
    {
        if (kind == Opening.Flat) return [new(0, 0), new(w, 0), new(w, h), new(0, h)];
        var rise = kind == Opening.Pointed ? w * 0.9 : w / 2;
        var spring = Math.Max(0.05, h - rise);
        var p = new List<V2> { new(0, 0), new(w, 0), new(w, spring) };
        if (kind == Opening.Round)
        {
            for (var i = 1; i < seg; i++)
            {
                var a = (double)i / seg * Jm.Pi;
                p.Add(new(w / 2 + Jm.Cos(a) * w / 2, spring + Jm.Sin(a) * w / 2));
            }
            p.Add(new(0, spring));
            return p;
        }
        var half = (int)Math.Max(2, Jm.Round(seg / 2.0));
        for (var i = 1; i <= half; i++)
        {
            var t = (double)i / (half + 1);
            p.Add(new(w - w / 2 * Jm.Sin(t * Jm.Pi / 2), spring + rise * (1 - Jm.Cos(t * Jm.Pi / 2))));
        }
        p.Add(new(w / 2, h));
        for (var i = half; i >= 1; i--)
        {
            var t = (double)i / (half + 1);
            p.Add(new(w / 2 * Jm.Sin(t * Jm.Pi / 2), spring + rise * (1 - Jm.Cos(t * Jm.Pi / 2))));
        }
        p.Add(new(0, spring));
        return p;
    }

    private static List<V2> Moved(List<V2> profile, double a, double y) => profile.Select(p => new V2(p.X + a, p.Y + y)).ToList();

    /// <summary>A string course along the whole wall.</summary>
    public static void Band(HeroBuilder b, Frame f, double a0, double a1, double y0, double y1, double d, int colour = Stone) =>
        b.Fbox(f, a0, a1, y0, y1, 0, d, colour, PlainG, 0.03);

    /// <summary>A cornice with dentils (hero) or a plain slab, at the top of the wall.</summary>
    public static void Cornice(HeroBuilder b, Frame f, double a0, double a1, double y, double h = 0.6, double d = 0.7, int colour = Stone, double dentil = 0.32)
    {
        b.Fbox(f, a0 - 0.1, a1 + 0.1, y, y + h * 0.35, 0, d, colour, PlainG, 0.03);
        if (b.Hero)
        {
            var step = dentil * 2;
            for (var a = a0 + dentil * 0.5; a + dentil <= a1; a += step) b.Fbox(f, a, a + dentil, y - h * 0.4, y, 0, d * 0.6, colour, PlainG, 0.05);
        }
        else b.Fbox(f, a0, a1, y - h * 0.4, y, 0, d * 0.5, colour, PlainG, 0.03);
        b.Fbox(f, a0 - 0.2, a1 + 0.2, y + h * 0.35, y + h * 0.7, 0, d * 1.15, colour, PlainG, 0.03);
    }

    /// <summary>A pilaster with a base and a capital.</summary>
    public static void Pilaster(HeroBuilder b, Frame f, double a, double w, double y0, double y1, double d, int colour = Stone)
    {
        b.Fbox(f, a - w / 2, a + w / 2, y0, y1, 0, d, colour, PlainG, 0.03);
        if (!b.Hero) return;
        b.Fbox(f, a - w * 0.62, a + w * 0.62, y0, y0 + w * 0.45, 0, d * 1.3, colour, PlainG, 0.03);
        b.Fbox(f, a - w * 0.62, a + w * 0.62, y1 - w * 0.5, y1, 0, d * 1.3, colour, PlainG, 0.03);
        b.Fbox(f, a - w * 0.72, a + w * 0.72, y1, y1 + w * 0.2, 0, d * 1.45, colour, PlainG, 0.03);
    }

    /// <summary>A free column with base and capital.</summary>
    public static void Column(HeroBuilder b, double x, double z, double r, double y0, double y1, int colour = WhiteStone)
    {
        var n = b.Sides(14);
        b.Frus(x, y0, z, r * 1.25, r * 1.25, r * 0.5, n, colour);
        b.Frus(x, y0 + r * 0.5, z, r, r * 0.85, y1 - y0 - r * 1.5, n, colour, PlainG, 0, 0.02);
        b.Frus(x, y1 - r, z, r * 1.3, r * 1.3, r * 0.5, n, colour);
        b.Blk(x, y1 - r * 0.5, z, r * 3, r * 0.5, r * 3, 0, colour);
    }

    /// <summary>A balustrade along a wall frame: rail, base and balusters.</summary>
    public static void Balustrade(HeroBuilder b, Frame f, double a0, double a1, double y, double h = 0.9, double d = 0.0, double depth = 0.25, int colour = Stone, double step = 0.3)
    {
        b.Fbox(f, a0, a1, y, y + 0.12, d - depth / 2 + depth / 2 - depth, d, colour, PlainG, 0.03);
        b.Fbox(f, a0, a1, y + h - 0.12, y + h, d - depth * 1.1, d + 0.04, colour, PlainG, 0.03);
        if (!b.Hero)
        {
            b.Fbox(f, a0, a1, y + 0.12, y + h - 0.12, d - depth * 0.8, d - depth * 0.3, colour, PlainG, 0.03);
            return;
        }
        for (var a = a0 + step / 2; a < a1; a += step)
        {
            const double w = 0.09;
            b.Ext([new(a - w, y + 0.12), new(a + w, y + 0.12), new(a + w * 0.55, y + h * 0.35), new(a + w * 1.1, y + h * 0.5),
                new(a + w * 0.55, y + h * 0.7), new(a + w, y + h - 0.12), new(a - w, y + h - 0.12), new(a - w * 0.55, y + h * 0.7),
                new(a - w * 1.1, y + h * 0.5), new(a - w * 0.55, y + h * 0.35)], f, d - depth * 0.85, d - depth * 0.35, colour, PlainG, 0.02);
        }
    }

    /// <summary>A recessed window: pane (glass, lit or not), frame, sill.</summary>
    public static void WindowPane(HeroBuilder b, Frame f, double a, double y, double w, double h, Opening kind = Opening.Flat, double depth = 0.35,
        bool sill = true, bool lintel = false, int frame = FrameColour, int? glassGroup = null, bool mullion = true, int sillColour = Stone, int seg = 8)
    {
        var profile = Moved(WindowProfile(w, h, kind, seg), a, y);
        var group = glassGroup ?? (Jm.Hash2(a * 0.71 + y * 1.37, f.O.X * 0.53 + f.O.Z * 0.29 - y * 0.29) < 0.36 ? LitG : GlassG);
        b.Ext(profile, f, -depth - 0.06, -depth, GlassColour, group);
        if (!b.Hero) return;
        if (mullion)
        {
            b.Fbox(f, a + w / 2 - 0.03, a + w / 2 + 0.03, y + 0.02,
                y + h - (kind == Opening.Flat ? 0.02 : w * (kind == Opening.Pointed ? 0.9 : 0.5) * 0.5), -depth, -depth + 0.04, frame);
            b.Fbox(f, a + 0.02, a + w - 0.02, y + h * 0.58, y + h * 0.58 + 0.05, -depth, -depth + 0.04, frame);
        }
        if (sill) b.Fbox(f, a - 0.1, a + w + 0.1, y - 0.12, y, -0.02, 0.16, sillColour, PlainG, 0.04);
        if (lintel) b.Fbox(f, a - 0.12, a + w + 0.12, y + h, y + h + 0.16, 0, 0.1, sillColour, PlainG, 0.04);
    }

    /// <summary>The wall beside an arched head, full thickness.</summary>
    public static void ArchSpandrels(HeroBuilder b, Frame f, double a, double y, double w, double h, Opening kind, double d0, int colour, int group)
    {
        var profile = Moved(WindowProfile(w, h, kind, 8), a, y);
        var cx = a + w / 2;
        List<V2> right = [], left = [];
        for (var i = 3; i < profile.Count; i++)
        {
            var p = profile[i];
            if (p.X > cx + 1e-6) right.Add(p);
            else if (p.X < cx - 1e-6) left.Add(p);
        }
        V2 apex = new(cx, y + h);
        var spring = profile[2].Y;
        b.Ext([new(a + w, spring), .. right, apex, new(a + w, y + h)], f, d0, 0, colour, group, 0.06);
        b.Ext([apex, .. left, new(a, y + h)], f, d0, 0, colour, group, 0.06);
    }

    /// <summary>A wall with window bays; returns the window centres.</summary>
    public static List<V2> WindowWall(HeroBuilder b, Frame f, double a0, double a1, double y0, double y1, Wall? spec = null)
    {
        var s = spec ?? new Wall();
        double w = s.W, h = s.H, t = s.T ?? 0.5;
        int colour = s.Color ?? BrickColour, group = s.Group ?? BrickG, stone = s.Stone ?? Stone;
        var windows = new List<V2>();
        var width = a1 - a0;
        var cols = s.Cols ?? (int)Math.Max(1, Math.Floor((width - s.Margin) / s.Pitch));
        var span = width / cols;
        var floors = s.Floors ?? (int)Math.Max(1, Math.Floor((y1 - y0) / (h + s.SillH + 0.6)));
        var floorH = (y1 - y0) / floors;
        if (!b.Hero)
        {
            // mass level: one slab and a pane per window, flat on the face
            b.Fbox(f, a0, a1, y0, y1, -t, 0, colour, group, 0.05);
            for (var fl = 0; fl < floors; fl++)
                for (var c = 0; c < cols; c++)
                {
                    double ca = a0 + span * (c + 0.5) - w / 2, cy = y0 + fl * floorH + (s.FirstY ?? Math.Min(s.SillH, floorH - h - 0.4));
                    b.Fbox(f, ca, ca + w, cy, cy + h, 0, 0.04, GlassColour, Jm.Hash2(ca * 0.7 + cy, f.O.X * 0.5 + f.O.Z) < 0.36 ? LitG : GlassG);
                    windows.Add(new(ca + w / 2, cy + h / 2));
                }
            return windows;
        }
        for (var fl = 0; fl < floors; fl++)
        {
            double fy0 = y0 + fl * floorH, fy1 = fy0 + floorH;
            var sy = fy0 + (s.FirstY ?? Math.Min(s.SillH, floorH - h - 0.5));
            var top = sy + h;
            b.Fbox(f, a0, a1, fy0, sy, -t, 0, colour, group, 0.06);
            b.Fbox(f, a0, a1, top, fy1, -t, 0, colour, group, 0.06);
            for (var c = 0; c < cols; c++)
            {
                var ca = a0 + span * (c + 0.5) - w / 2;
                var pierL = c == 0 ? a0 : a0 + span * (c - 0.5) + w / 2;
                b.Fbox(f, pierL, ca, sy, top, -t, 0, colour, group, 0.06);
                if (c == cols - 1) b.Fbox(f, ca + w, a1, sy, top, -t, 0, colour, group, 0.06);
                if (s.Kind != Opening.Flat) ArchSpandrels(b, f, ca, sy, w, h, s.Kind, -t, colour, group);
                WindowPane(b, f, ca, sy, w, h, s.Kind, s.Depth, sill: true, sillColour: stone, lintel: s.Kind == Opening.Flat);
                if (s.Pediment && s.Kind == Opening.Flat && fl == 1)
                {
                    b.Ext([new(ca - 0.2, top + 0.18), new(ca + w + 0.2, top + 0.18), new(ca + w / 2, top + 0.18 + 0.55)], f, 0, 0.14, stone, PlainG, 0.04);
                    foreach (var e in (ReadOnlySpan<double>)[ca - 0.05, ca + w - 0.15]) b.Fbox(f, e, e + 0.2, sy - 0.42, sy - 0.12, 0, 0.2, stone, PlainG, 0.04);
                }
                windows.Add(new(ca + w / 2, sy + h / 2));
            }
        }
        return windows;
    }

    /// <summary>A step gable (trapgevel) on a wall frame.</summary>
    public static void StepGable(HeroBuilder b, Frame f, double a, double w, double y0, int steps, double sh, int colour = BrickColour, double t = 0.5, int capColour = Stone)
    {
        for (var i = 0; i < steps; i++)
        {
            var hw = w / 2 - i * (w / 2 / (steps + 0.5));
            b.Fbox(f, a - hw, a + hw, y0 + i * sh, y0 + (i + 1) * sh, -t, 0, colour, BrickG, 0.05);
            if (!b.Hero) continue;
            b.Fbox(f, a - hw - 0.12, a - hw + 0.28, y0 + (i + 1) * sh, y0 + (i + 1) * sh + 0.14, -t - 0.05, 0.1, capColour, PlainG, 0.03);
            b.Fbox(f, a + hw - 0.28, a + hw + 0.12, y0 + (i + 1) * sh, y0 + (i + 1) * sh + 0.14, -t - 0.05, 0.1, capColour, PlainG, 0.03);
        }
    }

    /// <summary>A pinnacle: a small shaft with a cone, crockets at the hero level.</summary>
    public static void Pinnacle(HeroBuilder b, double x, double z, double y0, double h, double r, int colour = Stone)
    {
        var n = b.Sides(8);
        b.Frus(x, y0, z, r, r * 0.85, h * 0.7, n, colour, PlainG, 0, 0.03);
        b.Frus(x, y0 + h * 0.7, z, r * 1.1, 0, h * 0.3, n, colour, PlainG, 0, 0.03);
        if (!b.Hero) return;
        for (var i = 0; i < 4; i++)
        {
            var a = i / 4.0 * Jm.Pi * 2 + Jm.Pi / 4;
            b.Blk(x + Jm.Cos(a) * r * 0.95, y0 + h * 0.75, z + Jm.Sin(a) * r * 0.95, r * 0.35, r * 0.4, r * 0.35, a, colour);
        }
    }

    /// <summary>A gas lantern on a post.</summary>
    public static void Lantern(HeroBuilder b, double x, double z, double h = 3.4, int colour = Black)
    {
        var n = b.Sides(8);
        b.Frus(x, 0, z, 0.16, 0.16, 0.5, n, colour, MetalG);
        b.Frus(x, 0.5, z, 0.07, 0.05, h - 0.9, n, colour, MetalG);
        b.Frus(x, h - 0.45, z, 0.16, 0.2, 0.34, 4, 0xfff0c0, LitG, Jm.Pi / 4);
        b.Frus(x, h - 0.1, z, 0.26, 0, 0.22, 4, colour, MetalG, Jm.Pi / 4);
    }

    /// <summary>Masonry courses as thin bands; hero level only.</summary>
    public static void Courses(HeroBuilder b, Frame f, double a0, double a1, double y0, double y1, double step = 0.9, double d = 0.025, int colour = BrickDark, double thick = 0.07)
    {
        if (!b.Hero) return;
        for (var y = y0 + step * 0.5; y + thick < y1; y += step) b.Fbox(f, a0, a1, y, y + thick, 0, d, colour, BrickG, 0.08);
    }

    /// <summary>A disc in a wall frame (a clock face, a roundel).</summary>
    public static void Disc(HeroBuilder b, Frame f, double a, double y, double r, double d0, double d1, int colour, int group = PlainG, int n = 24)
    {
        var poly = new List<V2>(n);
        for (var i = 0; i < n; i++)
        {
            var t = (double)i / n * Jm.Pi * 2;
            poly.Add(new(a + Jm.Cos(t) * r, y + Jm.Sin(t) * r));
        }
        b.Ext(poly, f, d0, d1, colour, group);
    }

    /// <summary>A hip roof with a ridge (along x unless alongZ).</summary>
    public static void Hip(HeroBuilder b, double x0, double x1, double z0, double z1, double y0, double h, int colour, bool alongZ = false, double? inset = null, int group = HeroBuilder.Tile)
    {
        double w = alongZ ? x1 - x0 : z1 - z0, l = alongZ ? z1 - z0 : x1 - x0;
        var ins = inset ?? Math.Min(w / 2, l / 2) * 0.999;
        V3 a = new(x0, y0, z0), bp = new(x1, y0, z0), c = new(x1, y0, z1), d = new(x0, y0, z1);
        var r0 = alongZ ? new V3((x0 + x1) / 2, y0 + h, z0 + ins) : new V3(x0 + ins, y0 + h, (z0 + z1) / 2);
        var r1 = alongZ ? new V3((x0 + x1) / 2, y0 + h, z1 - ins) : new V3(x1 - ins, y0 + h, (z0 + z1) / 2);
        List<V3> t = [a, c, bp, a, d, c];
        if (!alongZ) t.AddRange([a, bp, r1, a, r1, r0, bp, c, r1, c, d, r0, c, r0, r1, d, a, r0]);
        else t.AddRange([a, bp, r0, bp, r1, r0, bp, c, r1, c, d, r1, d, r0, r1, d, a, r0]);
        b.Solid(t, HeroBuilder.Rgb(colour, x0 * 1.7 + z0 + y0, 0.05), group);
    }

    /// <summary>A corner turret: a round shaft with a conical roof.</summary>
    public static void Turret(HeroBuilder b, double x, double z, double y0, double y1, double r, int wall = BrickColour, int roof = SlateDark, int group = BrickG, double? roofH = null, int n = 14)
    {
        var s = b.Sides(n);
        b.Frus(x, y0, z, r, r, y1 - y0, s, wall, group, 0, 0.05);
        b.Frus(x, y1, z, r * 1.25, r * 1.1, 0.35, s, Stone);
        b.Frus(x, y1 + 0.35, z, r * 1.2, 0, roofH ?? r * 3.2, s, roof, PlainG, 0, 0.05);
        if (!b.Hero) return;
        for (var k = 0; k < 4; k++) b.Frus(x, y0 + (y1 - y0) * (0.2 + 0.2 * k), z, r * 1.06, r * 1.06, 0.12, s, Stone);
    }

    /// <summary>Crockets up a spire edge.</summary>
    public static void Crockets(HeroBuilder b, double x0, double y0, double z0, double x1, double y1, double z1, int n, double s, int colour = Stone)
    {
        if (!b.Hero) return;
        for (var i = 0; i < n; i++)
        {
            var t = (i + 0.5) / n;
            b.Blk(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t, s, s * 1.2, s, Jm.Atan2(z1 - z0, x1 - x0) + Jm.Pi / 4, colour);
        }
    }

    /// <summary>A louvred opening with slats.</summary>
    public static void Louvre(HeroBuilder b, Frame f, double a, double y, double w, double h, double depth = 0.5, int slats = 7, Opening kind = Opening.Pointed, int colour = Dark, int frame = Stone)
    {
        b.Ext(Moved(WindowProfile(w, h, kind, 8), a - w / 2, y), f, -depth - 0.05, -depth, colour);
        if (!b.Hero) return;
        var sh = h * 0.62 / slats;
        for (var i = 0; i < slats; i++) b.Fbox(f, a - w / 2 + 0.05, a + w / 2 - 0.05, y + 0.1 + i * sh, y + 0.1 + i * sh + sh * 0.45, -depth, -depth + 0.18, Wood, PlainG, 0.1);
        b.Fbox(f, a - w / 2 - 0.1, a - w / 2 + 0.08, y, y + h * 0.62, -0.02, 0.1, frame);
        b.Fbox(f, a + w / 2 - 0.08, a + w / 2 + 0.1, y, y + h * 0.62, -0.02, 0.1, frame);
    }

    /// <summary>A rectangular tower shaft; returns its wall frames N, E, S, W.</summary>
    public static Frame[] Shaft(HeroBuilder b, double cx, double cz, double hx, double hz, double y0, double y1, int colour = BrickColour, int group = BrickG)
    {
        b.Blk(cx, y0, cz, hx * 2, y1 - y0, hz * 2, 0, colour, group, 0.05);
        return ShaftFrames(cx, cz, hx, hz);
    }

    public static Frame[] ShaftFrames(double cx, double cz, double hx, double hz) =>
    [
        WallFrame(cx - hx, cz - hz, cx + hx, cz - hz, new(cx, cz)), WallFrame(cx + hx, cz - hz, cx + hx, cz + hz, new(cx, cz)),
        WallFrame(cx - hx, cz + hz, cx + hx, cz + hz, new(cx, cz)), WallFrame(cx - hx, cz - hz, cx - hx, cz + hz, new(cx, cz)),
    ];

    // one face of a rectBox over a0..a1: plinth, then a plain wall or a window wall
    private static List<V2> DrawFace(HeroBuilder b, Frame f, Wall? spec, double y0, double y1, double a0, double a1, Box3 o)
    {
        if (o.Plinth > 0) b.Fbox(f, a0, a1, y0, y0 + o.Plinth, -o.T, 0.12, o.Stone, PlainG, 0.04);
        var bottom = y0 + o.Plinth;
        if (spec is { Plain: true })
        {
            b.Fbox(f, a0, a1, bottom, y1, -o.T, 0, spec.Color ?? o.Color, spec.Group ?? o.Group, 0.05);
            Courses(b, f, a0 + 0.2, a1 - 0.2, bottom, y1, step: 1.0);
            return [];
        }
        // { t, color, group, stone, ...spec }: what the spec sets wins over the box
        var wall = spec ?? new Wall();
        wall = wall with { T = wall.T ?? o.T, Color = wall.Color ?? o.Color, Group = wall.Group ?? o.Group, Stone = wall.Stone ?? o.Stone };
        return WindowWall(b, f, a0, a1, bottom, y1, wall);
    }

    private static Frame[] FaceFrames(double x0, double x1, double z0, double z1, double t)
    {
        V2 c = new((x0 + x1) / 2, (z0 + z1) / 2);
        return
        [
            WallFrame(x0, z0, x1, z0, c), WallFrame(x0, z1, x1, z1, c),
            WallFrame(x0, z0 + t, x0, z1 - t, c), WallFrame(x1, z0 + t, x1, z1 - t, c),
        ];
    }

    /// <summary>
    /// A rectangular volume with window walls; N and S run the full length, W and E between them. Returns the frames and window
    /// centres of N, S, W, E (a skipped face has a null frame). A face left at its default has windows in the box's own
    /// materials.
    /// </summary>
    public static (Frame? F, List<V2> Wins)[] RectBox(HeroBuilder b, double x0, double x1, double z0, double z1, double y0, double y1,
        Face n = default, Face s = default, Face w = default, Face e = default, Box3? opts = null)
    {
        var o = opts ?? new Box3();
        var frames = FaceFrames(x0, x1, z0, z1, o.T);
        Face[] faces = [n, s, w, e];
        var result = new (Frame?, List<V2>)[4];
        for (var k = 0; k < 4; k++)
            result[k] = faces[k].Skip ? (null, []) : (frames[k], DrawFace(b, frames[k], faces[k].Spec, y0, y1, 0, frames[k].Len, o));
        return result;
    }

    /// <summary>rectBoxSteps: the same solids in another order, each face in parts of about 30 m.</summary>
    public static (Frame? F, List<V2> Wins)[] RectBoxSteps(HeroBuilder b, double x0, double x1, double z0, double z1, double y0, double y1,
        Face n = default, Face s = default, Face w = default, Face e = default, Box3? opts = null)
    {
        var o = opts ?? new Box3();
        var frames = FaceFrames(x0, x1, z0, z1, o.T);
        Face[] faces = [n, s, w, e];
        var result = new (Frame?, List<V2>)[4];
        for (var k = 0; k < 4; k++)
        {
            if (faces[k].Skip)
            {
                result[k] = (null, []);
                continue;
            }
            var f = frames[k];
            var parts = (int)Math.Max(1, Jm.Round(f.Len / 30));
            var wins = new List<V2>();
            for (var i = 0; i < parts; i++) wins.AddRange(DrawFace(b, f, faces[k].Spec, y0, y1, f.Len * i / parts, f.Len * (i + 1) / parts, o));
            result[k] = (f, wins);
        }
        return result;
    }

    /// <summary>The far silhouette of most models: a block, a roof, an optional tower at (x, z) of width w.</summary>
    public static void FarBlock(HeroBuilder b, double len, double wid, double h, double frac = 0.55, double roof = 0.2, (double X, double Z, double W)? tower = null)
    {
        var bh = h * frac;
        b.Blk(0, 0, 0, len * 0.96, bh, wid * 0.96, 0, BrickColour, BrickG);
        b.Gable(-len * 0.48, len * 0.48, -wid * 0.48, wid * 0.48, bh, h * roof, Slate, over: 0.1, ribs: false);
        if (tower is not var (x, z, w)) return;
        b.Blk(x, 0, z, w, h * 0.8, w, 0, BrickColour, BrickG);
        b.Frus(x, h * 0.8, z, w * 0.7, 0, h * 0.2, 4, Slate, PlainG, Jm.Pi / 4);
    }
}
