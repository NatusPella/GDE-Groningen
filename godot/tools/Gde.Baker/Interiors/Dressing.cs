namespace Gde.Baker.Interiors;

/// <summary>A piece of furniture of a layout: w across its front, d deep, facing one of four ways.</summary>
internal sealed record Piece(string Type, double U, double V, double W, double D, double H, int Face, bool Solid, bool Tagged)
{
    public Box Rect => LayoutGeometry.RectOf(U, V, Face, W, D);
}

/// <summary>What the dressing reads of a layout: the hall, the door (0 without one), walls, furniture and rooms with their use.</summary>
internal sealed record DressInput(Box Hall, double DoorWidth, IReadOnlyList<Box> Walls, IReadOnlyList<Piece> Items, IReadOnlyList<(Box Area, string Role)> Rooms);

/// <summary>Era 0..5, Detail laag/middel/hoog, Windows of the facade (only on the ground floor).</summary>
internal sealed record DressContext(string Kind, string? Sub, uint Seed, int Era = 0, string Detail = "middel", IReadOnlyList<HallWindow>? Windows = null, int? Max = null);

/// <summary>A small thing: a box in the frame of the hall. Group 0 solid, 1 lamp, 2 glass.</summary>
internal readonly record struct Trinket(double U0, double U1, double V0, double V1, double Y0, double Y1, int Color, int Group, string Tag);

/// <summary>The set dressing of an interior (game/js/interiordressing.js). The order of the draws is part of the output.</summary>
internal static class Dressing
{
    private const int Solid = 0, Lamp = 1, Glass = 2;
    private const int White = 0xf2efe8, Leaf = 0x4f8f4a, Steel = 0x9aa0a6, Dark = 0x2c2f33, GlassColor = 0xbfe0f0;

    private static readonly int[] Ceramic = [0xf2efe8, 0xd8e2ea, 0xe8d6b8, 0xc85a3a, 0x3a5a8a];
    private static readonly int[] Cloth = [0x8a2a2a, 0x4a6a3a, 0xcbb894, 0x2a3a66, 0xc8943c, 0x9a5a4a, 0x3a6a6a, 0xd8b8c8];
    private static readonly int[] Flower = [0xd84a4a, 0xf0c040, 0xf2efe8, 0xb84ad8, 0xf08a3a];
    private static readonly int[] Bottle = [0x3a7a4a, 0x7a4a2a, 0xd8c890, 0x2a4a6a];
    private static readonly double[] EraFill = [1.15, 1.1, 1.0, 0.95, 0.9, 0.85];

    private delegate void Put(double a0, double a1, double c0, double c1, double y0, double y1, int color, int group, string tag);

    private sealed record Rules(DressContext Ctx, double P, Mulberry32 Random)
    {
        public double Next() => Random.Next();
        public int Pick(int[] list) => list[(int)Math.Floor(Next() * list.Length)];
    }

    private static double Or(double v, double fallback) => v != 0 && !double.IsNaN(v) ? v : fallback;

    public static List<Trinket> Dress(DressInput layout, DressContext ctx)
    {
        var (share, most) = ctx.Detail switch { "laag" => (0.3, 40), "hoog" => (1.0, 260), _ => (0.65, 130) };
        var p = Math.Min(1, share * (ctx.Era >= 0 && ctx.Era < EraFill.Length ? EraFill[ctx.Era] : 1));
        var rules = new Rules(ctx, p, new Mulberry32(ctx.Seed ^ 0x5bd1e995));
        var result = new List<Trinket>();
        var max = Math.Min(most, ctx.Max ?? int.MaxValue);
        foreach (var it in layout.Items)
        {
            if (!it.Solid && it.Type != "rug") continue;
            if (Rule(it.Type) is not { } rule) continue;
            rule(Placer(it, result, max), it, rules);
            if (result.Count >= max) break;
        }
        Room(layout, rules, result, max);
        return result;
    }

