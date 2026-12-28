using System.Text.Json;
using static Gde.Baker.Models.HeritageLib;

namespace Gde.Baker.Models;

/// <summary>Monumental farms: barn and house on the rectangles of the real outline (heroerfgoed_farms.js).</summary>
internal static class HeritageFarms
{
    private const int PlainG = HeroBuilder.Plain, BrickG = HeroBuilder.Brick;

    public static void Register(ModelRegistry models, string key, HeritageRow row) =>
        models.Hero(key, (b, p) => Build(row, row.Spec, b, p), (b, p) => Far(row, row.Spec, b, p));

    private static void Build(HeritageRow row, JsonElement spec, HeroBuilder b, HeroInput p)
    {
        var h = p.H;
        var rs = UsableRects(row, p, 0.9);
        if (rs.Count == 0) return;
        var barn = rs[0];
        var barnAlongX = Width(barn) >= Depth(barn);
        int wallB = spec.Int("barnWall") ?? BrickBrown, wallH = spec.Int("wall") ?? BrickRed;
        var eaveB = spec.Num("barnEave") ?? Clamp(h * 0.34, 3.2, 4.6);
        var riseB = h - eaveB;
        // the barn: low walls with air slits and big doors in the gables, one steep roof
        Volume(b, barn, 0, eaveB, new Wall { Plain = true, Color = wallB }, rs, 0, new VolumeOptions { Plinth = 0.6, Color = wallB, AllPlain = true });
        RoofOver(b, barn, eaveB, riseB, spec.Str("barnRoof") ?? "reed", over: 0.55, ribStep: 0.38);
        if (b.Hero)
        {
            foreach (var key in Sides)
            {
                if (CoveredFraction(rs, 0, key) > 0.3) continue;
                var horiz = key is Side.N or Side.S;
                double x0 = horiz ? barn[0] : key == Side.W ? barn[0] : barn[1], x1 = horiz ? barn[1] : x0;
                double z0 = horiz ? (key == Side.N ? barn[2] : barn[3]) : barn[2], z1 = horiz ? z0 : barn[3];
                var f = HeroKit.WallFrame(x0, z0, x1, z1, new((barn[0] + barn[1]) / 2, (barn[2] + barn[3]) / 2));
                var gableEnd = barnAlongX ? !horiz : horiz;
                if (gableEnd)
                {
                    var a = f.Len / 2;
                    b.Fbox(f, a - 2.0, a + 2.0, 0.1, eaveB - 0.3, 0, 0.14, spec.Int("stone") ?? White, PlainG, 0.03);
                    b.Fbox(f, a - 1.75, a - 0.05, 0.12, eaveB - 0.45, 0.05, 0.2, WoodDark, PlainG, 0.08);
                    b.Fbox(f, a + 0.05, a + 1.75, 0.12, eaveB - 0.45, 0.05, 0.2, WoodDark, PlainG, 0.08);
                    HeroKit.WindowPane(b, f, a - 0.45, eaveB + 1.3, 0.9, 1.1, Opening.Flat, depth: 0.1, sill: true, glassGroup: PlainG);
                    HeroKit.Courses(b, f, 0.2, f.Len - 0.2, 0.7, eaveB - 0.2, step: 0.7);
                    var half = Math.Min(f.Len / 2, riseB * 1.0 + 0.5);
                    b.Ext([new(a - half * 0.78, eaveB), new(a + half * 0.78, eaveB), new(a, h - 0.9)], f, -0.45, 0.02, wallB, BrickG, 0.06);
                }
                else
                {
                    for (var a = 1.5; a < f.Len - 1; a += 2.3) b.Fbox(f, a, a + 0.14, 1.4, 2.4, 0, 0.06, WoodDark, PlainG, 0.1);
                    HeroKit.Cornice(b, f, 0, f.Len, eaveB, h: 0.4, d: 0.3, colour: spec.Int("stone") ?? HeroKit.Stone, dentil: 0.5);
                }
            }
        }
        // the house: windows with shutters, a gable roof, a chimney
        var stone = spec.Int("stone") ?? White;
        for (var i = 1; i < rs.Count; i++)
        {
            var r = rs[i];
            var mn = MinSide(r);
            var hh = spec.Num("houseEave") ?? 3.4;
            var f = Volume(b, r, 0, hh,
                new Wall { Floors = 1, W = 1.05, H = 1.6, Pitch = 2.9, SillH = 0.85, Margin = 0.9, Color = wallH, Stone = stone, Depth = 0.28, T = 0.45 }, rs, i,
                new VolumeOptions { T = 0.45, Plinth = 0.6, Color = wallH, Stone = stone });
            var rr = Math.Min(h * 0.5 - hh * 0.4, mn * 0.5);
            RoofOver(b, r, hh, Math.Max(1.6, rr), spec.Str("houseRoof") ?? "tile", over: 0.4, ribStep: 0.4);
            if (b.Hero)
                foreach (var k in Sides)
                {
                    var (frame, wins) = f[(int)k];
                    if (frame is not { } face || CoveredFraction(rs, i, k) > 0.3) continue;
                    HeroKit.Cornice(b, face, 0, face.Len, hh, h: 0.45, d: 0.35, colour: stone, dentil: 0.38);
                    if (spec.Int("shutters") is { } shutters && shutters != 0)
                        foreach (var (a, y) in wins)
                        {
                            b.Fbox(face, a - 0.52 - 0.45, a - 0.52 - 0.02, y - 0.85, y + 0.85, 0, 0.06, shutters, PlainG, 0.08);
                            b.Fbox(face, a + 0.52 + 0.02, a + 0.52 + 0.45, y - 0.85, y + 0.85, 0, 0.06, shutters, PlainG, 0.08);
                        }
                }
            double cx = (r[0] + r[1]) / 2, cz = (r[2] + r[3]) / 2;
            b.Blk(cx, hh + 0.6, cz, 0.8, Math.Max(1.2, Math.Min(h - 0.2, hh + Math.Max(1.6, rr) + 1.4) - hh - 0.6), 0.8, 0, BrickBrown, BrickG, 0.06);
        }
        if (b.Hero) Posts(b, ThinRects(row, p), 3.0, wallB, spec.Int("stone") ?? HeroKit.Stone);
    }

    private static void Far(HeritageRow row, JsonElement spec, HeroBuilder b, HeroInput p)
    {
        var rs = UsableRects(row, p, 0.9);
        if (rs.Count == 0) return;
        var eaveB = spec.Num("barnEave") ?? Clamp(p.H * 0.34, 3.2, 4.6);
        for (var i = 0; i < Math.Min(5, rs.Count); i++)
        {
            var r = rs[i];
            double e = i == 0 ? eaveB : 3.4, rise = i == 0 ? p.H - eaveB : Math.Min(p.H * 0.5 - 1.4, 3);
            b.Blk((r[0] + r[1]) / 2, 0, (r[2] + r[3]) / 2, r[1] - r[0], e, r[3] - r[2], 0, i == 0 ? BrickBrown : BrickRed, BrickG);
            b.Gable(r[0], r[1], r[2], r[3], e, rise, i == 0 ? Reed : Tile, alongZ: Depth(r) > Width(r), over: 0.1, ribs: false);
        }
    }
}
