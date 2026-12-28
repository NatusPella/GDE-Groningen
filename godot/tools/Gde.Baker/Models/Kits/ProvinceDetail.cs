using static Gde.Baker.Models.Kits.KitBuilder;

namespace Gde.Baker.Models.Kits;

/// <summary>game/js/provincekits.js: the detail on top of the region kits, the wipmolen, the fort and the lock house.</summary>
internal sealed partial class RegionKits
{
    private const int Grass = 0x5f7f3a, Wood = 0x4a3e30, WoodLight = 0x8a6a48, Slate = 0x3e4449, Tile = 0x8f3f2c;
    private const int White = 0xe6e0d4, Cream = 0xd8d0c0, Stone = 0xb8ad98, Dark = 0x1c2228, Lead = 0x3a4855;

    /// <summary>n places on a circle.</summary>
    private static IEnumerable<(double X, double Z, double Angle)> Ring(int n, double radius)
    {
        for (var i = 0; i < n; i++)
        {
            var a = (double)i / n * Math.PI * 2;
            yield return (Jm.Cos(a) * radius, Jm.Sin(a) * radius, a);
        }
    }

    private static void ProvinceDetail(KitBuilder b, KitBuilder s, KitParams p)
    {
        switch (p.Str("kit"))
        {
            case "church": ChurchDetail(b, p); break;
            case "mill": MillDetail(b, s, p); break;
            case "borg": BorgDetail(b, p); break;
            case "farm": FarmDetail(b, p); break;
            case "industry": IndustryDetail(b, p); break;
            case "hall": HaltDetail(b, p); break;
        }
    }

    private static V3 WipMill(KitBuilder b, KitBuilder s, KitParams p)
    {
        var h = p.Height;
        WipFrame(b, h);
        var length = Math.Min(7, h * 0.7);
        b.Box(0.9, h - 0.2, 0, 1.6, 1.2, 1.4, 0x3e4449);
        for (var i = 0; i < 4; i++)
        {
            var a = i / 4.0 * Math.PI * 2;
            s.Box(0, Jm.Cos(a) * length / 2, Jm.Sin(a) * length / 2, 0.2, length, 0.2, 0x6a5a44, 0, a);
            s.Box(0, Jm.Cos(a) * length * 0.58 - Jm.Sin(a) * 0.7, Jm.Sin(a) * length * 0.58 + Jm.Cos(a) * 0.7, 0.05, length * 0.8, 1.2, 0xcfc8b8, 0, a);
        }
        if (b.Full) SailLattice(s, p, 8, 0.7);
        return P(1.8, h - 0.2, 0);
    }

    /// <summary>The measures of the kit's church the detail hangs on.</summary>
    private static (double L, double Hw, double Tw, double X0, double Nx0, double Nx1, double Eave, double Ridge) ChurchFrame(KitParams p)
    {
        var free = p.Str("tower") == "free" ? 0.8 : 1;
        var slope = p.Str("windows") == "slot" ? 0.6 : 1.25;
        if (p.Rects is { } rects)
        {
            var nave = rects.First(r => r.Role == "nave");
            double w0 = nave.Z1 - nave.Z0, half = w0 / 2, nl = nave.X1 - nave.X0;
            var e0 = Clamp(w0 * 0.75, 5, 11) * free;
            var rr = Math.Min(half * 0.92, w0 / 2);
            var lo = p.End("lo");
            var hi = p.End("hi");
            return (nl, half, 0, nave.X0, nave.X0 + (lo.Length > 0 && lo != "flat" ? rr : 0), nave.X1 - (hi.Length > 0 && hi != "flat" ? rr : 0),
                e0, e0 + Math.Min(half, nl / 2) * slope);
        }
        double length = p.Len, w = p.Wid, hw = w / 2;
        var tw = p.Str("tower") is "saddle" or "spire" or "needle" ? Clamp(w * 0.62, 4.5, 8.5) : 0;
        var cw = p.Str("choir") == "flat" ? 0 : Math.Min(hw * 0.85, length * 0.18);
        var eave = Clamp(w * 0.75, 5, 11) * free;
        return (length, hw, tw, -length / 2, -length / 2 + tw, length / 2 - cw, eave, eave + hw * slope);
    }

