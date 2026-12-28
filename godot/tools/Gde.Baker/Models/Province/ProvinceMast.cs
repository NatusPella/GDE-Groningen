using static Gde.Baker.Models.ProvinceKit;

namespace Gde.Baker.Models;

/// <summary>Transmitter masts and harbour lights (heroprovincie_mast.js).</summary>
internal sealed class ProvinceMast : IModelPackage
{
    private const int PlainG = HeroBuilder.Plain, MetalG = HeroBuilder.Metal, LitG = HeroBuilder.Lit;
    private const double Tau = Jm.Tau;

    public void Register(ModelRegistry models)
    {
        models.Hero("hero:fam:mast", Mast, FarMast);
        models.Hero("hero:fam:baken", Baken, FarBaken);
    }

    private static V2 Leg(double r, int i)
    {
        var a = i / 3.0 * Tau + 0;
        return new(Jm.Cos(a) * r, Jm.Sin(a) * r);
    }

    private static V3 Polar(double a, double r, double y) => new(Jm.Cos(a) * r, y, Jm.Sin(a) * r);

    private static void Mast(HeroBuilder b, HeroInput p)
    {
        double h = p.H, r0 = Math.Max(0.9, Math.Min(p.Len, p.Wid) / 2 - 1.5), rTop = Math.Max(0.35, r0 * 0.3);
        var bay = b.Hero ? 2.4 : 6;
        var n = (int)Math.Max(3, Jm.Round((h - 3) / bay));
        const double y0 = 0.8;
        double top = h - 2.2, span = top - y0;
        double RAt(double t) => r0 + (rTop - r0) * t;
        b.Frus(0, 0, 0, r0 + 1.45, r0 + 1.45, y0, b.Sides(20), ConcreteDark);
        b.Blk(r0 + 0.2, 0, 0.2, 2.2, 2.4, 1.6, 0.3, CladGrey, PlainG, 0.03);
        b.Blk(r0 + 0.2 + 1.12, 0.2, 0.2 + 0.3, 0.1, 2.0, 0.9, 0.3, SteelDark, MetalG);
        for (var k = 0; k < n; k++)
        {
            double t0 = (double)k / n, t1 = (double)(k + 1) / n, ra = RAt(t0), rb = RAt(t1), ya = y0 + span * t0, yb = y0 + span * t1;
            for (var i = 0; i < 3; i++)
            {
                V2 q0 = Leg(ra, i), q1 = Leg(rb, i);
                Strut(b, new(q0.X, ya, q0.Y), new(q1.X, yb, q1.Y), b.Hero ? 0.2 - 0.08 * t0 : 0.18, Galv);
                V2 m0 = Leg(ra, i + 1), m1 = Leg(rb, i + 1);
                Strut(b, new(q0.X, ya, q0.Y), new(m0.X, ya, m0.Y), 0.08, Galv);
                if (b.Hero) Strut(b, new(q0.X, ya, q0.Y), new(m1.X, yb, m1.Y), 0.07, Galv);
                if (b.Hero) b.Frus(q0.X, ya - 0.1, q0.Y, 0.16 - 0.04 * t0, 0.16 - 0.04 * t0, 0.2, 6, SteelDark, MetalG);
            }
        }
        if (b.Hero)
            for (var y = y0 + 0.4; y < top; y += 0.32)
            {
                double t = (y - y0) / span, r = RAt(t);
                V2 a = Leg(r, 0), c = Leg(r, 1);
                Strut(b, new(a.X * 0.7 + c.X * 0.3, y, a.Y * 0.7 + c.Y * 0.3), new(a.X * 0.3 + c.X * 0.7, y, a.Y * 0.3 + c.Y * 0.7), 0.03, SteelDark);
            }
        var decks = new[] { 0.55, 0.8, 1.0 }.Select(t => (T: t, Y: y0 + span * t)).ToArray();
        foreach (var d in decks)
        {
            var r = RAt(d.T) + 1.0;
            b.Frus(0, d.Y, 0, r, r, 0.12, b.Sides(12), Galv, MetalG);
            Hoop(b, 0, d.Y + 1.05, 0, r - 0.05, b.Hero ? 12 : 6, 0.05, SteelDark);
            if (b.Hero)
                for (var i = 0; i < 12; i++)
                {
                    var a = i / 12.0 * Tau;
                    Strut(b, Polar(a, r - 0.05, d.Y + 0.12), Polar(a, r - 0.05, d.Y + 1.05), 0.04, SteelDark);
                }
        }
        for (var i = 0; i < (b.Hero ? 6 : 3); i++)
        {
            double a = i / 6.0 * Tau, r = RAt(0.8) + 0.5;
            b.Blk(Jm.Cos(a) * r, decks[1].Y + 0.3, Jm.Sin(a) * r, 0.18, 2.2, 0.5, a, CladWhite);
        }
        for (var i = 0; i < (b.Hero ? 3 : 1); i++)
        {
            double a = i / 3.0 * Tau + 0.5, r = RAt(0.55) + 0.9;
            b.Blk(Jm.Cos(a) * r, decks[0].Y + 0.4, Jm.Sin(a) * r, 0.2, 1.1, 1.1, a, CladWhite);
            b.Frus(Jm.Cos(a) * (r + 0.2), decks[0].Y + 0.95, Jm.Sin(a) * (r + 0.2), 0.7, 0.55, 0.12, b.Sides(14), OffWhite);
        }
        var yTop = decks[2].Y + 0.12;
        b.Frus(0, yTop, 0, 0.14, 0.1, h - yTop - 0.4, 6, Steel, MetalG);
        b.Blk(0, h - 0.4, 0, 0.3, 0.4, 0.3, 0, Red, LitG);
        if (h > 35) WarnLights(b, 0, decks[1].Y + 0.2, 0, RAt(0.8) + 0.6, 3);
    }

