using System.Text.Json;

namespace Gde.Baker.Models;

/// <summary>A row of the heritage table: the real outline in the model's frame, its rectangle cover and the height.</summary>
internal sealed record HeritageRow(
    string Id, string Kind, double Len, double Wid, double Area, double? HeightBag, string Start,
    List<V2> Poly, double[][] Rects, JsonElement Spec, V2? Tower)
{
    public static HeritageRow Read(JsonElement e) => new(
        e.Str("id")!, e.Str("kind")!, e.Num("len")!.Value, e.Num("wid")!.Value, e.Num("area") ?? double.NaN, e.Num("hBag"),
        e.Str("start") ?? "", e.Get("poly").Points(), e.Get("rects").EnumerateArray().Select(r => r.Numbers()).ToArray(), e.Get("spec"),
        e.Get("tower") is { ValueKind: JsonValueKind.Array } t ? new V2(t[0].GetDouble(), t[1].GetDouble()) : null);
}

/// <summary>A side of a rectangle; the order is that of a rectBox.</summary>
internal enum Side
{
    N,
    S,
    W,
    E,
}

/// <summary>The options of a volume (opts of heroerfgoed_lib.js volume).</summary>
internal sealed record VolumeOptions
{
    public int? Color { get; init; }
    public int? Stone { get; init; }
    public double? T { get; init; }
    public double Plinth { get; init; } = 0.9;
    public bool Detail { get; init; } = true;

    /// <summary>Every face a closed wall with courses (the barn).</summary>
    public bool AllPlain { get; init; }
}

/// <summary>A cap, walls and details of a tower (the spec of heroerfgoed_lib.js tower).</summary>
internal sealed record TowerSpec
{
    public string Cap { get; init; } = "spire";
    public double? CapH { get; init; }
    public int Wall { get; init; } = HeritageLib.BrickRed;
    public int Stone { get; init; } = HeroKit.Stone;
    public int Stages { get; init; } = 3;
    public Opening Kind { get; init; } = Opening.Pointed;
    public bool Clock { get; init; }
    public string Corner { get; init; } = "none";
    public double? BelfryH { get; init; }
    public bool RidgeAlongZ { get; init; } = true;
    public string SpireColor { get; init; } = "slate";
    public bool Pinnacles { get; init; }
    public bool Quoin { get; init; }
    public V2? Lean { get; init; }

    /// <summary>{ ...this, ...t }: what the object of a building's spec sets wins.</summary>
    public TowerSpec With(JsonElement t) => this with
    {
        Cap = t.Str("cap") ?? Cap,
        CapH = t.Num("capH") ?? CapH,
        Wall = t.Int("wall") ?? Wall,
        Stone = t.Int("stone") ?? Stone,
        Stages = t.Int("stages") ?? Stages,
        Kind = t.Kind("kind") ?? Kind,
        Clock = t.Flag("clock") ?? Clock,
        Corner = t.Str("corner") ?? Corner,
        BelfryH = t.Num("belfryH") ?? BelfryH,
        RidgeAlongZ = t.Flag("ridgeAlongZ") ?? RidgeAlongZ,
        SpireColor = t.Str("spireColor") ?? SpireColor,
        Pinnacles = t.Flag("pinnacles") ?? Pinnacles,
        Quoin = t.Flag("quoin") ?? Quoin,
        Lean = t.Get("lean") is { ValueKind: JsonValueKind.Array } l ? new V2(l[0].GetDouble(), l[1].GetDouble()) : Lean,
    };
}

/// <summary>The shared parts of the heritage buildings (heroerfgoed_lib.js). A rectangle is [x0, x1, z0, z1].</summary>
internal static class HeritageLib
{
    public const int Reed = 0x8a7a4a, BrickRed = 0xa4503a, BrickBrown = 0x8c4a38, BrickYellow = 0xc9ab72, BrickPale = 0xc2a58a, Tuff = 0xb8ad94,
        White = 0xe4ddcf, Plaster = 0xdcd2bc, Tile = 0x9a4430, TileDark = 0x7e3626, Lead = 0x7c8387, Copper = 0x7fae98, Wood = 0x6b4a32,
        WoodDark = 0x4b3424;

