namespace Gde.Baker.Interiors;

internal static partial class Recipes
{
    // The communal entrance of an apartment building with the ground-floor flat behind it.
    private static void Apartment(Canvas p)
    {
        var hall = p.Hall;
        var w = p.W;
        var lobbyEnd = hall.V0 + 2.6;
        p.Run(hall, "left", "locker", 0.45, 0.35, hall.V0 + 1.7, lobbyEnd - 0.15, h: 1.1, color: 0x9a9ea4);
        var lift = p.Profile is { Floors: >= 3 } && w >= 4.2
            ? p.Add("cubicle", hall.U1 - 0.75, hall.V0 + 1.6, 1.3, 1.3, FW, h: 2.3, color: 0x9aa0a6, tag: "lift")
            : null;
        if (lift is not null) p.UseAt("lift", lift.U - 1.15, lift.V, 0.9, face: FE);
        if (lift is not null) p.UseAt("trapop", lift.U - 1.15, lift.V + 1.0, 0.6, face: FE);
        else
        {
            p.Add("bike", hall.U1 - 0.4, hall.V0 + 2.0, 1.5, 0.5, FW, h: 1.0, color: 0x3a3c3e);
            p.Add("plant", hall.U1 - 0.4, lobbyEnd - 0.45, 0.5, 0.5, FW, h: 1.1);
        }
        p.Partition('u', lobbyEnd, hall.U0, hall.U1, hall.U0 + Math.Max(1.3, Math.Min(w * 0.4, w - 1.3)), 1.0);
        p.Rooms.Add(new Room("portiek", "portiek", new Box(hall.U0, hall.U1, hall.V0, lobbyEnd - PartT / 2)));
        var full = p.Hall;
        p.Hall = full with { V0 = lobbyEnd + PartT / 2 };
        Home(p, null);
        p.Hall = full;
    }

    private static readonly int[] BikeColors = [0xc2423a, 0x2f6fb8, 0x4f9a52, 0xd8a43a];

    // where along a wall a piece may go: an area, its side and the place along it
    private static Item? FirstFit(Canvas p, string type, double w, double d, double h, params (Box Area, string Side, double Along)[] spots)
    {
        foreach (var (area, side, along) in spots)
            if (p.OnWall(area, side, type, along, w, d, h) is { } it)
                return it;
        return null;
    }

    private static void HomeStyleExtras(Canvas p, Box living, Box? kitchen)
    {
        var st = p.Style;
        if (st is null) return;
        var hall = p.Hall;
        var away = kitchen ?? living;
        static double V(Box a, double k) => a.V0 + k;
        static double U(Box a, double f) => a.U0 + (a.U1 - a.U0) * f;
        if (st is "rij" or "hoek")
        {
            p.OnWall(living, "left", "bike", living.V0 + 1.5, 1.5, 0.45, h: 0.95, color: BikeColors[p.Index(BikeColors.Length)]);
            p.OnWall(hall, "right", "bootrack", hall.V0 + 1.35, 0.8, 0.3, h: 0.45);
        }
        if (st == "hoek")
        {
            var d = FirstFit(p, "desk", 1.2, 0.6, 0.75, (living, "right", V(living, 2.3)), (living, "left", V(living, 2.6)), (living, "right", V(living, 1.7)), (away, "right", V(away, 1.4)), (away, "left", V(away, 1.4)));
            if (d is not null) p.Add("chair", d.U + (d.Face == FW ? -0.65 : 0.65), d.V, 0.42, 0.42, d.Face == FW ? FE : FW, h: 0.9, area: d.V >= living.V1 ? away : living);
        }
        if (st is "half" or "vrij")
        {
            if (p.OnWall(living, st == "half" ? "right" : "left", "piano", living.V0 + 3.6, 1.4, 0.6, h: 1.2) is null)
                p.OnWall(away, "back", "piano", away.U0 + 1.5, 1.4, 0.6, h: 1.2);
        }
        if (st == "vrij")
        {
            var d = FirstFit(p, "desk", 1.3, 0.65, 0.75, (away, "right", V(away, 1.6)), (away, "left", V(away, 1.6)), (living, "right", V(living, 2.3)), (living, "left", V(living, 2.8)), (away, "right", V(away, 2.8)));
            if (d is not null) p.Add("chair", d.U + (d.Face == FW ? -0.7 : 0.7), d.V, 0.42, 0.42, d.Face == FW ? FE : FW, h: 0.9, area: d.V >= living.V1 ? away : living);
            p.Add("plant", hall.U1 - 0.45, hall.V1 - 0.5, 0.6, 0.6, FW, h: 1.2, area: away);
        }
        if (st == "boerderij")
        {
            double[] shares = [0.5, 0.8, 0.2, 0.65, 0.35, 0.92, 0.08];
            var spots = shares.Select(f => (away, "back", U(away, f))).Append((living, "right", V(living, 2.4))).Append((living, "left", V(living, 2.4))).ToArray();
            var stove = FirstFit(p, "stove", 0.6, 0.6, 1.0, spots);
            p.OnWall(hall, "right", "bootrack", hall.V0 + 1.35, 0.9, 0.3, h: 0.45);
            p.OnWall(living, "left", "bucket", living.V0 + 1.2, 0.4, 0.4, h: 0.65, color: 0xc8943c);
            if (stove is not null && p.Chance(0.8))
                p.NpcAt("boer", stove.U + (stove.Face == FW ? -0.9 : stove.Face == FE ? 0.9 : 0.9), stove.V - (stove.Face == FD ? 0.8 : 0), FB);
        }
        // an armchair beside the wall with a grandmother in it now and then
        if (st != "boerderij" && p.Chance(0.45))
            foreach (var (u, v, face) in (ReadOnlySpan<(double, double, int)>)[(hall.U1 - 0.75, living.V0 + 1.7, FW), (hall.U0 + 0.75, living.V0 + 1.7, FE)])
                if (p.Add("chair", u, v, 0.5, 0.5, face, h: 0.9, area: living) is not null)
                {
                    p.NpcAt("oma", u, v, face, "sit");
                    break;
                }
    }