    private static void FarMast(HeroBuilder b, HeroInput p) =>
        b.Frus(0, 0, 0, Math.Max(1, Math.Min(p.Len, p.Wid) / 2 - 1), 0.2, p.H, 3, Galv, MetalG, Jm.Pi / 6);

    private static void Baken(HeroBuilder b, HeroInput p)
    {
        double h = p.H, r = Math.Max(0.6, Math.Min(p.Len, p.Wid) / 2 - 0.3);
        var n = b.Sides(24);
        b.Frus(0, 0, 0, r + 0.35, r + 0.35, 0.8, b.Sides(12), ConcreteDark);
        var shaftH = h * 0.7;
        for (var i = 0; i < 6; i++) b.Frus(0, 0.8 + shaftH * i / 6, 0, r * (1 - 0.03 * i), r * (1 - 0.03 * (i + 1)), shaftH / 6, n, i % 2 != 0 ? Red : White, PlainG, 0, 0.03);
        var yg = 0.8 + shaftH;
        b.Frus(0, yg, 0, r + 0.9, r + 0.9, 0.12, n, Galv, MetalG);
        Hoop(b, 0, yg + 1.05, 0, r + 0.85, b.Hero ? 16 : 8, 0.05, SteelDark);
        if (b.Hero)
            for (var i = 0; i < 16; i++)
            {
                var a = i / 16.0 * Tau;
                Strut(b, Polar(a, r + 0.85, yg + 0.12), Polar(a, r + 0.85, yg + 1.05), 0.04, SteelDark);
            }
        b.Frus(0, yg + 0.12, 0, r * 0.8, r * 0.8, 0.5, n, SteelDark, MetalG);
        var lh = h - yg - 0.12 - 0.5 - 0.7;
        b.Frus(0, yg + 0.62, 0, r * 0.7, r * 0.7, Math.Max(0.5, lh), n, 0xe8e4b8, LitG);
        if (b.Hero)
            for (var i = 0; i < 8; i++)
            {
                var a = i / 8.0 * Tau;
                Strut(b, new(Jm.Cos(a) * r * 0.74, yg + 0.62, Jm.Sin(a) * r * 0.74), new(Jm.Cos(a) * r * 0.74, yg + 0.62 + Math.Max(0.5, lh), Jm.Sin(a) * r * 0.74), 0.05, Black);
            }
        b.Frus(0, yg + 0.62 + Math.Max(0.5, lh), 0, r * 0.9, 0.1, 0.7 + (h - (yg + 0.62 + Math.Max(0.5, lh) + 0.7)), n, Red);
        if (!b.Hero) return;
        foreach (var s in (ReadOnlySpan<int>)[-1, 1]) Strut(b, new(r + 0.12, 0.8, s * 0.22), new(r + 0.12, yg, s * 0.22), 0.04, SteelDark);
        for (var y = 0.8 + 0.3; y < yg; y += 0.3) Strut(b, new(r + 0.12, y, -0.22), new(r + 0.12, y, 0.22), 0.03, SteelDark);
    }

    private static void FarBaken(HeroBuilder b, HeroInput p)
    {
        var r = Math.Max(0.6, Math.Min(p.Len, p.Wid) / 2 - 0.3);
        b.Frus(0, 0, 0, r, r * 0.8, p.H, 6, White);
    }
}