    private static void ChurchDetail(KitBuilder b, KitParams p)
    {
        var f = ChurchFrame(p);
        var wall = Brick(p.Str("brick"));
        var type = p.Str("ctype") is { Length: > 0 } t ? t : "romaans";
        if (type == "klokkenstoel") BellFrame(b, f.X0);
        if (!b.Full) return;
        double hw = f.Hw, nx0 = f.Nx0, nx1 = f.Nx1, eave = f.Eave, ridge = f.Ridge, span = nx1 - nx0;
        var rects = p.Rects;
        var slot = p.Str("windows") == "slot";
        // the windows of the kit set the rhythm: buttresses and surrounds stand on the same places
        var (w0, ws) = rects is not null ? (f.X0, f.L) : (nx0, span);
        var bays = (int)Math.Max(2, Math.Floor((ws - 1.5) / 3.6));
        bool Free(double x, double s, double half) =>
            rects is null || !rects.Any(r => r.Role != "nave" && x + half > r.X0 - 0.02 && x - half < r.X1 + 0.02 && (s > 0 ? r.Z1 > hw + 0.05 : r.Z0 < -hw - 0.05));
        if (type == "romaans")
        {
            foreach (var s in (ReadOnlySpan<double>)[-1, 1])
            {
                for (var i = 0; i <= bays; i++)
                {
                    var x = w0 + ws * i / bays;
                    if (Free(x, s, 0.21)) b.Box(x, eave / 2, s * (hw + 0.1), 0.42, eave, 0.2, Shade(wall, 1.12));
                }
                for (var i = 0; i < bays * 3; i++)
                {
                    var x = nx0 + span * (i + 0.5) / (bays * 3);
                    b.Put(Shapes.Circle(0.34, 6, 0, Math.PI), x, eave - 0.55, s * (hw + 0.1), Shade(wall, 0.72), Body, 0, s > 0 ? 0 : Math.PI);
                }
                b.Box((nx0 + nx1) / 2, 0.35, s * (hw + 0.18), span + 0.6, 0.7, 0.14, 0x8a8478);
                b.Box((nx0 + nx1) / 2, eave - 0.12, s * (hw + 0.16), span + 0.5, 0.2, 0.28, 0xb4a890);
            }
            b.Box(nx1 + 0.1, ridge + 0.9, 0, 0.12, 1.8, 0.12, 0x2a2d30);
            b.Box(nx1 + 0.1, ridge + 1.3, 0, 0.12, 0.12, 0.8, 0x2a2d30);
        }
        else if (type == "gotisch")
        {
            foreach (var s in (ReadOnlySpan<double>)[-1, 1])
            {
                for (var i = 0; i <= bays; i++)
                {
                    var x = w0 + ws * i / bays;
                    if (!Free(x, s, 0.42)) continue;
                    b.Box(x, eave * 0.42, s * (hw + 0.4), 0.76, eave * 0.84, 0.8, Shade(wall, 1.05));
                    b.Box(x, eave * 0.84 + 0.3, s * (hw + 0.3), 0.55, 0.6, 0.55, Shade(wall, 1.1));
                    b.Cone(0.42, 1.4, 4, x, eave * 0.84 + 1.3, s * (hw + 0.3), Shade(wall, 0.85), false);
                }
                for (var i = 0; i < bays; i++)
                {
                    var x = w0 + ws * (i + 0.5) / bays;
                    if (Free(x, s, 0.73)) b.Box(x, eave * 0.9, s * (hw + 0.1), 1.45, 0.1, 0.1, Stone);
                }
            }
            b.Box((nx0 + nx1) / 2, ridge + 0.1, 0, span, 0.2, 0.3, 0x2a2d30);
            for (var i = 0; i < 6; i++) b.Cone(0.14, 0.5, 4, nx0 + span * (i + 0.5) / 6, ridge + 0.45, 0, 0xc9a227, false);
        }
        else if (type == "saalkerk" && !slot)
        {
            var px = nx0 - 0.1;
            if (f.Tw == 0 && !(rects?.Any(r => r.Role != "nave" && r.X0 < nx0 - 0.05) ?? false))
            {
                foreach (var s in (ReadOnlySpan<double>)[-1, 1])
                    foreach (var k in (ReadOnlySpan<double>)[0.45, 1.0])
                        b.Box(px - 0.5, eave * 0.45, s * hw * k * 0.65, 0.5, eave * 0.9, 0.5, White);
                b.Box(px - 0.5, eave * 0.9 + 0.2, 0, 0.8, 0.4, hw * 1.5 + 0.04, White);
                b.TriOut(P(px - 0.9, eave * 0.9 + 0.4, hw * 0.75), P(px - 0.9, eave * 0.9 + 0.4, -hw * 0.75), P(px - 0.9, eave * 0.9 + hw * 0.5, 0), P(-1, 0, 0), White);
            }
            var tx = (nx0 + nx1) / 2;
            b.Box(tx, ridge + 0.9, 0, 1.6, 2.2, 1.6, White);
            b.Cone(1.5, 2.4, 8, tx, ridge + 3.2, 0, 0x2a2d30, false);
            b.Box(tx, ridge + 5.0, 0, 0.1, 1.2, 0.1, 0xc9a227);
            b.Box(tx, ridge + 5.1, 0, 0.1, 0.1, 0.5, 0xc9a227);
            foreach (var s in (ReadOnlySpan<double>)[-1, 1])
                for (var i = 0; i < bays; i++)
                {
                    var x = w0 + ws * (i + 0.5) / bays;
                    if (Free(x, s, 0.85)) b.Box(x, eave * 0.55, s * (hw + 0.02), 1.7, eave * 0.62, 0.05, White);
                }
        }
        // every type: a south portal with a lamp, downspouts, ridge tiles, graves on the churchyard
        var doorX = nx0 + span * 0.55;
        b.Box(doorX, 1.45, hw + 0.12, 1.5, 2.9, 0.22, Shade(wall, 0.6));
        b.Box(doorX, 1.4, hw + 0.22, 1.1, 2.5, 0.08, 0x2f4a3a);
        b.Put(Shapes.Circle(0.55, 8, 0, Math.PI), doorX, 2.65, hw + 0.28, 0x2f4a3a);
        b.Box(doorX, 3.45, hw + 0.2, 1.9, 0.18, 0.36, Stone);
        for (var k = 0; k < 3; k++) b.Box(doorX, 0.08 + k * 0.14, hw + 0.45 + (2 - k) * 0.22, 1.9 - k * 0.1, 0.16, 0.5, 0x8a8478);
        b.Box(doorX + 1.1, 2.9, hw + 0.2, 0.18, 0.18, 0.18, 0xf2ead4, Glow);
        foreach (var s in (ReadOnlySpan<double>)[-1, 1])
            foreach (var px in (ReadOnlySpan<double>)[nx0 + 0.9, nx1 - 0.9])
                b.Cyl(0.07, 0.07, eave - 0.3, 5, px, (eave - 0.3) / 2 + 0.15, s * (hw + 0.3), 0x4a4e52);
        var turret = type == "saalkerk" && !slot;
        if (type != "gotisch")
            for (var i = 0; i < Math.Floor(span / 1.2); i++)
                if (!turret || Math.Abs(nx0 + 0.6 + i * 1.2 - (nx0 + nx1) / 2) > 1.25)
                    b.Box(nx0 + 0.6 + i * 1.2, ridge + 0.07, 0, 0.9, 0.14, 0.34, Shade(Tile, 0.85));
        if (!p.Flag("wierde")) return;
        var gr = Math.Max(p.Len, p.Wid) * 0.62 + 3;
        var seed = p.Or("seed", 0.3);
        for (var i = 0; i < 18; i++)
        {
            var a = i / 18.0 * Math.PI * 2 + Jm.Hash2(seed, i) * 0.3;
            var r = gr * (0.82 + Jm.Hash2(i, seed) * 0.12);
            double gx = Jm.Cos(a) * r * 1.2, gz = Jm.Sin(a) * r * 0.9;
            if (Math.Abs(gx) < f.L / 2 + 1.5 && Math.Abs(gz) < hw + 1.5) continue;
            b.Box(gx, 0.45, gz, 0.5, 0.9, 0.14, 0x8a8a84, Body, 0, a);
            b.Box(gx, 0.95, gz, 0.52, 0.12, 0.16, 0x8a8a84, Body, 0, a);
        }
    }

