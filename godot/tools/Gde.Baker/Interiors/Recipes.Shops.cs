namespace Gde.Baker.Interiors;

/// <summary>The furniture recipes per kind (game/js/interiorlayout.js). The order of the draws is part of the output.</summary>
internal static partial class Recipes
{
    private const int FD = LayoutGeometry.FaceDoor, FE = LayoutGeometry.FaceEast, FB = LayoutGeometry.FaceBack, FW = LayoutGeometry.FaceWest;
    private const double PartT = Canvas.PartitionT;

    private static readonly HashSet<string> Service = ["bakker", "slager", "snackbar", "bloemist", "kapper", "kiosk"];

    public static void Furnish(Canvas p, string kind, string? sub)
    {
        switch (kind)
        {
            case "winkel": Shop(p, sub); break;
            case "horeca": Horeca(p, sub); break;
            case "kantoor": Office(p); break;
            case "woning": Home(p, sub); break;
            case "kerk": Church(p, sub); break;
            case "station": Terminal(p); break;
            case "bibliotheek": Library(p); break;
            case "garage": Garage(p, sub); break;
            case "publiek": Public(p, sub); break;
            default: throw new InvalidOperationException("no recipe for " + kind);
        }
    }

    // kamers langs de achterwand van de hal; levert de voorruimte
    private static Box BackRooms(Canvas p, double depth, params (string Id, string Role, double Share)[] parts)
    {
        var h = p.Hall;
        var w = p.W;
        const double t = PartT / 2;
        var kv = h.V1 - depth;
        double total = 0;
        foreach (var q in parts) total += q.Share;
        var u = h.U0;
        for (var i = 0; i < parts.Length; i++)
        {
            var q = parts[i];
            var last = i == parts.Length - 1;
            var u1 = last ? h.U1 : u + w * q.Share / total;
            p.Partition('u', kv, u, u1, (u + u1) / 2, 0.9);
            if (i > 0) p.PlainWall('v', u, kv + t, h.V1);
            var r = new Room(q.Id, q.Role, new Box(u + (i > 0 ? t : 0), u1 - (last ? 0 : t), kv + t, h.V1));
            p.Rooms.Add(r);
            RoomFill.FurnishAs(p, r, p.Profile?.Era ?? 0);
            u = u1;
        }
        return new Box(h.U0, h.U1, h.V0, kv - t);
    }

    private static Box? ShopBack(Canvas p, string? sub)
    {
        if (p.Stairs is not null || sub == "kiosk" || p.D < 8 || p.W < 4) return null;
        var depth = Math.Min(3.2, Math.Max(2.4, p.D * 0.22));
        return p.W >= 7
            ? BackRooms(p, depth, ("magazijn", "opslag", 0.6), ("personeel", "personeel", 0.4))
            : BackRooms(p, depth, ("magazijn", "opslag", 1));
    }

    private static void Shop(Canvas p, string? sub)
    {
        var t = ShopKit.Of(sub);
        var hall = ShopBack(p, sub) ?? p.Hall;
        double w = hall.U1 - hall.U0, d = hall.V1 - hall.V0;
        var big = w * d > 300;
        var shelfH = 1.2 + t.Row * 0.9;
        var accent = t.Accent;
        var service = (sub is not null && Service.Contains(sub)) || d < 5;
        var counterH = t.Counter != 0 ? t.Counter : 1;
        if (service) ServiceShop(p, sub, hall, w, d, shelfH, accent, counterH, t);
        else SelfService(p, sub, hall, w, d, big, shelfH, accent, counterH, t);
        // loose customers
        var most = Math.Min(sub == "supermarkt" ? 5 : 3, Math.Floor(w * d / (sub == "supermarkt" ? 20 : 28)));
        p.ScatterPeople("klant", most * (p.Rnd() < 0.8 ? 1 : 0), "stand", 0.9, hall);
        p.Palette = new Palette { Wall = t.Wall, Floor = t.Floor, FloorPattern = t.FloorPattern, Accent = t.Accent, Ceil = 0xf2efe8, Sign = t.Sign };
    }

