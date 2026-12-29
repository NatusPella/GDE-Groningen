namespace Gde.Baker.Interiors;

/// <summary>The floors of a flat, an office or a hotel and the homes and rooms behind their doors (game/js/interiorflat.js).</summary>
internal static class Flats
{
    private const int FD = LayoutGeometry.FaceDoor, FE = LayoutGeometry.FaceEast, FB = LayoutGeometry.FaceBack, FW = LayoutGeometry.FaceWest;
    public const int MinFloors = 3, MaxFloors = 16;
    private const double LobbyD = 2.8, GangHalf = 0.85, AptW = 3.6, AptMinD = 2.4, AptMinArea = 40, AptMaxArea = 110, AptEmpty = 0.12;
    private const double ShopFloorsMinM2 = 220;

    private static readonly string[] FamilyNames =
        ["Dijkhuis", "Brouwer", "Veenstra", "Hoekstra", "de Jonge", "Kuipers", "Bosma", "Wiersma", "Tuinstra", "Visscher", "Klaassens",
            "Pot", "Meester", "Zandvoort", "Haverkamp", "Oosterhof", "Mulder", "Schuur", "Drenth", "Bakker", "Ensing", "Lubbers"];

    private static Palette HotelPalette() => new() { Wall = 0xece3d2, Floor = 0x6e3a3a, FloorPattern = 0, Accent = 0x8a6a3a, Ceil = 0xf4f1ea };

    public static bool HasCoreFloors(string kind, string? sub, double area) => kind switch
    {
        "winkel" => area >= ShopFloorsMinM2,
        "kantoor" => true,
        "publiek" => sub is "gemeente" or "school" or "ziekenhuis" or "hotel" or "museum" or "zorg" or "universiteit" or "politie",
        _ => false,
    };

    /// <summary>The number of floors you can reach, the ground floor included.</summary>
    public static int FloorsOf(string kind, string? sub, bool stairs, bool core, double floors)
    {
        if (stairs || !(core || (kind == "woning" && sub == "appartement"))) return 1;
        var n = (int)Math.Min(MaxFloors, Math.Floor(floors != 0 ? floors : 1));
        return n >= MinFloors ? n : 1;
    }

    private static string Name(uint seed, int floor, int k)
    {
        var rnd = new Mulberry32(unchecked(seed ^ ((uint)(floor + 1) * 0x9e3779b1u) ^ ((uint)(k + 7) * 0x85ebca6bu)));
        return FamilyNames[(int)Math.Floor(rnd.Next() * FamilyNames.Length)];
    }

    private static uint CoreSeed(uint seed, int floor) => unchecked(seed ^ ((uint)(floor + 11) * 0x2c1b3c6du));
    private static uint ApartmentSeed(uint seed, int floor, int number) => unchecked(seed ^ ((uint)(floor + 3) * 0x27d4eb2fu) ^ ((uint)number * 0x165667b1u));

    private static double FloorHeight(InteriorPlan plan) => Math.Max(2.4, Math.Min(plan.Height, (plan.FloorH != 0 ? plan.FloorH : 3) - 0.15));

