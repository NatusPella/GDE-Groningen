using static Gde.Baker.Models.Kits.KitBuilder;

namespace Gde.Baker.Models.Kits;

/// <summary>Churches and free towers of landmarkkit.js.</summary>
internal sealed partial class RegionKits
{
    private const int Body = KitBuilder.Body, Glow = KitBuilder.Glow, Glass = KitBuilder.Glass;
    private const int LeadGlass = 0x3a4855, SlateRoof = 0x5a6068;

    private static int Brick(string name, string fallback = "red") => name switch
    {
        "mop" => 0xa5523a,
        "red" => 0xae5c42,
        "yellow" => 0xc4a066,
        "tuf" => 0x9e9888,
        "white" => 0xe6e0d4,
        _ => Brick(fallback),
    };

    // from far a tiled roof has no tiles to darken it, just as a wall has no joints
    private static int Roof(string name, bool full) => name switch { "slate" => SlateRoof, "reed" => 0x6b5d45, _ => full ? 0x9a4a30 : HeritageLib.FarWall(0x9a4a30) };

    private static void Window(KitBuilder b, double x, double z, double nz, double y0, double w, double hgt, string kind, int frame)
    {
        var d = 0.06 * nz;
        if (kind == "slot")
        {
            b.Box(x, y0 + hgt / 2, z + d, w * 0.35, hgt, 0.08, LeadGlass, Glass);
            return;
        }
        b.Box(x, y0 + hgt * 0.42, z + d, w, hgt * 0.84, 0.08, LeadGlass, Glass);
        var top = y0 + hgt * 0.84;
        if (kind == "pointed") b.TriOut(P(x - w / 2, top, z + d + 0.04 * nz), P(x + w / 2, top, z + d + 0.04 * nz), P(x, top + w * 0.75, z + d + 0.04 * nz), P(0, 0, nz), LeadGlass, Glass);
        else b.Put(Shapes.Circle(w / 2, 8, 0, Math.PI), x, top, z + d + 0.04 * nz, LeadGlass, Glass, 0, nz > 0 ? 0 : Math.PI);
        b.Box(x, y0 + hgt * 0.42, z + d + 0.05 * nz, Math.Max(0.07, w * 0.08), hgt * 0.84, 0.04, frame);
        b.Box(x, y0 - 0.08, z + d, w + 0.3, 0.14, 0.12, frame);
    }

    private static void SaddleRoof(KitBuilder b, double cx, double hw, double he, double hr, int colour, int wall)
    {
        const double o = 0.3;
        b.QuadOut(P(cx - hw - o, he, -hw - o), P(cx - hw - o, he, hw + o), P(cx, hr, hw + o), P(cx, hr, -hw - o), P(-1, 1, 0), colour);
        b.QuadOut(P(cx + hw + o, he, -hw - o), P(cx, hr, -hw - o), P(cx, hr, hw + o), P(cx + hw + o, he, hw + o), P(1, 1, 0), colour);
        b.TriOut(P(cx - hw - o, he, hw), P(cx + hw + o, he, hw), P(cx, hr, hw), P(0, 0, 1), wall);
        b.TriOut(P(cx - hw - o, he, -hw), P(cx, hr, -hw), P(cx + hw + o, he, -hw), P(0, 0, -1), wall);
    }