    // a service counter across the room, the shop-keeper behind it, the wares on the back wall
    private static void ServiceShop(Canvas p, string? sub, Box hall, double w, double d, double shelfH, int accent, double counterH, ShopKit t)
    {
        var cw = Math.Min(w - 1.6, Math.Max(2.2, w * 0.55));
        var cv = hall.V1 - Math.Min(2.3, Math.Max(1.7, d * 0.35));
        var cu = hall.U0 + w / 2 + (p.Rnd() - 0.5) * Math.Max(0, w - cw - 1.2);
        var counter = p.Add("counter", cu, cv, cw, 0.7, FD, h: counterH, color: accent, glass: sub is "bakker" or "slager", area: hall);
        if (counter is not null)
        {
            p.NpcAt("winkelier", cu, (cv + 0.35 + hall.V1) / 2, FD);
            p.UseAt("kopen", cu, cv - 0.35 - 0.7, 1.4, face: FB, target: sub);
        }
        // wares along the back wall behind the counter and along the side wall
        p.Run(hall, "back", "shelf", 1.0, 0.45, hall.U0, hall.U1, h: shelfH, color: accent, row: t.Row);
        if (sub == "kapper")
        {
            p.Run(hall, "left", "mirror", 1.6, 0.1, hall.V0 + 1.8, hall.V1 - 2.5, h: 1.5, solid: false, y0: 0.9);
            var first = true;
            for (var v = hall.V0 + 2.4; v < hall.V1 - 3.2 || (first && v < hall.V1 - 2.2); v += 1.6)
            {
                var ch = p.Add("barber_chair", hall.U0 + 1.2, v, 0.7, 0.8, FW, h: 1.0);
                if (ch is not null && first)
                {
                    first = false;
                    p.UseAt("kappen", ch.U + 1.0, ch.V, 0.9, face: FW, target: "kapper");
                }
                if (ch is not null && p.Rnd() < 0.85)
                {
                    p.NpcAt("kapper", ch.U + 0.75, ch.V - 0.5, FW);
                    p.NpcAt("knipklant", ch.U, ch.V, FW, "sit");
                }
            }
            foreach (var v in (double[])[hall.V1 - 1.2, hall.V1 - 2.4, hall.V1 - 3.6, hall.V0 + 2.6])
                if (p.Add("sink", hall.U1 - 0.5, v, 0.6, 0.5, FW, h: 0.9) is not null) break;
            var wb = p.Add("bench", hall.U1 - 0.45, hall.V0 + 2.6, 1.6, 0.5, FW, h: 0.45);
            if (wb is not null && p.Chance(0.8)) p.NpcAt("klant", wb.U, wb.V, FW, "sit");
        }
        else if (sub == "bloemist")
        {
            int[] colors = [0xd8508a, 0xf0c030, 0xf2f2f2];
            for (var i = 0; i < 3; i++) p.Add("bucket", hall.U0 + 0.7 + i * 0.9, hall.V0 + 2 + (i % 2) * 0.6, 0.6, 0.6, FD, h: 0.8, color: colors[i]);
            p.Add("table", hall.U1 - 0.8, hall.V0 + 2.6, 1.4, 0.8, FW, h: 0.9);
        }
        else if (sub == "snackbar")
        {
            p.Add("fridge", hall.U0 + 0.5, hall.V1 - 1.0, 0.8, 0.7, FE, h: 1.9, color: 0x6a6f73, tag: "frituur");
            var table = p.Add("table", hall.U1 - 0.5, hall.V0 + 2.2, 0.7, 0.7, FW, h: 1.1);
            p.Add("poster", 0, hall.V1 - 0.02, 2.4, 0.04, FD, h: 1.2, y0: 1.5, solid: false, color: 0xf2c24a, tag: "menu");
            if (counter is not null) p.NpcAt("snackkok", hall.U0 + 1.5, hall.V1 - 0.8, FD);
            if (table is not null && p.Chance(0.85)) p.NpcAt("snackklant", table.U - 0.7, table.V, FE);
            if (counter is not null && p.Chance(0.6)) p.NpcAt("snackklant", cu + 0.9, cv - 0.9, FB);
        }
        else if (sub is "bakker" or "slager")
        {
            p.Run(hall, "right", "showcase", 1.2, 0.6, hall.V0 + 1.8, hall.V1 - 2.4, h: 1.2, color: accent);
            if (sub == "bakker" && counter is not null)
            {
                p.Add("machine", hall.U1 - 0.4, hall.V1 - 1.0, 0.9, 0.7, FW, h: 1.3, color: 0x3a3a3e, tag: "oven");
                p.NpcAt("bakker", cu + Math.Min(1.0, cw / 2 - 0.4), (cv + 0.35 + hall.V1) / 2 - 0.15, FD);
            }
        }
        else if (sub == "kiosk") p.Run(hall, "left", "newsrack", 0.9, 0.35, hall.V0 + 1.8, hall.V1 - 2.2, h: 1.7, color: accent);
    }