    // a bigger home on one floor gets its rooms from the room planner
    private const double RoomsHomeMinW = 5.8, RoomsHomeMinD = 9.5;

    private static bool RoomsHome(Canvas p) => p.Profile is not null && p.Stairs is null && !p.OpenPlan && p.W >= RoomsHomeMinW && p.D >= RoomsHomeMinD;

    private static void RoomsHomeRecipe(Canvas p)
    {
        var hall = p.Hall;
        var look = p.Look;
        var era = p.Profile!.Era;
        var rp = RoomPlanner.Plan("woning", hall, Js.ToUint32(Math.Floor(p.Rnd() * 4294967295)), p.Profile with { Floors = 1 });
        RoomFill.ApplyWalls(p, rp);
        var living = rp.Rooms[0];
        var kitchen = rp.Rooms.FirstOrDefault(r => r.Role == "keuken");
        p.Add("coatrack", hall.U1 - 0.3, hall.V0 + 0.5, 0.4, 0.3, FW, h: 1.7);
        HomeStyleExtras(p, living.Area, kitchen?.Area);
        RoomFill.Furnish(p, rp, era);
        p.UseAt("rondkijken", hall.U0 + p.W / 2, hall.V0 + 2.0, 1.4, face: FB);
        var el = RoomFill.Era(era);
        p.Palette = new Palette
        {
            Wall = look?.Wall ?? 0xe8dcc4, Floor = era != 0 ? el.Floor : look?.Floor ?? 0x9a7448, FloorPattern = 0,
            Accent = look?.Accent ?? 0x8a3a3a, Ceil = 0xf4f0e8,
        };
    }