    // item-local (a across the front, c toward the front, y up) to a box in the hall frame
    private static Put Placer(Piece it, List<Trinket> result, int max)
    {
        var f = it.Face & 3;
        (double, double) Map(double a, double c) => f switch
        {
            LayoutGeometry.FaceDoor => (it.U + a, it.V - c),
            LayoutGeometry.FaceEast => (it.U + c, it.V + a),
            LayoutGeometry.FaceBack => (it.U - a, it.V + c),
            _ => (it.U - c, it.V - a),
        };
        return (a0, a1, c0, c1, y0, y1, color, group, tag) =>
        {
            if (result.Count >= max) return;
            var (u0, v0) = Map(a0, c0);
            var (u1, v1) = Map(a1, c1);
            result.Add(new Trinket(Math.Min(u0, u1), Math.Max(u0, u1), Math.Min(v0, v1), Math.Max(v0, v1), y0, y1, color, group, tag));
        };
    }

    private static Action<Put, Piece, Rules>? Rule(string type) => type switch
    {
        "table" => Table,
        "shelf" => Shelf,
        "gondola" => Gondola,
        "rack" => Rack,
        "pew" => Pew,
        "altar" => Altar,
        "desk" => Desk,
        "sofa" => Sofa,
        "bed" => Bed,
        "kitchen" => Kitchen,
        "counter" => Counter,
        "bar" => Bar,
        "cabinet" => Cabinet,
        "tv" => Tv,
        "wardrobe" => Wardrobe,
        "bench" => Bench,
        "workbench" => Workbench,
        _ => null,
    };

    private static void Table(Put b, Piece it, Rules r)
    {
        double h = Or(it.H, 0.75), a = it.W / 2 - 0.12, c = it.D / 2 - 0.12;
        if (r.Ctx.Kind is "woning" or "horeca" || r.Ctx.Sub == "personeel")
        {
            var n = it.W >= 1.1 ? 4 : 2;
            var color = r.Pick(Ceramic);
            for (var k = 0; k < n && r.Next() < r.P + 0.2; k++)
            {
                var pa = n == 4 ? (k % 2 != 0 ? a : -a) * 0.6 : 0;
                var pc = k < 2 ? -c : c;
                b(pa - 0.11, pa + 0.11, pc - 0.11, pc + 0.11, h, h + 0.015, color, Solid, "bord");
                if (r.Next() < r.P) b(pa + 0.13, pa + 0.18, pc - 0.03, pc + 0.02, h, h + 0.12, GlassColor, Glass, "glas");
            }
        }
        if (r.Next() < r.P)
        {
            b(-0.05, 0.05, -0.05, 0.05, h, h + 0.18, r.Pick(Ceramic), Solid, "vaas");
            b(-0.08, 0.08, -0.08, 0.08, h + 0.18, h + 0.3, r.Pick(Flower), Solid, "bloemen");
        }
        else if (r.Next() < r.P + 0.2)
        {
            b(-0.3, -0.02, -0.1, 0.12, h, h + 0.012, White, Solid, "papier");
            b(0.12, 0.2, -0.04, 0.04, h, h + 0.1, r.Pick(Ceramic), Solid, "mok");
        }
        if (r.Ctx.Kind == "horeca" && r.Next() < r.P) b(-0.02, 0.02, 0.08, 0.12, h, h + 0.1, 0xf4efe2, Lamp, "kaars");
    }

    private static void Shelf(Put b, Piece it, Rules r)
    {
        if (r.Ctx.Kind != "winkel") return;
        double a = it.W / 2, c = it.D / 2, h = Or(it.H, 1.6);
        var levels = (int)Math.Max(2, Math.Min(5, Js.Round(h / 0.4)));
        for (var i = 0; i < levels; i++)
            if (r.Next() < r.P * 0.8)
            {
                var y = 0.15 + i * ((h - 0.2) / levels);
                var x = -a + 0.15 + r.Next() * Math.Max(0, it.W - 0.4);
                b(x, x + 0.1, c, c + 0.01, y - 0.02, y + 0.04, r.Pick([0xf0c040, 0xd84a4a, White]), Solid, "prijskaartje");
            }
        if (h < 2.2 && r.Next() < r.P * 0.5) b(-0.2, 0.2, -0.15, 0.15, h, h + 0.15, 0xc8a070, Solid, "mand");
    }

    private static void Gondola(Put b, Piece it, Rules r)
    {
        var h = Or(it.H, 1.4) * 0.6;
        foreach (var s in (ReadOnlySpan<int>)[-1, 1])
            if (r.Next() < r.P) b(-0.06, 0.06, s * (it.D / 2), s * (it.D / 2 + 0.01), h - 0.12, h - 0.04, r.Pick([0xf0c040, 0xd84a4a]), Solid, "prijskaartje");
    }

