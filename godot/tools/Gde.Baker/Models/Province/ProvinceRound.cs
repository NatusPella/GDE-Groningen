using static Gde.Baker.Models.ProvinceKit;

namespace Gde.Baker.Models;

/// <summary>The round province families (heroprovincie_rond.js): storage tank, silo, chimney stack, water tower.</summary>
internal sealed class ProvinceRound : IModelPackage
{
    private const int PlainG = HeroBuilder.Plain, GlassG = HeroBuilder.Glass, MetalG = HeroBuilder.Metal, LitG = HeroBuilder.Lit;
    private const double Tau = Jm.Tau;

    public void Register(ModelRegistry models)
    {
        models.Hero("hero:fam:tank", Tank, FarTank);
        models.Hero("hero:fam:silo", Silo, FarSilo);
        models.Hero("hero:fam:stack", Stack, FarStack);
        models.Hero("hero:fam:watertower", Watertower, FarWatertower);
    }

    private static double BaseR(HeroInput p) => Math.Min(p.Len, p.Wid) / 2;

    private static V3 Polar(double a, double r, double y, double cx = 0, double cz = 0) => new(cx + Jm.Cos(a) * r, y, cz + Jm.Sin(a) * r);

    // a spiral stair round a shaft of radius r from y0 to y1
    private static void SpiralStair(HeroBuilder b, double cx, double cz, double r, double y0, double y1, double turns = 1.1, double a0 = 0.4,
        double width = 0.9, double rise = 0.21, int colour = SteelDark)
    {
        var steps = (int)Math.Max(8, Jm.Round((y1 - y0) / rise));
        var rr = r + 0.55 + width / 2;
        for (var i = 0; i < steps; i++)
        {
            double t = (double)i / steps, a = a0 + t * turns * Tau, y = y0 + t * (y1 - y0);
            double x = cx + Jm.Cos(a) * rr, z = cz + Jm.Sin(a) * rr;
            if (b.Hero)
            {
                b.Blk(x, y, z, 0.32 + turns * Tau * rr / steps, 0.05, width, a + Jm.Pi / 2, Galv, MetalG);
                b.Blk(x, y - 0.18, z, 0.1, 0.18, width * 0.92, a + Jm.Pi / 2, colour, MetalG);
                if (i % 3 != 0) continue;
                // handrail post on the outer side and the rail between posts
                var ro = rr + width / 2 + 0.03;
                Strut(b, Polar(a, ro, y, cx, cz), Polar(a, ro, y + 1.05, cx, cz), 0.05, colour);
                double t2 = (double)Math.Min(steps - 1, i + 3) / steps, a2 = a0 + t2 * turns * Tau, y2 = y0 + t2 * (y1 - y0);
                Strut(b, Polar(a, ro, y + 1.05, cx, cz), Polar(a2, ro, y2 + 1.05, cx, cz), 0.045, colour);
                Strut(b, Polar(a, ro, y + 0.55, cx, cz), Polar(a2, ro, y2 + 0.55, cx, cz), 0.03, colour);
            }
            else if (i % 4 == 0) b.Blk(x, y, z, 1.4, 0.12, width, a + Jm.Pi / 2, colour, MetalG);
        }
    }

    // --- storage tank ----------------------------------------------------------------------------------------------------