    private const int PlainG = HeroBuilder.Plain, BrickG = HeroBuilder.Brick, MetalG = HeroBuilder.Metal, TileG = HeroBuilder.Tile;

    public static readonly Side[] Sides = [Side.N, Side.S, Side.W, Side.E];

    public static (int Colour, int Group) RoofOf(string? k) => k switch
    {
        "tileDark" => (TileDark, TileG),
        "slate" => (HeroKit.Slate, PlainG),
        "lead" => (Lead, PlainG),
        "reed" => (Reed, TileG),
        "copper" => (Copper, MetalG),
        _ => (Tile, TileG),
    };

    public static double Width(double[] r) => r[1] - r[0];

    public static double Depth(double[] r) => r[3] - r[2];

    public static double MinSide(double[] r) => Math.Min(r[1] - r[0], r[3] - r[2]);

    public static double MaxSide(double[] r) => Math.Max(r[1] - r[0], r[3] - r[2]);

    private static double Area(double[] r) => (r[1] - r[0]) * (r[3] - r[2]);

    private static IEnumerable<double[]> Scaled(HeritageRow row, HeroInput p)
    {
        double sx = p.Len / row.Len, sz = p.Wid / row.Wid;
        return row.Rects.Select(r => new[] { r[0] * sx, r[1] * sx, r[2] * sz, r[3] * sz });
    }

    public static List<double[]> UsableRects(HeritageRow row, HeroInput p, double minSide = 0.9) =>
        Scaled(row, p).Where(r => MinSide(r) >= minSide && Area(r) >= 2.5).OrderByDescending(Area).ToList();

    public static List<double[]> ThinRects(HeritageRow row, HeroInput p, double minSide = 0.9) =>
        Scaled(row, p).Where(r => (MinSide(r) < minSide || Area(r) < 2.5) && MinSide(r) >= 0.2 && MaxSide(r) <= 6.5 && Area(r) >= 0.12).ToList();

    public static void Posts(HeroBuilder b, List<double[]> thin, double h, int color, int stone)
    {
        foreach (var r in thin)
        {
            double w = Width(r), d = Depth(r), hh = Math.Max(1.2, h);
            b.Blk((r[0] + r[1]) / 2, 0, (r[2] + r[3]) / 2, w, hh * 0.86, d, 0, color, BrickG, 0.05);
            b.Blk((r[0] + r[1]) / 2, hh * 0.86, (r[2] + r[3]) / 2, w + 0.1, 0.18, d + 0.1, 0, stone, PlainG, 0.03);
        }
    }

    public static double CoveredFraction(List<double[]> rects, int i, Side side)
    {
        var r = rects[i];
        var horiz = side is Side.N or Side.S;
        var pos = side switch { Side.N => r[2], Side.S => r[3], Side.W => r[0], _ => r[1] };
        double a0 = horiz ? r[0] : r[2], a1 = horiz ? r[1] : r[3], cov = 0;
        for (var j = 0; j < rects.Count; j++)
        {
            if (j == i) continue;
            var q = rects[j];
            var qpos = horiz ? (side == Side.N ? q[3] : q[2]) : (side == Side.W ? q[1] : q[0]);
            if (Math.Abs(qpos - pos) > 0.7) continue;
            double b0 = horiz ? q[0] : q[2], b1 = horiz ? q[1] : q[3];
            cov += Math.Max(0, Math.Min(a1, b1) - Math.Max(a0, b0));
        }
        return Math.Min(1, cov / (a1 - a0));
    }