    /// <summary>The corridor of a floor in the hall of the ground floor, or null when it does not fit.</summary>
    private static Layout? Corridor(InteriorPlan plan, int floor, bool hotel = false, (double U, double V)? liftAt = null)
    {
        var hall = plan.Hall;
        double w = hall.U1 - hall.U0, d = hall.V1 - hall.V0;
        if (w < 2 * GangHalf + AptMinD || d < LobbyD + AptW) return null;
        var height = FloorHeight(plan);
        var p = new Canvas(hall, 0, 2.1, new Mulberry32(unchecked(plan.Seed ^ ((uint)floor * 0x27d4eb2fu))), height, 1, []);
        var vL = hall.V0 + LobbyD;
        // the corridor in the middle when there is room for a home on both sides, else along the left wall
        var both = w >= 2 * GangHalf + 2 * AptMinD;
        var uc = both ? (hall.U0 + hall.U1) / 2 : hall.U0 + GangHalf;
        double g0 = uc - GangHalf, g1 = uc + GangHalf;
        if (both) p.PlainWall('v', g0, vL, hall.V1);
        p.PlainWall('v', g1, vL, hall.V1);
        if (both) p.PlainWall('u', vL, hall.U0, g0);
        p.PlainWall('u', vL, g1, hall.U1);
        const double t = Canvas.PartitionT / 2;
        var gang = new Box(both ? g0 + t : hall.U0, g1 - t, vL, hall.V1);
        var lobby = new Box(hall.U0, hall.U1, hall.V0, vL - t);
        p.Rooms.Add(new Room("portiek", "portiek", lobby));
        p.Rooms.Add(new Room("gang", "gang", gang));
        // at the front the lift against the facade on one side, the door of the stairwell on the other
        var liftLeft = liftAt is { } at ? at.U < (hall.U0 + hall.U1) / 2 : !both || p.Rnd() < 0.5;
        var lift = p.Add("cubicle", liftAt?.U ?? (liftLeft ? hall.U0 + 0.8 : hall.U1 - 0.8), liftAt?.V ?? hall.V0 + 0.8, 1.4, 1.4, FB, h: 2.3, color: 0x9aa0a6, tag: "lift", area: lobby);
        var wall = liftLeft ? "right" : "left";
        var trap = p.OnWall(lobby, wall, "cabinet", hall.V0 + 1.3, 1.0, 0.08, h: 2.1, color: 0x6b5a4a, tag: "trapdeur");
        p.OnWall(lobby, wall, "noticeboard", hall.V0 + 2.1, 0.5, 0.04, h: 0.3, y0: 1.5, solid: false, color: 0xf2f0e6, tag: "verdieping");
        if (lift is not null) p.UseAt("lift", lift.U, lift.V + 1.25, 0.9, face: FD);
        if (trap is not null) p.UseAt("trap", trap.U + (liftLeft ? -0.75 : 0.75), trap.V, 0.9, face: liftLeft ? FE : FW);
        if (trap is not null && floor + 1 < plan.FlatFloors) p.UseAt("trapop", trap.U + (liftLeft ? -0.75 : 0.75), trap.V + 0.7, 0.6, face: liftLeft ? FE : FW);
        // the front doors along the corridor, with a plate and a bell
        var doors = new List<FlatDoor>();
        var k = 0;
        for (var v = vL + 1.2; v <= hall.V1 - 0.7; v += AptW)
            foreach (var side in both ? (string[])["left", "right"] : ["right"])
            {
                var door = p.OnWall(gang, side, "cabinet", v, 0.95, 0.08, h: 2.1, color: 0x5a3a2a, tag: "voordeur");
                if (door is null) continue;
                Item? Plate(double along) => p.OnWall(gang, side, "noticeboard", along, 0.3, 0.03, h: 0.14, y0: 1.45, solid: false, color: 0xd8c890, tag: "deurplaat");
                if (Plate(v + 0.7) is null && Plate(v - 0.7) is null)
                {
                    p.Items.Remove(door);
                    continue;
                }
                var number = floor * 100 + k + 1;
                var name = hotel ? "" : Name(plan.Seed, floor, k);
                p.UseAt("aanbellen", side == "left" ? gang.U0 + 0.6 : gang.U1 - 0.6, v, 0.8, face: side == "left" ? FW : FE, number: number, name: name);
                doors.Add(new FlatDoor(number, name, side, v));
                k++;
            }
        if (doors.Count == 0) return null;
        for (var v = vL + 1.8; v < hall.V1; v += AptW) p.Lamps.Add((uc, v));
        p.Lamps.Add(((hall.U0 + hall.U1) / 2, hall.V0 + LobbyD / 2));
        if (p.Rnd() < 0.5) p.NpcAt("bewoner", uc, vL + 1.2 + AptW * Math.Floor(p.Rnd() * Math.Max(1, doors.Count / 2.0)), FD);
        var layout = new Layout
        {
            Kind = hotel ? "publiek" : "woning", Sub = hotel ? "hotel" : "appartement", Seed = plan.Seed, Hall = p.Hall, Door = null, Height = height,
            Items = p.Items, Walls = p.Walls, Openings = p.Openings, Rooms = p.Rooms, Npc = p.Npc, Use = p.Uses, Lamps = p.Lamps,
            Palette = hotel ? HotelPalette() : new Palette { Wall = 0xe6e1d6, Floor = 0x8a8378, FloorPattern = 1, Accent = 0x5a6a7a, Ceil = 0xf2f0ea },
            Density = 1, Flat = new FlatInfo(floor, doors, hotel),
        };
        var start = p.Uses.FirstOrDefault(s => s.Id == "lift") ?? p.Uses.FirstOrDefault();
        return Generator.Valid(layout, start is null ? null : (start.U, start.V)) ? layout : null;
    }

    private static InteriorPlan AsFloor(InteriorPlan plan, Layout layout, int floor, int floors) => plan with
    {
        Layout = layout, DoorWidth = 0, Stairs = null, Height = layout.Height, Windows = [], Info = null, FlatFloor = floor, FlatFloors = floors,
    };