    private static void Rack(Put b, Piece it, Rules r)
    {
        var h = Or(it.H, 2);
        for (var k = 0; k < 3; k++)
        {
            if (!(r.Next() < r.P * 0.6)) continue;
            var x = -it.W / 2 + 0.3 + k * 0.5;
            if (x + 0.2 < it.W / 2) b(x - 0.2, x + 0.2, -0.15, 0.15, h - 0.06, h + 0.18, 0xa88a5a, Solid, "doos");
        }
    }

    private static void Pew(Put b, Piece it, Rules r)
    {
        var a = it.W / 2;
        for (var k = 0; k < 3; k++)
            if (r.Next() < r.P * 0.6)
            {
                var x = -a + 0.4 + r.Next() * Math.Max(0, it.W - 0.8);
                b(x - 0.07, x + 0.07, -0.05, 0.05, 0.46, 0.5, r.Pick([0x2a3a66, 0x8a2a2a, Dark]), Solid, "boekje");
            }
    }

    private static void Altar(Put b, Piece it, Rules r)
    {
        foreach (var s in (ReadOnlySpan<int>)[-1, 1])
        {
            b(s * 0.5 - 0.03, s * 0.5 + 0.03, -0.03, 0.03, 1.06, 1.3, 0xf4efe2, Solid, "kaars");
            b(s * 0.5 - 0.02, s * 0.5 + 0.02, -0.02, 0.02, 1.3, 1.36, 0xffd36a, Lamp, "kaars");
        }
        if (!(r.Next() < r.P + 0.2)) return;
        b(-0.75, -0.6, -0.07, 0.07, 1.06, 1.3, 0xc9a04a, Solid, "vaas");
        b(-0.8, -0.55, -0.12, 0.12, 1.3, 1.48, r.Pick(Flower), Solid, "bloemen");
    }

    private static void Desk(Put b, Piece it, Rules r)
    {
        double h = Or(it.H, 0.75), a = it.W / 2;
        if (r.Next() < r.P + 0.2) b(a - 0.45, a - 0.15, -0.05, 0.16, h, h + 0.012, White, Solid, "papier");
        if (r.Next() < r.P) b(-a + 0.12, -a + 0.2, 0.05, 0.13, h, h + 0.1, r.Pick(Ceramic), Solid, "mok");
        if (!(r.Next() < r.P)) return;
        b(-a + 0.25, -a + 0.28, -0.15, -0.12, h, h + 0.35, Dark, Solid, "bureaulamp");
        b(-a + 0.2, -a + 0.34, -0.17, -0.05, h + 0.32, h + 0.4, 0xffe6b0, Lamp, "bureaulamp");
    }

    private static void Sofa(Put b, Piece it, Rules r)
    {
        double a = it.W / 2, c = it.D / 2;
        foreach (var s in (ReadOnlySpan<int>)[-1, 1])
            if (r.Next() < r.P + 0.3) b(s * (a - 0.42), s * (a - 0.15), -c + 0.2, -c + 0.34, 0.4, 0.72, r.Pick(Cloth), Solid, "kussen");
        if (r.Next() < r.P * 0.7) b(-0.2, 0.5, -c + 0.22, c - 0.05, 0.4, 0.43, r.Pick(Cloth), Solid, "plaid");
    }

    private static void Bed(Put b, Piece it, Rules r)
    {
        double a = it.W / 2, c = it.D / 2;
        if (r.Next() < r.P + 0.3) b(-a + 0.05, a - 0.05, c - 0.55, c - 0.1, 0.5, 0.56, r.Pick(Cloth), Solid, "deken");
        if (it.W > 1.2 && r.Next() < r.P) b(0.05, a - 0.1, -c + 0.12, -c + 0.4, 0.5, 0.63, White, Solid, "kussen");
    }