    /// <summary>A free-standing timber bell tower beyond the west gable.</summary>
    private static void BellFrame(KitBuilder b, double x0)
    {
        double cx = x0 - 7.5, hgt = 8.5, hwid = 2.2;
        foreach (var dx in (ReadOnlySpan<double>)[-1, 1])
            foreach (var dz in (ReadOnlySpan<double>)[-1, 1])
                b.Cyl(0.18, 0.26, hgt, 6, cx + dx * hwid * 0.8, hgt / 2, dz * hwid * 0.8, Wood);
        b.Box(cx, 0.35, 0, hwid * 1.6 + 0.8, 0.7, hwid * 1.6 + 0.8, 0x6e6a60);
        b.Box(cx, hgt + 0.1, 0, hwid * 2.2, 0.3, hwid * 2.2, WoodLight);
        if (!b.Full)
        {
            b.Cone(hwid * 1.6, 3.4, 4, cx, hgt + 2, 0, Slate, false);
            return;
        }
        foreach (var s in (ReadOnlySpan<double>)[-1, 1])
        {
            b.Span(cx - hwid * 0.8, s * hwid * 0.8, cx + hwid * 0.8, s * hwid * 0.8, 1.5, 1.7, 0.16, WoodLight);
            b.Span(cx - hwid * 0.8, s * hwid * 0.8, cx + hwid * 0.8, s * hwid * 0.8, hgt * 0.55, hgt * 0.55 + 0.2, 0.16, WoodLight);
            b.Box(cx + s * hwid * 0.8, hgt * 0.4, 0, 0.14, hgt * 0.8, 0.14, WoodLight, Body, 0, 0, s * 0.45);
            b.Box(cx, hgt * 0.4, s * hwid * 0.8, 0.14, hgt * 0.8, 0.14, WoodLight, Body, s * 0.45);
        }
        b.Box(cx, hgt + 1.1, 0, hwid * 1.9, 1.8, hwid * 1.9, 0x3a2e24);
        foreach (var s in (ReadOnlySpan<double>)[-1, 1])
            for (var i = 0; i < 4; i++)
            {
                b.Box(cx, hgt + 0.55 + i * 0.4, s * (hwid * 0.95 + 0.04), hwid * 1.1, 0.07, 0.06, WoodLight);
                b.Box(cx + s * (hwid * 0.95 + 0.04), hgt + 0.55 + i * 0.4, 0, 0.06, 0.07, hwid * 1.1, WoodLight);
            }
        b.Box(cx, hgt + 1.1, hwid * 0.96, 0.9, 0.9, 0.04, 0xf2ead4, Glow);
        b.Cone(hwid * 1.7, 3.6, 4, cx, hgt + 3.7, 0, Slate, false);
        b.Box(cx, hgt + 6.0, 0, 0.1, 1.4, 0.1, 0xc9a227);
    }

    private static void MillDetail(KitBuilder b, KitBuilder s, KitParams p)
    {
        var h = p.Height;
        var style = p.Str("mstyle") is { Length: > 0 } m ? m : "grondzeiler";
        if (!b.Full) return;
        if (style == "windmotor")
        {
            for (double y = 1; y < h; y += 1.25)
            {
                var e = 0.9 + (y - h / 2) * 0.07;
                foreach (var sd in (ReadOnlySpan<double>)[-1, 1])
                {
                    b.Box(sd * e, y, 0, 0.06, 0.06, 2 * e + 0.1, 0x6a6e70);
                    b.Box(0, y, sd * e, 2 * e + 0.1, 0.06, 0.06, 0x6a6e70);
                }
            }
            b.Box(0, 0.25, 0, 3.0, 0.5, 3.0, 0x7a7e80);
            foreach (var (dx, dz) in Corners) b.Box(dx * 1.4, 0.3, dz * 1.4, 0.5, 0.6, 0.5, 0x8c8a82);
            b.Box(0, h + 0.65, 0, 0.5, 0.5, 0.5, 0x5a5e60);
            b.Box(-3.5, h + 0.3, 0, 0.1, 0.06, 2.4, 0x6a6e70);
            return;
        }
        var paint = p.Str("body");
        var stage = p.Str("type") == "stelling" ? h * 0.32 : 0;
        double r0 = stage != 0 ? 4.2 : 4.6, r1 = 2.3, bh = h - stage;
        double RadiusAt(double y) => r0 + (r1 - r0) * Clamp((y - stage) / bh, 0, 1);
        var body = paint == "white" ? 0xe8e4da : paint == "black" ? 0x2c2824 : 0x6b5d45;
        foreach (var k in (ReadOnlySpan<double>)[0.18, 0.5, 0.8])
        {
            var y = stage + bh * k;
            b.Cyl(RadiusAt(y) + 0.08, RadiusAt(y) + 0.1, 0.22, 8, 0, y, 0, style == "grondzeiler" && paint == "reed" ? 0x4a4030 : Shade(body, 0.7));
        }
        if (style == "grondzeiler")
        {
            b.Cyl(4.9, 8.6, 2.1, 8, 0, 1.05, 0, Grass);
            b.Cyl(5.1, 5.1, 0.12, 8, 0, 2.1, 0, 0x6e6a60);
            b.Box(0, 1.0, 5.6, 1.4, 2.0, 2.0, 0x8a8470);
            for (var i = 0; i < 4; i++) b.Box(0, 0.12 + i * 0.3, 6.2 + (3 - i) * 0.26, 1.3, 0.24, 0.5, 0x8a8478);
            for (var i = 1; i < 6; i++)
            {
                var y = stage + bh * (i / 6.0);
                if (paint == "reed") b.Cyl(RadiusAt(y) + 0.03, RadiusAt(y) + 0.03, 0.06, 8, 0, y, 0, 0x4a4030);
            }
        }
        else
        {
            foreach (var (x, z, a) in Ring(16, 7.2)) b.Box(x, stage + 1.1, z, 0.08, 0.08, 1.6, Wood, Body, 0, -a);
            foreach (var (x, z, _) in Ring(16, 7.2)) b.Box(x, stage + 0.55, z, 0.09, 1.1, 0.09, Wood);
            b.Box(0.2, stage * 0.5, 7.7, 0.35, stage * 1.1, 0.12, WoodLight, Body, 0.35);
            for (var i = 0; i < 9; i++) b.Box(0.2, 0.3 + i * stage * 0.11, 7.6 - i * 0.12, 0.7, 0.07, 0.1, WoodLight);
            b.Box(0, stage + 0.05, 7.0, 1.6, 0.4, 1.0, 0x6e6a60);
        }
        foreach (var a in (ReadOnlySpan<double>)[0.6, 2.2, 3.9])
        {
            var rr = RadiusAt(stage + bh * 0.55) + 0.02;
            b.Box(Jm.Cos(a) * rr, stage + bh * 0.55, Jm.Sin(a) * rr, 0.95, 1.15, 0.12, Cream, Body, 0, -a);
        }
        b.Box(-8.5, h * 0.45, 0, 0.3, h * 0.9, 0.3, Wood, Body, 0, 0, -0.62);
        b.Box(-7.7, 1.0, 0, 0.3, 0.3, 2.0, Wood);
        foreach (var z in (ReadOnlySpan<double>)[-0.85, 0.85]) b.Box(-7.7, 0.45, z, 0.22, 0.9, 0.22, Wood);
        b.Cyl(0.7, 0.7, 0.14, 10, -9.6, 1.55, 0, Wood, Body, false, Math.PI / 2);
        b.Box(-3.2, h - 1.8, 0, 0.14, 0.5, 3.6, 0x2a2d30);
        b.Cone(1.0, 1.2, 6, 0.3, h + 3.3, 0, 0x2a2d30, false);
        SailLattice(s, p, 12, 1.6);
    }