    /// <summary>A volume on a rectangle with window walls; faces another volume covers are left out. Returns the faces N, S, W, E.</summary>
    public static (Frame? F, List<V2> Wins)[] Volume(HeroBuilder b, double[] r, double y0, double y1, Wall wall, List<double[]> rects, int i,
        VolumeOptions opts, bool steps = false)
    {
        var faces = new Face[4];
        foreach (var s in Sides)
        {
            var side = s is Side.N or Side.S ? r[1] - r[0] : r[3] - r[2];
            var plain = new Wall { Plain = true, Color = opts.Color ?? wall.Color };
            faces[(int)s] = CoveredFraction(rects, i, s) > 0.95 ? Face.None : opts.AllPlain ? new Wall { Plain = true } : side < 2.6 ? plain : wall;
        }
        var box = new Box3(Math.Min(opts.T ?? 0.5, 0.45 * MinSide(r)), opts.Color ?? wall.Color ?? HeroKit.BrickColour, BrickG, opts.Plinth,
            opts.Stone ?? HeroKit.Stone);
        var result = steps
            ? HeroKit.RectBoxSteps(b, r[0], r[1], r[2], r[3], y0, y1, faces[0], faces[1], faces[2], faces[3], box)
            : HeroKit.RectBox(b, r[0], r[1], r[2], r[3], y0, y1, faces[0], faces[1], faces[2], faces[3], box);
        b.Blk((r[0] + r[1]) / 2, 0, (r[2] + r[3]) / 2, r[1] - r[0], 0.06, r[3] - r[2], 0, WoodDark, PlainG);
        if (b.Hero && opts.Detail)
        {
            for (var k = 0; k < 4; k++)
                if (result[k].F is { } f && faces[k].Spec is not { Plain: true }) Glazing(b, f, result[k].Wins, wall, wall.Depth);
            Quoins(b, r, y0 + opts.Plinth, y1, opts.Stone ?? HeroKit.Stone, rects, i);
        }
        return result;
    }

    // glazing bars in front of the panes of a window wall
    private static void Glazing(HeroBuilder b, Frame f, List<V2> wins, Wall spec, double depth)
    {
        double w = spec.W, h = spec.H, rect = spec.Kind == Opening.Flat ? h : h - (spec.Kind == Opening.Pointed ? w * 0.9 : w / 2);
        var cols = w > 1.25 ? 4 : w > 0.8 ? 3 : 2;
        var rows = (int)Math.Max(3, Jm.Round(rect / 0.4));
        foreach (var (a, yc) in wins)
        {
            var y0 = yc - h / 2;
            for (var c = 1; c < cols; c++)
            {
                var x = a - w / 2 + w * c / cols;
                b.Fbox(f, x - 0.014, x + 0.014, y0 + 0.03, y0 + rect - 0.03, -depth + 0.02, -depth + 0.07, HeroKit.FrameColour, PlainG);
            }
            for (var r = 1; r < rows; r++)
            {
                var y = y0 + rect * r / rows;
                b.Fbox(f, a - w / 2 + 0.03, a + w / 2 - 0.03, y - 0.014, y + 0.014, -depth + 0.02, -depth + 0.07, HeroKit.FrameColour, PlainG);
            }
        }
    }

    // alternating long and short stones up the outer corners of a rectangle
    private static void Quoins(HeroBuilder b, double[] r, double y0, double y1, int color, List<double[]> rects, int i)
    {
        if (MinSide(r) < 3.0) return;
        bool Covered(double cx, double cz)
        {
            for (var j = 0; j < rects.Count; j++)
            {
                var q = rects[j];
                if (j != i && cx > q[0] - 0.3 && cx < q[1] + 0.3 && cz > q[2] - 0.3 && cz < q[3] + 0.3) return true;
            }
            return false;
        }
        ReadOnlySpan<(double X, double Z, int Sx, int Sz)> corners = [(r[0], r[2], 1, 1), (r[1], r[2], -1, 1), (r[1], r[3], -1, -1), (r[0], r[3], 1, -1)];
        foreach (var (x, z, sx, sz) in corners)
        {
            if (Covered(x - sx * 0.35, z - sz * 0.35) || Covered(x - sx * 0.35, z + sz * 0.35) || Covered(x + sx * 0.35, z - sz * 0.35)) continue;
            var y = y0 + 0.2;
            for (var k = 0; y + 0.34 < y1 - 0.2; k++, y += 0.45)
            {
                double la = k % 2 != 0 ? 0.75 : 0.4, lb = k % 2 != 0 ? 0.4 : 0.75;
                b.Blk(x + sx * (la / 2 - 0.02), y, z + sz * 0.1, la, 0.3, 0.24, 0, color, PlainG, 0.06);
                b.Blk(x + sx * 0.1, y + 0.03, z + sz * (lb / 2 - 0.02), 0.24, 0.27, lb, 0, color, PlainG, 0.06);
            }
        }
    }

