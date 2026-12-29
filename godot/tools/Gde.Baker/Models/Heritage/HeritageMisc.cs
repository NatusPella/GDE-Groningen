using System.Text.Json;
using static Gde.Baker.Models.HeritageLib;

namespace Gde.Baker.Models;

/// <summary>Gates, the water tower, the Gothic house and the steam pumping station (heroerfgoed_misc.js).</summary>
internal static class HeritageMisc
{
    private const int PlainG = HeroBuilder.Plain, BrickG = HeroBuilder.Brick, GlassG = HeroBuilder.Glass, MetalG = HeroBuilder.Metal,
        TileG = HeroBuilder.Tile, LitG = HeroBuilder.Lit;

    // the two buildings the builder of the manors makes
    private static string? BorgSpec(string id) => id switch
    {
        "gotischhuis" => $$"""{"floors":4,"wall":{{BrickRed}},"roof":"tile","roofKind":"gable","stepGables":5,"trim":{{HeroKit.Stone}},"chimneys":[0.2],"winKind":"pointed","winH":2.6,"winW":1.0,"pitch":2.6,"plinth":0.6}""",
        "stoomgemaal" => $$"""{"floors":1,"wall":{{BrickYellow}},"roof":"slate","roofKind":"gable","winKind":"round","winH":3.0,"winW":1.3,"pitch":3.4,"trim":{{HeroKit.Stone}},"chimneys":0,"stepGables":0}""",
        _ => null,
    };

    public static void Register(ModelRegistry models, string key, HeritageRow row)
    {
        if (BorgSpec(row.Id) is { } json)
        {
            using var spec = JsonDocument.Parse(json);
            HeritageManors.Register(models, key, row, spec.RootElement.Clone());
        }
        else if (row.Id is "friesepoort" or "munsterseepoort") models.Hero(key, Gate, FarGate);
        else if (row.Id == "watertoren") models.Hero(key, WaterTower, FarWaterTower);
    }

    private static void Gate(HeroBuilder b, HeroInput p)
    {
        double h = p.H, l = p.Len, w = p.Wid;
        double pw = Math.Min(3.0, l * 0.34), ph = Math.Min(3.4, h * 0.6);
        const int wallC = BrickRed;
        var eave = h * 0.72;
        Frame fn = HeroKit.WallFrame(-l / 2, -w / 2, l / 2, -w / 2), fs = HeroKit.WallFrame(-l / 2, w / 2, l / 2, w / 2);
        double a0 = l / 2 - pw / 2, a1 = l / 2 + pw / 2;
        b.Fbox(fn, 0, a0, 0, eave, -w, 0, wallC, BrickG, 0.06);
        b.Fbox(fn, a1, l, 0, eave, -w, 0, wallC, BrickG, 0.06);
        b.Fbox(fn, a0, a1, ph, eave, -w, 0, wallC, BrickG, 0.06);
        if (b.Hero)
        {
            foreach (var f in (ReadOnlySpan<Frame>)[fn, fs])
            {
                double q0 = ReferenceEquals(f, fn) ? a0 : l - a1, q1 = ReferenceEquals(f, fn) ? a1 : l - a0;
                HeroKit.Courses(b, f, 0.1, q0 - 0.1, 0.5, eave - 0.3, step: 0.5);
                HeroKit.Courses(b, f, q1 + 0.1, l - 0.1, 0.5, eave - 0.3, step: 0.5);
                b.Fbox(f, q0 - 0.25, q0, 0, ph, 0, 0.18, HeroKit.Stone, PlainG, 0.03);
                b.Fbox(f, q1, q1 + 0.25, 0, ph, 0, 0.18, HeroKit.Stone, PlainG, 0.03);
                b.Fbox(f, q0 - 0.25, q1 + 0.25, ph, ph + 0.35, 0, 0.2, HeroKit.Stone, PlainG, 0.03);
                HeroKit.Cornice(b, f, 0, l, eave, h: 0.5, d: 0.4, colour: HeroKit.Stone, dentil: 0.36);
                foreach (var a in (ReadOnlySpan<double>)[l * 0.12, l * 0.88 - 0.7])
                {
                    b.Fbox(f, a - 0.1, a + 0.8, eave * 0.5 - 0.12, eave * 0.5, 0, 0.16, HeroKit.Stone, PlainG, 0.04);
                    b.Fbox(f, a, a + 0.7, eave * 0.5, eave * 0.5 + 1.3, 0, 0.05, HeroKit.GlassColour, GlassG);
                }
            }
        }
        b.Blk(0, ph - 0.2, 0, pw, 0.2, w, 0, WoodDark, PlainG);
        b.Gable(-l / 2, l / 2, -w / 2, w / 2, eave, h - eave, Tile, over: 0.45, ribStep: 0.35);
    }