    private static void Tank(HeroBuilder b, HeroInput p)
    {
        double r = BaseR(p) - 0.3, h = p.H;
        var n = b.Sides(64);
        double roofH = Math.Max(1.6, h * 0.075), shellH = h - roofH - 0.8;
        b.Frus(0, 0, 0, r + 0.28, r + 0.28, 0.5, n, ConcreteDark, PlainG, 0, 0.03);
        PlatedShell(b, 0, 0, r, r, 0.5, shellH, n, shellH / 6, p.LookColour("body", White), seam: p.LookColour("seam", OffWhite));
        if (b.Hero)
        {
            const int k = 56, courses = 6;
            for (var c = 0; c < courses; c++)
                for (var i = 0; i < k; i++)
                {
                    var a = (i + c % 2 * 0.5) / k * Tau;
                    double x = Jm.Cos(a) * (r + 0.03), z = Jm.Sin(a) * (r + 0.03);
                    Strut(b, new(x, 0.5 + shellH / courses * c + 0.1, z), new(x, 0.5 + shellH / courses * (c + 1) - 0.1, z), 0.05, OffWhite, PlainG);
                }
        }
        var yg = 0.5 + shellH * 0.78;
        b.Frus(0, yg, 0, r + 0.08, r + 0.08, 0.35, n, Steel, MetalG);
        if (b.Hero)
            for (var i = 0; i < 72; i++)
            {
                var a = i / 72.0 * Tau;
                b.Frus(Jm.Cos(a) * (r + 0.1), yg + 0.38, Jm.Sin(a) * (r + 0.1), 0.055, 0.055, 0.06, 6, SteelDark, MetalG);
            }
        var yt = 0.5 + shellH;
        b.Frus(0, yt - 0.18, 0, r + 0.85, r + 0.85, 0.12, n, Galv, MetalG);
        b.Frus(0, yt - 0.1, 0, r + 0.86, r + 0.86, 0.1, n, SteelDark, MetalG);
        Hoop(b, 0, yt + 1.0, 0, r + 0.82, b.Hero ? 64 : 16, 0.05, SteelDark);
        if (b.Hero)
        {
            Hoop(b, 0, yt + 0.5, 0, r + 0.82, 64, 0.04, SteelDark);
            for (var i = 0; i < 64; i++)
            {
                var a = i / 64.0 * Tau;
                Strut(b, Polar(a, r + 0.82, yt - 0.06), Polar(a, r + 0.82, yt + 1.0), 0.05, SteelDark);
            }
        }
        // roof: a dome in rings, radial rafters, vents, a manway, foam chambers
        var rings = b.Hero ? 8 : 3;
        double HDome(double u) => roofH * Math.Sqrt(Math.Max(0, 1 - u * u));
        for (var i = 0; i < rings; i++)
        {
            double u0 = 1 - (double)i / rings, u1 = Math.Max(0, 1 - (double)(i + 1) / rings);
            b.Frus(0, yt + HDome(u0), 0, r * u0 + 0.02, r * u1 + (u1 > 0 ? 0.02 : 0), HDome(u1) - HDome(u0), n, OffWhite, PlainG, 0, 0.03);
        }
        if (b.Hero)
            for (var i = 0; i < 40; i++)
            {
                var a = i / 40.0 * Tau;
                Strut(b, new(Jm.Cos(a) * r * 0.97, yt + HDome(0.97) + 0.05, Jm.Sin(a) * r * 0.97),
                    new(Jm.Cos(a) * r * 0.1, yt + HDome(0.1) + 0.05, Jm.Sin(a) * r * 0.1), 0.07, Steel);
            }
        for (var i = 0; i < (b.Hero ? 8 : 3); i++)
        {
            double a = (i / 8.0 + 0.06) * Tau, rr = r * 0.72;
            var yy = yt + HDome(rr / r);
            double vh = Math.Min(0.7, roofH * 0.25), ch = Math.Min(0.35, roofH * 0.12);
            b.Frus(Jm.Cos(a) * rr, yy, Jm.Sin(a) * rr, 0.6, 0.6, vh, b.Sides(12), Steel, MetalG);
            b.Frus(Jm.Cos(a) * rr, yy + vh, Jm.Sin(a) * rr, 0.75, 0.3, ch, b.Sides(12), SteelDark, MetalG);
        }
        if (b.Hero)
            for (var i = 0; i < 6; i++)
            {
                var a = (i / 6.0 + 0.02) * Tau;
                b.Blk(Jm.Cos(a) * (r - 0.9), yt - 0.4, Jm.Sin(a) * (r - 0.9), 1.4, 1.0, 1.2, a, Red, MetalG);
            }
        b.Frus(0, yt + roofH, 0, 1.7, 1.7, 0.18, b.Sides(14), Steel, MetalG);
        b.Frus(0, yt + roofH + 0.18, 0, 0.9, 0.5, h - (yt + roofH + 0.18), b.Sides(14), SteelDark, MetalG);
        // stair and level ladder
        SpiralStair(b, 0, 0, r, 0.7, yt - 0.1, turns: 1.15, a0: 0.5);
        if (b.Hero) ShaftLadder(b, 0, 0, r, 3.7, 0.5, yt, pitch: 0.3, hoopPitch: 1.2);
        // base: nozzle pipes with flanges, a manhole cover, drain sump, earthing lugs
        for (var i = 0; i < (b.Hero ? 6 : 2); i++)
        {
            var a = 2.4 + i * 0.37;
            double x0 = Jm.Cos(a) * r, z0 = Jm.Sin(a) * r, x1 = Jm.Cos(a) * (r + 2.3), z1 = Jm.Sin(a) * (r + 2.3);
            Pipe(b, new(x0, 0.9 + i * 0.12, z0), new(x1, 0.9 + i * 0.12, z1), 0.32 - i * 0.02, b.Sides(14), Steel);
            if (!b.Hero) continue;
            Pipe(b, new(x1, 0.9 + i * 0.12, z1), new(Jm.Cos(a) * (r + 2.5), 0.9 + i * 0.12, Jm.Sin(a) * (r + 2.5)), 0.45 - i * 0.02, 12, SteelDark);
            Strut(b, new(x1, 0.9 + i * 0.12, z1), new(x1, 0.1, z1), 0.14, SteelDark);
        }
        if (b.Hero)
        {
            b.Frus(Jm.Cos(1.1) * r * 0.97, 0.5, Jm.Sin(1.1) * r * 0.97, 0.45, 0.45, 0.08, 14, SteelDark, MetalG);
            for (var i = 0; i < 8; i++)
            {
                var a = 5.0 + i * 0.15;
                b.Blk(Jm.Cos(a) * (r + 0.04), 0.55, Jm.Sin(a) * (r + 0.04), 0.2, 0.28, 0.22, a, SteelDark, MetalG);
            }
        }
    }

