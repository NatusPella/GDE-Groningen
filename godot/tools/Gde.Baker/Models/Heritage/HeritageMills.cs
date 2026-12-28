using System.Text.Json;
using System.Text.Json.Nodes;
using static Gde.Baker.Models.HeritageLib;

namespace Gde.Baker.Models;

/// <summary>Windmills (heroerfgoed_mills.js).</summary>
internal static class HeritageMills
{
    private const int PlainG = HeroBuilder.Plain, BrickG = HeroBuilder.Brick, MetalG = HeroBuilder.Metal;

    public static void Register(ModelRegistry models, string key, HeritageRow row)
    {
        var spec = SpecOf(row);
        models.Hero(key, (b, p) => Build(row, spec, b, p), (b, p) => Far(row, spec, b, p));
    }

    // a mill without a hand-made spec: a small one is a ground sailer, a tall one a stage mill
    private static JsonElement SpecOf(HeritageRow row)
    {
        if (row.Spec.ValueKind == JsonValueKind.Object) return row.Spec;
        var spec = (row.HeightBag ?? 15) < 17 || row.Area < 70
            ? new JsonObject { ["type"] = "grond", ["wall"] = Pick(row.Id, [BrickRed, 0x4b3b30, BrickPale]), ["taper"] = 0.58, ["sailR"] = 0.46 }
            : new JsonObject { ["type"] = "stelling", ["wall"] = Pick(row.Id, [BrickRed, BrickPale, 0x4b3b30]), ["stageAt"] = 0.42 };
        return JsonSerializer.SerializeToElement(spec);
    }

    // one side of an octagon of radius r round the axis
    private static Frame Facet(int k, double r)
    {
        double a0 = k / 8.0 * Jm.Pi * 2, a1 = (k + 1) / 8.0 * Jm.Pi * 2;
        return HeroKit.WallFrame(Jm.Cos(a0) * r, Jm.Sin(a0) * r, Jm.Cos(a1) * r, Jm.Sin(a1) * r);
    }