    /// <summary>A gable roof over a rectangle, the ridge along the long side.</summary>
    public static void RoofOver(HeroBuilder b, double[] r, double eave, double rise, string? roof, double over = 0.4, double ribStep = 0.5)
    {
        var step = ribStep * 0.7;
        if (MinSide(r) < 2.4)
        {
            var lift = ((Jm.Round(r[0] * 10) + 3 * Jm.Round(r[2] * 10)) % 9 + 9) % 9 * 0.011;
            b.Blk((r[0] + r[1]) / 2, eave + lift, (r[2] + r[3]) / 2, r[1] - r[0] + 0.3, 0.22, r[3] - r[2] + 0.3, 0, Lead, PlainG, 0.05);
            return;
        }
        b.Gable(r[0], r[1], r[2], r[3], eave, rise, RoofOf(roof).Colour, alongZ: r[3] - r[2] > r[1] - r[0], over: over, ribStep: step);
    }

    /// <summary>A square tower on rectangle t; the apex is exactly at top.</summary>
    public static void Tower(HeroBuilder b, double[] t, double top, TowerSpec s)
    {
        var mark = b.Marks();
        double cx = (t[0] + t[1]) / 2, cz = (t[2] + t[3]) / 2, hx = (t[1] - t[0]) / 2 - 0.15, hz = (t[3] - t[2]) / 2 - 0.15;
        var big = Math.Max(hx, hz);
        var ch0 = s.CapH ?? (s.Cap switch { "spire" => big * 3.4, "saddle" => big * 1.0, "tent" => big * 1.7, "lantern" => big * 1.9, _ => 1.6 });
        var ch = Math.Min(ch0, top * 0.5);
        var bodyTop = top - ch;
        const double y0 = 0.9;
        b.Blk(cx, 0, cz, hx * 2 + 0.3, y0, hz * 2 + 0.3, 0, s.Stone, PlainG, 0.04);
        var bh = s.BelfryH ?? Math.Min(bodyTop * 0.26, 7);
        var body = new List<double>();
        for (var k = 1; k <= s.Stages; k++) body.Add(y0 + (bodyTop - bh - y0) * k / s.Stages);
        body.Add(bodyTop);
        b.Blk(cx, y0, cz, hx * 2, bodyTop - y0, hz * 2, 0, s.Wall, BrickG, 0.05);
        var frames = HeroKit.ShaftFrames(cx, cz, hx, hz);
        var prev = y0;
        for (var k = 0; k < body.Count; k++)
        {
            var yt = body[k];
            var last = k == body.Count - 1;
            foreach (var f in frames)
            {
                var w = f.Len;
                HeroKit.Courses(b, f, 0.15, w - 0.15, prev + 0.3, yt - 0.4, step: 0.9);
                b.Fbox(f, -0.08, w + 0.08, yt - 0.3, yt + 0.12, 0, 0.32, s.Stone, PlainG, 0.03);
                if (!last)
                {
                    if (k > 0 || s.Stages == 1)
                        HeroKit.WindowPane(b, f, w / 2 - 0.4, prev + (yt - prev) * 0.3, 0.8, Math.Min(2.4, (yt - prev) * 0.46), s.Kind, depth: 0.12, sill: true);
                }
                else
                {
                    var lw = Math.Min(1.4, w * 0.2);
                    foreach (var o in w > 5 ? [-0.27, 0.27] : new[] { 0.0 })
                        HeroKit.Louvre(b, f, w / 2 + o * w, prev + 0.7, lw, Math.Max(1.8, bh - 1.9), depth: 0.2,
                            kind: s.Kind == Opening.Flat ? Opening.Flat : Opening.Pointed);
                    if (s.Clock)
                        HeroKit.Disc(b, f, w / 2, prev - 1.6 > y0 ? prev - 1.6 : prev + 0.4, Math.Min(0.9, w * 0.17), 0, 0.14, HeroKit.White, PlainG, b.Sides(20));
                }
            }
            prev = yt;
        }
        if (s.Quoin && b.Hero)
            Quoins(b, [cx - hx - 0.15, cx + hx + 0.15, cz - hz - 0.15, cz + hz + 0.15], y0 + 0.3, bodyTop - 0.4, s.Stone, [], -1);
        ReadOnlySpan<int> signs = [-1, 1];
        if (s.Corner == "turret")
        {
            foreach (var sx in signs)
                foreach (var sz in signs)
                {
                    double px = cx + sx * (hx + 0.05), pz = cz + sz * (hz + 0.05), r = Math.Min(0.5, hx * 0.1);
                    b.Frus(px, bodyTop - 3.2, pz, r, r, 3.2, b.Sides(10), s.Stone, PlainG, 0, 0.04);
                    b.Frus(px, bodyTop, pz, r * 1.2, 0, r * 4, b.Sides(10), HeroKit.Slate, PlainG);
                }
        }
        else if (s.Corner == "buttress")
        {
            foreach (var sx in signs)
                foreach (var sz in signs)
                {
                    var h2 = bodyTop * 0.72;
                    b.Blk(cx + sx * (hx + 0.35), 0, cz + sz * (hz + 0.35), 0.9, h2, 0.9, 0, s.Wall, BrickG, 0.05);
                    b.Blk(cx + sx * (hx + 0.35), h2, cz + sz * (hz + 0.35), 1.1, 0.3, 1.1, 0, s.Stone, PlainG, 0.03);
                }
        }
        var yTop = bodyTop;
        var (rc, rg) = RoofOf(s.SpireColor);
        if (s.Cap == "spire")
        {
            b.Blk(cx, yTop, cz, hx * 2 + 0.4, 0.35, hz * 2 + 0.4, 0, s.Stone, PlainG, 0.03);
            b.Pyr(cx, yTop + 0.35, cz, (hx + 0.1) * Math.Sqrt(2), (hz + 0.1) * Math.Sqrt(2), ch - 0.35 - 0.9, 4, rc, rg, Jm.Pi / 4, 0.04);
            b.Frus(cx, top - 1.0, cz, 0.16, 0.0, 1.0, 6, HeroKit.Gold, MetalG);
            if (s.Pinnacles)
                foreach (var sx in signs)
                    foreach (var sz in signs)
                        HeroKit.Pinnacle(b, cx + sx * (hx - 0.1), cz + sz * (hz - 0.1), yTop + 0.35, Math.Min(3.2, ch * 0.25), 0.28);
            if (b.Hero) HeroKit.Crockets(b, cx + hx * 0.9, yTop + 0.4, cz, cx, top - 1.2, cz, 7, 0.28, s.Stone);
        }
        else if (s.Cap == "tent")
        {
            b.Blk(cx, yTop, cz, hx * 2 + 0.5, 0.3, hz * 2 + 0.5, 0, s.Stone, PlainG, 0.03);
            b.Pyr(cx, yTop + 0.3, cz, (hx + 0.35) * Math.Sqrt(2), (hz + 0.35) * Math.Sqrt(2), ch - 0.3 - 0.9, 4, rc, rg, Jm.Pi / 4, 0.04);
            b.Frus(cx, top - 1.0, cz, 0.14, 0, 1.0, 6, HeroKit.Gold, MetalG);
        }
        else if (s.Cap == "saddle")
        {
            b.Blk(cx, yTop, cz, hx * 2 + 0.4, 0.3, hz * 2 + 0.4, 0, s.Stone, PlainG, 0.03);
            b.Gable(cx - hx - 0.2, cx + hx + 0.2, cz - hz - 0.2, cz + hz + 0.2, yTop + 0.3, ch - 0.3 - 0.8, rc, alongZ: s.RidgeAlongZ, over: 0.15, ribStep: 0.45);
            b.Frus(cx, top - 0.9, cz, 0.13, 0, 0.9, 6, HeroKit.Gold, MetalG);
        }
        else if (s.Cap == "lantern")
        {
            b.Blk(cx, yTop, cz, hx * 2 + 0.4, 0.3, hz * 2 + 0.4, 0, s.Stone, PlainG, 0.03);
            b.Frus(cx, yTop + 0.3, cz, hx * 0.8, hx * 0.8, ch * 0.28, b.Sides(12), s.Stone, PlainG, 0, 0.03);
            b.Frus(cx, yTop + 0.3 + ch * 0.28, cz, hx * 0.9, 0.5, ch * 0.5, b.Sides(12), rc, rg, 0, 0.04);
            b.Frus(cx, top - 0.9, cz, 0.13, 0, 0.9, 6, HeroKit.Gold, MetalG);
        }
        else
        {
            b.Blk(cx, yTop, cz, hx * 2 + 0.5, 0.5, hz * 2 + 0.5, 0, s.Stone, PlainG, 0.03);
            b.Frus(cx, yTop + 0.5, cz, 0.06, 0.06, top - yTop - 0.5, 6, HeroKit.Steel, MetalG);
        }
        if (s.Lean is { } lean) b.MoveSince(mark, v => new(v.X + lean.X * v.Y / top, v.Y, v.Z + lean.Y * v.Y / top));
    }