    private static void FarTank(HeroBuilder b, HeroInput p)
    {
        var r = BaseR(p);
        b.Frus(0, 0, 0, r, r, p.H * 0.93, 10, White);
        b.Frus(0, p.H * 0.93, 0, r, 0.4, p.H * 0.07, 10, OffWhite);
    }

    // --- silo ------------------------------------------------------------------------------------------------------------

    private static void Silo(HeroBuilder b, HeroInput p)
    {
        double r = BaseR(p) - 0.25, h = p.H;
        var n = b.Sides(72);
        double roofH = Math.Max(2.5, r * 0.18), headH = Math.Max(4.5, h * 0.09);
        b.Frus(0, 0, 0, r + 0.22, r + 0.22, 1.1, n, ConcreteDark, PlainG, 0, 0.04);
        var shellH = h - roofH * 0.9 - headH - 1.1 - 0.6 - 0.35 - 0.9;
        PlatedShell(b, 0, 0, r, r, 1.1, shellH, n, 3.0, p.LookColour("body", Concrete), seam: ConcreteDark, vary: 0.05);
        b.Frus(0, 1.1, 0, r + 0.04, r + 0.04, Math.Min(5, shellH * 0.1), n, p.LookColour("base", ConcreteDark));
        if (b.Hero)
        {
            const int k = 60;
            var lifts = (int)Math.Max(3, Jm.Round(shellH / 4.5));
            for (var c = 0; c < lifts; c++)
                for (var i = 0; i < k; i++)
                {
                    var a = (i + c % 2 * 0.5) / k * Tau;
                    double x = Jm.Cos(a) * (r + 0.04), z = Jm.Sin(a) * (r + 0.04);
                    Strut(b, new(x, 1.1 + shellH / lifts * c + 0.15, z), new(x, 1.1 + shellH / lifts * (c + 1) - 0.15, z), 0.06, ConcreteLight, PlainG);
                }
        }
        var yt = 1.1 + shellH;
        b.Frus(0, yt - 0.1, 0, r + 0.35, r + 0.35, 0.7, n, ConcreteLight);
        var rings = b.Hero ? 4 : 2;
        for (var i = 0; i < rings; i++)
        {
            double t0 = (double)i / rings, t1 = (double)(i + 1) / rings;
            b.Frus(0, yt + 0.6 + roofH * t0, 0, r * (1 - t0 * 0.92) + 0.02, r * (1 - t1 * 0.92) + 0.02, roofH / rings, n, ConcreteDark, PlainG, 0, 0.03);
        }
        Hoop(b, 0, yt + 1.5, 0, r + 0.3, b.Hero ? 72 : 16, 0.05, SteelDark);
        if (b.Hero)
        {
            Hoop(b, 0, yt + 1.0, 0, r + 0.3, 72, 0.04, SteelDark);
            for (var i = 0; i < 72; i++)
            {
                var a = i / 72.0 * Tau;
                Strut(b, Polar(a, r + 0.3, yt + 0.6), Polar(a, r + 0.3, yt + 1.5), 0.05, SteelDark);
            }
        }
        // the head house with a conveyor gallery across the roof
        double hy = yt + 0.6 + roofH * 0.9, hw = Math.Min(r * 0.7, 9), hd = hw * 0.8;
        b.Blk(0, hy, 0, hw, headH, hd, 0, CladWhite, PlainG, 0.03);
        b.Blk(0, hy + headH, 0, hw + 0.5, 0.35, hd + 0.5, 0, RoofGrey);
        if (b.Hero)
            for (var i = 0; i < 4; i++)
            {
                b.Blk(-hw / 2 + 0.8 + i * ((hw - 1.6) / 3), hy + headH * 0.35, hd / 2 + 0.03, 0.9, headH * 0.4, 0.06, 0, Glass, i % 2 != 0 ? LitG : GlassG);
                b.Blk(-hw / 2 + 0.8 + i * ((hw - 1.6) / 3), hy + headH * 0.35, -hd / 2 - 0.03, 0.9, headH * 0.4, 0.06, 0, Glass, GlassG);
            }
        double gy = hy + headH * 0.55, gl = Math.Max(4, Math.Min(r * 0.95, r + 2.4 - hw / 2));
        b.Blk(hw / 2 + gl / 2 - 0.4, gy, 0, gl, 2.4, 2.2, 0, CladGrey, PlainG, 0.03);
        b.Blk(hw / 2 + gl / 2 - 0.4, gy + 2.4, 0, gl + 0.3, 0.2, 2.6, 0, RoofGrey);
        if (b.Hero)
            for (var i = 0; i < 6; i++)
            {
                var x = hw / 2 + gl / 7 * (i + 1);
                Strut(b, new(x, gy, 0.8), new(x - 0.5, hy - 0.3, 0), 0.1, Steel);
                Strut(b, new(x, gy, -0.8), new(x - 0.5, hy - 0.3, 0), 0.1, Steel);
                b.Blk(x, gy + 1.1, 1.13, 0.9, 0.7, 0.05, 0, Glass, i % 3 != 0 ? GlassG : LitG);
                b.Blk(x, gy + 1.1, -1.13, 0.9, 0.7, 0.05, 0, Glass, GlassG);
            }
        // ladders, a service door, aircraft light
        ShaftLadder(b, 0, 0, r, 1.2, 1.1, yt + 0.7, pitch: 0.3, hoopPitch: 0.9);
        if (b.Hero) ShaftLadder(b, 0, 0, r, 4.3, 1.1, yt + 0.7, pitch: 0.34, hoopPitch: 1.1);
        b.Blk(Jm.Cos(0.4) * (r + 0.1), 1.1, Jm.Sin(0.4) * (r + 0.1), 0.2, 2.4, 1.6, 0.4, SteelDark, MetalG);
        for (var i = 0; i < (b.Hero ? 5 : 2); i++)
            b.Blk(Jm.Cos(2.5 + i * 0.5) * (r + 0.1), 1.2, Jm.Sin(2.5 + i * 0.5) * (r + 0.1), 0.2, 1.5, 1.4, 2.5 + i * 0.5, Steel, MetalG);
        b.Blk(0, hy + headH + 0.35, 0, 0.28, 0.56, 0.28, 0, SteelDark, MetalG);
        b.Blk(0, h - 0.34, 0, 0.28, 0.34, 0.28, 0, Red, LitG);
    }