    /// <summary>The plan of floor <paramref name="floor"/> (1 and up), or null when the corridor does not fit.</summary>
    public static InteriorPlan? FloorPlan(InteriorPlan plan, int floor, int floors)
    {
        if (!(floor >= 1 && floor < floors)) return null;
        Layout? layout = null;
        if (plan.Core && plan.Sub == "hotel")
        {
            var lift = plan.Layout.Items.FirstOrDefault(it => it.Tag == "lift");
            layout = Corridor(plan, floor, true, lift is null ? null : (lift.U, lift.V));
        }
        if (plan.Core && layout is null) return CorePlan(plan, floor, floors);
        layout ??= Corridor(plan, floor);
        return layout is null ? null : AsFloor(plan, layout, floor, floors);
    }

    // a floor of its own of the same kind around the core of lift and stairs
    private static InteriorPlan? CorePlan(InteriorPlan plan, int floor, int floors)
    {
        var height = FloorHeight(plan);
        var seed = CoreSeed(plan.Seed, floor);
        var groundLift = plan.Layout.Items.FirstOrDefault(it => it.Tag == "lift");
        var spec = new LayoutSpec
        {
            Kind = plan.Kind, Sub = plan.Sub, Seed = seed, Hall = plan.Hall, DoorWidth = plan.DoorWidth, DoorHeight = 2.1, Height = height,
            Look = plan.Look, Profile = plan.Profile, LiftCore = new LiftCore(floor + 1 < floors, true, groundLift is null ? null : groundLift.U < 0),
        };
        // a floor that fails the audit from the lift gets another layout; at last an empty one with only the core
        Layout? layout = null;
        for (var k = 0; k < 4 && layout is null; k++)
        {
            var t = Generator.Generate(k < 3 ? spec with { Seed = unchecked(seed + (uint)(k * 0x9e37)) } : spec with { NoFill = true });
            var lift = t?.Use.FirstOrDefault(u => u.Id == "lift");
            if (lift is not null && (k == 3 || WalkAudit.Audit(t!, [], (lift.U, lift.V)).Count == 0)) layout = t;
        }
        if (layout is null) return null;
        layout.Npc = layout.Npc.Where((_, i) => i % 2 == 0).ToList();
        layout.CoreFloor = floor;
        return AsFloor(plan, layout, floor, floors) with { Seed = seed };
    }

    private static double ApartmentArea(InteriorPlan plan, int doors)
    {
        double w = plan.Hall.U1 - plan.Hall.U0, d = plan.Hall.V1 - plan.Hall.V0;
        var a = w * d * 0.8 / Math.Max(1, Math.Min(doors, Math.Ceiling(w * d / 85)));
        return Math.Min(w * d, Math.Max(AptMinArea, Math.Min(AptMaxArea, a)));
    }

    /// <summary>The home behind a door of the corridor, or null when none fits.</summary>
    public static InteriorPlan? Apartment(InteriorPlan plan, int floor, FlatDoor door, int doors = 4)
    {
        if (!(floor >= 1)) return null;
        if (plan.Core && plan.Sub == "hotel") return HotelRoom(plan, floor, door);
        var h = plan.Hall;
        double w = h.U1 - h.U0, d = h.V1 - h.V0;
        var area = ApartmentArea(plan, doors);
        var seed = ApartmentSeed(plan.Seed, floor, door.Number);
        var aw = Math.Min(w, Math.Max(6.5, Math.Min(10, Math.Sqrt(area) * 0.95)));
        var ad = Math.Min(d, Math.Max(7.5, area / aw));
        var u0 = Math.Min(Math.Max(-aw / 2, h.U0), h.U1 - aw);
        var hall = new Box(u0, u0 + aw, h.V0, h.V0 + ad);
        if (hall.U0 > -0.8 || hall.U1 < 0.8) return null;
        var height = FloorHeight(plan);
        var layout = Generator.Generate(new LayoutSpec
        {
            Kind = "woning", Seed = seed, Hall = hall, DoorWidth = 1.0, DoorHeight = 2.1, Height = height,
            Profile = new Profile("apartments", plan.Era, 1, aw * ad, doors, null, false),
        });
        if (layout is null) return null;
        var rnd = new Mulberry32(seed ^ 0x3c6ef372);
        var empty = rnd.Next() < AptEmpty;
        if (empty) layout.Npc = [];
        // the front door from inside and the spot to leave by
        layout.Items.Add(FrontDoor(hall));
        layout.Use.Add(new Use("gang", 0, hall.V0 + 0.6, 0.8, FD, Number: door.Number));
        layout.Apartment = new ApartmentInfo(floor, door.Number, door.Name, empty, Js.Round(aw * ad), false);
        return plan with
        {
            Layout = layout, Hall = hall, DoorWidth = 0, Stairs = null, Height = layout.Height, Windows = [], Info = null, Seed = seed, FlatFloor = floor,
        };
    }

