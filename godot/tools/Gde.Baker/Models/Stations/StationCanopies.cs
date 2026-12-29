using System.Text.Json;

namespace Gde.Baker.Models;

/// <summary>herostations_canopies.js and herostations_links.js: platform roofs, shelters, bike stores, kiosks and stair towers.</summary>
internal sealed partial class StationModels
{
    private const int Plain = HeroBuilder.Plain, Brick = HeroBuilder.Brick, Glass = HeroBuilder.Glass, Metal = HeroBuilder.Metal,
        Tile = HeroBuilder.Tile, Lit = HeroBuilder.Lit;

    // a barrel vault across z: points (z, y) from -hz to hz at the spring line y0, rise r; and the shell under it, th thick
    private static List<V2> Vault(double hz, double y0, double r, int n, double th)
    {
        var outer = new List<V2>();
        for (var i = 0; i <= n; i++)
        {
            double a = -hz + 2 * hz * i / n, t = a / hz;
            outer.Add(new(a, y0 + r * (1 - t * t)));
        }
        outer.AddRange(outer.Select(p => new V2(p.X, p.Y - th)).Reverse().ToList());
        return outer;
    }

    private static void PlatformRoof(HeroBuilder b, HeroInput p, bool cast)
    {
        double hx = p.Len / 2, hz = p.Wid / 2, h = p.H;
        var isLong = p.Len > 100;
        var pitch = isLong ? 8 : 6;
        double x0 = -hx + 0.3, x1 = hx - 0.3;
        var cols = (int)Math.Max(2, Jm.Round((x1 - x0) / pitch));
        var colour = cast ? StationKit.CastGreen : StationKit.SteelGrey;
        // a butterfly deck: high along the centre line, falling to both edges
        foreach (var edge in (ReadOnlySpan<double>)[hz - 0.1, -hz + 0.1])
            StationKit.CanopyDeck(b, x0, x1, 0, edge, h - 0.25, h - 0.95, 0.14, isLong ? 2.4 : 1.2, 0.7, colour, strip: isLong ? 4 : 2.4);
        for (var i = 0; i <= cols; i++)
        {
            var x = x0 + 0.25 + (double)i / cols * (x1 - x0 - 0.5);
            if (cast) StationKit.CastColumn(b, x, 0, 0, h - 0.3);
            else StationKit.SteelPost(b, x, 0, 0, h - 0.3, 0.2);
            if (b.Hero) b.Blk(x, h - 1.0, 0, 0.14, 0.7, p.Wid - 0.8, 0, colour, Metal);
        }
        StationKit.Truss(b, x0, x1, 0, h - 1.25, h - 0.35, isLong ? 3 : 1.5);
        if (!b.Hero) return;
        var step = isLong ? 14 : 9;
        for (var x = x0 + 3; x < x1 - 8; x += step)
        {
            StationKit.LampPost(b, x, hz * 0.55, 0.01 + h - 0.5 > 4.6 ? 4.2 : h - 0.5, 0.01, 0, 0, StationKit.SteelGrey);
            StationKit.Bench(b, x + 3, -hz * 0.55, 1.8);
            StationKit.Timetable(b, x + 6, hz * 0.5);
            StationKit.Bin(b, x + 4.5, -hz * 0.5);
        }
        StationKit.SignBoard(b, x0 + 2, hz * 0.4, 0, 1.4, 0.7);
    }

    /// <summary>The platform set (herostations_canopies.js, perronset) of one size; it has no frozen model (#1740).</summary>
    public static Framing.Model PlatformSetModel(double len, double wid, bool far)
    {
        var input = new HeroInput(JsonSerializer.SerializeToElement(new { P = new { len, wid, h = PlatformSets.Height }, level = 1, far }));
        var builder = new HeroBuilder(input.Level);
        if (far) FarCanopy(builder, input);
        else PlatformSet(builder, input, false);
        return builder.Model();
    }

