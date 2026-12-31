using System.Text.Json;
using System.Text.Json.Nodes;
using static Gde.Baker.Models.HeritageLib;

namespace Gde.Baker.Models;

/// <summary>Churches and synagogues (heroerfgoed_churches.js).</summary>
internal static class HeritageChurches
{
    private const int PlainG = HeroBuilder.Plain, BrickG = HeroBuilder.Brick, MetalG = HeroBuilder.Metal;

    private sealed record Style(Opening Kind, double W, double H, double SillH, double Pitch, bool Buttress, bool Frieze);

    private static Style StyleOf(string? name) => name switch
    {
        "romaans" => new(Opening.Round, 0.9, 2.0, 2.8, 4.6, false, true),
        "gotisch" => new(Opening.Pointed, 1.4, 4.2, 1.9, 3.6, true, false),
        "plat" => new(Opening.Flat, 1.3, 2.6, 1.6, 3.6, false, false),
        _ => new(Opening.Round, 1.5, 4.0, 1.6, 4.2, false, false),
    };

    public static void Register(ModelRegistry models, string key, HeritageRow row)
    {
        var spec = row.Spec.ValueKind == JsonValueKind.Object ? row.Spec : Auto(row);
        models.Hero(key, (b, p) => Build(row, spec, b, p), (b, p) => Far(row, spec, b, p));
    }

    // a church without a hand-made spec: the style from the year, colours and the tower from the outline
    private static JsonElement Auto(HeritageRow row)
    {
        var y = double.TryParse(row.Start, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var v) && v != 0 ? v : 1700;
        var small = Math.Min(row.Len, row.Wid) < 12;
        var style = y < 1300 ? "romaans" : y < 1700 ? "gotisch" : "zaal";
        var wall = style == "romaans"
            ? Pick(row.Id, [BrickPale, BrickYellow, BrickBrown])
            : Pick(row.Id, [BrickRed, BrickBrown, BrickYellow, 0xb5603f]);
        var cap = y < 1450 || row.Len < 28 ? "saddle" : Pick(row.Id, ["spire", "saddle", "spire"], 1);
        var spec = new JsonObject
        {
            ["style"] = style,
            ["wall"] = wall,
            ["roof"] = y < 1800 ? Pick(row.Id, ["tile", "tile", "slate"], 2) : "slate",
            ["tower"] = row.Len < 22
                ? JsonValue.Create("ridge")
                : new JsonObject
                {
                    ["cap"] = cap,
                    ["stages"] = row.Len > 32 ? 3 : 2,
                    ["kind"] = style == "gotisch" ? "pointed" : "round",
                    ["corner"] = row.Len > 40 && style == "gotisch" ? "buttress" : "none",
                },
            ["buttress"] = style == "gotisch" && !small,
        };
        if (style == "romaans") spec["stone"] = Tuff;
        if (small)
        {
            spec["eave"] = 5.5;
            spec["rise"] = 4.2;
        }
        return JsonSerializer.SerializeToElement(spec);
    }

    // a buttress on a wall frame at a: a prism with a sloping top, shoulder and cap
    private static void Buttress(HeroBuilder b, Frame f, double a, double h, double w, double d, int color)
    {
        var f2 = Frame.Of(new(f.O.X + f.U.X * a, 0, f.O.Z + f.U.Z * a), f.N, new(0, 1, 0));
        b.Ext([new(0, 0), new(d, 0), new(d, h * 0.55), new(d * 0.45, h * 0.8), new(0, h * 0.86)], f2, -w / 2, w / 2, color, BrickG, 0.05);
        b.Ext([new(0, h * 0.84), new(d * 0.5, h * 0.78), new(d * 0.5, h * 0.9), new(0, h * 0.96)], f2, -w / 2 - 0.05, w / 2 + 0.05, HeroKit.Stone, PlainG, 0.03);
    }