    private static void Kitchen(Put b, Piece it, Rules r)
    {
        var h = Or(it.H, 0.9);
        var x = r.Next();
        if (x < r.P * 0.45)
        {
            b(-0.25, -0.05, -0.1, 0.1, h, h + 0.12, Steel, Solid, "pan");
            b(0.08, 0.26, -0.08, 0.1, h, h + 0.08, Dark, Solid, "pan");
        }
        else if (x < r.P * 0.8)
        {
            b(-0.1, 0.06, -0.12, 0.04, h, h + 0.2, r.Pick([White, Steel, 0xc85a3a]), Solid, "waterkoker");
            b(0.1, 0.38, -0.1, 0.08, h, h + 0.02, 0xc8a070, Solid, "snijplank");
        }
        else if (x < r.P)
        {
            b(-0.13, 0.13, -0.13, 0.1, h, h + 0.05, r.Pick(Ceramic), Solid, "fruitschaal");
            b(-0.08, 0.08, -0.08, 0.05, h + 0.05, h + 0.1, 0xe8a030, Solid, "fruit");
        }
    }

    private static void Counter(Put b, Piece it, Rules r)
    {
        double h = Or(it.H, 1), a = it.W / 2;
        if (r.Ctx.Kind is "winkel" or "horeca" or "bibliotheek" or "garage")
        {
            b(a - 0.55, a - 0.2, -0.15, 0.15, h, h + 0.1, Dark, Solid, "kassa");
            b(a - 0.5, a - 0.25, -0.1, -0.08, h + 0.1, h + 0.3, 0x7ab8f0, Lamp, "kassa");
        }
        for (var k = 0; k < 3; k++)
            if (r.Next() < r.P * 0.6)
            {
                var x = -a + 0.25 + k * 0.35;
                var top = h + 0.06 + r.Next() * 0.18;
                b(x - 0.08, x + 0.08, -0.12, 0.08, h, top, r.Pick(r.Ctx.Kind == "publiek" ? [White, 0xcbb894] : Cloth), Solid, "waar");
            }
    }

    private static void Bar(Put b, Piece it, Rules r)
    {
        double h = Or(it.H, 1.1), a = it.W / 2;
        var n = (int)Js.Round(it.W / 0.5);
        for (var k = 0; k < n; k++)
            if (r.Next() < r.P * 0.7)
            {
                var x = -a + 0.25 + k * 0.5;
                b(x - 0.03, x + 0.03, 0.15, 0.21, h, h + 0.14, GlassColor, Glass, "glas");
            }
        for (var k = 0; k < 4; k++)
            if (r.Next() < r.P)
            {
                var x = -a + 0.3 + k * 0.12;
                b(x - 0.035, x + 0.035, -0.25, -0.18, h, h + 0.3, r.Pick(Bottle), Solid, "fles");
            }
        if (r.Next() < r.P) b(a - 0.3, a - 0.1, -0.1, 0.1, h, h + 0.1, 0xf4efe2, Lamp, "barlampje");
    }

    private static void Cabinet(Put b, Piece it, Rules r)
    {
        var h = Or(it.H, 0.5);
        if (h > 1.2 || it.Tagged) return;
        if (r.Next() < r.P) b(-0.25, -0.1, -0.03, 0.02, h, h + 0.18, 0x6a4a2e, Solid, "fotolijst");
        if (!(r.Next() < r.P)) return;
        b(0.08, 0.18, -0.05, 0.05, h, h + 0.2, r.Pick(Ceramic), Solid, "vaas");
        b(0.05, 0.21, -0.08, 0.08, h + 0.2, h + 0.32, Leaf, Solid, "plant");
    }

    private static void Tv(Put b, Piece it, Rules r)
    {
        if (r.Next() < r.P) b(-0.35, -0.2, 0.08, 0.13, 0.42, 0.44, Dark, Solid, "afstandsbediening");
    }

    private static void Wardrobe(Put b, Piece it, Rules r)
    {
        if (r.Next() < r.P * 0.6) b(-0.3, 0.2, -0.1, 0.2, Or(it.H, 2.1), Or(it.H, 2.1) + 0.25, 0xa88a5a, Solid, "doos");
    }

    private static void Bench(Put b, Piece it, Rules r)
    {
        if (r.Ctx.Kind is "publiek" or "station" && r.Next() < r.P * 0.7) b(-0.3, 0, -0.1, 0.15, 0.45, 0.47, White, Solid, "krant");
        if (r.Ctx.Kind == "station" && r.Next() < r.P * 0.5) b(0.2, 0.28, -0.05, 0.03, 0.45, 0.56, 0xf2efe8, Solid, "koffiebeker");
    }