    private static void PlatformSet(HeroBuilder b, HeroInput p, bool cast)
    {
        PlatformRoof(b, p, cast);
        double hx = p.Len / 2, h = p.H;
        // a double sided clock hanging under the truss at one end
        var x = hx - 0.9;
        b.Blk(x, h - 2.55, 0, 0.12, 0.08, 0.12, 0, StationKit.SteelGrey, Metal);
        b.Blk(x, h - 3.3, 0, 0.14, 0.75, 0.9, 0, StationKit.SignWhite, Plain);
        b.Blk(x, h - 3.36, 0, 0.1, 0.87, 1.02, 0, StationKit.SteelGrey, Metal);
        if (!b.Hero) return;
        b.Blk(-hx + 1.4, h - 2.8, 0, 0.14, 0.5, 1.4, 0, StationKit.NoordTeal, Plain);
        b.Blk(-hx + 1.4, h - 2.7, 0, 0.18, 0.1, 1.2, 0, StationKit.SignWhite, Plain);
    }

    private static void Shelter(HeroBuilder b, HeroInput p)
    {
        double hx = p.Len / 2, hz = p.Wid / 2, h = p.H, rib = h;
        var n = (int)Math.Max(1, Jm.Round(p.Len / 2.4));
        var f = Frame.Of(new(hx, 0, 0), new(0, 0, 1), new(0, 1, 0));
        var segments = b.Hero ? 20 : 6;
        var ribShape = Vault(hz, rib - 0.5, 0.5, segments, 0.09);
        for (var i = 0; i <= n; i++)
        {
            var x = -hx + 0.1 + (double)i / n * (p.Len - 0.2);
            var d = hx - x;
            b.Ext(ribShape, f, Math.Max(0, d - 0.04), Math.Min(p.Len, d + 0.04), StationKit.SteelGrey, Metal);
            if (i != 0 && i != n) continue;
            StationKit.SteelPost(b, x, -hz + 0.2, 0, rib - 0.45, 0.09);
            StationKit.SteelPost(b, x, hz - 0.2, 0, rib - 0.45, 0.09);
        }
        b.Ext(Vault(hz, rib - 0.5, 0.5, segments, 0.025), f, 0.05, p.Len - 0.05, HeroKit.GlassLight, Glass);
        // the back wall: glass panels between frames
        var panels = (int)Math.Max(2, Jm.Round(p.Len / 1.1));
        for (var i = 0; i < panels; i++)
        {
            var x = -hx + (i + 0.5) * (p.Len / panels);
            b.Blk(x, 0.35, -hz + 0.2, p.Len / panels - 0.08, rib - 1.0, 0.025, 0, HeroKit.GlassLight, Glass);
            if (b.Hero) b.Blk(x - p.Len / panels / 2, 0.3, -hz + 0.2, 0.05, rib - 0.8, 0.06, 0, StationKit.SteelGrey, Metal);
        }
        b.Blk(0, 0.0, -hz + 0.2, p.Len, 0.3, 0.07, 0, StationKit.SteelGrey, Metal);
        StationKit.Bench(b, 0, -hz + 0.7, Math.Min(2.4, p.Len * 0.5));
        if (!b.Hero) return;
        b.Blk(hx - 0.45, 0.4, -hz + 0.5, 0.5, 0.05, 0.04, 0, StationKit.SteelLight, Metal);
        StationKit.Timetable(b, hx + 0.6, 0);
        StationKit.Bin(b, -hx - 0.5, 0);
        StationKit.LampPost(b, hx + 0.7, hz - 0.3, h - 0.3, 0.0, 0);
        b.Blk(0, rib - 0.62, 0, p.Len - 0.4, 0.04, 0.12, 0, StationKit.SignWhite, Lit);
    }