    /// <summary>The trestle and the boarded body of a wipmolen.</summary>
    private static void WipFrame(KitBuilder b, double h)
    {
        if (!b.Full)
        {
            b.Box(0, h * 0.29, 0, 3.4, h * 0.58, 3.4, 0x4a3e30);
            b.Cyl(1.1, 1.5, h * 0.34 + 0.1, 8, 0, h * 0.75 - 0.05, 0, 0x2c2824);
            return;
        }
        foreach (var (dx, dz) in Corners) b.Put(Shapes.Cylinder(0.1, 0.18, h * 0.55, 5), dx * 1.25, h * 0.275, dz * 1.25, Wood, Body, dz * 0.12, 0, -dx * 0.12);
        foreach (var y in (ReadOnlySpan<double>)[0.9, h * 0.3])
        {
            var e = 1.25 + (y - h * 0.275) * 0.12;
            foreach (var s in (ReadOnlySpan<double>)[-1, 1])
            {
                b.Box(0, y, s * e, 2 * e + 0.2, 0.14, 0.14, WoodLight);
                b.Box(s * e, y, 0, 0.14, 0.14, 2 * e + 0.2, WoodLight);
            }
        }
        b.Box(0, h * 0.565 + 0.03, 0, 3.4, h * 0.03 + 0.16, 3.4, Wood);
        b.Cyl(1.1, 1.5, h * 0.34, 8, 0, h * 0.58 + h * 0.17, 0, 0x2c2824);
        b.Box(0, h - 1.1, 0, 1.8, 0.2, 1.8, 0x3e4449);
        b.Box(-1.5, h * 0.45, 0, 0.14, h * 0.8, 0.14, Wood, Body, 0, 0, -0.5);
        b.Box(0.5, h * 0.58 + 0.9, 1.1, 0.5, 0.5, 0.05, 0xf2ead4, Glow);
    }

    /// <summary>The laths on the stocks of the sails.</summary>
    private static void SailLattice(KitBuilder s, KitParams p, int rungs, double off)
    {
        var h = p.Height;
        var type = p.Str("type");
        var length = type == "stelling" ? Math.Min(13, h * 0.66) : type == "wip" ? Math.Min(7, h * 0.7) : Math.Min(11, h - 1.2);
        for (var i = 0; i < 4; i++)
        {
            var a = i / 4.0 * Math.PI * 2;
            double c = Jm.Cos(a), sn = Jm.Sin(a);
            for (var k = 1; k <= rungs; k++)
            {
                var u = (length * 0.18 + length * 0.8 * k / rungs) * 0.98;
                s.Box(0, c * u - sn * off * 0.96, sn * u + c * off * 0.96, 0.05, 0.05, off * 1.7, 0x6a5a44, 0, a);
            }
            s.Box(0, c * length * 0.58 - sn * off * 1.8, sn * length * 0.58 + c * off * 1.8, 0.07, length * 0.8, 0.08, 0x6a5a44, 0, a);
        }
    }