    // self-service: a cash desk by the door at one side wall, wares on the walls and in the middle
    private static void SelfService(Canvas p, string? sub, Box hall, double w, double d, bool big, double shelfH, int accent, double counterH, ShopKit t)
    {
        var sideLeft = p.Rnd() < 0.5;
        var cl = Math.Min(2.6, Math.Max(1.6, d * 0.3));
        var cv = hall.V0 + 1.4 + cl / 2;
        var cu = sideLeft ? hall.U0 + 1.5 : hall.U1 - 1.5;
        var counter = p.Add("counter", cu, cv, cl, 0.7, sideLeft ? FE : FW, h: counterH, color: accent, area: hall);
        // #1525: in a narrow hall try just behind the door clearance (same side, then the other side)
        if (counter is null)
            foreach (var (sl, back) in (ReadOnlySpan<(bool, bool)>)[(sideLeft, true), (!sideLeft, false), (!sideLeft, true)])
            {
                double v2 = hall.V0 + (back ? Canvas.DoorClearD + 0.2 : 1.4) + cl / 2, u2 = sl ? hall.U0 + 1.5 : hall.U1 - 1.5;
                counter = p.Add("counter", u2, v2, cl, 0.7, sl ? FE : FW, h: counterH, color: accent, area: hall);
                if (counter is not null)
                {
                    sideLeft = sl;
                    cv = v2;
                    cu = u2;
                    break;
                }
            }
        if (counter is not null)
        {
            p.NpcAt("winkelier", sideLeft ? hall.U0 + 0.5 : hall.U1 - 0.5, cv, sideLeft ? FE : FW);
            p.UseAt("kopen", sideLeft ? cu + 0.35 + 0.8 : cu - 0.35 - 0.8, cv, 1.4, face: sideLeft ? FW : FE, target: sub);
        }
        var wareFrom = hall.V0 + (counter is not null ? cl + 2.0 : 1.6);
        if (sub == "kleding")
        {
            Item? cabin = null;
            var cabinLeft = sideLeft;
            foreach (var v in (double[])[hall.V1 - 1.2, hall.V1 - 2.6, hall.V1 - 4.0])
            {
                foreach (var left in (ReadOnlySpan<bool>)[sideLeft, !sideLeft])
                {
                    cabin = p.Add("cabin", left ? hall.U1 - 0.7 : hall.U0 + 0.7, v, 1.2, 1.2, left ? FW : FE, h: 2.2, color: accent, tag: "paskamer");
                    if (cabin is not null)
                    {
                        cabinLeft = left;
                        break;
                    }
                }
                if (cabin is not null) break;
            }
            if (cabin is not null) p.UseAt("passen", cabin.U + (cabinLeft ? -1.1 : 1.1), cabin.V, 1.2, face: cabinLeft ? FE : FW, target: sub);
        }
        if (sub == "elektronica") p.Run(hall, "back", "tvwall", 1.4, 0.15, hall.U0 + 0.5, hall.U1 - 0.5, h: 1.0, y0: 1.5, solid: false, color: accent);
        Item? bench = null;
        if (sub == "fietsen")
        {
            bench = p.Add("workbench", hall.U0 + w / 2, hall.V1 - 0.5, 2.2, 0.7, FD, h: 1.0);
            for (var v = hall.V1 - 1.2; bench is null && v > hall.V0 + 3.4; v -= 0.7)
                foreach (var side in (ReadOnlySpan<bool>)[sideLeft, !sideLeft])
                {
                    if (side == sideLeft && v < cv + 1.9) continue; // niet naast de winkelier
                    bench = p.Add("workbench", side ? hall.U0 + 0.5 : hall.U1 - 0.5, v, 2.2, 0.7, side ? FE : FW, h: 1.0);
                    if (bench is not null) break;
                }
        }
        var skip = big ? 0.5 : 0.08;
        p.Run(hall, "back", "shelf", 1.0, 0.45, hall.U0, hall.U1, h: sub == "elektronica" ? 1.3 : shelfH, color: accent, row: t.Row, skip: skip);
        p.Run(hall, sideLeft ? "right" : "left", "shelf", 1.0, 0.45, wareFrom, hall.V1 - 0.6, h: shelfH, color: accent, row: t.Row, skip: skip);
        if (sub is "supermarkt" or "souvenir")
        {
            int[] colors = [0xf0a030, 0x5fa040, 0xd03a30];
            for (var i = 0; i < 2; i++)
                p.Add("crate", hall.U0 + w * (0.3 + 0.4 * p.Rnd()), hall.V0 + 1.8 + p.Rnd() * 0.6, 0.6, 0.4, FD, h: 0.45, color: colors[p.Index(3)]);
        }
        if (sub == "supermarkt")
        {
            p.Run(hall, sideLeft ? "left" : "right", "fridge", 1.1, 0.7, hall.V0 + 4.2, hall.V1 - 0.6, h: 2.0, color: 0xcfd8de, skip: big ? 0.4 : 0);
            for (var i = 0; i < 3; i++) p.Add("trolley", sideLeft ? hall.U1 - 0.7 : hall.U0 + 0.7, hall.V0 + 0.9 + i * 0.1, 0.5, 0.9, FD, h: 1.0);
        }
        if (sub == "kleding")
        {
            var placed = false;
            foreach (var v in (double[])[hall.V1 - 2.6, hall.V1 - 4.0, hall.V0 + 3.0, hall.V1 - 5.4, hall.V0 + 4.4])
            {
                foreach (var left in (ReadOnlySpan<bool>)[sideLeft, !sideLeft])
                    if (p.Add("mirror", left ? hall.U1 - 0.06 : hall.U0 + 0.06, v, 0.9, 0.06, left ? FW : FE, h: 1.7, y0: 0.2, solid: false) is not null)
                    {
                        placed = true;
                        break;
                    }
                if (placed) break;
            }
        }
        if (sub == "fietsen")
            for (var v = hall.V0 + 3; v < hall.V1 - 1.2; v += 1.1)
                p.Add("bike", sideLeft ? hall.U1 - 0.45 : hall.U0 + 0.45, v, 1.7, 0.6, sideLeft ? FW : FE, h: 1.0, color: accent);
        // islands in rows down the middle
        double iw = t.IslandW * (0.85 + p.Rnd() * 0.3), ih = t.IslandH;
        if (iw > 0.2)
        {
            var mu = hall.U0 + w / 2 + (p.Rnd() - 0.5) * Math.Max(0, w - 6) * 0.4;
            for (var v = wareFrom + 0.3 + p.Rnd() * 0.6; v < hall.V1 - 1.9; v += (big ? 3.4 : 2.5) + p.Rnd() * 0.4)
            {
                var n = w >= 7.5 && iw < 2.2 ? 2 : 1;
                for (var k = 0; k < n; k++)
                {
                    if (sub == "kleding") p.Add("rack", mu + (n == 1 ? 0 : (k - 0.5) * 2.8), v, Math.Min(iw, 1.6), 0.5, FD, h: 1.6, color: accent);
                    else p.Add("gondola", mu + (n == 1 ? 0 : (k - 0.5) * 2.8), v, iw, 0.7, FD, h: ih, color: accent, row: t.Row, items: t.Items);
                }
            }
        }
    }