    private static void BusShelter(HeroBuilder b, HeroInput p)
    {
        double hx = p.Len / 2, hz = p.Wid / 2, h = p.H;
        double x0 = -hx + 0.2, x1 = hx - 0.2;
        StationKit.CanopyDeck(b, x0, x1, -hz + 0.2, hz - 0.1, h - 0.2, h - 0.7, 0.14, 1.3, 0.55, StationKit.SteelGrey, StationKit.SteelGrey, 2.6);
        var cols = (int)Math.Max(1, Jm.Round((x1 - x0) / 4));
        for (var i = 0; i <= cols; i++)
        {
            var x = x0 + 0.15 + (double)i / cols * (x1 - x0 - 0.3);
            StationKit.SteelPost(b, x, -hz + 0.3, 0, h - 0.15, 0.14);
            StationKit.SteelPost(b, x, hz - 0.35, 0, h - 0.7, 0.12);
            if (i >= cols) continue;
            var xm = x + (x1 - x0) / cols / 2;
            b.Blk(xm, 0.4, -hz + 0.3, (x1 - x0) / cols - 0.4, h - 1.0, 0.03, 0, HeroKit.GlassLight, Glass);
            StationKit.Bench(b, xm, -hz + 0.9, Math.Min(2.0, (x1 - x0) / cols - 0.8));
            if (b.Hero) b.Blk(xm, h - 0.95, -hz + 0.34, 0.8, 0.18, 0.04, 0, StationKit.NoordTeal, Plain);
        }
        if (!b.Hero) return;
        for (var i = 0; i < Math.Max(1, Math.Floor(p.Len / 14)); i++)
        {
            var x = x0 + 2 + i * 14;
            StationKit.Timetable(b, x, hz - 0.4);
            StationKit.Bin(b, x + 3, hz - 0.4);
            StationKit.SignBoard(b, x + 6, hz - 0.4, 0, 1.0, 0.5);
            StationKit.BikeRack(b, x - 1.5, x + 1.5, hz - 1.2, 0.45);
        }
        b.Blk(hx - 1.2, 0, -hz + 1.0, 0.7, 2.3, 0.4, 0, StationKit.SteelGrey, Metal);
        b.Blk(hx - 1.2, 1.1, -hz + 1.0 + 0.21, 0.55, 0.9, 0.02, 0, HeroKit.GlassLight, Lit);
    }

    private static void BikeStore(HeroBuilder b, HeroInput p, bool blue)
    {
        double hx = p.Len / 2, hz = p.Wid / 2, h = p.H;
        var f = Frame.Of(new(hx, 0, 0), new(0, 0, 1), new(0, 1, 0));
        var segments = b.Hero ? 12 : 6;
        var ribShape = Vault(hz, h - 0.55, 0.55, segments, 0.08);
        var n = (int)Math.Max(2, Jm.Round(p.Len / 2.2));
        for (var i = 0; i <= n; i++)
        {
            var x = -hx + 0.1 + (double)i / n * (p.Len - 0.2);
            var d = hx - x;
            b.Ext(ribShape, f, Math.Max(0, d - 0.04), Math.Min(p.Len, d + 0.04), blue ? StationKit.BikeBlue : StationKit.SteelGrey, Metal);
            StationKit.SteelPost(b, x, -hz + 0.15, 0, h - 0.6, 0.08);
            StationKit.SteelPost(b, x, hz - 0.15, 0, h - 0.6, 0.08);
        }
        b.Ext(Vault(hz, h - 0.55, 0.55, segments, 0.025), f, 0.05, p.Len - 0.05, HeroKit.GlassLight, Glass);
        var rows = (int)Math.Max(1, Math.Floor((p.Wid - 0.8) / 1.0));
        for (var r = 0; r < rows; r++)
            StationKit.BikeRack(b, -hx + 0.5, hx - 0.5, -hz + 0.5 + r * ((p.Wid - 1.0 - 0.3) / Math.Max(1, rows - 1 == 0 ? 1 : rows - 1)), b.Hero ? 0.42 : 1.0);
        if (!b.Hero) return;
        b.Blk(0, h - 0.1, 0, p.Len - 0.6, 0.04, 0.1, 0, StationKit.SignWhite, Lit);
        StationKit.LampPost(b, hx + 0.5, hz - 0.3, h - 0.3, 0.0, 0);
    }

    private static void FarCanopy(HeroBuilder b, HeroInput p) => b.Blk(0, p.H - 0.5, 0, p.Len, 0.5, p.Wid, 0, StationKit.SteelGrey, Metal);