    private static void BorgDetail(KitBuilder b, KitParams p)
    {
        double length = p.Len, w = p.Wid, floors = p.Num("floors"), eave = floors * 3.6 + 0.8, rh = Math.Min(7, w * 0.55);
        var style = p.Str("bstyle") is { Length: > 0 } st ? st : "generiek";
        var wall = Brick(p.Str("brick"));
        var trim = p.Str("brick") == "white" ? Cream : 0xc8c0ae;
        if (!b.Full)
        {
            if (style is "fraeylema" or "menkema")
                foreach (var sx in (ReadOnlySpan<double>)[-1, 1]) b.Cyl(1.7, 1.9, eave + 2, 8, sx * (length / 2 - 0.4), (eave + 2) / 2, -w / 2 + 0.2, wall);
            return;
        }
        foreach (var sx in (ReadOnlySpan<double>)[-1, 1])
            foreach (var sz in (ReadOnlySpan<double>)[-1, 1])
                for (var y = 0.4; y < eave; y += 0.8) b.Box(sx * (length / 2), y, sz * (w / 2), 0.55, 0.38, 0.55, Shade(wall, y % 1.6 < 0.8 ? 1.2 : 1.05));
        b.Box(0, 0.3, w / 2 + 0.1, length + 0.2, 0.6, 0.2, 0x8a8478);
        b.Box(0, 0.3, -w / 2 - 0.1, length + 0.2, 0.6, 0.2, 0x8a8478);
        b.Box(0, eave - 0.2, w / 2 + 0.2, length + 0.4, 0.4, 0.4, trim);
        b.Box(0, eave - 0.2, -w / 2 - 0.2, length + 0.4, 0.4, 0.4, trim);
        var n = (int)Math.Max(3, Math.Floor(length / 3));
        for (var f = 0; f < floors; f++)
            for (var i = 0; i < n; i++)
            {
                double x = -length / 2 + length * (i + 0.5) / n, y = 1.6 + f * 3.6 + 0.9;
                foreach (var s in (ReadOnlySpan<double>)[-1, 1])
                {
                    b.Box(x, y, s * (w / 2 + 0.12), 0.06, 1.8, 0.05, Cream);
                    b.Box(x, y + 0.2, s * (w / 2 + 0.12), 1.1, 0.06, 0.05, Cream);
                    if (style != "nienoord")
                        foreach (var sx in (ReadOnlySpan<double>)[-1, 1]) b.Box(x + sx * 0.85, y, s * (w / 2 + 0.1), 0.42, 1.7, 0.05, style == "menkema" ? 0x6b2a24 : 0x2f4a3a);
                }
            }
        for (var i = 0; i < n; i++)
            foreach (var s in (ReadOnlySpan<double>)[-1, 1])
            {
                var x = -length / 2 + length * (i + 0.5) / n;
                b.Box(x, 0.65, s * (w / 2 + 0.1), 1.5, 0.14, 0.2, Stone);
                b.Box(x, 2.75, s * (w / 2 + 0.1), 1.6, 0.2, 0.2, Stone);
                b.Box(x, 2.95, s * (w / 2 + 0.12), 0.3, 0.3, 0.2, Stone);
            }
        for (var k = 0; k < 4; k++) b.Box(0, 0.1 + k * 0.17, w / 2 + 0.6 + (3 - k) * 0.3, 3.0 + (3 - k) * 0.3, 0.2, 0.7, 0x8a8478);
        foreach (var s in (ReadOnlySpan<double>)[-1, 1])
        {
            b.Box(s * 1.7, 0.6, w / 2 + 1.1, 0.25, 1.2, 1.6, 0x8a8478);
            b.Cyl(0.06, 0.08, 3.4, 6, s * 2.6, 1.7, w / 2 + 2.4, 0x2a2d30);
            b.Box(s * 2.6, 3.5, w / 2 + 2.4, 0.35, 0.3, 0.35, 0xf2ead4, Glow);
        }
        foreach (var k in (ReadOnlySpan<double>)[-0.32, 0.32])
        {
            b.Box(k * length, eave + rh + 0.4, 0, 1.3, 2.2, 1.3, Shade(wall, 0.9));
            b.Box(k * length, eave + rh + 1.6, 0, 1.6, 0.25, 1.6, Stone);
            foreach (var d in (ReadOnlySpan<double>)[-0.3, 0.3]) b.Cyl(0.14, 0.14, 0.5, 6, k * length + d, eave + rh + 1.95, 0, 0x8a4a33);
        }
        var dormers = Math.Max(2, Math.Floor(length / 8));
        foreach (var sz in (ReadOnlySpan<double>)[-1, 1])
            for (var i = 0; i < dormers; i++)
            {
                double x = -length / 2 + length * (i + 0.5) / dormers, zc = sz * (w / 2 - rh * 0.24 * (w / 2) / (w / 2) - 0.5), y = eave + rh * 0.34;
                b.Box(x, y + 0.6, zc * 0.78, 1.5, 1.2, 1.2, wall);
                b.TriOut(P(x - 0.85, y + 1.2, zc * 0.78 + sz * 0.6), P(x + 0.85, y + 1.2, zc * 0.78 + sz * 0.6), P(x, y + 2.0, zc * 0.78 + sz * 0.6), P(0, 0.3, sz), Slate);
                b.Box(x, y + 0.65, zc * 0.78 + sz * 0.62, 0.7, 0.8, 0.05, Lead, Glass);
            }
        if (style == "menkema")
        {
            foreach (var sx in (ReadOnlySpan<double>)[-1, 1])
            {
                b.Cyl(2.0, 2.1, eave + 3.5, 10, sx * (length / 2), (eave + 3.5) / 2, -w / 2, wall);
                b.Cone(2.6, 5.5, 10, sx * (length / 2), eave + 3.5 + 2.75, -w / 2, Slate, false);
                b.Box(sx * (length / 2), eave + 6.6, -w / 2, 0.1, 1.6, 0.1, 0xc9a227);
            }
            for (var k = 0; k < 5; k++) b.Box(0, eave + k * 0.7 + 0.3, w / 2 + 0.1, 5.2 - k * 0.95, 0.7, 0.4, wall);
        }
        else if (style == "fraeylema")
        {
            b.Cyl(1.7, 1.9, 2.2, 8, 0, eave + rh + 1.1, 0, White);
            b.Cyl(1.75, 1.75, 0.9, 8, 0, eave + rh + 1.2, 0, Lead, Glass);
            b.Cone(2.2, 2.2, 8, 0, eave + rh + 3.3, 0, 0x2a2d30, false);
            foreach (var (x, z, _) in Ring(12, 2.6)) b.Box(x, eave + rh + 0.55, z, 0.1, 1.0, 0.1, White);
            b.Box(0, eave + rh + 0.3, 0, 5.4, 0.14, 5.4, White);
        }
        else if (style == "nienoord")
        {
            for (var k = 0; k < 4; k++) b.Cyl(0.4, 0.4, eave * 0.85, 10, -3 + k * 2, eave * 0.425, w / 2 + 2.6, White);
            b.Box(0, eave * 0.85 + 0.25, w / 2 + 2.6, 8.2, 0.5, 3.2, White);
            b.TriOut(P(-4.3, eave * 0.85 + 0.5, w / 2 + 4.1), P(4.3, eave * 0.85 + 0.5, w / 2 + 4.1), P(0, eave * 0.85 + 2.3, w / 2 + 4.1), P(0, 0, 1), White);
            b.Box(0, 0.35, w / 2 + 2.6, 9.0, 0.7, 3.6, 0x8a8478);
            for (var k = 0; k < 3; k++) b.Box(0, 0.1 + k * 0.17, w / 2 + 4.8 + (2 - k) * 0.3, 5.0, 0.2, 0.5, 0x8a8478);
            foreach (var sx in (ReadOnlySpan<double>)[-1, 1])
            {
                var wx = sx * (length / 2 + 6);
                b.Box(wx, 3.4, 0, 12, 6.8, w * 0.7, wall);
                b.Hipped(wx - 6, wx + 6, -w * 0.35, w * 0.35, 6.8, 9.6, Slate);
                for (var i = 0; i < 3; i++)
                {
                    b.Win(wx - 3.5 + i * 3.5, 3.3, w * 0.35, 1, 1.0, 1.9);
                    b.Win(wx - 3.5 + i * 3.5, 3.3, -w * 0.35, -1, 1.0, 1.9);
                }
            }
        }
        else if (style == "verhildersum")
        {
            b.Box(length / 2 - 3, (eave + 4) / 2, w / 2 + 1.4, 4.2, eave + 4, 3.0, wall);
            b.Hipped(length / 2 - 5.1, length / 2 - 0.9, w / 2 - 0.1, w / 2 + 2.9, eave + 4, eave + 8, Slate);
            b.Box(length / 2 - 3, eave + 5.2, w / 2 + 2.9, 0.9, 1.2, 0.05, 0xf2ead4, Glow);
            foreach (var k in (ReadOnlySpan<double>)[-0.3, 0, 0.3])
                for (var s = 0; s < 4; s++) b.Box(k * length, eave + 0.5 + s * 0.55, w / 2 - 0.05, 3.0 - s * 0.7, 0.55, 0.3, wall);
        }
    }

