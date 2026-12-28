namespace Gde.Baker.Interiors;

internal static partial class Recipes
{
    private static readonly int[] PosterColors = [0xe8c24a, 0xd8423a, 0x3a6ad8, 0x4f9a52, 0xe8e0cc, 0xd88a3a, 0x8a4fb0];

    private static void Office(Canvas p)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        if (HasCorridorRoom(p, 14, 16) && CorridorWing(p) is { } wing)
        {
            OfficeCorridor(p, wing);
            return;
        }
        // reception: a desk near the entrance
        var ru = hall.U0 + w * (0.3 + p.Rnd() * 0.4);
        var rec = p.Add("counter", ru, hall.V0 + 2.2, Math.Min(3, w - 1.6), 0.7, FD, h: 1.1, color: 0x3a4a5a, area: hall);
        if (rec is not null)
        {
            p.NpcAt("receptionist", ru, hall.V0 + 2.2 + 0.35 + 0.4, FD);
            p.UseAt("balie", ru, hall.V0 + 2.2 - 0.35 - 0.8, 1.4, face: FB);
        }
        // a meeting room at the back when there is space
        var work = hall with { V0 = hall.V0 + 3.4 };
        if (d >= 9 && w >= 5 && p.Stairs is null)
        {
            var mv = hall.V1 - 3.4;
            p.Partition('u', mv, hall.U0, hall.U1, hall.U0 + w * 0.7, 1.0, p.Height);
            p.Rooms.Add(new Room("vergaderkamer", "vergaderen", new Box(hall.U0, hall.U1, mv + PartT / 2, hall.V1)));
            p.Add("table", hall.U0 + w / 2, (mv + hall.V1) / 2 + 0.2, Math.Min(3.2, w - 2), 1.2, FD, h: 0.75, area: new Box(hall.U0, hall.U1, mv, hall.V1));
            work = work with { V1 = mv - PartT / 2 };
        }
        var seats = new List<Item>();
        for (var v = work.V0 + 0.9; v < work.V1 - 1.5; v += 2.4)
            for (var u = hall.U0 + 1.2; u < hall.U1 - 1.6; u += 2.2)
            {
                if (!p.Chance(0.85)) continue;
                if (p.Add("desk", u, v, 1.5, 0.8, FD, h: 0.75, area: work) is null) continue;
                if (p.Add("chair", u, v + 0.75, 0.5, 0.5, FB, h: 0.9, area: work) is { } c) seats.Add(c);
            }
        p.Add("copier", hall.U1 - 0.5, work.V1 - 0.5, 0.8, 0.7, FW, h: 1.1, area: work);
        p.Add("coffee", hall.U1 - 0.4, work.V1 - 1.5, 0.6, 0.5, FW, h: 1.3, area: work);
        p.Add("plant", hall.U0 + 0.5, hall.V0 + 0.6, 0.6, 0.6, FD, h: 1.2);
        p.Add("plant", hall.U1 - 0.5, hall.V0 + 0.6, 0.6, 0.6, FD, h: 1.2);
        p.Add("cabinet", hall.U0 + 0.3, hall.V0 + 3.4 + 0.8, 1.2, 0.5, FE, h: 1.9, area: work);
        Seat(p, "medewerker", seats, 3);
        p.Palette = new Palette { Wall = 0xd4e4ee, Floor = 0x6f8aa8, FloorPattern = 1, Accent = 0x3a6ad8, Ceil = 0xf4f5f7 };
    }

    private static void Seat(Canvas p, string role, List<Item> seats, int most)
    {
        for (var i = 0; i < Math.Min(most, seats.Count); i++) p.NpcAt(role, seats[i].U, seats[i].V, seats[i].Face, "sit", i);
    }

    private static void Church(Canvas p, string? sub)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        var mid = hall.U0 + w / 2;
        const double aisle = 1.4;
        if (sub == "kapel")
        {
            Chapel(p);
            return;
        }
        if (sub == "gebedshuis")
        {
            PrayerHall(p);
            return;
        }
        // altar and pulpit at the far end
        p.Add("altar", mid, hall.V1 - 1.0, 1.8, 0.9, FD, h: 1.1);
        p.Add("pulpit", hall.U0 + 1.0, hall.V1 - 3.0, 0.9, 0.9, FE, h: 1.0);
        if (w >= 9) p.Add("organ", hall.U1 - 2.0, hall.V1 - 0.6, 3.6, 0.7, FD, h: 4.5);
        var blockW = Math.Min(3.6, (w - aisle - 1.4) / 2);
        for (var v = hall.V0 + 3.0; v < hall.V1 - 4.2; v += 1.15)
        {
            p.Add("pew", mid - aisle / 2 - blockW / 2, v, blockW, 0.7, FB, h: 0.9);
            p.Add("pew", mid + aisle / 2 + blockW / 2, v, blockW, 0.7, FB, h: 0.9);
        }
        for (var i = 0; i < 3; i++) p.Add("candle", hall.U0 + 0.5, hall.V0 + 3 + i * 3, 0.3, 0.3, FE, h: 1.3);
        if (w >= 11)
            for (var v = hall.V0 + 3.6; v < hall.V1 - 4.6; v += 3.4)
                foreach (var u in (ReadOnlySpan<double>)[hall.U0 + 0.7, hall.U1 - 0.7])
                    p.Add("pillar", u, v, 0.55, 0.55, FD, h: p.Height);
        if (w >= 8) p.Add("desk", mid - aisle / 2 - 0.9, hall.V1 - 2.2, 0.8, 0.6, FE, h: 1.15, color: 0x5a3f2a);
        p.NpcAt("koster", mid + 1.4, hall.V1 - 2.6, FD);
        p.ScatterPeople("bezoeker", Math.Min(2, Math.Floor(w * d / 70)), "sit");
        p.UseAt("kaars", hall.U0 + 1.2, hall.V0 + 3, 1.2, face: FW);
        p.Palette = new Palette { Wall = 0xe2d8c4, Floor = 0x8e8a82, FloorPattern = 2, Accent = 0xc9a04a, Ceil = 0xd8cfbc };
    }

    private static void Terminal(Canvas p)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        var n = Math.Max(1, Math.Min(3, Math.Floor(w / 3.2)));
        for (var i = 0; i < n; i++)
        {
            var u = hall.U0 + (i + 0.5) * w / (n + 0.0);
            var c = p.Add("counter", u, hall.V1 - 1.2, 2.0, 0.7, FD, h: 1.1, glass: true, color: 0x2f4f8a, area: hall);
            if (c is not null && i < 2)
            {
                p.NpcAt("loketmedewerker", u, hall.V1 - 0.55, FD);
                if (i == 0) p.UseAt("kaartje", u, hall.V1 - 2.2, 1.4, face: FB);
            }
        }
        p.Add("board", hall.U0 + w / 2, hall.V1 - 0.05, Math.Min(5, w - 1), 0.1, FD, h: 0.9, y0: 2.4, solid: false);
        p.Run(hall, "left", "machine", 0.8, 0.5, hall.V0 + 2.4, hall.V0 + 5.6, h: 1.7, color: 0x2f4f8a, gap: 0.3);
        var sw = Math.Min(2.0, w * 0.22);
        for (var v = hall.V0 + 2.6; v < hall.V1 - 3.4; v += 2.4)
        {
            p.Add("bench", hall.U0 + w * 0.3, v, sw, 0.5, FD, h: 0.45);
            p.Add("bench", hall.U0 + w * 0.7, v, sw, 0.5, FD, h: 0.45);
        }
        if (w >= 10)
        {
            p.Add("pillar", hall.U0 + w * 0.2, hall.V0 + d * 0.5, 0.7, 0.7, FD, h: p.Height);
            p.Add("pillar", hall.U0 + w * 0.8, hall.V0 + d * 0.5, 0.7, 0.7, FD, h: p.Height);
        }
        p.ScatterPeople("reiziger", Math.Min(4, 1 + Math.Floor(w * d / 60)));
        p.Palette = new Palette { Wall = 0xdfe8e0, Floor = 0xa8c8b8, FloorPattern = 1, Accent = 0x2f4f8a, Ceil = 0xf1efe8 };
    }

    private static void Library(Canvas p)
    {
        Box? back = null;
        if (p.Stairs is null && p.D >= 12 && p.W >= 6)
            back = p.W >= 8
                ? BackRooms(p, 3, ("kantoor", "werken", 0.5), ("magazijn", "opslag", 0.5))
                : BackRooms(p, 3, ("magazijn", "opslag", 1));
        var hall = back ?? p.Hall;
        var w = hall.U1 - hall.U0;
        if (p.Add("counter", hall.U0 + 2.2, hall.V0 + 2.0, 2.4, 0.7, FB, h: 1.1, color: 0x6a4a2e, area: hall) is not null)
        {
            p.NpcAt("bibliothecaris", hall.U0 + 2.2, hall.V0 + 2.0 - 0.35 - 0.4, FB);
            p.UseAt("balie", hall.U0 + 2.2, hall.V0 + 2.0 + 0.35 + 0.8, 1.4, face: FD);
        }
        p.Run(hall, "back", "bookcase", 1.0, 0.4, hall.U0, hall.U1, h: 2.3);
        p.Run(hall, "left", "bookcase", 1.0, 0.4, hall.V0 + 4, hall.V1 - 0.4, h: 2.3);
        p.Run(hall, "right", "bookcase", 1.0, 0.4, hall.V0 + 4, hall.V1 - 0.4, h: 2.3);
        var free = 0;
        for (var v = hall.V0 + 4.8; v < hall.V1 - 2.2; v += 2.8)
            for (var u = hall.U0 + 2.4; u <= hall.U1 - 2.4 && free < 9; u += 3.4)
                if (p.Add("bookcase", u, v, 2.2, 0.7, FD, h: 1.9, isDouble: true) is not null)
                    free++;
        var seats = new List<Item>();
        for (var u = hall.U0 + 3.4; u < hall.U1 - 1.2; u += 2.4)
            if (p.Add("table", u, hall.V0 + 2.2, 1.6, 0.9, FD, h: 0.75) is not null && p.Add("chair", u, hall.V0 + 2.2 + 0.75, 0.45, 0.45, FB, h: 0.9) is { } c)
                seats.Add(c);
        Seat(p, "lezer", seats, 2);
        p.UseAt("lezen", hall.U0 + w / 2, hall.V0 + 3.2, 1.6, face: FB);
        p.Palette = new Palette { Wall = 0xece4d2, Floor = 0x7a5a3c, FloorPattern = 0, Accent = 0x2f6a3a, Ceil = 0xf4efe4 };
    }

    private static void Warehouse(Canvas p)
    {
        var hall = p.Hall;
        const int rack = 0x2f5aa8;
        p.Run(hall, "back", "shelf", 1.2, 0.6, hall.U0 + 0.3, hall.U1 - 0.3, h: 2.6, color: rack);
        p.Run(hall, "left", "shelf", 1.2, 0.6, hall.V0 + 3, hall.V1 - 1, h: 2.6, color: rack);
        for (var v = hall.V0 + 3.4; v < hall.V1 - 2.4; v += 3.2)
            for (var u = hall.U0 + 3.2; u <= hall.U1 - 2.4; u += 3.6)
                p.Add("shelf", u, v, 2.4, 0.6, FD, h: 2.4, color: rack);
        for (var i = 0; i < 4; i++) p.Add("crate", hall.U1 - 0.8 - (i % 2) * 0.7, hall.V0 + 2.2 + i / 2 * 0.6, 0.6, 0.5, FW, h: 0.5, color: i % 2 == 0 ? 0xb8956a : 0xa0825a);
        p.Add("barrel", hall.U1 - 0.5, hall.V1 - 0.6, 0.6, 0.6, FW, h: 0.9, color: 0x2f6a8a);
        if (p.Add("counter", hall.U0 + 1.8, hall.V0 + 1.6, 1.8, 0.6, FE, h: 1.05, color: 0x3a3c3e) is not null)
        {
            p.NpcAt("monteur", hall.U0 + 0.7, hall.V0 + 1.6, FE);
            p.UseAt("balie", hall.U0 + 1.8 + 0.3 + 0.9, hall.V0 + 1.6, 1.4, face: FW, target: "magazijn");
        }
        p.Palette = new Palette { Wall = 0xd2d3d0, Floor = 0x7a7c7e, FloorPattern = 0, Accent = 0x2f5aa8, Ceil = 0xb8bcc0 };
    }

    // ---- the outbuildings ----

    private static void Shed(Canvas p)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        int[] woods = [0x8a6a44, 0x7a5a38, 0x9a7a50];
        var wood = woods[p.Index(3)];
        p.Run(hall, "back", "shelf", 0.9, 0.35, hall.U0 + 0.1, hall.U1 - 0.1, h: 1.9, color: wood, skip: 0.1);
        if (d >= 3.2) p.Run(hall, "left", "toolwall", 1.2, 0.2, hall.V0 + 1.7, hall.V1 - 0.4, h: 1.0, solid: false, y0: 1.0);
        if (w >= 2.8 && d >= 3.2)
        {
            int[] bikes = [0x2f6fb8, 0x3a3c3e, 0x9a2a2a];
            p.Add("bike", hall.U1 - 0.4, hall.V0 + d * 0.55, 1.6, 0.5, FW, h: 1.0, color: bikes[p.Index(3)]);
        }
        p.Add("bucket", hall.U0 + 0.35, hall.V1 - 0.5, 0.35, 0.35, FD, h: 0.35, color: 0x2f6a8a);
        if (w >= 2.6) p.Add("crate", hall.U1 - 0.4, hall.V1 - 0.45, 0.5, 0.4, FD, h: 0.45, color: 0xb8956a);
        if (p.Chance(0.5) && w >= 3) p.Add("barrel", hall.U0 + 0.45, hall.V0 + 2.2, 0.55, 0.55, FD, h: 0.9, color: 0x2f6a8a);
        p.UseAt("rondkijken", hall.U0 + w / 2, hall.V0 + 1.2, 1.2, face: FB);
        p.Palette = new Palette { Wall = 0xb8a078, Floor = 0x7a6a56, FloorPattern = 0, Accent = 0x6a4a2a, Ceil = 0xa8946c };
    }

    private static void GarageBox(Canvas p)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        p.Run(hall, "back", "shelf", 0.9, 0.4, hall.U0 + 0.1, hall.U1 - 0.1, h: 1.9, color: 0x5a6a7a, skip: 0.1);
        if (d >= 3.6) p.Run(hall, "left", "shelf", 0.9, 0.4, hall.V0 + 1.8, hall.V1 - 0.5, h: 1.9, color: 0x5a6a7a, skip: 0.1);
        if (d >= 4.4) p.Add("workbench", hall.U1 - 0.4, hall.V1 - 1.3, 1.6, 0.6, FW, h: 0.95);
        p.Add("tyres", hall.U1 - 0.5, hall.V0 + 2.3, 0.8, 0.8, FW, h: 0.9);
        p.Add("barrel", hall.U0 + 0.5, hall.V1 - 0.5, 0.5, 0.5, FD, h: 0.9, color: p.Index(2) == 0 ? 0xc2423a : 0x2f6a8a);
        if (w >= 2.8) p.Add("crate", hall.U1 - 0.45, hall.V0 + 3.3, 0.5, 0.4, FW, h: 0.45, color: 0xa0825a);
        p.UseAt("rondkijken", hall.U0 + w / 2, hall.V0 + 1.6, 1.3, face: FB);
        p.Palette = new Palette { Wall = 0xbfc2c4, Floor = 0x6a6c6e, FloorPattern = 0, Accent = 0xc98a16, Ceil = 0xb0b4b8 };
    }

    private static void Barn(Canvas p)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        int[] hay = [0xd8b858, 0xc8a848, 0xe0c068];
        for (var i = 0; i < Math.Min(8, Math.Floor(w * d / 14)); i++) p.Add("crate", hall.U1 - 0.7 - (i % 2) * 0.9, hall.V1 - 0.6 - i / 2 * 0.6, 0.8, 0.5, FW, h: 0.5, color: hay[i % 3]);
        p.Run(hall, "left", "bench", 1.6, 0.45, hall.V0 + 2.2, hall.V1 - 1.0, h: 0.55, color: 0x6a4a2a, gap: 0.3);
        p.Run(hall, "back", "shelf", 1.2, 0.5, hall.U0 + 0.3, hall.U1 - 2.4, h: 1.9, color: 0x7a5a38, gap: 0.2, skip: 0.3);
        p.Add("bucket", hall.U0 + 1.4, hall.V0 + 2.4, 0.35, 0.35, FD, h: 0.35, color: 0x7a7a80);
        p.Add("barrel", hall.U1 - 0.5, hall.V0 + 2.2, 0.6, 0.6, FW, h: 0.9, color: 0x4a6a3a);
        p.Add("workbench", hall.U0 + 0.5, hall.V1 - 0.9, 0.8, 1.6, FE, h: 0.95);
        if (p.Chance(0.7)) p.NpcAt("boer", hall.U0 + w * 0.55, hall.V0 + d * 0.5, FB);
        p.UseAt("rondkijken", hall.U0 + w / 2, hall.V0 + 2.2, 1.4, face: FB);
        p.Palette = new Palette { Wall = 0x9a7a54, Floor = 0x8a7a5a, FloorPattern = 0, Accent = 0x5a3a1a, Ceil = 0x7a5a38 };
    }

    private static void Greenhouse(Canvas p)
    {
        var hall = p.Hall;
        var w = p.W;
        var mid = hall.U0 + w / 2;
        const double aisle = 0.9;
        for (var v = hall.V0 + 1.9; v < hall.V1 - 0.4; v += 1.3)
            foreach (var side in (ReadOnlySpan<int>)[-1, 1])
            {
                var bw = Math.Min(1.4, (w - aisle) / 2 - 0.1);
                if (bw < 0.5) continue;
                p.Add("table", mid + side * (aisle / 2 + bw / 2), v, bw, 0.7, FD, h: 0.8, color: 0xdad6cc);
                p.Add("plant", mid + side * (aisle / 2 + bw / 2), v, bw * 0.8, 0.5, FD, h: 1.0 + p.Rnd() * 0.4);
            }
        p.Add("sink", hall.U0 + 0.35, hall.V1 - 0.45, 0.6, 0.5, FD, h: 0.9);
        p.Add("crate", hall.U1 - 0.4, hall.V1 - 0.45, 0.5, 0.4, FD, h: 0.45, color: 0xb8956a);
        p.UseAt("rondkijken", mid, hall.V0 + 1.2, 1.2, face: FB);
        p.Palette = new Palette { Wall = 0xcfe0d2, Floor = 0x8a8a7a, FloorPattern = 0, Accent = 0x2f7a3a, Ceil = 0xe8f0e8 };
    }

    private static void Garage(Canvas p, string? sub)
    {
        switch (sub)
        {
            case "schuur": Shed(p); return;
            case "box": GarageBox(p); return;
            case "stal": Barn(p); return;
            case "kas": Greenhouse(p); return;
            case "magazijn": Warehouse(p); return;
            case "molen": Mill(p); return;
        }
        var hall = p.Hall;
        double w = p.W, d = p.D;
        var lu = hall.U0 + w * 0.5;
        int[] cars = [0x2f6fb8, 0xc2423a, 0xe0e0dc, 0x3a3c3e];
        p.Add("carlift", lu, hall.V0 + d * 0.55, 2.4, 4.4, FD, h: 1.6, color: cars[p.Index(4)]);
        p.Run(hall, "back", "toolwall", 1.2, 0.2, hall.U0 + 0.4, hall.U1 - 0.4, h: 2.0, solid: false, y0: 0.9);
        p.Run(hall, "back", "workbench", 1.6, 0.7, hall.U0 + 0.4, hall.U1 - 2.0, h: 0.95);
        p.Add("tyres", hall.U1 - 0.6, hall.V0 + 2.4, 0.9, 0.9, FW, h: 1.1);
        p.Add("barrel", hall.U0 + 0.5, hall.V0 + 2.2, 0.6, 0.6, FD, h: 0.9, color: 0x2f6a8a);
        p.Add("barrel", hall.U0 + 0.5, hall.V0 + 3.0, 0.6, 0.6, FD, h: 0.9, color: 0xc2423a);
        if (p.Add("counter", hall.U1 - 1.6, hall.V0 + 1.6, 1.8, 0.6, FW, h: 1.05, color: 0x3a3c3e) is not null)
        {
            p.NpcAt("monteur", lu + 2, hall.V0 + d * 0.55, FW);
            p.UseAt("balie", hall.U1 - 1.6 - 0.3 - 0.9, hall.V0 + 1.6, 1.4, face: FE, target: sub);
        }
        p.Palette = new Palette { Wall = 0xcfd2d4, Floor = 0x6a6c6e, FloorPattern = 0, Accent = 0xc98a16, Ceil = 0xb8bcc0 };
    }

    // ---- public buildings ----

    private static Box? PublicBack(Canvas p, string? sub)
    {
        (string, string, double)[]? parts = sub switch
        {
            "gemeente" => [("spreekkamer", "vergaderen", 0.5), ("kantoor", "werken", 0.5)],
            "politie" => [("verhoorkamer", "vergaderen", 0.5), ("kantoor", "werken", 0.5)],
            "apotheek" => [("magazijn", "opslag", 0.6), ("personeel", "personeel", 0.4)],
            "brandweer" => [("kleedkamer", "kleden", 0.55), ("kantine", "personeel", 0.45)],
            _ => null,
        };
        if (parts is null || p.Stairs is not null || p.D < 10 || p.W < 6) return null;
        return BackRooms(p, Math.Min(3.4, Math.Max(2.6, p.D * 0.22)), p.W >= 8 ? parts : [parts[0]]);
    }

    private static void Public(Canvas p, string? sub)
    {
        switch (sub)
        {
            case "sportschool": Gym(p, sub); return;
            case "school": Classroom(p, sub); return;
            case "ziekenhuis": Hospital(p, sub); return;
            case "museum": Museum(p, sub); return;
            case "bioscoop": Cinema(p, sub); return;
            case "aula": Aula(p); return;
            case "raadhuis": TownHall(p, sub); return;
            case "borg": Borg(p, sub); return;
        }
        var hall = PublicBack(p, sub) ?? p.Hall;
        double w = hall.U1 - hall.U0, d = hall.V1 - hall.V0;
        var n = Math.Max(1, Math.Min(3, Math.Floor((w - 1) / 2.6)));
        var clerk = sub == "apotheek" ? "apotheker" : sub == "brandweer" ? "brandweerman" : "baliemedewerker";
        for (var i = 0; i < n; i++)
        {
            var u = hall.U0 + (i + 0.5) * w / n;
            var c = p.Add("counter", u, hall.V1 - 2.0, Math.Min(2.2, w / n - 0.5), 0.7, FD, h: 1.1, glass: sub == "politie",
                color: sub == "politie" ? 0x2a3f6a : sub == "apotheek" ? 0x2e9a5a : 0x6a5a48, area: hall);
            if (c is null) continue;
            p.NpcAt(i == 0 ? clerk : "baliemedewerker", u, hall.V1 - 2.0 + 0.35 + 0.45, FD);
            if (i == 0) p.UseAt("balie", u, hall.V1 - 2.0 - 0.35 - 0.8, 1.4, face: FB, target: sub);
        }
        p.Run(hall, "back", sub == "apotheek" ? "shelf" : "cabinet", 1.0, 0.45, hall.U0, hall.U1, h: 2.0, color: 0x2e9a5a);
        var bw = Math.Min(2.0, w * 0.28);
        for (var v = hall.V0 + 2.6; v < hall.V1 - 3.6; v += 2.2)
        {
            p.Add("bench", hall.U0 + w * 0.25, v, bw, 0.5, FB, h: 0.45);
            p.Add("bench", hall.U0 + w * 0.75, v, bw, 0.5, FB, h: 0.45);
        }
        if (sub == "school") p.Run(hall, "left", "locker", 0.5, 0.5, hall.V0 + 2, hall.V1 - 3, h: 1.9, gap: 0.02);
        if (sub == "hotel")
        {
            var sofa = p.Add("sofa", hall.U0 + 1.4, hall.V0 + 3.4, 1.8, 0.9, FE, h: 0.85);
            p.Add("plant", hall.U1 - 0.5, hall.V0 + 1.4, 0.6, 0.6, FW, h: 1.2);
            if (sofa is not null) p.NpcAt("hotelgast", hall.U0 + 1.4, hall.V0 + 3.4, FE, "sit");
        }
        if (sub == "brandweer")
        {
            p.Add("locker", hall.U1 - 0.5, hall.V0 + 1.6, 0.5, 0.5, FW, h: 1.9);
            p.NpcAt("brandweerman", hall.U0 + 0.9, hall.V1 - 1.0, FD);
        }
        if (sub == "politie")
        {
            p.Add("flag", hall.U1 - 0.4, hall.V1 - 0.5, 0.2, 0.2, FW, h: 2.4);
            p.NpcAt("agent", hall.U0 + 0.9, hall.V1 - 1.0, FD);
        }
        p.Add("plant", hall.U0 + 0.5, hall.V0 + 0.8, 0.6, 0.6, FD, h: 1.2);
        p.ScatterPeople("bezoeker", Math.Min(2, Math.Floor(w * d / 40)), "sit", 0.9, hall);
        p.Palette = new Palette
        {
            Wall = sub == "politie" ? 0xdfe6ee : 0xe8e4da, Floor = 0x8a8e92, FloorPattern = 1,
            Accent = sub == "politie" ? 0x2a3f6a : sub == "brandweer" ? 0xb8322a : 0x6a5a48, Ceil = 0xf4f4f2,
        };
    }

    // A cross-wall with a doorway when the hall is deep and wide enough and no stair stands in the way
    private static Room? BackRoom(Canvas p, double depth, string id, string role, double doorAtFrac = 0.5, double doorW = 1.1)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        if (p.Stairs is not null || d < depth + 5.2 || w < 5) return null;
        var mv = hall.V1 - depth;
        p.Partition('u', mv, hall.U0, hall.U1, hall.U0 + w * doorAtFrac, doorW, p.Height);
        var room = new Room(id, role, new Box(hall.U0, hall.U1, mv + PartT / 2, hall.V1));
        p.Rooms.Add(room);
        return room;
    }

    // ---- corridors in big buildings ----

    private static bool HasCorridorRoom(Canvas p, double minW = 11, double minD = 14) => !p.OpenPlan && p.W >= minW && p.D >= minD;

    private sealed record Ward(int Side, int K, Box Area)
    {
        // just inside the doorway of a corridor room
        public (double U, double V) Door => (Side < 0 ? Area.U1 - 0.7 : Area.U0 + 0.7, (Area.V0 + Area.V1) / 2);
    }

    private sealed record Wing(double Cu, double Wl, double Wr, double VStart, List<Ward> Rooms, Box Lobby);

    private static Wing? CorridorWing(Canvas p)
    {
        var hall = p.Hall;
        const double cw = 2.0, minRoomW = 3.0, roomD = 4.2;
        var vStart = hall.V0 + 3.6;
        double lo = hall.U0 + minRoomW + cw / 2 + PartT, hi = hall.U1 - minRoomW - cw / 2 - PartT;
        if (lo > hi || hall.V1 - vStart < 2 * 3.4) return null;
        var cu = Math.Min(hi, Math.Max(lo, 0));
        double wl = cu - cw / 2, wr = cu + cw / 2;
        var st = p.Stairs;
        // first decide the rooms, only then build walls
        var sides = new List<(int Side, double VEnd, int N)>();
        foreach (var side in (ReadOnlySpan<int>)[-1, 1])
        {
            var stairHere = st is not null && st.Left == side < 0;
            var vEnd = stairHere ? Math.Min(hall.V1, st!.VBot - 1.3) : hall.V1;
            var n = (int)Math.Min(4, Math.Floor((vEnd - vStart) / roomD + (stairHere ? 0.08 : 0)));
            if (n >= 1) sides.Add((side, vEnd, n));
        }
        if (sides.Sum(x => x.N) < 2) return null;
        var rooms = new List<Ward>();
        foreach (var (side, vEnd, n) in sides)
        {
            var wallU = side < 0 ? wl : wr;
            var step = (vEnd - vStart) / n;
            for (var k = 0; k < n; k++)
            {
                double a = vStart + k * step, b = vStart + (k + 1) * step;
                p.Partition('v', wallU, a, b, (a + b) / 2, 0.95);
                if (k > 0) p.PlainWall('u', a, side < 0 ? hall.U0 : wr, side < 0 ? wl : hall.U1);
                rooms.Add(new Ward(side, k, new Box(side < 0 ? hall.U0 : wr + PartT / 2, side < 0 ? wl - PartT / 2 : hall.U1,
                    a + (k > 0 ? PartT / 2 : 0), b - (k < n - 1 || vEnd < hall.V1 ? PartT / 2 : 0))));
            }
            if (vEnd < hall.V1) p.PlainWall('u', vEnd, side < 0 ? hall.U0 : wr, side < 0 ? wl : hall.U1);
        }
        p.NoFill = true;
        return new Wing(cu, wl, wr, vStart, rooms, hall with { V1 = vStart });
    }

    private static void CorridorEnd(Canvas p, Wing w)
    {
        var hall = p.Hall;
        if (p.Stairs is not null) return;
        p.Add("bench", w.Cu, hall.V1 - 0.4, 1.6, 0.45, FD, h: 0.45);
        p.Add("plant", w.Wl + 0.45, hall.V1 - 0.5, 0.5, 0.5, FD, h: 1.1);
    }

    private static void WardRoom(Canvas p, string id, string role, Ward r) => p.Rooms.Add(new Room(id, role, r.Area, r.Door));

    private static void FillClassroom(Canvas p, Ward r, int i)
    {
        var left = r.Side < 0;
        var area = r.Area;
        double rw = area.U1 - area.U0, rd = area.V1 - area.V0, midV = (area.V0 + area.V1) / 2;
        if (i % 2 == 1)
        {
            WardRoom(p, "docentenkamer", "werken", r);
            var t = p.Add("table", (area.U0 + area.U1) / 2, midV, Math.Min(1.8, rw - 1.4), 0.9, FD, h: 0.75, area: area);
            if (t is not null)
                foreach (var dv in (ReadOnlySpan<double>)[-0.7, 0.7])
                    foreach (var du in (ReadOnlySpan<double>)[-0.5, 0.5])
                        p.Add("chair", t.U + du, t.V + dv, 0.45, 0.45, dv < 0 ? FB : FD, h: 0.9, area: area);
            p.Add("cabinet", left ? area.U0 + 0.3 : area.U1 - 0.3, midV, 1.2, 0.5, left ? FE : FW, h: 1.8, area: area);
            p.Add("coffee", left ? area.U0 + 0.4 : area.U1 - 0.4, area.V1 - 0.5, 0.6, 0.5, left ? FE : FW, h: 1.3, area: area);
            return;
        }
        WardRoom(p, "klaslokaal", "leren", r);
        p.Add("board", left ? area.U0 + 0.05 : area.U1 - 0.05, midV, Math.Min(3.2, rd - 0.8), 0.1, left ? FE : FW, h: 1.1, y0: 1.0, solid: false, color: 0x2c4a3c, area: area);
        var dirFace = left ? FW : FE;
        var sgn = left ? 1 : -1;
        var rows = Math.Max(1, Math.Min(3, Math.Floor((rd - 1.2) / 1.3)));
        var cols = Math.Max(1, Math.Min(2, Math.Floor((rw - 2.0) / 1.3)));
        var seats = new List<Item>();
        for (var c = 0; c < cols; c++)
            for (var q = 0; q < rows; q++)
            {
                double u = (left ? area.U0 + 1.9 : area.U1 - 1.9) + sgn * c * 1.3, v = midV + (q - (rows - 1) / 2) * 1.3;
                if (p.Add("desk", u, v, 1.2, 0.6, dirFace, h: 0.74, area: area) is null) continue;
                if (p.Add("chair", u + sgn * 0.65, v, 0.45, 0.45, dirFace, h: 0.85, area: area) is { } ch) seats.Add(ch);
            }
        p.NpcAt("leraar", left ? area.U0 + 0.95 : area.U1 - 0.95, midV, left ? FE : FW);
        Seat(p, "leerling", seats.Where((_, k) => k % 2 == 0).ToList(), 3);
    }

    private static void FillWard(Canvas p, Ward r, int i)
    {
        var left = r.Side < 0;
        var area = r.Area;
        double midV = (area.V0 + area.V1) / 2, rw = area.U1 - area.U0;
        if (i % 3 == 2)
        {
            WardRoom(p, "behandelkamer", "behandelen", r);
            p.Add("desk", (area.U0 + area.U1) / 2, area.V1 - 0.8, 1.4, 0.7, FD, h: 0.75, area: area);
            p.Add("chair", (area.U0 + area.U1) / 2, area.V1 - 1.5, 0.45, 0.45, FB, h: 0.9, area: area);
            p.Add("bed", left ? area.U0 + 1.0 : area.U1 - 1.0, area.V0 + 1.2, 1.9, 0.8, left ? FE : FW, h: 0.55, color: 0xe8eef2, area: area);
            p.Add("sink", left ? area.U0 + 0.35 : area.U1 - 0.35, area.V1 - 0.4, 0.5, 0.5, left ? FE : FW, h: 0.9, tag: "handen wassen", area: area);
            if (i % 2 == 0) p.NpcAt("arts", (area.U0 + area.U1) / 2, midV, FD);
            return;
        }
        WardRoom(p, "afdeling", "verplegen", r);
        for (var k = 0; k < Math.Min(2, Math.Floor((rw - 0.6) / 1.4)); k++)
            p.Add("bed", (left ? area.U0 + 1.0 : area.U1 - 1.0) + (left ? 1 : -1) * k * 0, midV + (k - 0.5) * 1.5, 2.0, 0.95, left ? FE : FW, h: 0.6, color: 0xe8eef2, area: area);
        p.Add("cabinet", left ? area.U1 - 0.3 : area.U0 + 0.3, midV, 0.8, 0.45, left ? FW : FE, h: 0.7, area: area);
        p.Add("sink", left ? area.U0 + 0.35 : area.U1 - 0.35, area.V1 - 0.4, 0.5, 0.5, left ? FE : FW, h: 0.9, tag: "handen wassen", area: area);
    }

    private static void FillOffice(Canvas p, Ward r, int i)
    {
        var left = r.Side < 0;
        var area = r.Area;
        var midV = (area.V0 + area.V1) / 2;
        if (i % 4 == 3)
        {
            WardRoom(p, "vergaderkamer", "vergaderen", r);
            var t = p.Add("table", (area.U0 + area.U1) / 2, midV, Math.Min(3.0, area.U1 - area.U0 - 1.4), 1.1, FD, h: 0.75, area: area);
            if (t is not null)
                foreach (var dv in (ReadOnlySpan<double>)[-0.85, 0.85])
                    foreach (var ddu in (ReadOnlySpan<double>)[-0.9, 0.9])
                        p.Add("chair", t.U + ddu, t.V + dv, 0.45, 0.45, dv < 0 ? FB : FD, h: 0.9, area: area);
            return;
        }
        WardRoom(p, "kantoorkamer", "werken", r);
        var du = (area.U0 + area.U1) / 2;
        var d = p.Add("desk", du, midV + 0.3, 1.6, 0.8, FD, h: 0.75, area: area);
        var c = d is not null ? p.Add("chair", du, midV + 1.05, 0.5, 0.5, FB, h: 0.9, area: area) : null;
        p.Add("cabinet", left ? area.U0 + 0.3 : area.U1 - 0.3, area.V1 - 1.0, 1.2, 0.5, left ? FE : FW, h: 1.9, area: area);
        p.Add("plant", left ? area.U1 - 0.4 : area.U0 + 0.4, area.V1 - 0.5, 0.5, 0.5, FD, h: 1.1, area: area);
        if (c is not null && i % 2 == 0) p.NpcAt("medewerker", c.U, c.V, c.Face, "sit", i);
    }

    private static void SchoolCorridor(Canvas p, string? sub, Wing w)
    {
        var hall = p.Hall;
        var width = p.W;
        var cu = hall.U0 + Math.Min(2.2, width / 3);
        if (p.Add("counter", cu, hall.V0 + 2.0, Math.Min(2.2, width - 2), 0.7, FD, h: 1.1, color: 0x6a5a48, area: w.Lobby) is not null)
        {
            p.NpcAt("baliemedewerker", cu, hall.V0 + 2.0 + 0.35 + 0.45, FD);
            p.UseAt("balie", cu, hall.V0 + 2.0 - 0.35 - 0.8, 1.4, face: FB, target: sub);
        }
        p.Run(w.Lobby, "right", "locker", 0.5, 0.5, hall.V0 + 1.2, w.VStart - 0.2, h: 1.9, gap: 0.02);
        foreach (var r in w.Rooms) FillClassroom(p, r, r.K);
        CorridorEnd(p, w);
        p.Add("plant", hall.U0 + 0.5, hall.V0 + 0.8, 0.6, 0.6, FD, h: 1.1);
        p.Palette = new Palette { Wall = 0xece6d6, Floor = 0x8a9a88, FloorPattern = 1, Accent = 0x3a7a4a, Ceil = 0xf4f4ee };
    }

    private static void HospitalCorridor(Canvas p, string? sub, Wing w)
    {
        var hall = p.Hall;
        var width = p.W;
        var mid = hall.U0 + width / 2;
        if (p.Add("counter", mid, hall.V0 + 2.0, Math.Min(2.6, width - 2), 0.7, FD, h: 1.1, color: 0x2e9a8a, area: w.Lobby) is not null)
        {
            p.NpcAt("baliemedewerker", mid, hall.V0 + 2.0 + 0.35 + 0.45, FD);
            p.UseAt("balie", mid, hall.V0 + 2.0 - 0.35 - 0.8, 1.4, face: FB, target: sub);
        }
        p.Add("coffee", hall.U0 + 0.4, hall.V0 + 1.0, 0.6, 0.5, FE, h: 1.3, area: w.Lobby);
        p.Run(w.Lobby, "right", "bench", 1.8, 0.45, hall.V0 + 1.2, w.VStart - 0.2, h: 0.45, color: 0x2e9a8a, gap: 0.3);
        foreach (var r in w.Rooms) FillWard(p, r, r.K);
        CorridorEnd(p, w);
        p.ScatterPeople("bezoeker", 1, "sit");
        p.Palette = new Palette { Wall = 0xe8f0f2, Floor = 0xb8c8cc, FloorPattern = 1, Accent = 0x2e9a8a, Ceil = 0xf6f8f8 };
    }

    private static void OfficeCorridor(Canvas p, Wing w)
    {
        var hall = p.Hall;
        var width = p.W;
        var ru = hall.U0 + width * (0.3 + p.Rnd() * 0.4);
        if (p.Add("counter", ru, hall.V0 + 2.0, Math.Min(3, width - 1.6), 0.7, FD, h: 1.1, color: 0x3a4a5a, area: w.Lobby) is not null)
        {
            p.NpcAt("receptionist", ru, hall.V0 + 2.0 + 0.35 + 0.4, FD);
            p.UseAt("balie", ru, hall.V0 + 2.0 - 0.35 - 0.8, 1.4, face: FB);
        }
        foreach (var r in w.Rooms) FillOffice(p, r, r.K + (r.Side < 0 ? 0 : 1));
        p.Add("copier", w.Cu, hall.V0 + 0.6, 0.8, 0.7, FD, h: 1.1, area: w.Lobby);
        CorridorEnd(p, w);
        p.Add("plant", hall.U0 + 0.5, hall.V0 + 0.6, 0.6, 0.6, FD, h: 1.2);
        p.Add("plant", hall.U1 - 0.5, hall.V0 + 0.6, 0.6, 0.6, FD, h: 1.2);
        p.Palette = new Palette { Wall = 0xd4e4ee, Floor = 0x6f8aa8, FloorPattern = 1, Accent = 0x3a6ad8, Ceil = 0xf4f5f7 };
    }

    private static void Classroom(Canvas p, string? sub)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        var mid = hall.U0 + w / 2;
        if (HasCorridorRoom(p) && CorridorWing(p) is { } wing)
        {
            SchoolCorridor(p, sub, wing);
            return;
        }
        double dv = hall.V0 + 2.2, cu = hall.U0 + Math.Min(2.2, w / 3);
        if (p.Add("counter", cu, dv, Math.Min(2.2, w - 2), 0.7, FD, h: 1.1, color: 0x6a5a48, area: hall) is not null)
        {
            p.NpcAt("baliemedewerker", cu, dv + 0.35 + 0.45, FD);
            p.UseAt("balie", cu, dv - 0.35 - 0.8, 1.4, face: FB, target: sub);
        }
        var room = BackRoom(p, Math.Min(5.8, Math.Max(4.2, d * 0.5)), "klaslokaal", "leren", 0.3);
        var cls = room?.Area ?? hall with { V0 = hall.V0 + 3.6 };
        p.Run(hall, "left", "locker", 0.5, 0.5, hall.V0 + 3.0, (room?.V0 ?? hall.V0 + 5.0) - 0.4, h: 1.9, gap: 0.02);
        p.Add("board", mid, hall.V1 - 0.05, Math.Min(4.2, w - 1.2), 0.1, FD, h: 1.1, y0: 1.0, solid: false, color: 0x2c4a3c, area: cls);
        var seats = new List<Item>();
        for (var v = cls.V0 + 1.5; v < cls.V1 - 1.6; v += 2.0)
            for (var u = hall.U0 + 1.4; u <= hall.U1 - 1.2; u += 1.9)
            {
                if (p.Add("desk", u, v, 1.2, 0.6, FB, h: 0.74, area: cls) is null) continue;
                if (p.Add("chair", u, v - 0.65, 0.45, 0.45, FB, h: 0.85, area: cls) is { } c) seats.Add(c);
            }
        p.Add("cabinet", hall.U1 - 0.3, cls.V1 - 0.6, 0.5, 1.0, FW, h: 1.8, area: cls);
        p.NpcAt("leraar", mid, cls.V1 - 1.0, FD);
        Seat(p, "leerling", seats.Where((_, i) => i % 2 == 0).ToList(), 5);
        p.Add("plant", hall.U1 - 0.5, hall.V0 + 0.8, 0.6, 0.6, FW, h: 1.1);
        p.Palette = new Palette { Wall = 0xece6d6, Floor = 0x8a9a88, FloorPattern = 1, Accent = 0x3a7a4a, Ceil = 0xf4f4ee };
    }

    private static void Hospital(Canvas p, string? sub)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        var mid = hall.U0 + w / 2;
        if (HasCorridorRoom(p) && CorridorWing(p) is { } wing)
        {
            HospitalCorridor(p, sub, wing);
            return;
        }
        double dv = hall.V0 + 2.4, cw = Math.Min(2.6, w - 2);
        if (p.Add("counter", mid, dv, cw, 0.7, FD, h: 1.1, color: 0x2e9a8a, area: hall) is not null)
        {
            p.NpcAt("baliemedewerker", mid, dv + 0.35 + 0.45, FD);
            p.UseAt("balie", mid, dv - 0.35 - 0.8, 1.4, face: FB, target: sub);
        }
        var ward = BackRoom(p, Math.Min(4.6, Math.Max(3.8, d * 0.42)), "afdeling", "verplegen", 0.75);
        var front = hall with { V1 = ward is not null ? ward.V0 - PartT / 2 : hall.V1 };
        var bw = Math.Min(2.0, w * 0.3);
        for (var v = hall.V0 + 4.6; v < front.V1 - 1.2; v += 1.8)
        {
            p.Add("bench", hall.U0 + w * 0.22, v, bw, 0.5, FB, h: 0.45, color: 0x2e9a8a, area: front);
            p.Add("bench", hall.U1 - w * 0.22, v, bw, 0.5, FB, h: 0.45, color: 0x2e9a8a, area: front);
        }
        p.Add("coffee", hall.U0 + 0.4, hall.V0 + 1.0, 0.6, 0.5, FE, h: 1.3);
        p.Add("sink", hall.U1 - 0.4, hall.V0 + 1.0, 0.5, 0.5, FW, h: 0.9, tag: "handen wassen");
        if (ward is not null)
        {
            var i = 0;
            for (var u = hall.U0 + 1.0; u <= hall.U1 - 1.0 && i < 4; u += 1.8, i++)
            {
                p.Add("bed", u, ward.V1 - 1.1, 0.95, 2.0, FD, h: 0.6, color: 0xe8eef2, area: ward.Area);
                if (i % 2 == 0) p.Add("cabinet", u + 0.9, ward.V1 - 0.3, 0.5, 0.4, FD, h: 0.7, area: ward.Area);
            }
            p.NpcAt("arts", mid, ward.V0 + 1.0, FB);
        }
        else p.NpcAt("arts", hall.U1 - 1.2, hall.V0 + 2.6, FW);
        p.ScatterPeople("bezoeker", Math.Min(3, Math.Floor(w * d / 35)), "sit");
        p.Add("plant", hall.U0 + 0.5, hall.V0 + 2.2, 0.6, 0.6, FE, h: 1.2);
        p.Palette = new Palette { Wall = 0xe8f0f2, Floor = 0xb8c8cc, FloorPattern = 1, Accent = 0x2e9a8a, Ceil = 0xf6f8f8 };
    }

    // paintings along a wall
    private static void Paintings(Canvas p, string side, double from, double to, double step, double minW, double randW, double minH, double randH, double y0)
    {
        for (var a = from; a < to; a += step)
            p.OnWall(p.Hall, side, "painting", a, minW + p.Rnd() * randW, 0.04, h: minH + p.Rnd() * randH, y0: y0, solid: false, color: PosterColors[p.Index(PosterColors.Length)]);
    }

    private static void Museum(Canvas p, string? sub)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        var mid = hall.U0 + w / 2;
        var right = true;
        var cu = hall.U1 - 1.2;
        var desk = p.Add("counter", cu, hall.V0 + 2.0, 1.8, 0.6, FW, h: 1.05, color: 0x6a4a30, area: hall);
        if (desk is null)
        {
            right = false;
            cu = hall.U0 + 1.2;
            desk = p.Add("counter", cu, hall.V0 + 2.0, 1.8, 0.6, FE, h: 1.05, color: 0x6a4a30, area: hall);
        }
        if (desk is not null)
        {
            p.NpcAt("baliemedewerker", right ? hall.U1 - 0.45 : hall.U0 + 0.45, hall.V0 + 2.0, right ? FW : FE);
            p.UseAt("balie", right ? cu - 0.3 - 0.8 : cu + 0.3 + 0.8, hall.V0 + 2.0, 1.4, face: right ? FE : FW, target: sub);
        }
        p.Add("rug", mid, hall.V0 + d * 0.55, 1.6, Math.Max(2, d - 5), FD, h: 0.02, solid: false, color: 0x8a2a2a, tag: "loper");
        for (var v = hall.V0 + 3.8; v < hall.V1 - 1.6; v += 2.6)
            foreach (var f in (ReadOnlySpan<double>)[0.28, 0.72])
                p.Add("showcase", hall.U0 + w * f, v, Math.Min(1.4, w * 0.18), 0.7, FD, h: 1.1, glass: true, color: 0x5a4a3a);
        Paintings(p, "back", hall.U0 + 1.4, hall.U1 - 0.8, 2.4, 0.9, 0.6, 0.7, 0.4, 1.2);
        Paintings(p, "left", hall.V0 + 3.6, hall.V1 - 0.8, 2.4, 0.9, 0.6, 0.7, 0.4, 1.2);
        Paintings(p, "right", hall.V0 + 3.6, hall.V1 - 0.8, 2.4, 0.9, 0.6, 0.7, 0.4, 1.2);
        p.Add("bench", mid, hall.V1 - 1.2, Math.Min(1.8, w * 0.3), 0.5, FD, h: 0.45);
        if (w >= 10)
        {
            p.Add("pillar", hall.U0 + w * 0.25, hall.V0 + d * 0.5, 0.6, 0.6, FD, h: p.Height);
            p.Add("pillar", hall.U0 + w * 0.75, hall.V0 + d * 0.5, 0.6, 0.6, FD, h: p.Height);
        }
        p.ScatterPeople("suppoost", 1);
        p.ScatterPeople("museumbezoeker", Math.Min(4, Math.Max(1, Math.Floor(w * d / 28))));
        p.Palette = new Palette { Wall = 0xefece4, Floor = 0xb0a898, FloorPattern = 1, Accent = 0x6a4a30, Ceil = 0xf6f3ec, Lamp = new LampLook(0xfff4dc, false) };
    }

    private static void Cinema(Canvas p, string? sub)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        var mid = hall.U0 + w / 2;
        var screen = BackRoom(p, Math.Min(8.5, d - 4.6), "zaal", "kijken", 0.5, 1.4);
        var fv1 = screen is not null ? screen.V0 - PartT / 2 : hall.V0 + Math.Min(4.4, d * 0.4);
        var front = hall with { V1 = fv1 };
        var tu = hall.U0 + Math.Min(2.0, w * 0.3);
        if (p.Add("counter", tu, hall.V0 + 2.0, Math.Min(2.0, w * 0.4), 0.7, FD, h: 1.1, color: 0x7a1e2a, area: front) is not null)
        {
            p.NpcAt("baliemedewerker", tu, hall.V0 + 2.0 + 0.35 + 0.45, FD);
            p.UseAt("balie", tu, hall.V0 + 2.0 - 0.35 - 0.8, 1.4, face: FB, target: sub);
        }
        p.Add("coffee", hall.U1 - 0.5, hall.V0 + 2.0, 0.6, 0.5, FW, h: 1.3, area: front);
        p.Add("fridge", hall.U1 - 0.5, hall.V0 + 3.0, 0.7, 0.7, FW, h: 1.2, color: 0xe8e0d0, tag: "popcorn", area: front);
        if (p.Add("bench", hall.U1 - 1.8, fv1 - 0.6, 1.4, 0.5, FD, h: 0.45, color: 0x7a1e2a, area: front) is { } bench)
            p.NpcAt("filmbezoeker", bench.U, bench.V, FD, "sit");
        var room = screen?.Area ?? hall with { V0 = hall.V0 + 4.8 };
        p.Add("board", mid, hall.V1 - 0.05, w - 1.2, 0.1, FD, h: 2.2, y0: 0.9, solid: false, color: 0xdfe6f2, area: room);
        const double aisle = 1.2;
        var blockW = Math.Min(3.2, (w - aisle) / 2 - 0.1);
        var rows = new List<Item>();
        for (var v = room.V0 + 1.4; v < room.V1 - 2.6; v += 1.0)
            foreach (var side in (ReadOnlySpan<int>)[-1, 1])
                if (p.Add("pew", mid + side * (aisle / 2 + blockW / 2), v, blockW, 0.6, FB, h: 1.0, color: 0x8a2a2a, area: room) is { } it)
                    rows.Add(it);
        SitRows(p, "filmbezoeker", rows);
        p.Palette = new Palette { Wall = 0x4a2a30, Floor = 0x3a2428, FloorPattern = 1, Accent = 0x7a1e2a, Ceil = 0x2a1c20, Lamp = new LampLook(0xffd9a0, false) };
    }

    // every third row from the second gets someone
    private static void SitRows(Canvas p, string role, List<Item> rows)
    {
        var picked = rows.Where((_, i) => i % 3 == 1).Take(4).ToList();
        for (var i = 0; i < picked.Count; i++) p.NpcAt(role, picked[i].U, picked[i].V, FB, "sit", i);
    }

    private static void Aula(Canvas p)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        var mid = hall.U0 + w / 2;
        const double aisle = 1.4;
        p.Add("desk", mid, hall.V1 - 1.5, Math.Min(3.0, w - 2), 1.0, FD, h: 1.05, color: 0x4a2f1c);
        p.Add("flag", hall.U0 + 1.0, hall.V1 - 0.7, 0.2, 0.2, FE, h: 2.6);
        p.Add("flag", hall.U1 - 1.0, hall.V1 - 0.7, 0.2, 0.2, FW, h: 2.6);
        var blockW = Math.Min(4.4, (w - aisle - 1.8) / 2);
        var rows = new List<Item>();
        for (var v = hall.V0 + 3.0; v < hall.V1 - 3.6; v += 1.15)
            foreach (var side in (ReadOnlySpan<int>)[-1, 1])
                if (p.Add("pew", mid + side * (aisle / 2 + blockW / 2), v, blockW, 0.65, FB, h: 0.95, color: 0x5a3a2a) is { } it)
                    rows.Add(it);
        if (w >= 12)
            for (var v = hall.V0 + 4.2; v < hall.V1 - 4.6; v += 4.6)
                foreach (var u in (ReadOnlySpan<double>)[hall.U0 + 0.7, hall.U1 - 0.7])
                    p.Add("pillar", u, v, 0.6, 0.6, FD, h: p.Height);
        Paintings(p, "left", hall.V0 + 3.0, hall.V1 - 1.0, 2.2, 0.8, 0.5, 0.9, 0.4, 1.3);
        Paintings(p, "right", hall.V0 + 3.0, hall.V1 - 1.0, 2.2, 0.8, 0.5, 0.9, 0.4, 1.3);
        p.NpcAt("suppoost", hall.U1 - 0.9, hall.V0 + 1.0, FB);
        SitRows(p, "student", rows);
        p.ScatterPeople("bezoeker", Math.Min(2, Math.Floor(w * d / 60)));
        p.Palette = new Palette { Wall = 0xe9e3d3, Floor = 0x7a5a3c, FloorPattern = 0, Accent = 0x6a1f2a, Ceil = 0xf2eee2, Lamp = new LampLook(0xffedc8, true) };
    }

    private static void TownHall(Canvas p, string? sub)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        var mid = hall.U0 + w / 2;
        var room = BackRoom(p, Math.Min(7.2, d - 4.6), "raadzaal", "vergaderen", 0.5, 1.6);
        var fv1 = room is not null ? room.V0 - PartT / 2 : hall.V0 + Math.Max(3.4, Math.Min(4.6, d * 0.42));
        var front = hall with { V1 = fv1 };
        var cham = room?.Area ?? hall with { V0 = fv1 + 0.2 };
        double[] cu = w >= 8 ? [hall.U0 + w * 0.2, hall.U0 + w * 0.8] : [hall.U0 + w * 0.25];
        for (var i = 0; i < cu.Length; i++)
        {
            var u = cu[i];
            var cv = Math.Max(fv1 - 1.9, hall.V0 + 1.7);
            if (p.Add("counter", u, cv, Math.Min(2.2, w * 0.3), 0.7, FD, h: 1.1, color: 0x6a5a48, area: front) is null) continue;
            p.NpcAt("baliemedewerker", u, cv + 0.35 + 0.45, FD);
            if (i == 0) p.UseAt("balie", u, cv - 0.35 - 0.8, 1.4, face: FB, target: sub);
        }
        p.Run(front, "left", "bench", 1.8, 0.45, hall.V0 + 2.2, fv1 - 2.6, h: 0.45, gap: 0.3);
        p.Run(front, "right", "bench", 1.8, 0.45, hall.V0 + 2.2, fv1 - 2.6, h: 0.45, gap: 0.3);
        p.Add("plant", hall.U0 + 0.5, hall.V0 + 0.8, 0.6, 0.6, FD, h: 1.2);
        // the chamber
        var tw = Math.Min(6.4, w - 4);
        if (p.Add("table", mid, cham.V1 - 1.2, tw, 0.9, FD, h: 0.78, color: 0x5a3f2a, area: cham) is not null)
            for (var k = -1; k <= 1; k++) p.Add("chair", mid + k * Math.Min(1.4, tw / 3), cham.V1 - 1.2 + 0.75, 0.45, 0.45, FD, h: 0.95, area: cham);
        foreach (var side in (ReadOnlySpan<int>)[-1, 1])
        {
            var su = side < 0 ? cham.U0 + 1.6 : cham.U1 - 1.6;
            var len = Math.Max(2, Math.Min(5.0, cham.V1 - cham.V0 - 4.2));
            var sv = cham.V0 + 1.6 + len / 2;
            if (p.Add("table", su, sv, len, 0.8, FE, h: 0.76, color: 0x6a4a30, area: cham) is not null)
                for (var k = 0; k < 3; k++) p.Add("chair", su - side * 0.7, sv - len / 3 + k * len / 3, 0.45, 0.45, side < 0 ? FW : FE, h: 0.9, area: cham);
        }
        p.Add("flag", cham.U0 + 0.6, cham.V1 - 0.6, 0.2, 0.2, FE, h: 2.4, area: cham);
        p.Add("flag", cham.U1 - 0.6, cham.V1 - 0.6, 0.2, 0.2, FW, h: 2.4, area: cham);
        if (p.Add("bench", mid, cham.V0 + 1.0, Math.Min(2.4, w * 0.3), 0.5, FB, h: 0.45, area: cham) is { } gallery)
            p.NpcAt("bezoeker", gallery.U, gallery.V, FB, "sit");
        p.NpcAt("medewerker", mid, cham.V1 - 2.6, FD);
        p.ScatterPeople("bezoeker", Math.Min(2, Math.Floor(w * d / 50)));
        p.Palette = new Palette { Wall = 0xe6e0d0, Floor = 0x7a6a58, FloorPattern = 1, Accent = 0x2a3f6a, Ceil = 0xf2efe6, Lamp = new LampLook(0xf4f4ee, false) };
    }

    private static void Borg(Canvas p, string? sub)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        var mid = hall.U0 + w / 2;
        var room = BackRoom(p, Math.Min(6.4, d - 4.4), "eetzaal", "eten", 0.5, 1.4);
        var fv1 = room is not null ? room.V0 - PartT / 2 : hall.V1;
        var front = hall with { V1 = fv1 };
        var right = true;
        var cu = hall.U1 - 1.2;
        var desk = p.Add("counter", cu, hall.V0 + 2.0, 1.8, 0.6, FW, h: 1.05, color: 0x4a2f1c, area: front);
        if (desk is null)
        {
            right = false;
            cu = hall.U0 + 1.2;
            desk = p.Add("counter", cu, hall.V0 + 2.0, 1.8, 0.6, FE, h: 1.05, color: 0x4a2f1c, area: front);
        }
        if (desk is not null)
        {
            p.NpcAt("baliemedewerker", right ? hall.U1 - 0.45 : hall.U0 + 0.45, hall.V0 + 2.0, right ? FW : FE);
            p.UseAt("balie", right ? cu - 0.3 - 0.8 : cu + 0.3 + 0.8, hall.V0 + 2.0, 1.4, face: right ? FE : FW, target: sub);
        }
        p.Add("rug", mid, hall.V0 + (fv1 - hall.V0) * 0.55, 1.6, Math.Max(2, fv1 - hall.V0 - 3), FD, h: 0.02, solid: false, color: 0x7a2f2a, tag: "loper");
        for (var v = hall.V0 + 3.4; v < fv1 - 1.4; v += 2.6)
            foreach (var f in (ReadOnlySpan<double>)[0.22, 0.78])
                p.Add("showcase", hall.U0 + w * f, v, Math.Min(1.2, w * 0.16), 0.7, FD, h: 1.1, glass: true, color: 0x5a4a3a, area: front);
        Paintings(p, "left", hall.V0 + 3.0, fv1 - 0.8, 2.2, 0.8, 0.5, 0.9, 0.4, 1.2);
        Paintings(p, "right", hall.V0 + 3.4, fv1 - 0.8, 2.2, 0.8, 0.5, 0.9, 0.4, 1.2);
        if (room is not null)
        {
            var tw = Math.Min(5.4, w - 3);
            if (p.Add("table", mid, room.V0 + (room.V1 - room.V0) * 0.55, tw, 1.0, FD, h: 0.78, color: 0x5a3f2a, area: room.Area) is { } t)
                for (var k = 0; k < 4; k++)
                    foreach (var dv in (ReadOnlySpan<double>)[-0.8, 0.8])
                        p.Add("chair", t.U - tw / 2 + 0.7 + k * (tw - 1.4) / 3, t.V + dv, 0.45, 0.45, dv < 0 ? FB : FD, h: 0.95, area: room.Area);
            p.Run(room.Area, "back", "cabinet", 1.2, 0.5, room.U0 + 0.6, room.U1 - 0.6, h: 1.9, color: 0x4a2f1c, gap: 0.5, skip: 0.3);
            foreach (var u in (ReadOnlySpan<double>)[room.U0 + 0.5, room.U1 - 0.5])
                p.Add("candle", u, room.V0 + 0.8, 0.3, 0.3, u < mid ? FE : FW, h: 1.4, area: room.Area);
        }
        else p.Add("table", mid, hall.V1 - 2.0, Math.Min(4.0, w - 3), 1.0, FD, h: 0.78, color: 0x5a3f2a, area: front);
        p.Add("bench", mid, fv1 - 1.0, Math.Min(1.8, w * 0.3), 0.5, FD, h: 0.45, area: front);
        if (w >= 9)
        {
            p.Add("pillar", hall.U0 + w * 0.25, hall.V0 + (fv1 - hall.V0) * 0.5, 0.6, 0.6, FD, h: p.Height, area: front);
            p.Add("pillar", hall.U0 + w * 0.75, hall.V0 + (fv1 - hall.V0) * 0.5, 0.6, 0.6, FD, h: p.Height, area: front);
        }
        p.ScatterPeople("suppoost", 1);
        p.ScatterPeople("museumbezoeker", Math.Min(3, Math.Max(1, Math.Floor(w * d / 30))));
        p.Palette = new Palette { Wall = 0xd9cdb4, Floor = 0x5a4030, FloorPattern = 1, Accent = 0x7a2f2a, Ceil = 0xe6dcc6, Lamp = new LampLook(0xffe3b0, true) };
    }

    private static void Mill(Canvas p)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        var mid = hall.U0 + w / 2;
        var sw = Math.Min(1.8, Math.Max(1.0, Math.Min(w, d - 2.2) - 1.2));
        var stones = p.Add("machine", mid, hall.V0 + d * 0.58, sw, sw, FD, h: 1.0, color: 0x8c8a84);
        p.Run(hall, "back", "crate", 0.7, 0.5, hall.U0 + 0.3, hall.U1 - 0.3, h: 0.6, color: 0xcdb98a, gap: 0.05);
        p.Run(hall, "left", "crate", 0.7, 0.5, hall.V0 + 2.0, hall.V1 - 0.9, h: 0.6, color: 0xc2ac7c, gap: 0.05);
        p.Run(hall, "right", "crate", 0.7, 0.5, hall.V0 + 2.0, hall.V1 - 0.9, h: 0.6, color: 0xd2c08e, gap: 0.05);
        p.Add("barrel", hall.U0 + 0.5, hall.V0 + 1.0, 0.6, 0.6, FD, h: 0.9, color: 0x6a4a2e);
        var wb = p.Add("workbench", hall.U1 - 0.9, hall.V0 + 1.0, 1.4, 0.6, FD, h: 0.9);
        p.Run(hall, "back", "shelf", 1.0, 0.4, hall.U0 + 0.3, hall.U1 - 0.3, h: 1.9, color: 0x8a6a42, gap: 0.1, skip: 0.4);
        if (stones is not null) p.NpcAt("molenaar", stones.U, stones.V - sw / 2 - 0.55, FB);
        else if (wb is not null) p.NpcAt("molenaar", wb.U, wb.V + 0.8, FB);
        p.Palette = new Palette { Wall = 0xb89a6a, Floor = 0x7a5a3a, FloorPattern = 0, Accent = 0x8a2a2a, Ceil = 0x9a7a4a, Lamp = new LampLook(0xffe0a8, true) };
    }

    private static void Chapel(Canvas p)
    {
        var hall = p.Hall;
        var w = p.W;
        var mid = hall.U0 + w / 2;
        const double aisle = 1.2;
        p.Add("altar", mid, hall.V1 - 0.9, 1.4, 0.8, FD, h: 1.05);
        var blockW = Math.Min(2.6, (w - aisle - 1.0) / 2);
        var pews = new List<Item>();
        for (var v = hall.V0 + 2.8; v < hall.V1 - 2.6; v += 1.1)
            foreach (var side in (ReadOnlySpan<int>)[-1, 1])
                if (p.Add("pew", mid + side * (aisle / 2 + blockW / 2), v, blockW, 0.65, FB, h: 0.9) is { } it)
                    pews.Add(it);
        for (var i = 0; i < 4; i++) p.Add("candle", i % 2 == 1 ? hall.U1 - 0.4 : hall.U0 + 0.4, hall.V0 + 3 + i / 2 * 2.4, 0.3, 0.3, i % 2 == 1 ? FW : FE, h: 1.3);
        p.NpcAt("koster", mid + aisle / 2 + 0.4, hall.V1 - 1.9, FD);
        if (pews.Count > 0) p.NpcAt("bezoeker", pews[p.Index(pews.Count)].U, pews[0].V, FB, "sit");
        p.UseAt("kaars", hall.U0 + 1.0, hall.V0 + 3, 1.2, face: FW);
        p.Palette = new Palette { Wall = 0xe6dcc8, Floor = 0x8e8a82, FloorPattern = 2, Accent = 0xc9a04a, Ceil = 0xdcd2be };
    }

    private static void PrayerHall(Canvas p)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        var mid = hall.U0 + w / 2;
        int[] rugs = [0x2f5a7a, 0x7a2f3a, 0x3a6a4a];
        p.Add("rug", mid, hall.V0 + d * 0.55, Math.Max(2.4, w - 2.4), Math.Max(3, d - 5.2), FB, h: 0.02, solid: false, color: rugs[p.Index(3)]);
        p.Run(hall, "left", "bench", 2.0, 0.4, hall.V0 + 2.4, hall.V1 - 1.2, h: 0.45, gap: 0.4);
        p.Run(hall, "right", "bench", 2.0, 0.4, hall.V0 + 2.4, hall.V1 - 1.2, h: 0.45, gap: 0.4);
        p.Run(hall, "back", "bookcase", 1.0, 0.35, hall.U0 + 0.6, hall.U1 - 0.6, h: 2.0, gap: 0.3, skip: 0.6);
        p.Add("coatrack", hall.U1 - 0.4, hall.V0 + 0.6, 0.4, 0.3, FW, h: 1.7);
        p.Add("plant", hall.U0 + 0.6, hall.V0 + 0.9, 0.6, 0.6, FD, h: 1.2);
        p.NpcAt("koster", mid + 0.8, hall.V1 - 2.0, FD);
        p.ScatterPeople("bezoeker", Math.Min(2, Math.Floor(w * d / 60)), "sit");
        p.UseAt("rondkijken", mid, hall.V0 + 2.2, 1.4, face: FB);
        p.Palette = new Palette { Wall = 0xe8e2d2, Floor = 0x9a948a, FloorPattern = 2, Accent = 0x3a6a6a, Ceil = 0xdcd6c6 };
    }

    private static void Gym(Canvas p, string? sub)
    {
        Box? back = null;
        if (p.Stairs is null && p.D >= 12 && p.W >= 6)
            back = p.W >= 8
                ? BackRooms(p, 3, ("kleedkamer-dames", "kleden", 0.5), ("kleedkamer-heren", "kleden", 0.5))
                : BackRooms(p, 3, ("kleedkamer", "kleden", 1));
        var hall = back ?? p.Hall;
        double w = hall.U1 - hall.U0, d = hall.V1 - hall.V0;
        double cl = Math.Min(2.2, Math.Max(1.4, d * 0.3)), cv = hall.V0 + 1.4 + cl / 2;
        var right = true;
        var cu = hall.U1 - 1.5;
        var desk = p.Add("counter", cu, cv, cl, 0.7, FW, h: 1.1, color: 0x2a7a8a, area: hall);
        if (desk is null)
        {
            right = false;
            cu = hall.U0 + 1.5;
            desk = p.Add("counter", cu, cv, cl, 0.7, FE, h: 1.1, color: 0x2a7a8a, area: hall);
        }
        if (desk is not null)
        {
            p.NpcAt("baliemedewerker", right ? hall.U1 - 0.5 : hall.U0 + 0.5, cv, right ? FW : FE);
            p.UseAt("balie", right ? cu - 0.35 - 0.8 : cu + 0.35 + 0.8, cv, 1.4, face: right ? FE : FW, target: sub);
        }
        string mach = right ? "left" : "right", rackSide = right ? "right" : "left";
        p.Run(hall, "back", "mirror", 1.6, 0.1, hall.U0 + 0.5, hall.U1 - 0.5, h: 1.6, y0: 0.5, solid: false);
        p.Run(hall, mach, "machine", 0.9, 1.5, hall.V0 + 2.2, hall.V1 - 0.8, h: 1.3, color: 0x3a3f46, tag: "loopband", gap: 0.55);
        if (w >= 5) p.Run(hall, rackSide, "rack", 1.2, 0.5, cv + cl / 2 + 0.6, hall.V1 - 0.8, h: 1.2, color: 0x5a5f66, tag: "gewichten", gap: 0.5);
        var mu = hall.U0 + w * 0.5;
        if (w >= 6.8)
            for (var v = hall.V0 + 3.2; v < hall.V1 - 1.6; v += 2.0)
                p.Add("bench", mu, v, 1.4, 0.5, FD, h: 0.45, color: 0x2a7a8a, tag: "bankdrukken");
        p.Add("rug", mu, hall.V1 - 2.6, 2.4, 1.2, FD, h: 0.02, solid: false, color: 0x3a8a6a, tag: "mat");
        if (w >= 6) p.Run(hall, rackSide, "locker", 0.5, 0.5, hall.V0 + 0.4, cv - cl / 2 - 0.2, h: 1.9, gap: 0.02);
        p.Add("sink", right ? hall.U1 - 0.4 : hall.U0 + 0.4, hall.V1 - 0.45, 0.5, 0.5, right ? FW : FE, h: 0.9, tag: "waterpunt");
        p.Add("plant", hall.U0 + 0.5, hall.V0 + 0.8, 0.6, 0.6, FD, h: 1.2);
        p.Add("bench", hall.U0 + 0.5, hall.V0 + 1.4, 1.0, 0.45, FE, h: 0.45);
        p.ScatterPeople("sporter", Math.Min(5, Math.Max(2, Math.Floor(w * d / 14))), "stand", 0.9, hall);
        p.ScatterPeople("trainer", 1, "stand", 0.9, hall);
        p.Palette = new Palette { Wall = 0xe6eaea, Floor = 0x4a5058, FloorPattern = 1, Accent = 0x2a7a8a, Ceil = 0xdcdedf };
    }
}
