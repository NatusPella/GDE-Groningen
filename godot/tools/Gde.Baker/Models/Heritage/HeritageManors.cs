using System.Text.Json;
using System.Text.Json.Nodes;
using static Gde.Baker.Models.HeritageLib;

namespace Gde.Baker.Models;

/// <summary>Manors, castles and country houses (heroerfgoed_manors.js).</summary>
internal static class HeritageManors
{
    private const int PlainG = HeroBuilder.Plain, BrickG = HeroBuilder.Brick, GlassG = HeroBuilder.Glass, MetalG = HeroBuilder.Metal;

    public static void Register(ModelRegistry models, string key, HeritageRow row, JsonElement spec) =>
        models.Hero(key, (b, p) => Build(row, spec, b, p), (b, p) => Far(row, spec, b, p));

    public static JsonElement SpecOf(HeritageRow row) => row.Spec.ValueKind == JsonValueKind.Object ? row.Spec : Auto(row);

    // a house without a hand-made spec: floors from the height, colours and roof from a hash of the id
    private static JsonElement Auto(HeritageRow row)
    {
        var h = row.HeightBag ?? 12;
        var mn = Math.Min(row.Len, row.Wid);
        var spec = new JsonObject
        {
            ["floors"] = Math.Max(1, Math.Min(3, Jm.Round(h * 0.62 / 3.4))),
            ["wall"] = Pick(row.Id, [BrickRed, BrickBrown, BrickYellow, Plaster, BrickPale]),
            ["roof"] = Pick(row.Id, ["tile", "slate", "tile"], 1),
            ["light"] = row.Area > 1100,
            ["roofKind"] = mn > 13 ? "hip" : "gable",
            ["dormers"] = mn > 11 ? 2 : 0,
            ["trim"] = Pick(row.Id, [HeroKit.Stone, White], 3),
            ["stepGables"] = mn <= 13 && row.Len > 20 ? 3 : 0,
        };
        if (Pick<int?>(row.Id, [0x2f4f3a, 0x7a2f26, 0xe8e2d0, null], 2) is { } shutters) spec["shutters"] = shutters;
        return JsonSerializer.SerializeToElement(spec);
    }

    private static double Eave(JsonElement spec, double floors, double h) => Math.Min(spec.Num("eave") ?? floors * 3.5 + 0.9, h * 0.66);