    private static void Build(HeritageRow row, JsonElement spec, HeroBuilder b, HeroInput p)
    {
        var h = p.H;
        var st = StyleOf(spec.Str("style"));
        var rs = UsableRects(row, p);
        if (rs.Count == 0) return;
        var main = rs[0];
        var alongX = Width(main) >= Depth(main);
        var mW = alongX ? Depth(main) : Width(main);
        var eave = Math.Min(spec.Num("eave") ?? Clamp(mW * 0.55, 4.6, 11.5), h * 0.62);
        var rise = Math.Min(Math.Min(spec.Num("rise") ?? mW * 0.62, h * 0.42), (h - eave) * 0.9);
        var wallC = spec.Int("wall") ?? BrickRed;
        var stone = spec.Int("stone") ?? HeroKit.Stone;
        var wall = new Wall
        {
            Floors = 1,
            W = spec.Num("winW") ?? st.W,
            H = Math.Min(spec.Num("winH") ?? st.H, eave - 2.4),
            Kind = spec.Kind("winKind") ?? st.Kind,
            Pitch = spec.Num("pitch") ?? st.Pitch,
            SillH = spec.Num("sillH") ?? st.SillH,
            Margin = 0.9,
            Color = wallC,
            Stone = stone,
            Depth = 0.32,
        };
        // 1. the tower: where the data puts it; on its own rectangle of the outline when one lies there, else built into the nave
        double[]? tRect = null;
        var ti = -1;
        var t = spec.Get("tower");
        var ridge = t.ValueKind == JsonValueKind.String && t.GetString() == "ridge";
        var tp = row.Tower;
        double px = tp is { } a0 ? a0.X * (p.Len / row.Len) : 0, pz = tp is { } a1 ? a1.Y * (p.Wid / row.Wid) : 0;
        var end = t.Num("end") is { } e0 && e0 != 0 ? e0 : (double?)null;
        if (t.ValueKind != JsonValueKind.False && !ridge)
        {
            if (t.Int("rect") is { } rect && rect >= 0)
            {
                ti = rect;
                tRect = ti < rs.Count ? rs[ti] : null;
            }
            else if (tp is not null && end is null)
            {
                for (var i = 1; i < rs.Count; i++)
                {
                    var r = rs[i];
                    if (px >= r[0] - 1 && px <= r[1] + 1 && pz >= r[2] - 1 && pz <= r[3] + 1 && MaxSide(r) <= 14 && MinSide(r) >= 3)
                    {
                        ti = i;
                        tRect = r;
                        break;
                    }
                }
            }
            else if (tp is null)
            {
                (double D, int I)? best = null;
                for (var i = 1; i < rs.Count; i++)
                {
                    var r = rs[i];
                    double a = Width(r), c0 = Depth(r);
                    if (Math.Max(a, c0) > 14 || Math.Min(a, c0) < 3 || Math.Max(a, c0) / Math.Min(a, c0) > 2) continue;
                    var d = Math.Abs((r[alongX ? 0 : 2] + r[alongX ? 1 : 3]) / 2 - (main[alongX ? 0 : 2] + main[alongX ? 1 : 3]) / 2);
                    if (best is null || d > best.Value.D) best = (d, i);
                }
                if (best is { } found)
                {
                    ti = found.I;
                    tRect = rs[ti];
                }
            }
            if (tRect is null)
            {
                var given = t.Num("w") is { } tww && tww != 0 ? tww : mW * 0.55;
                double tw = Clamp(given, 4.2, 9), tl = Math.Min(tw, mW);
                var at = end ?? (tp is not null && Math.Abs(px) > p.Len * 0.12 ? Math.Sign(px) : WideEnd(row));
                double lo = alongX ? main[0] : main[2], hi = alongX ? main[1] : main[3];
                var onData = tp is not null && end is null;
                var c = onData ? (alongX ? px : pz) : (at > 0 ? hi - tl / 2 : lo + tl / 2);
                c = Clamp(c, lo + tl / 2, hi - tl / 2);
                if (Math.Abs(at > 0 ? hi - c : c - lo) < tl * 0.9) c = at > 0 ? hi - tl / 2 : lo + tl / 2;
                var o = onData ? (alongX ? pz : px) : (alongX ? (main[2] + main[3]) / 2 : (main[0] + main[1]) / 2);
                double olo = alongX ? main[2] : main[0], ohi = alongX ? main[3] : main[1];
                var oc = Clamp(o, olo + tl / 2, ohi - tl / 2);
                tRect = alongX ? [c - tl / 2, c + tl / 2, oc - tl / 2, oc + tl / 2] : [oc - tl / 2, oc + tl / 2, c - tl / 2, c + tl / 2];
            }
        }
        // 2. the nave and the lower volumes
        var mainFaces = Volume(b, main, 0, eave, wall, rs, 0, new VolumeOptions { Color = wallC }, steps: true);
        for (var i = 1; i < rs.Count; i++)
        {
            if (i == ti) continue;
            var r = rs[i];
            var mn = MinSide(r);
            double e = eave * (spec.Num("sideEave") ?? 0.78), rr = Math.Min(rise * 0.9, mn * 0.58);
            Volume(b, r, 0, e, wall with { H = Math.Min(wall.H, e - 2.4), Pitch = wall.Pitch * 0.9 }, rs, i, new VolumeOptions { Color = wallC });
            RoofOver(b, r, e, rr, spec.Str("sideRoof") ?? spec.Str("roof") ?? "tile", over: 0.3, ribStep: 0.5);
            if (!b.Hero) continue;
            foreach (var s in Sides)
            {
                if (CoveredFraction(rs, i, s) > 0.3) continue;
                var horiz = s is Side.N or Side.S;
                double x0 = horiz ? r[0] : s == Side.W ? r[0] : r[1], x1 = horiz ? r[1] : s == Side.W ? r[0] : r[1];
                double z0 = horiz ? (s == Side.N ? r[2] : r[3]) : r[2], z1 = horiz ? (s == Side.N ? r[2] : r[3]) : r[3];
                var f = HeroKit.WallFrame(x0, z0, x1, z1, new((r[0] + r[1]) / 2, (r[2] + r[3]) / 2));
                if (f.Len > 3) HeroKit.Cornice(b, f, 0, f.Len, e, h: 0.45, d: 0.4, colour: stone, dentil: 0.4);
            }
        }
        RoofOver(b, main, eave, rise, spec.Str("roof") ?? "tile", over: 0.35, ribStep: spec.Num("ribStep") ?? 0.4);
        // 3. decoration of the nave
        foreach (var key in Sides)
        {
            var (frame, wins) = mainFaces[(int)key];
            if (frame is not { } f) continue;
            var lengthwise = (key is Side.N or Side.S) == alongX;
            if (b.Hero) HeroKit.Cornice(b, f, 0, f.Len, eave, h: 0.55, d: 0.45, colour: stone, dentil: 0.36);
            if (b.Hero && st.Buttress && spec.Flag("buttress") != false && wins.Count > 1 && lengthwise)
            {
                for (var i = 0; i < wins.Count - 1; i++) Buttress(b, f, (wins[i].X + wins[i + 1].X) / 2, eave * 0.95, 0.55, 0.9, wallC);
                Buttress(b, f, 0.45, eave * 0.95, 0.55, 0.9, wallC);
                Buttress(b, f, f.Len - 0.45, eave * 0.95, 0.55, 0.9, wallC);
            }
            if (b.Hero && spec.Flag("lisenen") == true && wins.Count > 1 && lengthwise)
            {
                var colour = spec.Int("lisenenColor") ?? stone;
                for (var i = 0; i < wins.Count - 1; i++) HeroKit.Pilaster(b, f, (wins[i].X + wins[i + 1].X) / 2, 0.7, 0.9, eave - 0.2, 0.22, colour);
                HeroKit.Pilaster(b, f, 0.5, 0.7, 0.9, eave - 0.2, 0.22, colour);
                HeroKit.Pilaster(b, f, f.Len - 0.5, 0.7, 0.9, eave - 0.2, 0.22, colour);
            }
            if (b.Hero && (spec.Flag("frieze") ?? st.Frieze) && f.Len > 5)
                for (var a = 0.8; a < f.Len - 0.8; a += 0.7) b.Fbox(f, a, a + 0.4, eave - 0.95, eave - 0.45, 0, 0.1, spec.Int("stone") ?? Tuff, PlainG, 0.06);
            if (b.Hero && f.Len > 6 && key == (alongX ? Side.S : Side.W))
            {
                var a = f.Len * (spec.Num("doorAt") ?? 0.62);
                b.Fbox(f, a - 1.25, a + 1.25, 0.12, 3.2, 0, 0.28, stone, PlainG, 0.03);
                b.Fbox(f, a - 0.9, a + 0.9, 0.12, 2.8, 0.05, 0.1, spec.Int("doorColor") ?? HeroKit.Door, PlainG);
            }
        }
        if (b.Hero)
            Posts(b, ThinRects(row, p).Where(q => tRect is null || q[1] < tRect[0] - 1.2 || q[0] > tRect[1] + 1.2 || q[3] < tRect[2] - 1.2 || q[2] > tRect[3] + 1.2).ToList(),
                eave * 0.9, wallC, stone);
        // gable cross and finials at the ends of the ridge
        if (b.Hero && spec.Flag("crosses") != false && eave + rise + 1.1 < h)
        {
            double cxm = (main[0] + main[1]) / 2, czm = (main[2] + main[3]) / 2;
            double ex = alongX ? main[1] : cxm, ez = alongX ? czm : main[3];
            b.Blk(ex, eave + rise - 0.1, ez, 0.14, 1.5, 0.14, 0, HeroKit.Gold, MetalG);
            b.Blk(ex, eave + rise + 0.8, ez, 0.7, 0.14, 0.14, 0, HeroKit.Gold, MetalG);
        }
        // 4. the tower, or a roof turret
        if (ridge)
        {
            var cx = tp is not null ? Clamp(px, main[0] + 1.5, main[1] - 1.5) : (main[0] + main[1]) / 2;
            var cz = tp is not null ? Clamp(pz, main[2] + 1.5, main[3] - 1.5) : (main[2] + main[3]) / 2;
            var ty = Math.Min(eave + rise * 0.85, h - 2.6);
            const double hw = 1.3;
            b.Blk(cx, ty, cz, hw * 2, (h - ty) * 0.45, hw * 2, 0, Wood, PlainG, 0.05);
            b.Pyr(cx, ty + (h - ty) * 0.45, cz, hw * 1.5, hw * 1.5, (h - ty) * 0.55 - 0.9, 4, HeroKit.Slate, PlainG, Jm.Pi / 4);
            b.Frus(cx, h - 1.0, cz, 0.14, 0, 1.0, 6, HeroKit.Gold, MetalG);
        }
        else if (tRect is not null)
        {
            var defaults = new TowerSpec { Cap = "spire", Kind = st.Kind == Opening.Round ? Opening.Round : Opening.Pointed, Wall = wallC, Stone = stone, Stages = 3 };
            Tower(b, tRect, h, defaults.With(t));
        }
    }