    private static void TowerBody(KitBuilder b, double cx, double cz, double tw, double th, string crown, int wall, int roof)
    {
        var hw = tw / 2;
        b.Box(cx, th / 2, cz, tw, th, tw, wall);
        if (b.Full)
        {
            b.Box(cx, 0.4, cz, tw + 0.3, 0.8, tw + 0.3, 0x6e6a60);
            foreach (var (nx, nz) in new (double, double)[] { (1, 0), (-1, 0), (0, 1), (0, -1) })
            {
                double fx = cx + nx * (hw + 0.04), fz = cz + nz * (hw + 0.04);
                foreach (var s in (ReadOnlySpan<double>)[-1, 1])
                    b.Box(fx + (nz != 0 ? s * tw * 0.18 : 0), th - 3, fz + (nx != 0 ? s * tw * 0.18 : 0), nz != 0 ? tw * 0.16 : 0.1, 2.4, nx != 0 ? tw * 0.16 : 0.1, 0x1a1e22);
                b.Put(Shapes.Circle(Math.Min(1.1, tw * 0.17), 12), fx + nx * 0.03, th - 6.5, fz + nz * 0.03, 0xf2ead4, Glow, 0, Jm.Atan2(nx, nz));
            }
            b.Box(cx - hw - 0.05, 1.6, cz, 0.14, 3.2, 1.8, 0x3a2a22);
            for (var y = th * 0.33; y < th - 4; y += th * 0.33) b.Box(cx, y, cz, tw + 0.12, 0.25, tw + 0.12, 0xb8ad98);
        }
        if (crown == "saddle") SaddleRoof(b, cx, hw, th, th + tw * 1.15, roof, wall);
        else if (crown == "tent")
        {
            b.Put(RotatedY(Shapes.Cone(hw * 1.42, tw * 1.05, 4, 1, true), Math.PI / 4), cx, th + tw * 0.525, cz, roof);
            b.Box(cx, th + tw * 1.05 + 0.7, cz, 0.12, 1.4, 0.12, 0xc9a227);
        }
        else if (crown == "spire")
        {
            b.Put(RotatedY(Shapes.Cone(hw * 1.32, th * 0.75, 8, 1, true), Math.PI / 8), cx, th + th * 0.375, cz, roof);
            b.Box(cx, th + th * 0.75 + 0.8, cz, 0.12, 1.6, 0.12, 0xc9a227);
        }
        else if (crown == "needle")
        {
            b.Put(RotatedY(Shapes.Cone(hw * 1.42, tw * 0.9, 4, 1, true), Math.PI / 4), cx, th + tw * 0.45, cz, roof);
            b.Put(Shapes.Cone(hw * 0.55, th * 0.6, 8, 1, true), cx, th + tw * 0.6 + th * 0.3 - tw * 0.3, cz, roof);
        }
        else if (crown == "flat") b.Box(cx, th + 0.4, cz, tw + 0.2, 0.8, tw + 0.2, 0x6e6a60);
        else if (crown == "open")
        {
            foreach (var (dx, dz) in Corners) b.Box(cx + dx * (hw - 0.2), th + 2, cz + dz * (hw - 0.2), 0.4, 4, 0.4, wall);
            b.Box(cx, th + 4.2, cz, tw + 0.4, 0.4, tw + 0.4, 0xe8e2d6);
            b.Box(cx, th + 6, cz, 0.16, 3.2, 0.16, 0xe8e2d6);
            b.Box(cx, th + 6.7, cz, 1.3, 0.16, 0.16, 0xe8e2d6);
        }
    }

    private static readonly (double, double)[] Corners = [(-1, -1), (1, -1), (-1, 1), (1, 1)];

    private static double ShaftFor(string crown, double total, double tw) => crown switch
    {
        "saddle" => total - tw * 1.15,
        "tent" => total - tw * 1.05,
        "spire" => total / 1.75,
        "needle" => total / 1.6,
        "open" => total - 7,
        _ => total,
    };

    private static void GableRoofZ(KitBuilder b, double x0, double x1, double z0, double z1, double he, double hr, int colour, int wall, double o = 0.4)
    {
        var xm = (x0 + x1) / 2;
        b.QuadOut(P(x1 + o, he - 0.15, z0 - 0.3), P(x1 + o, he - 0.15, z1 + 0.3), P(xm, hr, z1 + 0.3), P(xm, hr, z0 - 0.3), P(1, 1, 0), colour);
        b.QuadOut(P(x0 - o, he - 0.15, z0 - 0.3), P(xm, hr, z0 - 0.3), P(xm, hr, z1 + 0.3), P(x0 - o, he - 0.15, z1 + 0.3), P(-1, 1, 0), colour);
        b.TriOut(P(x0, he, z0), P(xm, hr, z0), P(x1, he, z0), P(0, 0, -1), wall);
        b.TriOut(P(x0, he, z1), P(x1, he, z1), P(xm, hr, z1), P(0, 0, 1), wall);
    }

