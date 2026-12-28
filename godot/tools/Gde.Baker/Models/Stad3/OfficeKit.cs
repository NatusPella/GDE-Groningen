namespace Gde.Baker.Models;

/// <summary>The punched windows of a wall (stad3kit.js punched): floor height, pitch, size and colours.</summary>
internal sealed record Windows(double Fh, double W = 1.3, double H = 1.8, double Sill = 0.9, double Pitch = 3.0, double Margin = 1.5,
    int Frame = HeroKit.Steel, int Glass = HeroKit.GlassColour);

/// <summary>stad3kit.js: the facade parts of the office buildings.</summary>
internal static class OfficeKit
{
    private const int Plain = HeroBuilder.Plain, Glass = HeroBuilder.Glass, Metal = HeroBuilder.Metal, Lit = HeroBuilder.Lit;
    private const double TopMargin = 1.2;

    /// <summary>The ring as a closed extruded prism from y0 to y1.</summary>
    public static void Prism(HeroBuilder b, IReadOnlyList<V2> ring, double y0, double y1, int colour, int group, double vary)
    {
        if (y1 - y0 < 1e-3 || ring.Count < 3) return;
        var f = new Frame(new(0, y0, 0), new(0, 0, 1), new(1, 0, 0), new(0, 1, 0));
        b.Ext(ring.Select(p => new V2(p.Y, p.X)).ToList(), f, 0, y1 - y0, colour, group, vary);
    }

    private static int LitOr(double a, double y, Frame f) =>
        Jm.Hash2(a * 0.71 + y * 1.37, f.O.X * 0.53 + f.O.Z * 0.29 - y * 0.29) < 0.36 ? Lit : Glass;

    private static void Punched(HeroBuilder b, Frame f, double length, double hi, Windows o, double pitch, double first)
    {
        var cols = (int)Math.Floor((length - 2 * o.Margin) / pitch);
        if (cols < 1) return;
        var span = (length - 2 * o.Margin) / cols;
        for (var y = first; y + o.H <= hi - TopMargin; y += o.Fh)
            for (var c = 0; c < cols; c++)
            {
                double a = o.Margin + span * (c + 0.5) - o.W / 2, bottom = y + o.Sill - 0.9;
                b.Fbox(f, a, a + o.W, bottom, bottom + o.H, 0, 0.1, o.Glass, LitOr(a, bottom, f));
                if (!b.Hero) continue;
                b.Fbox(f, a - 0.1, a + o.W + 0.1, bottom - 0.12, bottom, 0, 0.22, o.Frame, Metal);
                b.Fbox(f, a - 0.1, a + o.W + 0.1, bottom + o.H, bottom + o.H + 0.1, 0, 0.18, o.Frame, Metal);
                b.Fbox(f, a + o.W / 2 - 0.035, a + o.W / 2 + 0.035, bottom, bottom + o.H, 0.1, 0.16, o.Frame, Metal);
            }
    }

    /// <summary>punched() in steps of six floors (the order of the windows, and so of the triangles, follows the steps).</summary>
    public static void PunchedSteps(HeroBuilder b, Frame f, double length, double hi, Windows o, double pitch, double first)
    {
        for (var y = first; y + o.H <= hi - TopMargin + 1e-6; y += 6 * o.Fh)
            Punched(b, f, length, Math.Min(hi, y + 5 * o.Fh + o.H + TopMargin + 0.001), o, pitch, y);
    }

    /// <summary>The smallest pitch for which the walls (length, bottom of the first window row, top) hold at most max windows.</summary>
    public static double FitPitch(IReadOnlyList<(double L, double Lo, double Hi)> walls, Windows o, int max)
    {
        var pitch = o.Pitch;
        int Count()
        {
            var n = 0;
            foreach (var w in walls)
            {
                var cols = (int)Math.Floor((w.L - 2 * o.Margin) / pitch);
                if (cols < 1) continue;
                for (var y = w.Lo + 1.2; y + o.H <= w.Hi - TopMargin; y += o.Fh) n += cols;
            }
            return n;
        }
        for (var i = 0; i < 40 && Count() > max; i++) pitch *= 1.06;
        return pitch;
    }

    /// <summary>The mullions and lit panes of a glazed wall.</summary>
    public static void Ribbon(HeroBuilder b, Frame f, double length, double lo, double hi, double fh, double pitch, double margin, bool panes)
    {
        const int mullion = HeroKit.Steel;
        var cols = (int)Math.Max(1, Math.Floor((length - 2 * margin) / pitch));
        var span = (length - 2 * margin) / cols;
        if (b.Hero)
            for (var c = 0; c <= cols; c++)
            {
                var a = margin + span * c;
                b.Fbox(f, Math.Max(0.05, a - 0.04), Math.Min(length - 0.05, a + 0.04), lo, hi, 0, 0.14, mullion, Metal);
            }
        for (var y = lo + 0.1; y + fh <= hi + 0.01; y += fh)
        {
            if (b.Hero) b.Fbox(f, 0.05, length - 0.05, y + fh * 0.62, y + fh * 0.62 + 0.07, 0, 0.12, mullion, Metal);
            if (!panes) continue;
            for (var c = 0; c < cols; c++)
            {
                var a = margin + span * c + 0.08;
                if (!b.Hero && c % 2 != 0) continue;
                b.Fbox(f, a, a + span - 0.16, y + 0.55, y + fh * 0.58, 0.02, 0.07, HeroKit.GlassLight, LitOr(a, y, f));
            }
        }
    }