    private static void Home(Canvas p, string? sub)
    {
        if (sub == "studentenkamer")
        {
            Student(p);
            return;
        }
        if (sub == "appartement")
        {
            Apartment(p);
            return;
        }
        if (RoomsHome(p))
        {
            RoomsHomeRecipe(p);
            return;
        }
        var hall = p.Hall;
        double w = p.W, d = p.D;
        var look = p.Look;
        var living = hall with { V1 = hall.V0 + Math.Max(3.2, d * 0.55) };
        // the foot of a stair must not be walled off
        var back = d >= 7.5 && (p.Stairs is null || Math.Min(living.V1, p.Stairs.VBot - 1.4) >= hall.V0 + 2.6);
        if (back)
        {
            var pv = p.Stairs is not null ? Math.Min(living.V1, p.Stairs.VBot - 1.4) : living.V1;
            var doorU = hall.U0 + Math.Max(1.2, w * (0.25 + p.Rnd() * 0.3));
            double? wingU = w >= 6.2 ? hall.U0 + w * 0.58 : null;
            if (wingU is { } wu && Math.Abs(doorU - wu) < 1.6) doorU = wu - 1.6 >= hall.U0 + 0.9 ? wu - 1.6 : wu + 1.6;
            p.Partition('u', pv, hall.U0, hall.U1, doorU, 0.95);
            living = living with { V1 = pv - PartT / 2 };
            p.Rooms.Add(new Room("woonkamer", "wonen", new Box(hall.U0, hall.U1, hall.V0, living.V1)));
        }
        double ft = look?.Furniture ?? Math.Floor(p.Rnd() * 3); // 0 sofa, 1 bookcase, 2 table
        var tvU = hall.U0 + w * (0.3 + p.Rnd() * 0.4);
        var bv = living.V1;
        p.Add("tv", tvU, bv - 0.25, 1.1, 0.4, FD, h: 0.9, area: living);
        p.Add("sofa", tvU, bv - 2.6, 2.0, 0.9, FB, h: 0.85, color: p.PickFabric, area: living);
        p.Add("rug", tvU, bv - 1.6, 2.4, 2.2, FD, h: 0.02, solid: false, color: p.PickFabric2, area: living);
        p.Add("table", tvU, bv - 1.55, 1.0, 0.6, FD, h: 0.42, area: living);
        if (ft == 1 || p.Chance(0.6)) p.Run(living, "left", "bookcase", 1.0, 0.35, living.V0 + 2.2, living.V1 - 0.6, h: 2.0, skip: 0.3);
        if (ft == 2 || p.Chance(0.4)) p.Add("table", hall.U1 - 0.9, living.V0 + 3, 1.0, 1.0, FD, h: 0.75, area: living);
        p.Add("floorlamp", hall.U1 - 0.4, bv - 0.5, 0.4, 0.4, FD, h: 1.7, area: living);
        if (w >= 6 && d >= 9) p.Add("cubicle", hall.U0 + 0.7, hall.V0 + 0.85, 1.2, 1.4, FE, h: 2.2, tag: "wc", area: living);
        p.Add("plant", hall.U0 + 0.5, living.V0 + 0.8, 0.6, 0.6, FD, h: 1.2, area: living);
        p.Add("coatrack", hall.U1 - 0.3, hall.V0 + 0.5, 0.4, 0.3, FW, h: 1.7);
        if (back)
        {
            var area = hall with { V0 = living.V1 + PartT };
            p.Rooms.Add(new Room("keuken", "keuken", area));
            p.Run(area, "back", "kitchen", 0.9, 0.6, area.U0 + 0.2, Math.Min(area.U1 - 0.2, area.U0 + 4.2), h: 0.9, color: 0xdad6cc);
            p.Add("fridge", area.U0 + 0.5, area.V1 - 0.9, 0.7, 0.7, FD, h: 1.8, color: 0xe4e6e8, area: area);
            double tu = area.U0 + w * 0.5, tv = area.V0 + Math.Min(1.8, (area.V1 - area.V0) * 0.5);
            if (p.Add("table", tu, tv, 1.4, 0.9, FD, h: 0.75, area: area) is not null)
                foreach (var du in (ReadOnlySpan<double>)[-0.5, 0.5])
                {
                    p.Add("chair", tu + du, tv - 0.7, 0.42, 0.42, FB, h: 0.9, area: area);
                    p.Add("chair", tu + du, tv + 0.7, 0.42, 0.42, FD, h: 0.9, area: area);
                }
            // a bedroom when there is a second wing
            if (w >= 6.2 && area.V1 - area.V0 >= 3)
            {
                var mu = area.U0 + w * 0.58;
                p.Partition('v', mu, area.V0, area.V1, area.V0 + 1.2, 0.9);
                p.Rooms.Add(new Room("slaapkamer", "slapen", new Box(mu + PartT / 2, hall.U1, area.V0, area.V1)));
                var bz = area with { U0 = mu + PartT / 2 };
                p.Add("bed", bz.U1 - 1.1, bz.V1 - 1.1, 2.0, 1.6, FW, h: 0.55, color: p.PickFabric, area: bz);
                p.Add("wardrobe", bz.U0 + 0.8, bz.V1 - 0.4, 1.4, 0.55, FD, h: 2.1, area: bz);
                p.Add("cabinet", bz.U1 - 0.3, bz.V0 + 0.9, 0.5, 0.4, FW, h: 0.5, area: bz);
            }
            if (p.Chance(0.65)) p.NpcAt("bewoner", area.U0 + w * 0.3, area.V0 + 1.0, FB);
        }
        else if (p.Chance(0.65)) p.NpcAt("bewoner", tvU, bv - 2.6, FB, "sit");
        HomeStyleExtras(p, living, back ? hall with { V0 = living.V1 + PartT } : null);
        p.UseAt("rondkijken", hall.U0 + w / 2, hall.V0 + 2.0, 1.4, face: FB);
        p.Palette = new Palette { Wall = look?.Wall ?? 0xe8dcc4, Floor = look?.Floor ?? 0x9a7448, FloorPattern = 0, Accent = look?.Accent ?? 0x8a3a3a, Ceil = 0xf4f0e8 };
    }

