namespace Gde.Baker.Interiors;

/// <summary>The second floor above a stair (game/js/interiorupper.js): bedrooms, an open office, hotel rooms or more shop floor.</summary>
internal static class Upper
{
    private const int FD = LayoutGeometry.FaceDoor, FE = LayoutGeometry.FaceEast, FB = LayoutGeometry.FaceBack, FW = LayoutGeometry.FaceWest;
    private const double StairLanding = Planner.Landing;

    private static void Bedroom(Canvas p, int fabric, int fabric2)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        var left = p.Rnd() < 0.5;
        p.Add("bed", left ? hall.U0 + 1.1 : hall.U1 - 1.1, hall.V0 + d * 0.5 + 0.5, 2.0, 1.6, left ? FE : FW, h: 0.55, color: fabric);
        p.Run(hall, "front", "wardrobe", 1.4, 0.55, hall.U0 + 0.4, hall.U1 - 0.4, h: 2.1, gap: 0.1, skip: 0.3);
        p.Add("cabinet", left ? hall.U0 + 0.3 : hall.U1 - 0.3, hall.V0 + d * 0.5 - 0.9, 0.5, 0.4, left ? FE : FW, h: 0.5);
        p.Add("table", hall.U0 + w * 0.5, hall.V1 - 0.6, 1.4, 0.7, FD, h: 0.75);
        p.Add("chair", hall.U0 + w * 0.5, hall.V1 - 1.25, 0.45, 0.45, FB, h: 0.9);
        if (p.Chance(0.8)) p.Add("cubicle", left ? hall.U1 - 0.7 : hall.U0 + 0.7, hall.V0 + 0.9, 1.2, 1.4, left ? FW : FE, h: 2.2, tag: "wc");
        p.Add("rug", hall.U0 + w * 0.5, hall.V0 + d * 0.5, 2.4, 2.0, FD, h: 0.02, solid: false, color: fabric2);
        p.Add("plant", hall.U1 - 0.5, hall.V1 - 0.8, 0.6, 0.6, FD, h: 1.2);
        p.Rooms.Add(new Room("slaapkamer", "slapen", hall));
        if (p.Chance(0.4)) p.NpcAt("bewoner", hall.U0 + w * 0.5, hall.V0 + d * 0.5 - 1.6, FB);
    }

    private static void Office(Canvas p)
    {
        var hall = p.Hall;
        var seats = new List<Item>();
        for (var v = hall.V0 + 1.2; v < hall.V1 - 1.2; v += 2.4)
            for (var u = hall.U0 + 1.2; u < hall.U1 - 1.2; u += 2.2)
            {
                if (!p.Chance(0.85)) continue;
                if (p.Add("desk", u, v, 1.5, 0.8, FD, h: 0.75) is null) continue;
                if (p.Add("chair", u, v + 0.75, 0.5, 0.5, FB, h: 0.9) is { } c) seats.Add(c);
            }
        p.Add("copier", hall.U1 - 0.5, hall.V0 + 0.6, 0.8, 0.7, FW, h: 1.1);
        p.Add("plant", hall.U0 + 0.5, hall.V0 + 0.6, 0.6, 0.6, FD, h: 1.2);
        for (var i = 0; i < Math.Min(3, seats.Count); i++) p.NpcAt("medewerker", seats[i].U, seats[i].V, seats[i].Face, "sit", i);
    }

    private static void Hotel(Canvas p, int fabric)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        for (var i = 0; i < 2; i++) p.Add("bed", i == 1 ? hall.U1 - 1.2 : hall.U0 + 1.2, hall.V0 + d * 0.55, 2.0, 1.4, i == 1 ? FW : FE, h: 0.55, color: fabric);
        p.Run(hall, "front", "wardrobe", 1.4, 0.55, hall.U0 + 0.4, hall.U1 - 0.4, h: 2.1, gap: 0.1, skip: 0.4);
        p.Add("table", hall.U0 + w * 0.5, hall.V1 - 0.6, 1.2, 0.7, FD, h: 0.75);
        p.Add("tv", hall.U0 + w * 0.5, hall.V0 + 0.3, 1.1, 0.4, FB, h: 0.9);
        p.Rooms.Add(new Room("kamer", "slapen", hall));
    }

    private static void Shop(Canvas p, string? sub, int accent)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        p.Run(hall, "back", "shelf", 1.0, 0.45, hall.U0, hall.U1, h: 1.9, color: accent, row: 0.5, skip: 0.1);
        p.Run(hall, "front", "shelf", 1.0, 0.45, hall.U0, hall.U1, h: 1.9, color: accent, row: 0.5, skip: 0.1);
        for (var v = hall.V0 + 2.2; v < hall.V1 - 2.2; v += 2.4)
        {
            if (sub == "kleding") p.Add("rack", hall.U0 + w / 2, v, Math.Min(1.6, w * 0.3), 0.5, FD, h: 1.6, color: accent);
            else p.Add("gondola", hall.U0 + w / 2, v, Math.Min(1.6, w * 0.3), 0.7, FD, h: 0.9, color: accent, row: 0.5, items: 0.2);
        }
        p.ScatterPeople("klant", Math.Min(2, Math.Floor(w * d / 40)));
    }

    /// <summary>The upper layout for a ground layout with a stair, or null (then the building has no upper floor).</summary>
    public static Layout? Generate(string kind, string? sub, uint seed, Box hall, double doorWidth, double doorHeight, double height2, Look? look, Layout ground, Stair st)
    {
        if (kind is not ("winkel" or "woning" or "kantoor" or "publiek" or "horeca")) return null;
        var hole = new Box(st.U0, st.U1, st.VBot, st.VRamp);
        List<Box> reserved = [new(Math.Max(hall.U0, st.U0 - 1.2), Math.Min(hall.U1, st.U1 + 1.2), st.VRamp - 0.2, st.VTop), hole];
        foreach (var density in (ReadOnlySpan<double>)[1, 0.6, 0.3, 0])
        {
            var p = new Canvas(hall, doorWidth, doorHeight, new Mulberry32(seed ^ 0x51ed270b), height2, density, [.. reserved]);
            var fabric = look?.Fabric ?? 0x8a2a2a;
            const int fabric2 = 0xcbb894;
            switch (kind)
            {
                case "winkel": Shop(p, sub, ground.Palette.Accent); break;
                case "kantoor": Office(p); break;
                case "publiek": Hotel(p, fabric); break;
                default: Bedroom(p, fabric, fabric2); break;
            }
            p.Palette = ground.Palette;
            Generator.Decorate(p, kind);
            p.LampGrid();
            var layout = new Layout
            {
                Kind = kind, Sub = sub, Seed = seed, Hall = p.Hall, Door = null, Height = height2,
                Items = p.Items, Walls = p.Walls, Openings = p.Openings, Rooms = p.Rooms, Npc = p.Npc, Use = p.Uses, Lamps = p.Lamps,
                Palette = ground.Palette, Density = density,
                Rails = [new Wall(st.Inner - 0.03, st.Inner + 0.03, st.VBot, st.VRamp, 0.95), new Wall(st.U0, st.U1, st.VBot - 0.06, st.VBot, 0.95)],
                Blocks = [hole],
            };
            static bool Overlap(Box a, Box b) => a.U0 < b.U1 && a.U1 > b.U0 && a.V0 < b.V1 && a.V1 > b.V0;
            layout.Npc = layout.Npc.Where(n => (n.Pose == "sit" || !layout.Items.Any(it => it.Solid && Overlap(WalkAudit.Body(n), it.Rect)))
                                               && !layout.Walls.Any(w => Overlap(WalkAudit.Body(n), w.Box))).ToList();
            (double, double) origin = ((st.U0 + st.U1) / 2, st.VRamp + StairLanding / 2);
            Generator.Repair(layout, origin);
            if (Generator.Valid(layout, origin)) return layout;
        }
        return null;
    }
}