    private static void GableRoofX(KitBuilder b, double x0, double x1, double z0, double z1, double he, double hr, int colour, int wall, double ox0, double ox1)
    {
        var zm = (z0 + z1) / 2;
        const double o = 0.4;
        b.QuadOut(P(x0 - ox0, he - 0.15, z1 + o), P(x1 + ox1, he - 0.15, z1 + o), P(x1 + ox1, hr, zm), P(x0 - ox0, hr, zm), P(0, 1, 1), colour);
        b.QuadOut(P(x0 - ox0, he - 0.15, z0 - o), P(x0 - ox0, hr, zm), P(x1 + ox1, hr, zm), P(x1 + ox1, he - 0.15, z0 - o), P(0, 1, -1), colour);
        b.TriOut(P(x0, he, z0), P(x0, he, z1), P(x0, hr, zm), P(-1, 0, 0), wall);
        b.TriOut(P(x1, he, z0), P(x1, hr, zm), P(x1, he, z1), P(1, 0, 0), wall);
    }

    /// <summary>The church on its real plan: a box with a gable roof per rectangle. Returns the lean box of the tower.</summary>
    private static (double, double, double) ChurchFromRects(KitBuilder b, KitParams p, List<PlanRect> rects)
    {
        var style = p.Str("tower");
        var windows = p.Str("windows");
        var seed = p.Or("seed", 0.3);
        int wall = b.Full ? Brick(p.Str("brick")) : HeritageLib.FarWall(Brick(p.Str("brick"))), roof = Roof(p.Str("roof"), b.Full);
        const int frame = 0xd8d0c0;
        var nave = rects.First(r => r.Role == "nave");
        PlanRect? tower = rects.Where(r => r.Role == "tower").Select(r => (PlanRect?)r).FirstOrDefault();
        double w0 = nave.Z1 - nave.Z0, hw = w0 / 2, nl = nave.X1 - nave.X0;
        var eave = Clamp(w0 * 0.75, 5, 11) * (style == "free" ? 0.8 : 1);
        var slope = windows == "slot" ? 0.6 : 1.25;
        var ridge = eave + Math.Min(hw, nl / 2) * slope;
        var total = p.Num("total");
        var crown = style is "saddle" or "spire" or "needle" ? style : windows == "slot" ? "flat" : total > 30 ? "spire" : "saddle";
        if (crown == "saddle" && Jm.Hash2(seed, 11) < 0.5) crown = "tent";
        var tw = tower is { } t0 ? Math.Min(t0.X1 - t0.X0, t0.Z1 - t0.Z0) : 0;
        var cap = tw != 0 ? tw * (crown == "spire" ? 4.2 : crown == "needle" ? 4.5 : crown is "saddle" or "tent" ? 5.5 : 6) : 99;
        var towerH = Math.Max(Math.Min(total != 0 && tw != 0 ? ShaftFor(crown, total, tw) : p.Or("towerH", 20), cap), ridge + 4);
        var lean = tower is { } l0 ? (l0.X0 - 0.6, l0.X1 + 0.01, tw / 2 + 0.6) : (0, 0, 0);
        if (p.Flag("wierde")) Wierde(b, p);
        var ruin = p.Flag("ruin");
        var nx0 = nave.X0;
        foreach (var r in rects)
        {
            if (r.Role == "tower") continue;
            double w = r.Z1 - r.Z0, l = r.X1 - r.X0, cx = (r.X0 + r.X1) / 2, cz = (r.Z0 + r.Z1) / 2;
            var isNave = r == nave;
            var e = isNave ? eave : eave * 0.85;
            var hr = isNave ? ridge : Math.Min(e + Math.Min(w, l) / 2 * slope, ridge - 0.3);
            double x0 = r.X0, x1 = r.X1;
            var apses = new List<(int Dir, string Shape)>();
            if (isNave && !ruin)
                foreach (var (dir, side) in new[] { (-1, "lo"), (1, "hi") })
                    if (p.End(side) is { Length: > 0 } end && end != "flat" && w >= 4 && l > w * 0.8) apses.Add((dir, end));
            var rr = Math.Min(hw * 0.92, w / 2);
            foreach (var (dir, _) in apses)
                if (dir < 0) x0 += rr;
                else x1 -= rr;
            if (ruin)
            {
                b.Box(cx, 0.05, cz, l, 0.1, w, 0x6e7a52);
                continue;
            }
            b.Box((x0 + x1) / 2, e / 2, cz, x1 - x0, e, w, wall);
            if (l >= w) GableRoofX(b, x0, x1, r.Z0, r.Z1, e, hr, roof, wall, apses.Any(a => a.Dir < 0) ? 0 : 0.4, apses.Any(a => a.Dir > 0) ? 0 : 0.4);
            else GableRoofZ(b, x0, x1, r.Z0, r.Z1, e, hr, roof, wall);
            foreach (var (dir, shape) in apses)
            {
                double ce = e * 0.85, rc = Math.Min(ce + rr * 1.15, ridge - 0.5), ax = dir < 0 ? x0 : x1;
                var segments = shape == "apse" ? 8 : 4;
                b.Put(Shapes.Cylinder(rr, rr, ce, segments, 1, false, 0, Math.PI), ax, ce / 2, cz, wall, Body, 0, dir < 0 ? Math.PI : 0);
                b.Put(Shapes.Cone(rr + 0.35, rc - ce, segments, 1, true, 0, Math.PI), ax, ce + (rc - ce) / 2, cz, roof, Body, 0, dir < 0 ? Math.PI : 0);
            }
        }
        if (tower is { } t)
        {
            double tcx = (t.X0 + t.X1) / 2, tcz = (t.Z0 + t.Z1) / 2;
            TowerBody(b, tcx, tcz, tw, towerH, crown, wall, roof);
        }
        else if (!ruin && style == "free")
        {
            var fw = Clamp(w0 * 0.22, 2.2, 3.4);
            TowerBody(b, nx0 - fw * 0.2, nave.Z0 - fw * 0.9, fw, Math.Max(12, eave * 2.2), "open", wall, roof);
        }
        else if (!ruin && style != "none")
        {
            double cz = (nave.Z0 + nave.Z1) / 2, rx = nx0 + Math.Min(4, nl * 0.15), s = Clamp(w0 * 0.16, 1.2, 2.2);
            b.Box(rx, ridge + s * 0.7, cz, s, s * 1.6, s, 0xe8e2d6);
            if (b.Full) b.Box(rx, ridge + s * 0.9, cz, s + 0.06, s * 0.6, s * 0.55, 0x2a2e30);
            b.Put(RotatedY(Shapes.Cone(s * 0.78, s * 2.6, 8), Math.PI / 8), rx, ridge + s * 1.5 + s * 1.3, cz, SlateRoof);
        }
        if (!b.Full || ruin) return lean;
        if (nl >= w0 * 0.8)
        {
            var cz = (nave.Z0 + nave.Z1) / 2;
            var n = (int)Math.Max(2, Math.Floor((nl - 1.5) / 3.6));
            var step = nl / n;
            foreach (var sd in (ReadOnlySpan<double>)[-1, 1])
                for (var i = 0; i < n; i++)
                {
                    var x = nx0 + step * (i + 0.5);
                    Window(b, x, cz + sd * hw, sd, eave * 0.32, Math.Min(1.3, step * 0.36), eave * 0.5, windows, frame);
                    if (p.Flag("buttress") && i > 0) b.Box(nx0 + step * i, eave * 0.4, cz + sd * (hw + 0.35), 0.7, eave * 0.8, 0.7, wall);
                }
        }
        return lean;
    }