    /// <summary>A parapet round the roof edge of the walls that end at y.</summary>
    public static void Parapet(HeroBuilder b, IEnumerable<OfficeWall> walls, double y, int colour, double over = 0.05)
    {
        const double h = 0.7;
        foreach (var w in walls)
        {
            var e = w.L > 1.4 ? 0.3 : 0;
            b.Fbox(w.F, e, w.L - e, y, y + h, -0.3, 0, colour, Plain, 0.04);
            if (b.Hero) b.Fbox(w.F, e - over, w.L - e + over, y + h, y + h + 0.09, -0.36, 0.08, HeroKit.WhiteStone, Plain);
        }
    }

    /// <summary>Plant on a roof: closed boxes at deterministic spots inside the ring.</summary>
    public static void Plant(HeroBuilder b, IReadOnlyList<V2> ring, double y, int count, double seed, double maxH)
    {
        double x0 = ring.Min(p => p.X), x1 = ring.Max(p => p.X), z0 = ring.Min(p => p.Y), z1 = ring.Max(p => p.Y);
        var placed = 0;
        var inner = Ring.Grow(ring, -4);
        var boxes = new List<(double X, double Z, double W, double D)>();
        for (var k = 0; k < 40 && placed < count; k++)
        {
            double x = x0 + Jm.Hash2(k * 3.1 + seed, seed * 1.7) * (x1 - x0), z = z0 + Jm.Hash2(k * 5.3 + 2, seed * 9.1) * (z1 - z0);
            double w = 2.2 + Jm.Hash2(k + seed, 3) * 4, d = 2 + Jm.Hash2(k, seed + 7) * 3, hh = 1.4 + Jm.Hash2(k + 5, seed) * (maxH - 1.4);
            if (!Ring.Contains(x - w / 2, z - d / 2, inner) || !Ring.Contains(x + w / 2, z - d / 2, inner)
                || !Ring.Contains(x + w / 2, z + d / 2, inner) || !Ring.Contains(x - w / 2, z + d / 2, inner)) continue;
            if (boxes.Any(q => Math.Abs(q.X - x) < (q.W + w) / 2 + 0.4 && Math.Abs(q.Z - z) < (q.D + d) / 2 + 0.4)) continue;
            boxes.Add((x, z, w, d));
            b.Blk(x, y, z, w, hh, d, 0, k % 2 != 0 ? HeroKit.Charcoal : HeroKit.Steel, Metal, 0.05);
            if (b.Hero && hh > 2) b.Frus(x + w * 0.25, y + hh, z, 0.35, 0.35, 0.9, b.Sides(8), HeroKit.Steel, Metal);
            placed++;
        }
    }


    public static void Mast(HeroBuilder b, double x, double y, double z, double h)
    {
        const double r = 0.18;
        b.Frus(x, y, z, r, r * 0.7, h, b.Sides(8), HeroKit.Steel, Metal);
        if (b.Hero) b.Blk(x, y + h * 0.78, z, 2.4, 0.12, 0.12, 0, HeroKit.Steel, Metal);
    }

    /// <summary>An entrance canopy on a wall: a slab on two columns, a glass door zone behind and a plain sign board.</summary>
    public static void Entrance(HeroBuilder b, Frame f, double a, double w, int sign)
    {
        const double h = 4.2, d = 2.2, signW = 7;
        b.Fbox(f, a - w / 2, a + w / 2, 0.15, h - 0.8, 0, 0.16, HeroKit.GlassColour, Glass);
        if (b.Hero)
            for (var i = 0; i <= 4; i++)
            {
                var x = a - w / 2 + i * w / 4;
                b.Fbox(f, x - 0.05, x + 0.05, 0.15, h - 0.8, 0.1, 0.22, HeroKit.Steel, Metal);
            }
        b.Fbox(f, a - w / 2 - 0.6, a + w / 2 + 0.6, h, h + 0.22, 0, d, HeroKit.Charcoal, Metal, 0.02);
        foreach (var s in (ReadOnlySpan<int>)[-1, 1]) b.Fbox(f, a + s * (w / 2 - 0.2) - 0.1, a + s * (w / 2 - 0.2) + 0.1, 0, h, d - 0.4, d - 0.2, HeroKit.Steel, Metal);
        if (sign != 0) b.Fbox(f, a - signW / 2, a + signW / 2, h + 0.4, h + 1.5, 0, 0.18, sign, Plain);
        b.Fbox(f, a - w / 2 - 1, a + w / 2 + 1, 0, 0.15, 0, d + 0.4, HeroKit.Stone, Plain, 0.03);
    }

    /// <summary>A band of glass with mullions along a wall from 0.45 m to hh.</summary>
    public static void GroundGlass(HeroBuilder b, Frame f, double length, double hh)
    {
        const double margin = 1.0, pitch = 2.4;
        if (length < 2 * margin + 1) return;
        b.Fbox(f, margin, length - margin, 0.45, hh, 0, 0.12, HeroKit.GlassColour, Glass);
        if (!b.Hero) return;
        var cols = (int)Math.Max(1, Jm.Round((length - 2 * margin) / pitch));
        for (var c = 0; c <= cols; c++)
        {
            var a = margin + (length - 2 * margin) * c / cols;
            b.Fbox(f, a - 0.05, a + 0.05, 0.45, hh, 0.1, 0.2, HeroKit.Steel, Metal);
        }
        b.Fbox(f, margin, length - margin, hh - 0.1, hh + 0.05, 0.1, 0.2, HeroKit.Steel, Metal);
    }
}