    private static void FarmDetail(KitBuilder b, KitParams p)
    {
        if (!b.Full) return;
        double length = p.Len, w = p.Wid, barnH = p.Num("barnH");
        const double he = 3.2;
        int wall = FarmWall(p.Str("wall")), roof = FarmRoof(p.Str("roof"));
        var style = p.Str("fstyle") is { Length: > 0 } st ? st : "kophalsromp";
        const int door = 0x2f4a3a, board = 0x5a4632;
        if (style == "stolp")
        {
            double s = Math.Min(length, w), he2 = he + 0.8, ph = s * 0.62;
            foreach (var (nx, nz) in new (double, double)[] { (1, 0), (-1, 0), (0, 1), (0, -1) })
            {
                double fx = nx * (s / 2 + 0.06), fz = nz * (s / 2 + 0.06);
                foreach (var k in (ReadOnlySpan<double>)[-0.28, 0.28])
                {
                    double ox = nz != 0 ? k * s : 0, oz = nx != 0 ? k * s : 0;
                    b.Box(fx + ox, 1.7, fz + oz, nz != 0 ? 1.15 : 0.08, 1.3, nx != 0 ? 1.15 : 0.08, White);
                    b.Box(fx + ox + (nz != 0 ? 0.6 : 0), 1.7, fz + oz + (nx != 0 ? 0.6 : 0), nz != 0 ? 0.4 : 0.1, 1.4, nx != 0 ? 0.4 : 0.1, door);
                    b.Box(fx + ox - (nz != 0 ? 0.6 : 0), 1.7, fz + oz - (nx != 0 ? 0.6 : 0), nz != 0 ? 0.4 : 0.1, 1.4, nx != 0 ? 0.4 : 0.1, door);
                }
                b.Box(nx * (s * 0.22), he2 + ph * 0.38, nz * (s * 0.22), nz != 0 ? 1.4 : 1.2, 1.1, nx != 0 ? 1.4 : 1.2, wall);
            }
            b.Box(0, he2 + ph + 1.2, 0, 0.08, 1.3, 0.08, 0x2a2d30);
            b.Box(0.25, he2 + ph + 1.6, 0, 0.5, 0.18, 0.04, 0xc9a227);
            b.Box(0, he2 + 0.35, s / 2 + 0.1, 2.0, 2.6, 0.12, Shade(wall, 0.8));
            b.Box(0, 1.15, s / 2 + 0.2, 1.1, 2.1, 0.08, door);
            b.Cyl(0.35, 0.4, 3.4, 6, s * 0.2, he2 + ph * 0.55, -s * 0.12, Shade(wall, 0.85));
            return;
        }
        var lang = style == "langhuis";
        double hx0 = -length / 2, hx1 = lang ? -length / 2 + length * 0.3 : -length / 2 + length * 0.2, hw = lang ? w * 0.8 : w * 0.7;
        var hh = he + (lang ? w * 0.35 : w * 0.3);
        var chimney = (hx0 + hx1) / 2 + 1;
        b.Box(chimney, hh + 0.5, 0, 1.1, 2.6, 1.1, Shade(wall, 0.85));
        b.Box(chimney, hh + 1.9, 0, 1.4, 0.25, 1.4, Stone);
        foreach (var d in (ReadOnlySpan<double>)[-0.28, 0.28]) b.Cyl(0.13, 0.13, 0.5, 6, chimney + d, hh + 2.25, 0, 0x8a4a33);
        var n = (int)Math.Max(2, Math.Floor((hx1 - hx0) / 3));
        for (var i = 0; i < n; i++)
            foreach (var s in (ReadOnlySpan<double>)[-1, 1])
                foreach (var sx in (ReadOnlySpan<double>)[-1, 1])
                    b.Box(hx0 + (hx1 - hx0) * (i + 0.5) / n + sx * 0.8, 1.7, s * (hw / 2 + 0.07), 0.4, 1.3, 0.05, door);
        var front = hx0 + (hx1 - hx0) * 0.5;
        b.Box(front, 1.15, hw / 2 + 0.07, 1.0, 2.1, 0.08, door);
        b.Box(front, 2.5, hw / 2 + 0.5, 1.8, 0.1, 1.0, 0x3e4449);
        for (var k = 0; k < 2; k++) b.Box(front, 0.08 + k * 0.14, hw / 2 + 0.35 + (1 - k) * 0.22, 1.5, 0.16, 0.5, 0x8a8478);
        double x1 = length / 2, br = barnH + w * 0.32;
        for (var i = -3; i <= 3; i++) b.Box(x1 + 0.08, 2.2, i * w / 8, 0.05, 4.2, 0.1, board);
        b.Box(x1 + 0.1, 2.0, 0, 0.1, 4.0, Math.Min(5.2, w * 0.45), 0x3a2a22);
        b.Box(x1 + 0.16, 2.0, 0, 0.04, 3.8, 0.12, 0x2a1e18);
        b.Box(x1 + 0.1, br * 0.82, 0, 0.1, 1.2, 1.0, 0x2a1e18);
        for (var k = 0; k < 5; k++) b.Box(x1 + 0.07, br * 0.55 + k * 0.5, 0, 0.06, 0.08, w * (0.28 - k * 0.04), 0x4a3a2c);
        if (style == "kophalsromp")
        {
            b.Box(length * 0.12, 1.5, -w / 2 - 1.4, length * 0.28, 3.0, 2.8, board);
            b.QuadOut(P(length * 0.12 - length * 0.14 - 0.2, 3.0, -w / 2 - 2.9), P(length * 0.12 + length * 0.14 + 0.2, 3.0, -w / 2 - 2.9),
                P(length * 0.12 + length * 0.14 + 0.2, barnH * 0.5, -w / 2 - 0.1), P(length * 0.12 - length * 0.14 - 0.2, barnH * 0.5, -w / 2 - 0.1), P(0, 1, -1), roof);
        }
        b.Cyl(0.0, 1.5, 2.6, 8, length / 2 + 5, 1.3, w / 2 + 3, 0xc8b060);
        b.Box(-length / 2 - 2, 0.3, w / 2 + 1.5, 1.6, 0.4, 0.6, 0x7a7a72);
    }