    /// <summary>churchNumbers of churchplan.js: tower side, choir length and the radius of the apse.</summary>
    private static (double Tower, double Choir, double Radius) ChurchNumbers(KitParams p)
    {
        double length = p.Len, w = p.Wid, hw = w / 2;
        var tw = p.Str("tower") is "saddle" or "spire" or "needle"
            ? p.PlanTowerWidth is { } plan ? Clamp(plan, 3.5, 10) : Clamp(w * 0.62, 4.5, 8.5)
            : 0;
        double cw = 0, cr = 0;
        var choir = p.PlanChoir;
        if (p.Str("choir") != "flat")
        {
            if (choir is { } c) (cw, cr) = (c.Len, Clamp(c.Wid / 2, 1.5, hw));
            else (cw, cr) = (Math.Min(hw * 0.85, length * 0.18), hw * 0.92);
        }
        else if (choir is { } c && c.Wid <= w * 0.85 && c.Len >= 3) (cw, cr) = (c.Len, Clamp(c.Wid / 2, 1.5, hw));
        return (tw, cw, cr);
    }

    private static (double, double, double) Church(KitBuilder b, KitParams p)
    {
        if (p.Rects is { } rects) return ChurchFromRects(b, p, rects);
        double length = p.Len, w = p.Wid, hw = w / 2;
        var style = p.Str("tower");
        var windows = p.Str("windows");
        var choir = p.Str("choir");
        int wall = b.Full ? Brick(p.Str("brick")) : HeritageLib.FarWall(Brick(p.Str("brick"))), roof = Roof(p.Str("roof"), b.Full);
        const int frame = 0xd8d0c0;
        double x0 = -length / 2, x1 = length / 2;
        var (tw, cw, radius) = ChurchNumbers(p);
        double nx0 = x0 + tw, nx1 = x1 - cw;
        var eave = Clamp(w * 0.75, 5, 11) * (style == "free" ? 0.8 : 1);
        var ridge = eave + hw * (windows == "slot" ? 0.6 : 1.25);
        var total = p.Num("total");
        var towerH = Math.Max(total != 0 && tw != 0 ? ShaftFor(style, total, tw) : p.Or("towerH", 20), ridge + 4);
        var lean = (x0 - 0.6, nx0 + 0.01, tw / 2 + 0.6);
        if (p.Flag("wierde")) Wierde(b, p);
        var ruin = p.Flag("ruin");
        if (ruin)
        {
            var bays = (int)Math.Max(3, Jm.Round((nx1 - nx0) / 3));
            foreach (var s in (ReadOnlySpan<int>)[-1, 1])
                for (var i = 0; i < bays; i++)
                {
                    double from = nx0 + (nx1 - nx0) * i / bays, to = nx0 + (nx1 - nx0) * (i + 1) / bays;
                    var hh = eave * (0.35 + 0.6 * Jm.Hash2(i * 3 + s, p.Num("seed") * 100));
                    b.Box((from + to) / 2, hh / 2, s * (hw - 0.45), to - from, hh, 0.9, wall);
                }
            b.Box((nx0 + nx1) / 2, 0.05, 0, nx1 - nx0, 0.1, w - 1.8, 0x6e7a52);
        }
        else
        {
            b.Box((nx0 + nx1) / 2, eave / 2, 0, nx1 - nx0, eave, w, wall);
            b.Gable(nx0, nx1, hw, eave, ridge, roof, wall, tw != 0 ? 0 : 0.4, cw != 0 ? 0 : 0.4);
        }
        if (cw != 0)
        {
            var r = radius != 0 ? radius : hw * 0.92;
            var apse = choir is "apse" or "poly";
            var segments = choir == "apse" ? 8 : 4;
            double ce = eave * (choir == "apse" ? 0.85 : 0.95), rc = Math.Min(ce + r * 1.15, ridge - 0.5);
            double xa = apse ? x1 - r : x1, xc = Math.Max(xa, nx1);
            if (xa > nx1 + 0.3)
            {
                b.Box((nx1 + xa) / 2, ce / 2, 0, xa - nx1, ce, 2 * r, wall);
                b.Gable(nx1, xa, r, ce, rc, roof, wall, 0, apse ? 0 : 0.4);
            }
            if (apse)
            {
                b.Put(Shapes.Cylinder(r, r, ce, segments, 1, false, 0, Math.PI), xc, ce / 2, 0, wall);
                b.Put(Shapes.Cone(r + 0.35, rc - ce, segments, 1, true, 0, Math.PI), xc, ce + (rc - ce) / 2, 0, roof);
            }
        }
        if (tw != 0) TowerBody(b, x0 + tw / 2, 0, tw, towerH, style, wall, roof);
        else if (style == "ridge" && !ruin)
        {
            double rx = nx0 + Math.Min(4, length * 0.15), s = Clamp(w * 0.16, 1.2, 2.2);
            b.Box(rx, ridge + s * 0.7, 0, s, s * 1.6, s, 0xe8e2d6);
            if (b.Full) b.Box(rx, ridge + s * 0.9, 0, s + 0.06, s * 0.6, s * 0.55, 0x2a2e30);
            b.Put(RotatedY(Shapes.Cone(s * 0.78, s * 2.6, 8), Math.PI / 8), rx, ridge + s * 1.5 + s * 1.3, 0, SlateRoof);
        }
        else if (style == "free")
        {
            var fw = Clamp(w * 0.22, 2.2, 3.4);
            TowerBody(b, x0 - fw * 0.2, -hw - fw * 0.9, fw, Math.Max(12, eave * 2.2), "open", wall, roof);
        }
        if (!b.Full || ruin) return lean;
        var n = (int)Math.Max(2, Math.Floor((nx1 - nx0 - 1.5) / 3.6));
        var step = (nx1 - nx0) / n;
        foreach (var s in (ReadOnlySpan<double>)[-1, 1])
            for (var i = 0; i < n; i++)
            {
                var x = nx0 + step * (i + 0.5);
                Window(b, x, s * hw, s, eave * 0.32, Math.Min(1.3, step * 0.36), eave * 0.5, windows, frame);
                if (p.Flag("buttress") && i > 0) b.Box(nx0 + step * i, eave * 0.4, s * (hw + 0.35), 0.7, eave * 0.8, 0.7, wall);
            }
        if (tw == 0)
        {
            b.Box(x0 - 0.06, 1.4, 0, 0.14, 2.8, 1.8, 0x3a2a22);
            b.Put(Shapes.Circle(Math.Min(1.2, hw * 0.3), 12), x0 - 0.08, eave * 0.75, 0, LeadGlass, Glass, 0, -Math.PI / 2);
            b.Box(x0 - 0.3, 2.9, 0, 0.5, 0.25, 2.2, 0xf2ead4, Glow);
        }
        return lean;
    }