    private static void FarSilo(HeroBuilder b, HeroInput p)
    {
        var r = BaseR(p);
        b.Frus(0, 0, 0, r, r, p.H * 0.88, 10, Concrete);
        b.Frus(0, p.H * 0.88, 0, r, r * 0.2, p.H * 0.12, 10, ConcreteDark);
    }

    // --- chimney stack ---------------------------------------------------------------------------------------------------

    /// <summary>One stack at (cx, cz), base radius r0, total height h (also inside the power station models).</summary>
    public static void StackAt(HeroBuilder b, double cx, double cz, double r0, double h, double yBase = 2.5, bool banded = true)
    {
        var n = b.Sides(32);
        double rt = Math.Max(1.5, r0 * 0.55), segH = b.Hero ? 4.0 : 8.0;
        var segs = (int)Math.Max(8, Jm.Round(h / segH));
        b.Frus(cx, 0, cz, r0 + 1.2, r0 + 1.2, yBase, b.Sides(24), ConcreteDark);
        var shaftH = h - yBase - 1.8;
        for (var i = 0; i < segs; i++)
        {
            double t0 = (double)i / segs, t1 = (double)(i + 1) / segs, ra = r0 + (rt - r0) * t0, rb = r0 + (rt - r0) * t1;
            var top = banded && (double)i / segs > 0.66;
            var band = Math.Floor((i - Math.Floor(segs * 0.66)) / 1.0);
            var col = top ? band % 2 == 0 ? Red : White : Concrete;
            b.Frus(cx, yBase + shaftH * t0, cz, ra, rb, shaftH / segs, n, col, PlainG, 0, 0.04);
            if (b.Hero && i > 0) b.Frus(cx, yBase + shaftH * t0 - 0.05, cz, ra + 0.04, ra + 0.04, 0.12, n, ConcreteDark);
            if (b.Hero && !top)
                for (var k = 0; k < 24; k++)
                {
                    var a = (k / 24.0 + i % 2 * 0.02) * Tau;
                    var rr = ra + (rb - ra) * 0.5 + 0.03;
                    Strut(b, Polar(a, rr, yBase + shaftH * t0 + 0.2, cx, cz), Polar(a, rr, yBase + shaftH * t1 - 0.2, cx, cz), 0.07, ConcreteLight, PlainG);
                }
        }
        // the crown and a lightning rod
        var yTop = yBase + shaftH;
        b.Frus(cx, yTop, cz, rt + 0.35, rt + 0.35, 0.9, n, SteelDark, MetalG);
        b.Frus(cx, yTop + 0.9, cz, 0.1, 0.1, h - yTop - 0.9, 6, Steel, MetalG);
        foreach (var t in (ReadOnlySpan<double>)[0.3, 0.55, 0.8])
        {
            double y = yBase + shaftH * t, r = r0 + (rt - r0) * t;
            b.Frus(cx, y, cz, r + 1.1, r + 1.1, 0.14, n, Galv, MetalG);
            Hoop(b, cx, y + 1.1, cz, r + 1.05, b.Hero ? 32 : 12, 0.05, SteelDark);
            if (b.Hero)
            {
                Hoop(b, cx, y + 0.55, cz, r + 1.05, 32, 0.035, SteelDark);
                for (var i = 0; i < 32; i++)
                {
                    var a = i / 32.0 * Tau;
                    Strut(b, Polar(a, r + 1.05, y + 0.14, cx, cz), Polar(a, r + 1.05, y + 1.1, cx, cz), 0.05, SteelDark);
                }
                for (var i = 0; i < 12; i++)
                {
                    var a = i / 12.0 * Tau;
                    Strut(b, Polar(a, r + 0.05, y - 0.6, cx, cz), Polar(a, r + 1.0, y, cx, cz), 0.07, Steel);
                }
            }
            WarnLights(b, cx, y + 0.2, cz, r + 1.0, 3);
        }
        // the ladder in runs that follow the taper
        var runs = (int)Math.Max(4, Jm.Round(shaftH / 10));
        for (var k = 0; k < runs; k++)
        {
            double ya = yBase + shaftH * k / runs, yb = yBase + shaftH * (k + 1) / runs, tm = ((ya + yb) / 2 - yBase) / shaftH;
            ShaftLadder(b, cx, cz, r0 + (rt - r0) * tm, 0.8, ya, yb, pitch: 0.3, hoopPitch: 0.9, cage: b.Hero, rungs: b.Hero);
        }
        // the flue duct and a service door
        b.Blk(cx + r0 * 0.65, 0, cz, r0 * 1.6, 3.2, 3.4, 0, Steel, MetalG, 0.03);
        b.Blk(cx + r0 * 0.9, 3.2, cz, r0 * 1.1, 0.4, 3.8, 0, SteelDark, MetalG);
        if (b.Hero)
            for (var i = 0; i < 5; i++) b.Blk(cx + r0 * 0.2 + i * r0 * 0.27, 3.6, cz, 0.14, 0.7, 3.6, 0, SteelDark, MetalG);
        b.Blk(cx - Jm.Cos(0.3) * (r0 + 0.15), yBase, cz - Jm.Sin(0.3) * (r0 + 0.15), 0.2, 2.1, 1.1, 0.3, SteelDark, MetalG);
    }