    /// <summary>The power station silhouette, the auction hall and the ship lift.</summary>
    private static void IndustryDetail(KitBuilder b, KitParams p)
    {
        var style = p.Str("istyle") is { Length: > 0 } st ? st : "plain";
        double length = p.Or("len", 40), w = p.Or("wid", 20);
        if (style == "centrale")
        {
            var bh = Math.Min(70, 38 + length * 0.2);
            b.Box(-length * 0.18, bh / 2, 0, length * 0.22, bh, w * 0.8, 0x9a9ea0);
            b.Box(length * 0.1, 14, 0, length * 0.3, 28, w * 0.7, 0xb0b2b0);
            foreach (var s in (ReadOnlySpan<double>)[-1, 1]) b.Cyl(3.5, 4.5, 110, 8, length * 0.3, 55, s * w * 0.22, 0xc8c8c4);
            if (!b.Full) return;
            foreach (var s in (ReadOnlySpan<double>)[-1, 1])
            {
                b.Cyl(3.6, 3.6, 4, 8, length * 0.3, 106, s * w * 0.22, 0xb02a24);
                b.Cyl(3.55, 3.55, 4, 8, length * 0.3, 92, s * w * 0.22, 0xb02a24);
                b.Box(length * 0.3, 112, s * w * 0.22, 0.2, 0.2, 0.2, 0xf2d24a, Glow);
            }
            for (var i = 0; i < 12; i++) b.Box(-length * 0.18 - length * 0.1 + i * 2.4 * 0, 3 + i * (bh - 6) / 12, w * 0.4 + 0.1, length * 0.22, 0.4, 0.2, 0x7a7e80);
            for (var i = 0; i < 8; i++) b.Box(-length * 0.05 + i * 6, 6.2, w * 0.52, 0.8, 12.4, 0.8, 0x8c8a82);
            b.Box(0, 8, w * 0.52, length * 0.8, 1.0, 1.0, 0x7a6a40);
            b.Box(0, 12, w * 0.52, length * 0.8, 1.0, 1.0, 0x7a6a40);
            b.Box(length * 0.1, 29, 0, length * 0.3, 0.8, w * 0.74, 0x6a6e70);
            for (var i = 0; i < 6; i++) b.Box(-length * 0.18 + (i - 2.5) * 3.2, bh * 0.55, w * 0.4 + 0.05, 1.2, 4.6, 0.1, 0x1c2228, Glass);
            return;
        }
        if (!b.Full) return;
        if (style == "visafslag")
        {
            b.Box(0, 5.4, w / 2 + 3, length + 2, 0.3, 6, 0x6a6e70);
            for (var i = 0; i <= 8; i++) b.Box(-length / 2 + length * i / 8, 2.7, w / 2 + 5.6, 0.3, 5.4, 0.3, 0x4a4d50);
            b.Box(0, 4.2, w / 2 + 0.2, length * 0.6, 1.2, 0.2, 0xf2ead4, Glow);
            int[] crates = [0x3a78b8, 0xd8a24a, 0xc23f3f];
            for (var i = 0; i < 12; i++) b.Box(-length * 0.3 + i * 1.6, 0.25 + i % 3 * 0.25, w / 2 + 3.2, 1.2, 0.5 + i % 3 * 0.5, 0.9, crates[i % 3]);
            b.Box(length / 2 + 1.5, 6, w / 2 + 4, 0.5, 12, 0.5, 0xd8a24a);
            b.Box(length / 2 - 1.5, 12, w / 2 + 4, 6, 0.4, 0.4, 0xd8a24a);
            return;
        }
        if (style != "scheepslift") return;
        foreach (var s in (ReadOnlySpan<double>)[-1, 1])
            foreach (var e in (ReadOnlySpan<double>)[-1, 1])
                b.Box(s * length * 0.3, 7, e * w * 0.4, 0.8, 14, 0.8, 0xd8a24a);
        foreach (var e in (ReadOnlySpan<double>)[-1, 1]) b.Box(0, 14, e * w * 0.4, length * 0.62, 0.9, 0.9, 0xd8a24a);
        b.Box(0, 14, 0, 0.9, 0.9, w * 0.8, 0xd8a24a);
        for (var i = 0; i < 6; i++) b.Box(-length * 0.3 + i * length * 0.12, 7, w * 0.4, 0.12, 14, 0.12, 0x4a4d50, Body, 0, 0, 0.2);
    }

    private static void HaltDetail(KitBuilder b, KitParams p)
    {
        var type = p.Str("stype");
        if (!b.Full || type.Length == 0) return;
        double length = p.Or("len", 20), w = p.Or("wid", 8);
        if (type == "streekstation")
        {
            b.Box(0, 3.4, w / 2 + 2.2, length * 0.9, 0.2, 4.4, 0x3e4449);
            for (var i = 0; i <= 6; i++) b.Box(-length * 0.45 + length * 0.9 * i / 6, 1.7, w / 2 + 3.9, 0.18, 3.4, 0.18, 0x2f4a3a);
            b.Cyl(0.5, 0.5, 0.1, 12, 0, 4.6, w / 2 + 0.2, 0xf2ead4, Glow, false, Math.PI / 2);
            b.Box(0, 6.0, 0, 1.2, 3.4, 1.2, 0x8a6a48);
            b.Box(length * 0.2, 0.5, w / 2 + 3.2, 1.8, 0.1, 0.5, WoodLight);
            b.Box(length * 0.2, 0.25, w / 2 + 3.2, 1.6, 0.3, 0.4, 0x4a4d50);
            for (var i = 0; i < 3; i++) b.Box(-length * 0.3 + i * 2.2, 1.7, w / 2 + 0.07, 1.0, 1.7, 0.07, 0x2f4a3a);
            return;
        }
        b.Box(0, 1.1, 0, 3.6, 0.1, 1.4, 0x6a6e70);
        foreach (var s in (ReadOnlySpan<double>)[-1, 1]) b.Box(s * 1.75, 1.2, 0, 0.1, 2.4, 1.4, 0x4a4d50);
        b.Box(0, 1.2, -0.65, 3.4, 2.2, 0.05, 0x7fb0c0, Glass);
        var shelter = Moved(Moved(Shapes.Cylinder(1.0, 1.0, 3.9, 8, 1, true, 0, Math.PI), Matrix4.Compose(0, 0, 0, 0, 0, Math.PI / 2)), Matrix4.Compose(0, 0, 0, -Math.PI / 2));
        b.Put(shelter, 0, 2.4, 0, 0x3e4449);
        b.Cyl(0.05, 0.05, 3.2, 5, 2.6, 1.6, 0.4, 0x2a2d30);
        b.Box(2.6, 3.2, 0.4, 0.6, 0.1, 0.3, 0xf2ead4, Glow);
    }