    private static void Horeca(Canvas p, string? sub)
    {
        var dark = sub == "kroeg";
        var left = p.Rnd() < 0.5;
        Box? back = null;
        if ((p.Stairs is null || p.D >= 11) && p.D >= 8.5 && p.W >= (sub == "kroeg" ? 7 : 5))
        {
            var wide = p.W >= 7;
            var depth = Math.Min(3, Math.Max(2.2, p.D * 0.22));
            var kitchen = sub == "kroeg" ? (Id: "opslag", Role: "opslag", Share: 0.6) : (Id: "keuken", Role: "keuken", Share: 0.62);
            var wc = (Id: "toiletten", Role: "wc", Share: 0.38);
            (string, string, double)[] parts = wide ? left ? [kitchen, wc] : [wc, kitchen] : [kitchen];
            back = BackRooms(p, sub == "kroeg" ? Math.Min(depth, 2.2) : depth, parts);
        }
        var hall = back ?? p.Hall;
        double w = hall.U1 - hall.U0, d = hall.V1 - hall.V0;
        var endGap = back is not null ? 1.25 : 0.6;
        var bl = Math.Min(d - 2.6 - endGap, Math.Max(2.4, d * 0.55));
        var b0 = hall.V1 - endGap - bl;
        var bu = left ? hall.U0 + 1.55 : hall.U1 - 1.55;
        var bar = p.Add("bar", bu, b0 + bl / 2, bl, 0.7, left ? FE : FW, h: 1.1, color: dark ? 0x4a3322 : 0x8a6440, area: hall);
        if (bar is not null)
        {
            p.Run(hall, left ? "left" : "right", "taps", 1.0, 0.4, b0, b0 + bl, h: 1.8);
            p.NpcAt("barman", left ? hall.U0 + 0.95 : hall.U1 - 0.95, b0 + bl / 2, left ? FE : FW);
            if (sub != "kroeg" || p.Chance(0.6)) p.NpcAt("serveerster", left ? bu + 0.35 + 0.7 : bu - 0.35 - 0.7, b0 + bl / 2 - 1.0, left ? FW : FE);
            p.UseAt("bestellen", left ? bu + 0.35 + 0.7 : bu - 0.35 - 0.7, b0 + bl / 2, 1.5, face: left ? FW : FE, target: sub);
            for (var v = b0 + 0.4; v < b0 + bl - 0.2; v += 0.8) p.Add("stool", left ? bu + 0.35 + 0.45 : bu - 0.35 - 0.45, v, 0.4, 0.4, FD, h: 0.7);
        }
        // tables on the free side
        double x0 = left ? hall.U0 + 3.3 : hall.U0 + 0.9, x1 = left ? hall.U1 - 0.9 : hall.U1 - 3.3;
        var seats = new List<Item>();
        (double Du, double Dv, int Face)[] around = [(-0.65, 0, FE), (0.65, 0, FW), (0, 0.6, FD), (0, -0.6, FB)];
        var row = 0;
        for (var v = hall.V0 + 2.0; v < hall.V1 - 1.2; v += 2.0, row++)
            // every other row half a table aside, so a wide room is not a grid
            for (var u = x0 + 0.9 + (row % 2) * 0.7; u <= x1 - 0.5; u += 2.1 + p.Rnd() * 0.5)
            {
                if (!p.Chance(0.82)) continue;
                var table = p.Add("table", u, v + (p.Rnd() - 0.5) * 0.3, 0.8, 0.8, FD, h: 0.75, round: p.Rnd() < 0.5);
                if (table is null) continue;
                foreach (var (du, dv, face) in around)
                {
                    if (!p.Chance(0.75)) continue;
                    if (p.Add("chair", table.U + du, table.V + dv, 0.42, 0.42, face, h: 0.9) is { } c) seats.Add(c);
                }
            }
        if (sub == "kroeg") p.Add("dartboard", 0, hall.V1 - 0.03, 0.5, 0.06, FD, h: 0.5, y0: 1.6, solid: false);
        else p.Add("poster", hall.U0 + w / 2, hall.V1 - 0.02, 1.4, 0.04, FD, h: 0.9, y0: 1.5, solid: false, color: 0xe8d9b0);
        // guests all through the room, more of them the more chairs there are, and two standing at the bar
        var guests = Math.Min(14, seats.Count);
        for (var i = 0; i < guests; i++)
        {
            var k = i * seats.Count / guests;
            if (p.Rnd() < 0.7) p.NpcAt("gast", seats[k].U, seats[k].V, seats[k].Face, "sit", i);
        }
        if (bar is not null)
            for (var i = 0; i < 2; i++)
                if (p.Chance(0.7)) p.NpcAt("gast", left ? bu + 1.2 : bu - 1.2, b0 + bl * (0.2 + 0.6 * i), left ? FW : FE);
        p.Palette = new Palette
        {
            Wall = dark ? 0x7a3f34 : 0xf0d3a0, Floor = dark ? 0x5a3326 : 0xd9a05a, FloorPattern = 0,
            Accent = dark ? 0xb8402a : 0xd0652a, Ceil = dark ? 0x3a2a22 : 0xf0e6d4,
        };
    }
}