    private static void Stack(HeroBuilder b, HeroInput p) => StackAt(b, 0, 0, Math.Max(2.0, Math.Min(p.Len, p.Wid) / 2 - 1.3), p.H);

    private static void FarStack(HeroBuilder b, HeroInput p)
    {
        var r = Math.Max(2.4, Math.Min(p.Len, p.Wid) / 2);
        b.Frus(0, 0, 0, r, r * 0.55, p.H, 8, Concrete);
    }

    // --- water tower -----------------------------------------------------------------------------------------------------

    private static void Watertower(HeroBuilder b, HeroInput p)
    {
        double h = p.H, rb = BaseR(p) - 0.2;
        var n = b.Sides(48);
        double shaftTop = h * 0.56, tankH = h * 0.28, roofH = h - shaftTop - tankH - 0.6;
        var rs = rb - 0.1;
        var poly = p.Poly;
        if (!p.Round && poly.Count >= 5)
        {
            Prism(b, poly, 0, 1.2, ConcreteDark);
            var ins = InsetPoly(poly, 0.2);
            Prism(b, ins, 1.2, shaftTop, Brick, HeroBuilder.Brick, 0.05);
            foreach (var e in EdgeFrames(ins))
            {
                var nWin = (int)Math.Max(1, Jm.Round(e.Len / 2.4));
                for (var k = 0; k < nWin; k++)
                {
                    var a = e.Len / nWin * (k + 0.5) - 0.3;
                    for (var f = 0; f < Jm.Round(shaftTop / 6); f++) b.Fbox(e.F, a, a + 0.6, 3 + f * 6, 5.4 + f * 6, -0.08, 0.04, Glass, (k + f) % 4 != 0 ? GlassG : LitG);
                }
                if (!b.Hero) continue;
                for (double y = 2; y < shaftTop; y += 0.45) b.Fbox(e.F, 0.1, e.Len - 0.1, y, y + 0.05, 0, 0.05, BrickDark, HeroBuilder.Brick);
                for (var a = 0.8; a < e.Len - 0.8; a += 1.1) b.Fbox(e.F, a, a + 0.18, 1.2, shaftTop, 0, 0.12, BrickDark, HeroBuilder.Brick, 0.04);
            }
        }
        else
        {
            b.Frus(0, 0, 0, rs + 0.6, rs + 0.6, 1.2, n, ConcreteDark);
            PlatedShell(b, 0, 0, rs, rs * 0.93, 1.2, shaftTop - 1.2, n, b.Hero ? 0.9 : 3.2, Brick, seam: BrickDark, group: HeroBuilder.Brick);
            for (var f = 0; f < Jm.Round(shaftTop / 5); f++)
                for (var k = 0; k < (b.Hero ? 6 : 3); k++)
                {
                    var a = k / 6.0 * Tau + f * 0.5;
                    var rr = rs * (1 - 0.07 * ((3 + f * 5) / shaftTop)) + 0.04;
                    b.Blk(Jm.Cos(a) * rr, 3 + f * 5, Jm.Sin(a) * rr, 0.14, 2.4, 0.7, a, Glass, (k + f) % 4 != 0 ? GlassG : LitG);
                }
        }
        // transition cone, tank drum, gallery
        var rt = rb + 0.9;
        b.Frus(0, shaftTop, 0, rs, rt * 0.98, tankH * 0.22, n, Concrete);
        PlatedShell(b, 0, 0, rt, rt, shaftTop + tankH * 0.22, tankH * 0.78, n, b.Hero ? tankH * 0.07 : tankH * 0.2, CladWhite, seam: OffWhite);
        if (b.Hero)
            for (var c = 0; c < 4; c++)
                for (var i = 0; i < 48; i++)
                {
                    var a = (i + c % 2 * 0.5) / 48 * Tau;
                    Strut(b, Polar(a, rt + 0.04, shaftTop + tankH * 0.22 + 0.2 + c * tankH * 0.19), Polar(a, rt + 0.04, shaftTop + tankH * 0.22 + (c + 1) * tankH * 0.19), 0.06, OffWhite);
                }
        b.Frus(0, shaftTop + tankH * 0.22 - 0.1, 0, rt + 0.9, rt + 0.9, 0.16, n, Galv, MetalG);
        Hoop(b, 0, shaftTop + tankH * 0.22 + 1.0, 0, rt + 0.88, b.Hero ? 48 : 16, 0.05, SteelDark);
        if (b.Hero)
        {
            Hoop(b, 0, shaftTop + tankH * 0.22 + 0.5, 0, rt + 0.88, 48, 0.035, SteelDark);
            for (var i = 0; i < 48; i++)
            {
                var a = i / 48.0 * Tau;
                Strut(b, Polar(a, rt + 0.88, shaftTop + tankH * 0.22 + 0.04), Polar(a, rt + 0.88, shaftTop + tankH * 0.22 + 1.0), 0.05, SteelDark);
            }
        }
        var yr = shaftTop + tankH;
        const int copperDark = 0x5f8a78;
        b.Frus(0, yr, 0, rt + 0.3, rt + 0.3, 0.6, n, ConcreteLight);
        b.Frus(0, yr + 0.6, 0, rt + 0.2, 0.9, roofH, n, copperDark, MetalG, 0, 0.04);
        b.Frus(0, yr + 0.6 + roofH, 0, 0.9, 0.9, 0.5, 8, SteelDark, MetalG);
        b.Frus(0, yr + 1.1 + roofH, 0, 0.1, 0.1, h - (yr + 1.1 + roofH), 6, Steel, MetalG);
        if (b.Hero)
            for (var i = 0; i < 24; i++)
            {
                var a = i / 24.0 * Tau;
                Strut(b, Polar(a, rt + 0.1, yr + 0.65), new(Jm.Cos(a) * 1.0, yr + 0.6 + roofH - 0.1, Jm.Sin(a) * 1.0), 0.06, copperDark);
            }
        WarnLights(b, 0, yr + 0.9, 0, rt - 0.4, 2);
        ShaftLadder(b, 0, 0, rt, 2.0, shaftTop + tankH * 0.22, yr + 0.6, pitch: 0.3, hoopPitch: 1.0);
        b.Blk(Jm.Cos(0.3) * (rs + 0.1), 1.2, Jm.Sin(0.3) * (rs + 0.1), 0.25, 2.5, 1.5, 0.3, SteelDark, MetalG);
    }

    private static void FarWatertower(HeroBuilder b, HeroInput p)
    {
        var r = BaseR(p);
        b.Frus(0, 0, 0, r * 0.55, r * 0.55, p.H * 0.56, 8, Brick);
        b.Frus(0, p.H * 0.56, 0, r, r, p.H * 0.3, 8, CladWhite);
        b.Frus(0, p.H * 0.86, 0, r, 0.3, p.H * 0.14, 8, Steel, MetalG);
    }
}