    private static void Build(HeritageRow row, JsonElement spec, HeroBuilder b, HeroInput p)
    {
        var h = p.H;
        var rs = UsableRects(row, p);
        if (rs.Count == 0) return;
        var main = rs[0];
        var floors = spec.Int("floors") ?? 2;
        var eave = Eave(spec, floors, h);
        var mW = MinSide(main);
        var wallC = spec.Int("wall") ?? BrickRed;
        var trim = spec.Int("trim") ?? HeroKit.Stone;
        var win = new Wall
        {
            Floors = floors,
            W = spec.Num("winW") ?? 1.15,
            H = spec.Num("winH") ?? 2.1,
            Kind = spec.Kind("winKind") ?? Opening.Flat,
            Pitch = spec.Num("pitch") ?? 3.1,
            SillH = 0.95,
            Margin = 1.1,
            Color = wallC,
            Stone = trim,
            Depth = 0.3,
        };
        win = win with { H = Math.Min(win.H, (eave - 0.9) / floors - 0.9) };
        var tower = spec.Get("tower");
        var ti = -1;
        double[]? tRect = null;
        if (tower.ValueKind == JsonValueKind.Object)
        {
            if (tower.Int("rect") is { } rect)
            {
                ti = rect;
                tRect = ti >= 0 && ti < rs.Count ? rs[ti] : null;
            }
            else
            {
                var tw = tower.Num("w") ?? Math.Min(6.5, mW * 0.7);
                var end = tower.Num("end") ?? 1;
                var alongX0 = Width(main) >= Depth(main);
                double cx0 = (main[0] + main[1]) / 2, cz0 = (main[2] + main[3]) / 2;
                tRect = alongX0
                    ? [end > 0 ? main[1] - tw : main[0], end > 0 ? main[1] : main[0] + tw, cz0 - tw / 2, cz0 + tw / 2]
                    : [cx0 - tw / 2, cx0 + tw / 2, end > 0 ? main[3] - tw : main[2], end > 0 ? main[3] : main[2] + tw];
            }
        }
        double RidgeRise(double[] r, double e) => Math.Min(h - e, MinSide(r) * (spec.Num("roofPitch") ?? 0.5));
        var mainRise = h - eave;
        var roofKind = spec.Str("roofKind") ?? "hip";
        var shutter = spec.Int("shutters") is { } sh && sh != 0 ? sh : (int?)null;
        var roof = spec.Str("roof") ?? "tile";
        var plinth = spec.Num("plinth") ?? 0.9;
        var detail = spec.Flag("light") != true;
        var mf = Volume(b, main, 0, eave, win, rs, 0, new VolumeOptions { Color = wallC, Stone = trim, Plinth = plinth, Detail = detail }, steps: true);
        for (var i = 1; i < rs.Count; i++)
        {
            var r = rs[i];
            if (i == ti) continue;
            double e2 = Math.Max(3.6, eave * (spec.Num("wingEave") ?? 0.9)), rr = Math.Min(RidgeRise(r, e2), mainRise * 0.9);
            Volume(b, r, 0, e2, win with { Floors = (int)Math.Max(1, Jm.Round(floors * (e2 / eave))) }, rs, i,
                new VolumeOptions { Color = wallC, Stone = trim, Plinth = plinth, Detail = detail });
            var wingRoof = spec.Str("wingRoof");
            if (MinSide(r) >= 2.4 && (wingRoof == "hip" || (wingRoof is null && roofKind == "hip")))
                HeroKit.Hip(b, r[0] - 0.4, r[1] + 0.4, r[2] - 0.4, r[3] + 0.4, e2, rr, RoofOf(roof).Colour, alongZ: Depth(r) > Width(r), group: RoofOf(roof).Group);
            else RoofOver(b, r, e2, rr, roof, over: 0.4, ribStep: 0.45);
        }
        // roof of the main wing: hip or gable, the ridge on the real height
        var (rcol, rgrp) = RoofOf(roof);
        var alongZ = Depth(main) > Width(main);
        double cx = (main[0] + main[1]) / 2, cz = (main[2] + main[3]) / 2;
        if (roofKind == "hip")
        {
            HeroKit.Hip(b, main[0] - 0.5, main[1] + 0.5, main[2] - 0.5, main[3] + 0.5, eave, mainRise, rcol, alongZ: alongZ, group: rgrp);
            if (b.Hero)
            {
                double w = alongZ ? Width(main) : Depth(main), l = alongZ ? Depth(main) : Width(main);
                double hw = w / 2 + 0.5, slope = Jm.Hypot(hw, mainRise);
                var rows = (int)Math.Max(3, Math.Floor(slope / 0.3) - 1);
                for (var k = 1; k <= rows; k++)
                {
                    double t = (double)k / (rows + 1), len = Math.Max(0.6, l + 1 - 2 * hw * t);
                    foreach (var s in (ReadOnlySpan<int>)[-1, 1])
                    {
                        double off = s * hw * (1 - t), y = eave + mainRise * t - 0.02;
                        b.Blk(alongZ ? cx + off : cx, y, alongZ ? cz : cz + off, alongZ ? 0.22 : len, 0.07, alongZ ? len : 0.22, 0, rcol, PlainG, 0.12);
                    }
                }
            }
        }
        else RoofOver(b, main, eave, mainRise, roof, over: 0.5, ribStep: 0.45);
        // cornice, shutters and the door on the main wing
        foreach (var key in Sides)
        {
            var (frame, wins) = mf[(int)key];
            if (frame is not { } f || CoveredFraction(rs, 0, key) > 0.3) continue;
            if (b.Hero) HeroKit.Cornice(b, f, 0, f.Len, eave, h: 0.6, d: 0.55, colour: trim, dentil: 0.34);
            if (b.Hero && shutter is { } colour)
                foreach (var (a, y) in wins)
                {
                    b.Fbox(f, a - win.W / 2 - 0.52, a - win.W / 2 - 0.04, y - win.H / 2 - 0.05, y + win.H / 2 + 0.05, 0, 0.07, colour, PlainG, 0.08);
                    b.Fbox(f, a + win.W / 2 + 0.04, a + win.W / 2 + 0.52, y - win.H / 2 - 0.05, y + win.H / 2 + 0.05, 0, 0.07, colour, PlainG, 0.08);
                }
            if (b.Hero && spec.Flag("door") != false && key == (alongZ ? Side.W : Side.S) && f.Len > 4)
            {
                var a = f.Len / 2;
                b.Fbox(f, a - 1.5, a + 1.5, 0.12, 3.4, 0, 0.3, trim, PlainG, 0.03);
                b.Fbox(f, a - 1.0, a + 1.0, 0.12, 2.9, 0.05, 0.12, HeroKit.Door, PlainG);
                for (var s = 0; s < 4; s++) b.Fbox(f, a - 1.6 - s * 0.2, a + 1.6 + s * 0.2, 0, (4 - s) * 0.16, 0, 0.7 + s * 0.3, HeroKit.Stone, PlainG, 0.03);
            }
            if (spec.Flag("pilasters") == true && b.Hero && f.Len > 8)
                foreach (var a in (ReadOnlySpan<double>)[0.35, f.Len - 0.35]) HeroKit.Pilaster(b, f, a, 0.6, 0.9, eave, 0.18, trim);
        }
        if (b.Hero) Posts(b, ThinRects(row, p), eave * 0.9, wallC, trim);
        // step gables on the short ends of the main wing
        if (spec.Int("stepGables") is { } steps && steps != 0)
            foreach (var key in alongZ ? [Side.N, Side.S] : new[] { Side.W, Side.E })
                if (mf[(int)key].F is { } f)
                    HeroKit.StepGable(b, f, f.Len / 2, Math.Min(f.Len - 0.4, mW), eave, steps, Math.Min(0.9, mainRise / (steps + 1)), wallC, 0.5, trim);
        // corner turrets
        var turrets = spec.Get("turrets");
        if (turrets.ValueKind is JsonValueKind.String or JsonValueKind.Array)
        {
            V2[] corners = [new(main[0], main[2]), new(main[1], main[2]), new(main[1], main[3]), new(main[0], main[3])];
            var r = spec.Num("turretR") ?? 1.3;
            for (var k = 0; k < 4; k++)
            {
                if (turrets.ValueKind == JsonValueKind.Array && !turrets.Numbers().Contains(k)) continue;
                var (px, pz) = corners[k];
                HeroKit.Turret(b, px + (k is 0 or 3 ? 0.35 : -0.35), pz + (k < 2 ? 0.35 : -0.35), eave * 0.35, eave + (spec.Num("turretUp") ?? 0.6), r,
                    wall: wallC, roof: RoofOf(spec.Str("turretRoof") ?? "slate").Colour, group: BrickG, roofH: Math.Min(r * 3.6, h * 0.95 - eave - 1.2));
            }
        }
        // dormers and chimneys
        if (b.Hero && roofKind == "hip" && spec.Int("dormers") is { } n && n != 0 && mainRise >= 4.5)
        {
            double l = alongZ ? Depth(main) : Width(main), w = alongZ ? Width(main) : Depth(main);
            for (var k = 0; k < n; k++)
                foreach (var s in (ReadOnlySpan<int>)[-1, 1])
                {
                    var a = -l / 2 + (k + 0.5) * l / n;
                    const double t = 0.5;
                    double off = s * (w / 2) * (1 - t * 0.9), y = eave + mainRise * t * 0.85;
                    double px = alongZ ? cx + off : cx + a, pz = alongZ ? cz + a : cz + off;
                    b.Blk(px, y - 0.2, pz, alongZ ? 1.0 : 1.5, 1.7, alongZ ? 1.5 : 1.0, 0, trim, PlainG, 0.04);
                    b.Gable(px - (alongZ ? 0.5 : 0.75), px + (alongZ ? 0.5 : 0.75), pz - (alongZ ? 0.75 : 0.5), pz + (alongZ ? 0.75 : 0.5), y + 1.5, 0.7, rcol,
                        alongZ: !alongZ, over: 0.15, ribStep: 0.35);
                }
        }
        var chimneys = spec.Get("chimneys");
        if (chimneys.ValueKind != JsonValueKind.Number || chimneys.GetDouble() != 0)
        {
            var l = alongZ ? Depth(main) : Width(main);
            foreach (var t in chimneys.ValueKind == JsonValueKind.Array ? chimneys.Numbers() : [-0.28, 0.28])
            {
                double px = alongZ ? cx : cx + t * l, pz = alongZ ? cz + t * l : cz;
                var bottom = eave + mainRise * 0.55;
                b.Blk(px, bottom, pz, 0.9, Math.Max(0.5, h - 0.25 - bottom), 0.9, 0, BrickBrown, BrickG, 0.06);
                b.Blk(px, h - 0.25, pz, 1.1, 0.25, 1.1, 0, trim, PlainG);
            }
        }
        // side tower and belvedere
        if (tower.ValueKind == JsonValueKind.Object && tRect is not null)
            Tower(b, tRect, h, new TowerSpec { Stages = 2, Kind = Opening.Flat, Wall = wallC, Stone = trim }.With(tower));
        if (spec.Num("belvedere") is { } bh && bh != 0)
        {
            var bw = Math.Min(mW * 0.28, 5);
            var by = eave + mainRise * 0.62;
            b.Blk(cx, by, cz, bw, h - by - bh, bw, 0, spec.Int("trimWall") ?? trim, PlainG, 0.04);
            b.Pyr(cx, h - bh, cz, bw * 0.62, bw * 0.62, bh - 0.4, 4, rcol, rgrp, Jm.Pi / 4);
            b.Frus(cx, h - 0.5, cz, 0.1, 0, 0.5, 6, HeroKit.Gold, MetalG);
            if (b.Hero)
                foreach (var (ox, oz) in (ReadOnlySpan<(int, int)>)[(1, 0), (-1, 0), (0, 1), (0, -1)])
                    b.Blk(cx + ox * bw * 0.5, by + 0.5, cz + oz * bw * 0.5, ox != 0 ? 0.06 : bw * 0.5, Math.Max(1, h - by - bh - 1), oz != 0 ? 0.06 : bw * 0.5, 0,
                        HeroKit.GlassColour, GlassG);
        }
    }

    private static void Far(HeritageRow row, JsonElement spec, HeroBuilder b, HeroInput p)
    {
        var rs = UsableRects(row, p);
        if (rs.Count == 0) return;
        var eave = Eave(spec, spec.Int("floors") ?? 2, p.H);
        FarRects(b, rs, eave, p.H - eave, null, p.H);
    }
}