    // A student house or room
    private static void Student(Canvas p)
    {
        var hall = p.Hall;
        double w = p.W, d = p.D;
        var look = p.Look;
        var dv = hall.V0 + Math.Max(2.4, d * 0.45);
        p.Add("bed", hall.U1 - 0.5, hall.V1 - 1.1, 2.0, 0.95, FW, h: 0.55, color: p.PickFabric);
        p.Add("cabinet", hall.U1 - 0.3, hall.V1 - 2.5, 0.5, 0.4, FW, h: 0.5);
        if (p.Add("desk", hall.U0 + 0.35, dv, 1.4, 0.65, FE, h: 0.75) is not null)
        {
            var ch = p.Add("chair", hall.U0 + 1.15, dv, 0.45, 0.45, FW, h: 0.9);
            if (ch is not null && p.Chance(0.85)) p.NpcAt("student", ch.U, ch.V, FW, "sit");
        }
        p.Run(hall, "left", "bookcase", 1.0, 0.35, dv + 1.2, hall.V1 - 0.6, h: 2.0, skip: 0.2);
        p.Run(hall, "back", "kitchen", 0.9, 0.6, hall.U0 + 0.2, Math.Min(hall.U1 - 2.4, hall.U0 + 3.6), h: 0.9, color: 0xdad6cc);
        p.Add("fridge", hall.U0 + w * 0.45, hall.V1 - 0.4, 0.7, 0.7, FD, h: 1.2, color: 0xe4e6e8, tag: "koelkast");
        double tu = hall.U0 + w * 0.5, tv = hall.V0 + 2.3;
        if (p.Add("table", tu, tv, 1.2, 0.8, FD, h: 0.75) is not null)
            foreach (var du in (ReadOnlySpan<double>)[-0.4, 0.4])
            {
                p.Add("chair", tu + du, tv - 0.65, 0.42, 0.42, FB, h: 0.9);
                p.Add("chair", tu + du, tv + 0.65, 0.42, 0.42, FD, h: 0.9);
            }
        p.Add("sofa", hall.U1 - 0.55, hall.V0 + 2.6, 1.8, 0.9, FW, h: 0.85, color: p.PickFabric2);
        p.Add("rug", tu, tv, 2.2, 1.8, FD, h: 0.02, solid: false, color: p.PickFabric2);
        p.Add("floorlamp", hall.U1 - 0.4, hall.V0 + 0.9, 0.4, 0.4, FD, h: 1.7);
        p.Add("plant", hall.U0 + 0.5, hall.V0 + 0.8, 0.6, 0.6, FD, h: 1.0);
        p.Add("coatrack", hall.U1 - 0.3, hall.V0 + 0.5, 0.4, 0.3, FW, h: 1.7);
        p.Add("bike", hall.U0 + 0.5, hall.V0 + 1.4, 1.7, 0.6, FE, h: 1.0, color: 0x3a6ad8);
        p.UseAt("rondkijken", hall.U0 + w / 2, hall.V0 + 1.2, 1.4, face: FB);
        p.Palette = new Palette { Wall = look?.Wall ?? 0xe6e0d0, Floor = look?.Floor ?? 0xa89070, FloorPattern = 0, Accent = look?.Accent ?? 0x4a7aa8, Ceil = 0xf4f0e8 };
    }
}