    /// <summary>The mound, the churchyard wall round it, lime trees and graves.</summary>
    private static void Wierde(KitBuilder b, KitParams p)
    {
        var radius = Math.Max(p.Len, p.Wid) * 0.62 + 9;
        const double h = 1.4;
        b.Put(Shapes.Cylinder(radius, radius + 7, h, 16, 1, true), 0, h / 2 - 0.05, 0, 0x6f8a4e);
        b.Put(Moved(Shapes.Circle(radius, 16), Matrix4.Compose(0, 0, 0, -Math.PI / 2)), 0, h - 0.04, 0, 0x6f8a4e);
        if (!b.Full) return;
        const int segments = 24;
        for (var i = 1; i < segments; i++)
        {
            double a0 = (double)i / segments * Math.PI * 2 + Math.PI, a1 = (double)(i + 1) / segments * Math.PI * 2 + Math.PI;
            double am = (a0 + a1) / 2, r = radius - 0.5;
            b.Box(Jm.Cos(am) * r, h + 0.45, Jm.Sin(am) * r, 0.45, 0.9, 2 * r * Jm.Sin(Math.PI / segments) + 0.1, 0x8a4a36, 0, 0, -am);
        }
        for (var i = 0; i < 8; i++)
        {
            double a = i / 8.0 * Math.PI * 2 + 0.3, r = radius - 3;
            double x = Jm.Cos(a) * r, z = Jm.Sin(a) * r;
            if (Math.Abs(z) < p.Wid / 2 + 2 && Math.Abs(x) < p.Len / 2 + 2) continue;
            b.Cyl(0.22, 0.3, 4, 6, x, h + 2, z, 0x4a3a2a);
            b.Put(Shapes.Icosahedron(2.6, 0), x, h + 5.4, z, 0x3f6a32, Body, 0, a, 0, 1, 1.15, 1);
        }
        for (var i = 0; i < 14; i++)
        {
            var a = Jm.Hash2(i, p.Num("seed") * 31) * Math.PI * 2;
            var r = p.Wid / 2 + 2 + Jm.Hash2(i, 7) * (radius - p.Wid / 2 - 5);
            double x = Jm.Cos(a) * r, z = Jm.Sin(a) * r;
            if (Math.Abs(z) < p.Wid / 2 + 1 && Math.Abs(x) < p.Len / 2 + 1) continue;
            b.Box(x, h + 0.4, z, 0.12, 0.8, 0.6, 0x8e8e8a, 0, 0, a);
        }
    }