    /// <summary>A bastion of Bourtange: powder magazine, sentry tower, palisade and flag.</summary>
    private static void Fort(KitBuilder b)
    {
        const int brick = 0xa5523a, planks = 0x5a4632;
        b.Box(-3.0, 1.5, 2.6, 5.2, 3.0, 4.0, brick);
        b.Box(-3.0, 3.35, 2.6, 5.8, 0.18, 4.6, Slate);
        b.Gable(-5.6, -0.4, 2.3, 3.5, 5.2, Slate, brick, 0.3, 0.3, 0.3);
        foreach (var (dx, dz) in Corners) b.Box(-3.0 + dx * 2.5, 3.1, 2.6 + dz * 1.9, 0.4, 0.35, 0.4, 0x8a8478);
        const double tx = 3.2, tz = -2.4, ph = 3.4;
        foreach (var (dx, dz) in Corners) b.Cyl(0.12, 0.16, ph, 6, tx + dx * 0.9, ph / 2, tz + dz * 0.9, planks);
        b.Box(tx, ph + 0.08, tz, 2.4, 0.16, 2.4, WoodLight);
        b.Box(tx, ph + 1.0, tz, 2.0, 1.7, 2.0, planks);
        b.Cone(1.9, 1.5, 4, tx, ph + 2.55, tz, Slate, false, Math.PI / 4);
        if (!b.Full) return;
        b.Box(tx + 1.02, ph + 1.1, tz, 0.05, 0.5, 0.2, 0xf2d6a0, Glow);
        b.Box(tx, ph + 1.1, tz + 1.02, 0.7, 0.5, 0.05, Dark, Glass);
        foreach (var (dx, dz) in Corners) b.Box(tx + dx * 0.9, 1.6, tz + dz * 0.9, 0.1, 0.1, 1.9, Wood, Body, 0, Jm.Atan2(dz, dx));
        b.Box(tx - 1.2, 1.7, tz + 1.0, 0.25, 3.5, 0.06, WoodLight, Body, 0.2);
        for (var i = 0; i < 8; i++) b.Box(tx - 1.2 - i * 0.015, 0.25 + i * 0.42, tz + 1.0 + i * 0.07, 0.7, 0.06, 0.06, WoodLight);
        b.Box(tx, ph + 3.7, tz, 0.08, 0.7, 0.08, 0xc9a227);
        for (var i = 0; i < 10; i++) b.Cyl(0.07, 0.09, 1.7, 5, 6.2, 0.85, -4.5 + i * 0.9, Wood);
        b.Box(6.2, 1.6, 0, 0.08, 0.1, 9.2, WoodLight);
        b.Cyl(0.05, 0.07, 7.5, 5, -0.2, 3.75, -3.4, 0x6e6a60);
        b.Box(0.6, 7.0, -3.4, 1.6, 0.9, 0.03, 0xd8d0c0);
        for (var r = 0; r < 3; r++)
            for (var q = 0; q < 3 - r; q++) b.Put(Shapes.Icosahedron(0.2, 0), -1.4 + q * 0.4 + r * 0.2, 0.2 + r * 0.32, -2.0, 0x3a3c3e);
        foreach (var z in (ReadOnlySpan<double>)[-1, 1]) b.Cyl(0.28, 0.28, 0.55, 8, 1.2, 0.3, -1.5 + z * 0.5, planks);
    }

    /// <summary>The keeper's house beside a lock.</summary>
    private static void ShipLock(KitBuilder b, KitParams p)
    {
        double k = p.Num("kolk"), w = p.Num("w"), z0 = w / 2 + 4;
        b.Box(0, 2.0, z0 + 2.75, 8, 4, 5.5, 0xa5523a);
        b.Hipped(-4, 4, z0, z0 + 5.5, 4, 6.4, Tile);
        if (!b.Full) return;
        b.Win(-2, 2.2, z0, -1, 1.1, 1.5);
        b.Win(2, 2.2, z0, -1, 1.1, 1.5);
        b.Box(0, 1.2, z0 - 0.05, 1.0, 2.2, 0.1, 0x2f4a3a);
        b.Box(0, 3.0, z0 - 0.45, 3.0, 0.15, 1.0, Slate);
        b.Box(3.0, 4.4, z0 + 2.75, 0.2, 0.8, 0.2, 0xf2ead4, Glow);
        b.Box(-2.6, 4.9, z0 + 4.5, 1.2, 1.8, 1.2, 0x8a4a33);
        b.Box(-2.6, 5.9, z0 + 4.5, 1.5, 0.2, 1.5, Stone);
        for (var i = 0; i < 6; i++) b.Cyl(0.14, 0.2, 0.7, 6, -k / 2 + k * (i + 0.5) / 6, 0.35, w / 2 + 1.2, 0x2a2d30);
        b.Cyl(0.08, 0.1, 4.5, 6, k / 2 + 1.5, 2.25, w / 2 + 1.8, 0x2a2d30);
        b.Box(k / 2 + 1.5, 4.6, w / 2 + 1.8, 0.5, 0.25, 0.5, 0xf2ead4, Glow);
        for (var i = 0; i < 6; i++) b.Box(-k / 2 - 0.4, 0.2 + i * 0.4, w / 2 + 0.6, 0.1, 0.08, 0.7, 0x4a4d50);
        foreach (var s in (ReadOnlySpan<double>)[-1, 1]) b.Box(-k / 2 - 0.4, 1.2, w / 2 + 0.6 + s * 0.37, 0.1, 2.4, 0.06, 0x4a4d50);
        b.Box(0, 0.15, w / 2 + 2.4, k * 0.8, 0.3, 0.9, 0x8a8478);
    }
}