    /// <summary>The colour of a wall seen from far: the bare silhouette has no joints, windows or shade under the eaves, which take a
    /// third of the light, or the church stands out as a pink block among the houses.</summary>
    public static int FarWall(int wall) => ((wall >> 16 & 255) * 7 / 10 << 16) | ((wall >> 8 & 255) * 7 / 10 << 8) | (wall & 255) * 7 / 10;

    /// <summary>A far silhouette from the rectangles: blocks, roofs and the tallest thing as a spike.</summary>
    public static void FarRects(HeroBuilder b, IEnumerable<double[]> rects, double eave, double rise, (double X, double Z, double W)? towerAt, double top, int wall = HeroKit.BrickColour)
    {
        var first = true;
        foreach (var r in rects.Take(6))
        {
            var h = first ? eave : eave * 0.8;
            b.Blk((r[0] + r[1]) / 2, 0, (r[2] + r[3]) / 2, r[1] - r[0], h, r[3] - r[2], 0, FarWall(wall), BrickG);
            b.Gable(r[0], r[1], r[2], r[3], h, first ? rise : rise * 0.8, HeroKit.Slate, alongZ: r[3] - r[2] > r[1] - r[0], over: 0.1, ribs: false);
            first = false;
        }
        if (towerAt is not var (x, z, w)) return;
        b.Blk(x, 0, z, w, top * 0.72, w, 0, FarWall(wall), BrickG);
        b.Frus(x, top * 0.72, z, w * 0.72, 0, top * 0.28, 4, HeroKit.Slate, PlainG, Jm.Pi / 4);
    }