    private static void Tower(KitBuilder b, KitParams p)
    {
        var h = p.Height;
        var type = p.Str("type");
        if (type == "lookout")
        {
            const double s = 2.2;
            foreach (var (dx, dz) in Corners) b.Box(dx * s, h / 2, dz * s, 0.3, h, 0.3, 0x6a5a44);
            for (double y = 3; y < h - 1; y += 3.2) b.Box(0, y, 0, s * 2 + 0.38, 0.18, s * 2 + 0.38, 0x5a4a38);
            b.Box(0, h, 0, s * 2 + 1, 0.3, s * 2 + 1, 0x5a4a38);
            b.Put(RotatedY(Shapes.Cone(s * 1.9, 2.4, 4, 1, true), Math.PI / 4), 0, h + 3, 0, SlateRoof);
            return;
        }
        if (type == "water")
        {
            double r = Clamp(h * 0.1, 2.6, 5), tank = h * 0.28, ys = h - tank;
            b.Cyl(r * 0.85, r, ys, 10, 0, ys / 2, 0, Brick(p.Str("brick")));
            b.Cyl(r * 1.45, r * 1.15, tank, 10, 0, ys + tank / 2, 0, 0xb8b2a2);
            b.Cyl(r * 1.6, r * 1.6, 0.3, 10, 0, ys, 0, 0x5a5e60);
            b.Put(Shapes.Cone(r * 1.55, tank * 0.55, 10), 0, h + tank * 0.275, 0, SlateRoof);
            return;
        }
        if (type == "defensive")
        {
            var r = Clamp(h * 0.4, 2.6, 4.2);
            b.Cyl(r * 0.92, r, h, 10, 0, h / 2, 0, Brick(p.Str("brick"), "mop"));
            b.Cyl(r * 1.2, r * 1.2, 0.7, 10, 0, h + 0.35, 0, 0x6e6a60);
            for (var i = 0; i < 8; i++)
            {
                var a = i / 8.0 * Math.PI * 2;
                b.Box(Jm.Cos(a) * r * 1.1, h + 1.1, Jm.Sin(a) * r * 1.1, 0.7, 0.8, 0.7, 0x6e6a60, 0, 0, a);
            }
            if (b.Full) b.Box(r * 0.98, 1.3, 0, 0.14, 2.6, 1.3, 0x3a2a22);
            return;
        }
        if (type == "lighthouse")
        {
            double r0 = Math.Max(1.6, h * 0.17), r1 = r0 * 0.62;
            const int bands = 4;
            var bh = h / bands;
            for (var i = 0; i < bands; i++)
            {
                double ra = r0 + (r1 - r0) * ((double)i / bands), rb = r0 + (r1 - r0) * ((double)(i + 1) / bands);
                b.Cyl(rb, ra, bh, 8, 0, bh * (i + 0.5), 0, i % 2 != 0 ? 0xe8e4da : 0xa8322a);
            }
            b.Box(0, h + 0.1, 0, r1 * 2 + 1.2, 0.25, r1 * 2 + 1.2, 0x2c2e30);
            b.Cyl(r1 * 0.75, r1 * 0.75, 1.6, 8, 0, h + 1, 0, 0xfff2c0, Glow);
            b.Put(Shapes.Cone(r1 * 0.95, 1.2, 8), 0, h + 2.4, 0, 0x2c2e30);
            return;
        }
        var total = p.Num("total");
        var crown = p.Str("crown");
        var tw = Clamp((total != 0 ? total : h) * 0.2, 4, 7);
        var th = total != 0 ? Math.Max(6, ShaftFor(crown, total, tw)) : h;
        TowerBody(b, 0, 0, tw, th, crown, Brick(p.Str("brick"), "mop"), SlateRoof);
    }
}