    private static void Workbench(Put b, Piece it, Rules r)
    {
        var h = Or(it.H, 0.9);
        if (r.Next() < r.P) b(-0.4, -0.05, -0.12, 0.08, h, h + 0.15, 0xc8402a, Solid, "gereedschapskist");
        if (r.Next() < r.P) b(0.1, 0.4, -0.05, 0.1, h, h + 0.03, Steel, Solid, "sleutels");
    }

    private static bool Meets(Box q, double u0, double u1, double v0, double v1) => q.U0 < u1 && q.U1 > u0 && q.V0 < v1 && q.V1 > v0;

    // shoes by the front door, pots on the sills, a rug in a room without one, boxes in a garage
    private static void Room(DressInput layout, Rules r, List<Trinket> result, int max)
    {
        var hall = layout.Hall;
        var solids = layout.Walls.Concat(layout.Items.Where(i => i.Solid).Select(i => i.Rect)).ToList();
        bool Free(double u0, double u1, double v0, double v1) =>
            u0 >= hall.U0 && u1 <= hall.U1 && v0 >= hall.V0 && v1 <= hall.V1 && !solids.Any(q => Meets(q, u0, u1, v0, v1));
        void Push(double u0, double u1, double v0, double v1, double y0, double y1, int color, string tag, bool floor = false)
        {
            if (result.Count < max && (!floor || Free(u0, u1, v0, v1))) result.Add(new Trinket(u0, u1, v0, v1, y0, y1, color, Solid, tag));
        }

        var kind = r.Ctx.Kind;
        if (kind == "woning" && layout.DoorWidth > 0 && r.Next() < r.P + 0.3)
        {
            var s = r.Next() < 0.5 ? -1 : 1;
            var u = s * (layout.DoorWidth / 2 + 0.95);
            if (u - 0.3 > hall.U0 && u + 0.3 < hall.U1)
                for (var k = 0; k < 2; k++)
                {
                    var x = u - 0.2 + k * 0.22;
                    Push(x - 0.05, x + 0.05, hall.V0 + 0.05, hall.V0 + 0.33, 0, 0.1, r.Pick([Dark, 0x6a4a2e, 0xc85a3a, White]), "schoenen", true);
                }
        }
        if (kind is "woning" or "horeca" or "kantoor" && r.Ctx.Windows is { } windows)
            foreach (var w in windows)
            {
                if (w.Shop || w.Sill < 0.6 || r.Next() > r.P * 0.8) continue;
                var u = (w.U0 + w.U1) / 2 + (r.Next() - 0.5) * Math.Max(0, w.U1 - w.U0 - 0.4);
                Push(u - 0.07, u + 0.07, hall.V0 + 0.01, hall.V0 + 0.08, w.Sill, w.Sill + 0.12, 0xa8693a, "vensterplant");
                var color = r.Next() < 0.5 ? Leaf : r.Pick(Flower);
                Push(u - 0.09, u + 0.09, hall.V0 + 0.0, hall.V0 + 0.1, w.Sill + 0.12, w.Sill + 0.26, color, "vensterplant");
            }
        var rugs = layout.Items.Where(i => i.Type == "rug").Select(i => i.Rect).ToList();
        foreach (var (room, role) in layout.Rooms)
        {
            var lived = role.Contains("wonen") || role.Contains("slapen") || role.Contains("werken") || role.Contains("lezen");
            if (!lived || rugs.Any(q => Meets(q, room.U0, room.U1, room.V0, room.V1)) || r.Next() > r.P) continue;
            double cu = (room.U0 + room.U1) / 2, cv = (room.V0 + room.V1) / 2;
            double hw = Math.Min(1.1, (room.U1 - room.U0) / 2 - 0.6), hd = Math.Min(0.8, (room.V1 - room.V0) / 2 - 0.6);
            if (hw > 0.4 && hd > 0.3) Push(cu - hw, cu + hw, cv - hd, cv + hd, 0.021, 0.03, r.Pick(Cloth), "kleed");
        }
        if (kind == "garage" && r.Next() < r.P)
        {
            var u = hall.U1 - 0.45;
            for (var k = 0; k < 3; k++)
                if (r.Next() < r.P)
                {
                    var v = hall.V1 - 0.5 - k * 0.55;
                    var top = 0.3 + r.Next() * 0.2;
                    Push(u - 0.25, u + 0.25, v - 0.22, v + 0.22, 0, top, 0xa88a5a, "doos", true);
                }
        }
    }
}