    private static void Kiosk(HeroBuilder b, HeroInput p)
    {
        double hx = p.Len / 2, hz = p.Wid / 2, h = p.H;
        double bz = hz - 0.9, bd = p.Wid - 0.9;
        b.Blk(0, 0, -hz + bd / 2, p.Len, 0.18, bd, 0, StationKit.Concrete, Plain);
        b.Blk(0, 0.18, -hz + bd / 2, p.Len - 0.2, h - 0.7 - 0.18, bd - 0.2, 0, StationKit.StuccoWarm, Plain);
        b.Blk(-0.4, 0.9, bz + 0.03, p.Len - 1.6, 1.6, 0.05, 0, HeroKit.GlassLight, Lit);
        if (b.Hero)
            for (var i = 0; i <= 6; i++) b.Blk(-0.4 - (p.Len - 1.6) / 2 + i / 6.0 * (p.Len - 1.6), 0.9, bz + 0.05, 0.06, 1.6, 0.08, 0, StationKit.SteelGrey, Metal);
        b.Blk(-0.4, 0.85, bz + 0.2, p.Len - 1.4, 0.07, 0.35, 0, StationKit.Timber, Plain);
        b.Blk(hx - 0.55, 0.18, bz + 0.03, 0.8, 2.1, 0.06, 0, HeroKit.Door, Plain);
        b.Blk(0, h - 0.7, -hz + bd / 2, p.Len + 0.3, 0.2, bd + 0.3, 0, StationKit.ConcreteDark, Plain);
        b.Blk(0, h - 0.5, bz + 0.07, p.Len - 0.1, 0.5, 0.12, 0, StationKit.NoordTeal, Plain);
        b.Blk(0, h - 0.35, bz + 0.15, p.Len - 0.8, 0.07, 0.03, 0, StationKit.SignWhite, Plain);
        b.Blk(0, h - 0.7 + 0.2, -hz + bd / 2, 1.2, h - (h - 0.7 + 0.2) - 0.001, 1.0, 0, StationKit.SteelGrey, Metal);
        b.Blk(0, 2.55, hz - 0.45, p.Len - 0.2, 0.1, 0.8, 0, StationKit.SteelGrey, Metal);
        StationKit.SteelPost(b, -hx + 0.3, hz - 0.15, 0, 2.55, 0.07);
        StationKit.SteelPost(b, hx - 0.3, hz - 0.15, 0, 2.55, 0.07);
        if (!b.Hero) return;
        StationKit.Bench(b, -hx + 1.1, hz - 0.4, 1.4);
        StationKit.Bin(b, hx - 0.9, hz - 0.4);
        StationKit.LampPost(b, -hx + 0.2, -hz + 0.2, h - 0.01, 0.0, 0);
    }

    // the stair and lift tower of a footbridge
    private static void StairTower(HeroBuilder b, HeroInput p)
    {
        double h = p.H, ox = -1.35;
        var hero = b.Hero;
        double X(double x) => x + ox;
        const double rise = 0.18, run = 0.27;
        const int N = 18;
        double lx = X(-1.9), top = h - 0.5;
        foreach (var (px, pz) in (ReadOnlySpan<(int, int)>)[(-1, -1), (1, -1), (-1, 1), (1, 1)]) StationKit.SteelPost(b, lx + px * 1.0, pz * 0.95, 0, top, 0.09);
        if (hero)
        {
            b.Blk(lx, 0.1, 0, 2.0, top - 0.1, 0.03, 0, HeroKit.GlassLight, Glass);
            b.Blk(lx, 0.1, 0, 0.03, top - 0.1, 1.9, 0, HeroKit.GlassLight, Glass);
        }
        else b.Blk(lx, 0.1, 0, 2.0, top - 0.1, 1.9, 0, HeroKit.GlassLight, Glass);
        b.Blk(lx, 0.0, 0, 2.2, 0.1, 2.1, 0, StationKit.Concrete, Plain);
        b.Blk(lx + 0.45, 0.6, 0, 0.9, 2.3, 1.3, 0, StationKit.SteelLight, Metal);
        for (var i = 0; i < N; i++) b.Blk(X(-0.2 + i * run + run / 2), 0, 1.2, run, (i + 1) * rise, 1.2, 0, StationKit.Concrete, Plain, 0.03);
        var lc = X(-0.2 + N * run + 0.8);
        b.Blk(lc, 0, 0, 1.6, N * rise, 3.4, 0, StationKit.ConcreteDark, Plain);
        for (var i = 0; i < N; i++) b.Blk(X(-0.2 + N * run - i * run - run / 2), N * rise, -1.2, run, (i + 1) * rise, 1.2, 0, StationKit.Concrete, Plain, 0.03);
        var pt = N * rise * 2;
        b.Blk(X(-1.7), pt - 0.2, 0, 3.2, 0.2, 3.4, 0, StationKit.ConcreteDark, Plain);
        foreach (var (px, pz) in (ReadOnlySpan<(double, double)>)[(-3.1, -1.6), (-3.1, 1.6), (-0.4, -1.6), (-0.4, 1.6)])
            StationKit.SteelPost(b, X(px) + 0.2, pz, pt, h - 0.25, 0.08);
        StationKit.CanopyDeck(b, X(-3.3), X(-0.2), -1.7, 1.7, h - 0.25, h - 0.25, 0.12, 1.0, 0.8, StationKit.SteelGrey, StationKit.SteelGrey, 1.5);
        if (!hero) return;
        for (var i = 0; i < N; i += 2)
            foreach (var (z0, sign) in (ReadOnlySpan<(double, int)>)[(0.6, 1), (1.8, 1), (-0.6, -1), (-1.8, -1)])
            {
                var xa = sign > 0 ? X(-0.2 + i * run + run / 2) : X(-0.2 + N * run - i * run - run / 2);
                var ya = sign > 0 ? (i + 1) * rise : N * rise + (i + 1) * rise;
                b.Blk(xa, ya, z0, 0.05, 0.95, 0.05, 0, StationKit.SteelGrey, Metal);
                b.Blk(xa, ya + 0.92, z0, run * 2, 0.04, 0.05, 0, StationKit.SteelLight, Metal);
            }
        StationKit.LampPost(b, lc + 0.3, 1.5, 3.0, 0.0, 0, N * rise);
        StationKit.LampPost(b, X(2.8), 1.5, 3.0, 0.0, 0, 0);
        StationKit.SignBoard(b, X(3.1), -1.6, 0, 1.2, 0.6);
        StationKit.Bench(b, X(0.2), -1.6, 1.6);
    }