    private static void Far(HeritageRow row, JsonElement spec, HeroBuilder b, HeroInput p)
    {
        var rs = UsableRects(row, p);
        if (rs.Count == 0) return;
        var main = rs[0];
        var mW = MinSide(main);
        var eave = spec.Num("eave") ?? Clamp(mW * 0.55, 4.6, 11.5);
        var none = spec.Get("tower").ValueKind == JsonValueKind.False;
        var t = none ? null : rs.Skip(1).FirstOrDefault(r => MaxSide(r) <= 14 && MinSide(r) >= 3);
        (double, double, double) tw;
        if (t is not null) tw = ((t[0] + t[1]) / 2, (t[2] + t[3]) / 2, MinSide(t));
        else if (row.Tower is { } tp) tw = (Clamp(tp.X * (p.Len / row.Len), -p.Len / 2 + 3, p.Len / 2 - 3), tp.Y * (p.Wid / row.Wid), Math.Min(6, mW * 0.5));
        else tw = (WideEnd(row) * (p.Len / 2 - 3), (main[2] + main[3]) / 2, Math.Min(6, mW * 0.5));
        FarRects(b, rs.Where(r => r != t), eave, Math.Min(mW * 0.62, p.H * 0.42), none ? null : tw, p.H, (int)(spec.Num("wall") ?? HeroKit.BrickColour));
    }
}