    private static void FarGate(HeroBuilder b, HeroInput p)
    {
        b.Blk(0, 0, 0, p.Len, p.H * 0.72, p.Wid, 0, BrickRed, BrickG);
        b.Gable(-p.Len / 2, p.Len / 2, -p.Wid / 2, p.Wid / 2, p.H * 0.72, p.H * 0.28, Tile, over: 0.1, ribs: false);
    }

    // one side of an n-gon of radius r round the axis
    private static Frame Facet(int k, int n, double r)
    {
        double a0 = (double)k / n * Jm.Pi * 2, a1 = (double)(k + 1) / n * Jm.Pi * 2;
        return HeroKit.WallFrame(Jm.Cos(a0) * r, Jm.Sin(a0) * r, Jm.Cos(a1) * r, Jm.Sin(a1) * r);
    }

    private static void WaterTower(HeroBuilder b, HeroInput p)
    {
        var h = p.H;
        const double cx = 0, cz = 0;
        double radius = Math.Min(p.Len, p.Wid) * 0.5 * 0.97, r0 = radius * 0.72;
        double baseH = Math.Min(7.5, h * 0.2), tankY = h * 0.62, tankH = h * 0.2;
        b.Frus(cx, 0, cz, radius * 1.03, radius * 1.0, 0.8, 16, HeroKit.Stone, PlainG, 0, 0.04);
        b.Frus(cx, 0.7, cz, radius, radius * 0.96, baseH - 0.7, 16, BrickRed, BrickG, 0, 0.05);
        b.Frus(cx, baseH, cz, radius * 1.04, radius * 1.0, 0.35, 16, HeroKit.Stone, PlainG, 0);
        b.Frus(cx, baseH + 0.35, cz, radius * 0.97, radius * 0.95, 0.3, 16, TileDark, TileG, 0);
        if (b.Hero)
        {
            for (var k = 0; k < 16; k++)
            {
                var f = Facet(k, 16, radius * 0.985);
                HeroKit.WindowPane(b, f, f.Len / 2 - 0.55, 1.5, 1.1, Math.Min(3.6, baseH - 2.6), Opening.Round, depth: 0.14);
                HeroKit.Courses(b, f, 0.1, f.Len - 0.1, baseH - 1.0, baseH - 0.1, step: 0.4);
            }
        }
        b.Frus(cx, baseH + 0.65, cz, r0, r0 * 0.86, tankY - baseH - 0.65, 8, BrickRed, BrickG, 0, 0.05);
        if (b.Hero)
        {
            for (var y = baseH + 3; y < tankY - 2.6; y += 4.5)
                for (var k = 0; k < 8; k++)
                {
                    var rr = r0 - (r0 - r0 * 0.86) * ((y - baseH - 0.65) / (tankY - baseH - 0.65));
                    var f = Facet(k, 8, rr);
                    HeroKit.WindowPane(b, f, f.Len / 2 - 0.45, y, 0.9, 2.0, Opening.Round, depth: 0.14);
                    HeroKit.Courses(b, f, 0.1, f.Len - 0.1, y + 2.6, y + 4.3, step: 0.5);
                }
        }
        var rt = r0 * 1.35;
        b.Frus(cx, tankY - 0.4, cz, rt * 1.04, rt * 1.04, 0.4, 16, HeroKit.Stone, PlainG, 0);
        b.Frus(cx, tankY, cz, rt, rt, tankH, b.Sides(16), BrickYellow, BrickG, 0, 0.05);
        b.Frus(cx, tankY + tankH, cz, rt * 1.08, rt * 1.03, 0.5, b.Sides(16), HeroKit.Stone, PlainG, 0);
        b.Frus(cx, tankY + tankH + 0.5, cz, rt * 1.03, 0.45, h - tankY - tankH - 0.5 - 0.9, b.Sides(16), Copper, MetalG, 0, 0.04);
        b.Frus(cx, h - 0.9, cz, 0.3, 0, 0.9, 6, HeroKit.Gold, MetalG);
        if (b.Hero)
            for (var k = 0; k < 16; k++)
            {
                var a = k / 16.0 * Jm.Pi * 2;
                b.Blk(cx + Jm.Cos(a) * rt * 1.01, tankY + tankH * 0.35, cz + Jm.Sin(a) * rt * 1.01, 0.7, tankH * 0.38, 0.1, -a, HeroKit.GlassColour,
                    k % 3 == 0 ? LitG : GlassG);
            }
    }

    private static void FarWaterTower(HeroBuilder b, HeroInput p)
    {
        var r0 = Math.Min(p.Len, p.Wid) * 0.34;
        b.Frus(0, 0, 0, r0, r0 * 0.86, p.H * 0.6, 8, BrickRed, BrickG, 0);
        b.Frus(0, p.H * 0.6, 0, r0 * 1.16, r0 * 1.16, p.H * 0.2, 8, BrickYellow, BrickG, 0);
        b.Frus(0, p.H * 0.8, 0, r0 * 1.2, 0, p.H * 0.2, 8, Copper, MetalG, 0);
    }
}
