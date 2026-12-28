namespace Gde.Baker.Interiors;

/// <summary>The walls of the rooms and the furniture per room and per era (game/js/interiorroomfill.js).</summary>
internal static class RoomFill
{
    private const int FD = LayoutGeometry.FaceDoor, FB = LayoutGeometry.FaceBack;

    public sealed record EraLook(int Floor, int? Fabric, string[] Extra);

    private static readonly EraLook[] Eras =
    [
        new(0x9a7448, null, []),
        new(0x6a4a30, 0x7a2a2a, ["piano", "bookcase"]),
        new(0x7d5a3a, 0x4a6a3a, ["bookcase", "cabinet"]),
        new(0xb8a27a, 0xc8943c, ["cabinet", "floorlamp"]),
        new(0x8a6a4a, 0x9a5a4a, ["cabinet", "plant", "floorlamp"]),
        new(0xcdb89a, 0x7a7a80, ["plant", "floorlamp"]),
    ];

    public static EraLook Era(int era) => era >= 0 && era < Eras.Length ? Eras[era] : Eras[0];

    private static (double W, double D, double H) EraSize(string type) => type switch
    {
        "piano" => (1.4, 0.6, 1.2), "bookcase" => (1.0, 0.35, 2.0), "cabinet" => (1.1, 0.45, 0.9), "floorlamp" => (0.4, 0.4, 1.7), _ => (0.6, 0.6, 1.2),
    };

    // At: along the wall, 0..1; side "mid" is the middle of the room
    private sealed record Spot(string Type, string Side, double W, double D, double H, double At)
    {
        public bool Loose { get; init; }
        public int? Color { get; init; }
        public string? Tag { get; init; }
        public double? Y0 { get; init; }
        public bool Fabric { get; init; }
        public bool Fabric2 { get; init; }
        public int Run { get; init; }
        public int Chairs { get; init; }
        public bool Chair { get; init; }
    }

    private static readonly Dictionary<string, Spot[]> Sets = new()
    {
        ["wonen"] =
        [
            new("sofa", "left", 2.0, 0.9, 0.85, 0.5) { Fabric = true }, new("tv", "right", 1.1, 0.4, 0.9, 0.5),
            new("rug", "mid", 2.2, 2.0, 0.02, 0.5) { Loose = true, Fabric2 = true }, new("table", "mid", 1.0, 0.6, 0.42, 0.5),
            new("floorlamp", "back", 0.4, 0.4, 1.7, 0.9), new("plant", "back", 0.6, 0.6, 1.2, 0.1), new("chair", "back", 0.5, 0.5, 0.9, 0.5),
        ],
        ["keuken"] = [new("kitchen", "back", 0.9, 0.6, 0.9, 0.3) { Run = 3, Color = 0xdad6cc }, new("fridge", "left", 0.7, 0.7, 1.8, 0.85) { Color = 0xe4e6e8 }, new("table", "mid", 1.2, 0.8, 0.75, 0.5) { Chairs = 2 }],
        ["bad"] = [new("sink", "back", 0.6, 0.45, 0.85, 0.25), new("cubicle", "back", 0.9, 0.9, 2.1, 0.8) { Tag = "douche" }, new("cabinet", "left", 0.5, 0.35, 1.6, 0.5)],
        ["wc"] = [new("sink", "back", 0.45, 0.35, 0.85, 0.5)],
        ["slapen"] = [new("bed", "back", 1.6, 2.0, 0.55, 0.5) { Fabric = true }, new("wardrobe", "left", 1.4, 0.55, 2.1, 0.5), new("cabinet", "right", 0.5, 0.4, 0.5, 0.75)],
        ["werken"] = [new("desk", "back", 1.3, 0.65, 0.75, 0.4) { Chair = true }, new("bookcase", "left", 1.0, 0.35, 2.0, 0.5), new("plant", "right", 0.5, 0.5, 1.0, 0.8)],
        ["opslag"] = [new("rack", "back", 1.8, 0.6, 2.2, 0.5) { Run = 4 }, new("rack", "left", 1.8, 0.6, 2.2, 0.5), new("crate", "mid", 0.6, 0.6, 0.6, 0.5)],
        ["personeel"] = [new("table", "mid", 1.2, 0.8, 0.75, 0.5) { Chairs = 2 }, new("locker", "back", 0.5, 0.45, 1.8, 0.5) { Run = 3 }, new("coffee", "left", 0.5, 0.4, 1.0, 0.5)],
        ["kleden"] = [new("locker", "back", 0.5, 0.45, 1.8, 0.5) { Run = 5 }, new("bench", "mid", 1.6, 0.45, 0.45, 0.5), new("mirror", "left", 0.8, 0.06, 1.2, 0.5) { Loose = true }],
        ["vergaderen"] = [new("table", "mid", 2.2, 1.0, 0.75, 0.5) { Chairs = 3 }, new("board", "back", 1.6, 0.1, 1.2, 0.5) { Y0 = 0.9, Loose = true }],
        ["wachten"] = [new("bench", "left", 1.6, 0.5, 0.45, 0.5), new("bench", "right", 1.6, 0.5, 0.45, 0.5), new("newsrack", "back", 0.7, 0.35, 1.2, 0.5), new("plant", "back", 0.6, 0.6, 1.2, 0.1)],
        ["lezen"] = [new("bookcase", "back", 1.0, 0.35, 2.0, 0.5) { Run = 5 }, new("table", "mid", 1.4, 0.8, 0.75, 0.5) { Chairs = 2 }],
    };