    // the z-extent of the outline at x
    private static double WidthAt(List<V2> poly, double x)
    {
        double lo = double.PositiveInfinity, hi = double.NegativeInfinity;
        for (var i = 0; i < poly.Count; i++)
        {
            V2 a = poly[i], b = poly[(i + 1) % poly.Count];
            if ((a.X - x) * (b.X - x) > 0 || a.X == b.X) continue;
            var z = a.Y + (x - a.X) / (b.X - a.X) * (b.Y - a.Y);
            if (z < lo) lo = z;
            if (z > hi) hi = z;
        }
        return hi > lo ? hi - lo : 0;
    }

    /// <summary>Which end of the long axis carries the tower: the wider end; -1 or +1.</summary>
    public static int WideEnd(HeritageRow row)
    {
        var l = row.Len;
        double a = WidthAt(row.Poly, -l / 2 + l * 0.06), b = WidthAt(row.Poly, l / 2 - l * 0.06);
        return b > a + 0.4 ? 1 : -1;
    }

    public static double Clamp(double v, double a, double b) => Math.Max(a, Math.Min(b, v));

    /// <summary>pick of the library: one of a list by a hash of the id, the same for every player.</summary>
    public static T Pick<T>(string id, T[] list, int salt = 0)
    {
        uint h = 7;
        foreach (var c in id) h = unchecked(h * 31 + c);
        return list[(int)((h + salt * 7919L) % list.Length)];
    }
}