    private static void Build(HeritageRow row, JsonElement spec, HeroBuilder b, HeroInput p)
    {
        var h = p.H;
        var rs = UsableRects(row, p, 0.9);
        if (rs.Count == 0) return;
        const double cx = 0, cz = 0;
        var stelling = spec.Str("type") == "stelling";
        var rOut = Math.Min(p.Len, p.Wid) * 0.5 * (spec.Num("rout") ?? 1.03);
        var r0 = stelling ? rOut * 0.62 : rOut;
        var sail = h * (spec.Num("sailR") ?? 0.43);
        var axisY = h - sail;
        var stageY = stelling ? axisY * (spec.Num("stageAt") ?? 0.46) : 0;
        var bodyTop = axisY - (spec.Num("capH") ?? Math.Max(1.4, r0 * 0.5));
        var r1 = r0 * (spec.Num("taper") ?? 0.62);
        var wallC = spec.Int("wall") ?? BrickRed;
        double RadiusAt(double y)
        {
            var foot = Math.Max(0.6, stelling ? Math.Max(3.2, stageY) : 0.6);
            return r0 - (r0 - r1) * ((y - foot) / Math.Max(1, bodyTop - foot));
        }
        var baseH = stelling ? Math.Max(3.2, stageY) : 0;
        bool Near(double[] r) => Jm.Hypot(Math.Max(Math.Abs(r[0]), Math.Abs(r[1])), Math.Max(Math.Abs(r[2]), Math.Abs(r[3]))) <= rOut * 1.08;
        var bases = stelling ? rs.Where(r => MinSide(r) >= 0.9).ToList() : rs.Where(r => !Near(r) && MinSide(r) >= 2.2).ToList();
        var shed = spec.Int("shedWall") ?? spec.Int("wall") ?? BrickBrown;
        for (var i = 0; i < bases.Count; i++)
        {
            var r = bases[i];
            var high = stelling ? baseH : Math.Min(spec.Num("shedH") ?? 3.6, 3.6);
            var mn = MinSide(r);
            Volume(b, r, 0, high, new Wall { Floors = 1, W = 0.9, H = 1.4, Pitch = 3.2, SillH = 0.9, Margin = 0.6, Color = shed, Depth = 0.25, T = 0.4 }, bases, i,
                new VolumeOptions { T = 0.4, Plinth = 0.4, Color = shed });
            var centre = stelling && ((r[0] <= 0.5 && r[1] >= -0.5 && r[2] <= 0.5 && r[3] >= -0.5) || Width(r) * Depth(r) > Jm.Pi * rOut * rOut * 0.35);
            if (centre) b.Blk((r[0] + r[1]) / 2, high, (r[2] + r[3]) / 2, r[1] - r[0] + 0.3, 0.3, r[3] - r[2] + 0.3, 0, WoodDark, PlainG);
            else RoofOver(b, r, high, Math.Min(2.4, mn * 0.5), spec.Str("shedRoof") ?? "tile", over: 0.25, ribStep: 0.4);
        }
        if (b.Hero) Posts(b, ThinRects(row, p), 3.0, shed, spec.Int("stone") ?? HeroKit.Stone);
        // the body
        var group = spec.Int("group") ?? BrickG;
        if (stelling) b.Frus(cx, baseH + 0.3, cz, r0, r1, bodyTop - baseH - 0.3, 8, wallC, group, 0, 0.05);
        else
        {
            b.Frus(cx, 0, cz, r0 * 1.06, r0 * 1.02, 0.7, 8, spec.Int("stone") ?? HeroKit.Stone, PlainG, 0, 0.04);
            b.Frus(cx, 0.6, cz, r0, r1, bodyTop - 0.6, 8, wallC, group, 0, 0.05);
        }
        // the stage: a railing ring round the body on the platform
        if (stageY > 0 && b.Hero)
        {
            var rr = Math.Min(rOut * 0.97, r0 + 1.9);
            for (var k = 0; k < 8; k++)
            {
                var f = Facet(k, rr);
                HeroKit.Balustrade(b, f, 0.1, f.Len - 0.1, baseH + 0.3, h: 1.0, d: 0, depth: 0.1, colour: WoodDark, step: 0.28);
            }
        }
        // windows on the faces of the body
        if (b.Hero)
        {
            double[] rowsY = stageY > 0 ? [baseH + 2.0, (baseH + bodyTop) / 2 + 0.6, bodyTop - 3.0] : [bodyTop * 0.3, bodyTop * 0.62];
            var door = spec.Flag("door") != false;
            foreach (var y in rowsY)
            {
                if (y + 1.3 > bodyTop) continue;
                for (var k = 0; k < 8; k += k == 0 && door ? 1 : 2)
                {
                    var f = Facet(k, RadiusAt(y));
                    if (k == 0 && y == rowsY[0] && stageY == 0)
                    {
                        b.Fbox(f, f.Len / 2 - 0.7, f.Len / 2 + 0.7, 0, 2.3, 0, 0.12, HeroKit.Door, PlainG);
                        continue;
                    }
                    HeroKit.WindowPane(b, f, f.Len / 2 - 0.35, y, 0.7, 1.2, Opening.Flat, depth: 0.12);
                }
            }
        }
        // the cap, the neck and the tail
        var capR = r1 * 1.12;
        var cap = spec.Int("cap") ?? Reed;
        b.Frus(cx, bodyTop, cz, r1 * 1.08, capR, 0.3, 8, WoodDark, PlainG, 0);
        b.Frus(cx, bodyTop + 0.3, cz, capR, capR * 0.7, axisY - bodyTop + 0.2, b.Sides(12), cap, PlainG, 0, 0.05);
        b.Frus(cx, axisY + 0.5, cz, capR * 0.7, 0, Math.Min(1.6, capR), b.Sides(12), cap, PlainG, 0, 0.05);
        b.Blk(cx, axisY - 0.3, cz + capR + 0.4, 0.7, 0.7, 1.2, 0, WoodDark, PlainG);
        b.Blk(cx, axisY - 0.15, cz - capR - h * 0.28 / 2 + 0.1, 0.22, 0.22, h * 0.28, 0, Wood, PlainG);
        if (b.Hero)
        {
            for (var k = 0; k < 9; k++) b.Blk(cx, axisY - 0.4, cz - capR - 0.6 - k * (h * 0.24 / 9), 0.7, 0.05, 0.06, 0, Wood, PlainG);
            b.Frus(cx, axisY - 0.5, cz - capR - h * 0.28 + 0.2, 0.55, 0.55, 0.06, 10, Wood, PlainG, 0, 0.05);
        }
        // the sails: four stocks in a cross, each with a lattice of rungs
        var sz = cz + capR + 1.45;
        for (var q = 0; q < 4; q++)
        {
            var a = q * Jm.Pi / 2;
            double ux = Jm.Sin(a), uy = Jm.Cos(a);
            if (q % 2 == 0) b.Blk(cx, uy > 0 ? axisY : axisY - sail, sz, 0.28, sail, 0.2, 0, WoodDark, PlainG, 0.05);
            else b.Blk(ux > 0 ? cx : cx - sail, axisY - 0.14, sz, sail, 0.28, 0.2, 0, WoodDark, PlainG, 0.05);
            var rungs = b.Hero ? 20 : 4;
            for (var k = 0; k < rungs; k++)
            {
                var t = 0.18 + 0.8 * k / rungs;
                double px = cx + ux * sail * t, py = axisY + uy * sail * t;
                if (q % 2 == 0) b.Blk(px + 0.9, py - 0.04, sz + 0.1, 1.5, 0.08, 0.07, 0, Wood, PlainG, 0.1);
                else b.Blk(px - 0.04, py + 0.9, sz + 0.1, 0.08, 1.5, 0.07, 0, Wood, PlainG, 0.1);
            }
        }
        b.Frus(cx, axisY - 0.0, sz + 0.05, 0.3, 0.3, 0.4, b.Sides(10), HeroKit.Steel, MetalG, 0, 0);
    }

    private static void Far(HeritageRow row, JsonElement spec, HeroBuilder b, HeroInput p)
    {
        var rs = UsableRects(row, p, 0.9);
        double[] main = rs.Count > 0 ? rs[0] : [-3, 3, -3, 3];
        double cx = (main[0] + main[1]) / 2, cz = (main[2] + main[3]) / 2, r0 = MinSide(main) * 0.5;
        b.Frus(cx, 0, cz, r0, r0 * 0.6, p.H * 0.5, 8, spec.Int("wall") ?? BrickRed, BrickG, 0);
        b.Frus(cx, p.H * 0.5, cz, r0 * 0.7, 0, p.H * 0.08, 8, Reed, PlainG);
        b.Blk(cx, p.H * 0.57 - p.H * 0.43 / 2, cz + r0 * 0.7 + 1.4, 0.3, p.H * 0.43, 0.2, 0, WoodDark, PlainG);
    }
}