    private static Item FrontDoor(Box hall) => new()
    {
        Type = "cabinet", U = 0, V = hall.V0 + 0.04, W = 0.95, D = 0.08, H = 2.1, Face = FB, Solid = false, Y0 = 0, Color = 0x5a3a2a, Tag = "voordeur",
    };

    // a double bed with night stands, a wardrobe, a desk, a tv and a small bathroom at the front left
    private static InteriorPlan? HotelRoom(InteriorPlan plan, int floor, FlatDoor door)
    {
        var h = plan.Hall;
        var seed = ApartmentSeed(plan.Seed, floor, door.Number);
        double w = Math.Min(4.6, h.U1 - h.U0), d = Math.Min(6.2, h.V1 - h.V0);
        var u0 = Math.Min(Math.Max(-w / 2, h.U0), h.U1 - w);
        var hall = new Box(u0, u0 + w, h.V0, h.V0 + d);
        if (hall.U0 > -0.8 || hall.U1 < 0.8 || w < 3.4 || d < 4.6) return null;
        var height = FloorHeight(plan);
        var rnd = new Mulberry32(seed ^ 0x1b873593);
        var p = new Canvas(hall, 1.0, 2.1, new Mulberry32(seed), height, 1);
        int[] fabrics = [0x8a2f3a, 0x2f5a7a, 0x3f6a4a, 0x8a6a2a];
        var fabric = fabrics[(int)Math.Floor(rnd.Next() * 4)];
        double bu = Math.Min(-0.7, hall.U0 + 1.7), bv = hall.V0 + 2.0;
        var bath = new Box(hall.U0, bu - Canvas.PartitionT / 2, hall.V0, bv - Canvas.PartitionT / 2);
        p.PlainWall('u', bv, hall.U0, bu);
        p.PlainWall('v', bu, hall.V0, bv - 1.0);
        p.Rooms.Add(new Room("badkamer", "bad", bath));
        p.Rooms.Add(new Room("kamer", "slapen", new Box(hall.U0, hall.U1, bv + Canvas.PartitionT / 2, hall.V1)));
        p.Add("cubicle", hall.U0 + 0.45, hall.V0 + 0.5, 0.7, 0.8, FE, h: 0.8, color: 0xf4f4f2, tag: "toilet", area: bath);
        p.OnWall(bath, "left", "sink", hall.V0 + 1.45, 0.7, 0.45, h: 0.9, color: 0xf4f4f2);
        p.OnWall(bath, "left", "mirror", hall.V0 + 1.45, 0.7, 0.05, h: 0.7, y0: 1.2, solid: false);
        var bedU = Math.Max(hall.U0 + 1.3, Math.Min(hall.U1 - 1.3, 0));
        p.Add("bed", bedU, hall.V1 - 1.05, 1.6, 2.0, FD, h: 0.55, color: fabric);
        foreach (var s in (ReadOnlySpan<int>)[-1, 1]) p.Add("cabinet", bedU + s * 1.05, hall.V1 - 0.25, 0.45, 0.45, FD, h: 0.55, color: 0x6b4a32);
        p.OnWall(hall, "right", "wardrobe", hall.V0 + 0.9, 1.2, 0.55, h: 2.1, color: 0x6b4a32);
        p.OnWall(hall, "right", "desk", hall.V0 + 2.7, 1.3, 0.55, h: 0.75, color: 0x6b4a32);
        p.Add("chair", hall.U1 - 1.05, hall.V0 + 2.7, 0.5, 0.5, FE, h: 0.9, color: fabric);
        p.OnWall(hall, "left", "tv", bv + 1.3, 1.0, 0.12, h: 0.6, y0: 1.0, solid: false);
        p.OnWall(hall, "back", "painting", bedU, 0.9, 0.04, h: 0.5, y0: 1.45, solid: false, color: 0x5a7a8a);
        p.Lamps.Add((bedU, hall.V0 + d * 0.6));
        p.Lamps.Add((hall.U0 + 0.9, hall.V0 + 1.0));
        p.Items.Add(FrontDoor(hall));
        p.UseAt("gang", 0, hall.V0 + 0.6, 0.8, face: FD, number: door.Number);
        var layout = new Layout
        {
            Kind = "publiek", Sub = "hotel", Seed = seed, Hall = p.Hall, Door = null, Height = height, Items = p.Items, Walls = p.Walls, Openings = p.Openings,
            Rooms = p.Rooms, Npc = p.Npc, Use = p.Uses, Lamps = p.Lamps, Palette = HotelPalette(), Density = 1,
            Apartment = new ApartmentInfo(floor, door.Number, "", true, Js.Round(w * d), true),
        };
        return plan with { Layout = layout, Hall = hall, DoorWidth = 0, Stairs = null, Height = height, Windows = [], Info = null, Seed = seed, FlatFloor = floor };
    }
}