    private static (double A, double B) SideOf(Box r, string side) => side is "back" or "front" ? (r.U0, r.U1) : (r.V0, r.V1);

    /// <summary>The walls of the rooms and a free lane from the front door to the doorway of the corridor.</summary>
    public static void ApplyWalls(Canvas p, RoomPlan rp)
    {
        foreach (var part in rp.Parts)
        {
            if (part.DoorAt is not { } doorAt) p.PlainWall(part.Axis, part.At, part.From, part.To);
            else p.Partition(part.Axis, part.At, part.From, part.To, doorAt, part.DoorW ?? 1.0);
        }
        var front = rp.Rooms[0];
        if (rp.Parts.Count > 0 && rp.Parts[0] is { Axis: 'u', DoorAt: { } g })
        {
            const double lane = 0.5;
            p.Reserved.Add(new Box(-lane, lane, front.V0, front.V1));
            p.Reserved.Add(new Box(Math.Min(0, g) - lane, Math.Max(0, g) + lane, front.V1 - 1.1, front.V1));
        }
        foreach (var r in rp.Rooms) p.Rooms.Add(new Room(r.Id, r.Role, r.Area));
    }

    public static void Furnish(Canvas p, RoomPlan rp, int era, bool fillFront = true, string? resident = "bewoner")
    {
        var look = Era(era);
        for (var i = 0; i < rp.Rooms.Count; i++)
        {
            if (i == 0 && !fillFront) continue;
            FurnishRoom(p, rp.Rooms[i], look, i == 0);
        }
        var front = rp.Rooms[0];
        foreach (var type in look.Extra)
        {
            var (w, d, h) = EraSize(type);
            foreach (var side in (string[])["back", "right", "left"])
            {
                var (a, b) = SideOf(front.Area, side);
                var along = a + 0.6 + p.Rnd() * Math.Max(0.1, b - a - 1.2);
                if (p.OnWall(front.Area, side, type, along, w, d, h) is not null) break;
            }
        }
        if (resident is not null)
        {
            var living = rp.Rooms.FirstOrDefault(r => r.Role is "wonen" or "keuken") ?? front;
            if (p.Chance(0.65)) p.NpcAt(resident, (living.U0 + living.U1) / 2, (living.V0 + living.V1) / 2 + 0.6, FB);
        }
    }

    /// <summary>One room of a recipe with the set of its role.</summary>
    public static void FurnishAs(Canvas p, Room r, int era) => FurnishRoom(p, r, Era(era), false);

    private static void FurnishRoom(Canvas p, Room room, EraLook look, bool isFront)
    {
        if (!Sets.TryGetValue(room.Role, out var set)) return;
        var area = room.Area;
        foreach (var s in set)
        {
            if (isFront && s.Side == "front") continue;
            var color = s.Color;
            if (s.Fabric) color = look.Fabric ?? p.PickFabric;
            if (s.Fabric2) color = p.PickFabric2;
            if (s.Side == "mid")
            {
                var it = p.Add(s.Type, (area.U0 + area.U1) / 2, (area.V0 + area.V1) / 2, s.W, s.D, FD, h: s.H, area: area, solid: !s.Loose, y0: s.Y0, color: color, tag: s.Tag);
                if (it is not null)
                    for (var k = 0; k < s.Chairs; k++)
                    {
                        var du = (k - (s.Chairs - 1) / 2.0) * 0.6;
                        p.Add("chair", it.U + du, it.V - s.D / 2 - 0.35, 0.42, 0.42, FB, h: 0.9, area: area);
                        p.Add("chair", it.U + du, it.V + s.D / 2 + 0.35, 0.42, 0.42, FD, h: 0.9, area: area);
                    }
                continue;
            }
            var (a, b) = SideOf(area, s.Side);
            Item? OnWall(double along) => p.OnWall(area, s.Side, s.Type, along, s.W, s.D, s.H, !s.Loose, s.Y0, color, s.Tag);
            var w = s.W;
            if (s.Run != 0)
            {
                var n = Math.Min(s.Run, Math.Floor((b - a - 0.3) / (w + 0.04)));
                var start = a + 0.15 + (b - a - 0.3 - n * (w + 0.04)) * s.At;
                var placed = 0;
                for (var k = 0; k < n; k++)
                    if (OnWall(start + w / 2 + k * (w + 0.04)) is not null) placed++;
                // a run that does not fit where it should slides along the wall in half units
                for (var x = a + 0.05 + w / 2; placed < n && x <= b - 0.05 - w / 2 + 1e-6; x += (w + 0.04) / 2)
                    if (OnWall(x) is not null) placed++;
                continue;
            }
            Item? piece = null;
            foreach (var t in (ReadOnlySpan<double>)[s.At, 0.15, 0.85, 0.5])
            {
                piece = OnWall(Math.Max(a + w / 2 + 0.05, Math.Min(b - w / 2 - 0.05, a + (b - a) * t)));
                if (piece is not null) break;
            }
            if (piece is not null && s.Chair)
            {
                var (du, dv) = (piece.Face & 3) switch { 0 => (0, -1), 1 => (1, 0), 2 => (0, 1), _ => (-1, 0) };
                p.Add("chair", piece.U + du * (s.D / 2 + 0.35), piece.V + dv * (s.D / 2 + 0.35), 0.42, 0.42, (piece.Face + 2) & 3, h: 0.9, area: area);
            }
        }
    }
}