    // the lift head beside a tunnel mouth
    private static void LiftHead(HeroBuilder b, HeroInput p)
    {
        double h = p.H, hz = p.Wid / 2;
        var hero = b.Hero;
        var lx = -1.0;
        // a paved apron, or the lift head stands in the middle of a lawn; it reaches into the ground, so a slope shows no gap
        b.Blk(0.2, -0.4, 0, 6.4, 0.46, 5.2, 0, StationKit.Concrete, Plain);
        foreach (var (px, pz) in (ReadOnlySpan<(int, int)>)[(-1, -1), (1, -1), (-1, 1), (1, 1)]) StationKit.SteelPost(b, lx + px * 0.95, pz * 0.95, 0, h - 0.3, 0.08);
        b.Blk(lx, 0.0, 0, 2.1, 0.12, 2.1, 0, StationKit.Concrete, Plain);
        b.Blk(lx, 0.12, 0, 1.9, h - 0.45, 1.9, 0, HeroKit.GlassLight, Glass);
        b.Blk(lx, h - 0.3, 0, 2.3, 0.3, 2.3, 0, StationKit.SteelGrey, Metal);
        if (hero) b.Blk(lx + 0.4, 0.2, 0, 0.9, 2.2, 1.2, 0, StationKit.SteelLight, Metal);
        StationKit.CanopyDeck(b, 0.5, 1.95, -hz + 0.1, hz - 0.1, 2.9, 2.5, 0.1, 0.6, 0.8, StationKit.SteelGrey, StationKit.SteelGrey, 1.0);
        StationKit.SteelPost(b, 1.8, -hz + 0.2, 0, 2.7, 0.07);
        StationKit.SteelPost(b, 1.8, hz - 0.2, 0, 2.7, 0.07);
        foreach (var z in (ReadOnlySpan<double>)[-hz + 0.25, hz - 0.25])
        {
            b.Blk(1.2, 0.0, z, 1.5, 0.1, 0.08, 0, StationKit.SteelGrey, Metal);
            b.Blk(1.2, 0.95, z, 1.5, 0.05, 0.06, 0, StationKit.SteelLight, Metal);
        }
        if (!hero) return;
        foreach (var z in (ReadOnlySpan<double>)[-hz + 0.25, hz - 0.25])
            for (var x = 0.55; x < 1.9; x += 0.3) b.Blk(x, 0.1, z, 0.03, 0.85, 0.03, 0, StationKit.SteelLight, Metal);
        StationKit.LampPost(b, 1.9, hz - 0.2, h - 0.01, 0.0, 0);
        StationKit.SignBoard(b, 1.9, -hz + 0.2, 0, 1.0, 0.5);
    }
}
