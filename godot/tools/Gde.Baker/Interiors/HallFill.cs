namespace Gde.Baker.Interiors;

/// <summary>Furniture and figurants for big halls (game/js/interiorfill.js): stamps on a grid in the free floor.</summary>
internal static class HallFill
{
    private const int FD = LayoutGeometry.FaceDoor, FE = LayoutGeometry.FaceEast, FB = LayoutGeometry.FaceBack, FW = LayoutGeometry.FaceWest;
    private const double MinArea = 110, MinSide = 10, Aisle = 0.55, Margin = 0.7, Entry = 3.0;
    private const int MaxItems = 56, MaxNpc = 8;

    private sealed record Part(string Type, double Du, double Dv, double W, double D, int Face, double H, int? Color = null, bool Solid = true, double? Row = null);
    private sealed record Figurant(string Role, double Du, double Dv, int Face, string Pose, double Chance);
    private sealed record Stamp(double W, double D, double Prob, Part[] Items, Figurant? Npc = null);
    private sealed record Pass(Stamp Stamp, string? Wall = null, double Pu = 0, double Pv = 0);

    private static readonly Stamp Desk = new(1.7, 1.6, 0.8, [new("desk", 0, -0.4, 1.5, 0.8, FD, 0.75), new("chair", 0, 0.4, 0.5, 0.5, FB, 0.9)], new("medewerker", 0, 0.4, FB, "sit", 0.55));
    private static readonly Stamp Plant = new(0.7, 0.7, 0.5, [new("plant", 0, 0, 0.6, 0.6, FD, 1.2)]);
    private static readonly Stamp Cabinets = new(2.4, 0.6, 0.6, [new("cabinet", -0.6, 0, 1.1, 0.5, FD, 1.9), new("cabinet", 0.6, 0, 1.1, 0.5, FD, 1.9)]);
    private static readonly Stamp Printers = new(1.8, 0.9, 0.5, [new("copier", -0.5, 0, 0.8, 0.7, FD, 1.1), new("coffee", 0.6, 0, 0.6, 0.5, FD, 1.3)]);
    private static readonly Stamp Servers = new(2.8, 0.9, 0.9, [new("machine", -0.9, 0, 0.8, 0.7, FD, 2.0, 0x2a3138), new("machine", 0, 0, 0.8, 0.7, FD, 2.0, 0x2a3138), new("machine", 0.9, 0, 0.8, 0.7, FD, 2.0, 0x2a3138)]);
    private static readonly Stamp Waiting = new(2.6, 1.8, 0.7, [new("table", 0, 0, 0.9, 0.6, FD, 0.5), new("sofa", 0, 0.85, 1.8, 0.8, FD, 0.8), new("plant", 1.15, -0.5, 0.5, 0.5, FD, 1.1)], new("bezoeker", 0, 0.85, FD, "sit", 0.5));
    private static readonly Stamp Benches = new(4.4, 0.9, 0.7, [new("bench", -1.1, 0, 1.8, 0.5, FB, 0.45), new("bench", 1.1, 0, 1.8, 0.5, FB, 0.45)]);
    private static readonly Stamp Showcase = new(2.6, 1.6, 0.7, [new("showcase", 0, 0, 1.4, 0.6, FD, 1.2), new("bench", 0, 1.0, 1.4, 0.45, FB, 0.45)]);
    private static readonly Stamp Gondola = new(3.2, 0.9, 0.85, [new("gondola", 0, 0, 2.4, 0.7, FD, 1.3, Row: 2)]);
    private static readonly Stamp Living = new(3.0, 2.6, 0.8, [new("rug", 0, 0.2, 2.4, 1.6, FD, 0.02, Solid: false), new("tv", 0, -1.0, 1.1, 0.4, FD, 0.9), new("sofa", 0, 1.0, 2.0, 0.9, FB, 0.85)], new("bewoner", 0, 1.0, FB, "sit", 0.4));
    private static readonly Stamp Dining = new(2.6, 2.4, 0.8, [new("table", 0, 0, 1.6, 0.9, FD, 0.75), new("chair", -0.5, -0.8, 0.45, 0.45, FB, 0.9), new("chair", 0.5, -0.8, 0.45, 0.45, FB, 0.9), new("chair", -0.5, 0.8, 0.45, 0.45, FD, 0.9), new("chair", 0.5, 0.8, 0.45, 0.45, FD, 0.9)]);
    private static readonly Stamp Books = new(2.4, 0.6, 0.5, [new("bookcase", -0.6, 0, 1.0, 0.35, FD, 2.0), new("bookcase", 0.6, 0, 1.0, 0.35, FD, 2.0)]);
    private static readonly Stamp Carlift = new(3.6, 5.4, 0.8, [new("carlift", 0, 0, 2.4, 4.4, FD, 1.6, 0xe0e0dc)], new("monteur", 1.7, 0, FW, "stand", 0.5));
    private static readonly Stamp Benchwork = new(3.4, 1.1, 0.7, [new("workbench", 0, 0, 1.6, 0.7, FD, 0.95), new("tyres", 1.2, 0, 0.8, 0.8, FD, 0.9)]);
    private static readonly Stamp Storage = new(3.0, 1.2, 0.8, [new("crate", -0.9, 0, 0.6, 0.5, FD, 0.5, 0xb8956a), new("crate", -0.2, 0, 0.6, 0.5, FD, 0.5, 0xa0825a), new("barrel", 0.7, 0, 0.55, 0.55, FD, 0.9, 0x2f6a8a), new("shelf", 0, 0.55, 2.0, 0.4, FD, 1.9, 0x5a6a7a)]);
    private static readonly Stamp Grow = new(3.0, 0.9, 0.8, [new("table", 0, 0, 2.2, 0.7, FD, 0.8, 0xdad6cc), new("plant", 0, 0, 1.8, 0.5, FD, 1.2)]);
    private static readonly Stamp Fitness = new(2.4, 1.8, 0.8, [new("machine", 0, 0, 0.9, 1.4, FD, 1.5, 0x3a3c3e)]);
    private static readonly Stamp Beds = new(2.8, 2.4, 0.7, [new("bed", -0.3, 0, 2.0, 0.9, FW, 0.55), new("cabinet", 1.15, 0, 0.5, 0.5, FD, 0.6)]);

    private static readonly Pass Green = new(Plant, "right");

    private static readonly Dictionary<string, Pass[]> Kits = new()
    {
        ["kantoor"] = [new(Servers, "left"), new(Printers, "right"), new(Cabinets, "right"), new(Desk, Pu: 2.4, Pv: 2.6), Green],
        ["publiek:gemeente"] = [new(Cabinets, "right"), new(Printers, "left"), new(Desk, Pu: 2.6, Pv: 2.8), new(Waiting, Pu: 3.4, Pv: 3.0), Green],
        ["publiek:politie"] = [new(Cabinets, "right"), new(Printers, "left"), new(Desk, Pu: 2.6, Pv: 2.8), Green],
        ["publiek:brandweer"] = [new(Cabinets, "right"), new(Desk, Pu: 2.6, Pv: 2.8), Green],
        ["publiek:apotheek"] = [new(Gondola, Pu: 3.6, Pv: 2.8), new(Waiting, Pu: 3.4, Pv: 3.2), Green],
        ["publiek:hotel"] = [new(Waiting, Pu: 3.4, Pv: 3.0), Green, new(Showcase, Pu: 3.2, Pv: 3.2)],
        ["publiek:ziekenhuis"] = [new(Beds, Pu: 3.2, Pv: 3.0), new(Waiting, Pu: 3.4, Pv: 3.2), Green],
        ["publiek:museum"] = [new(Showcase, Pu: 3.2, Pv: 3.2), Green],
        ["publiek:sportschool"] = [new(Fitness, Pu: 2.8, Pv: 2.4), Green],
        ["woning"] = [new(Books, "right"), new(Living, Pu: 3.6, Pv: 3.4), new(Dining, Pu: 3.2, Pv: 3.2), new(Plant, "left")],
        ["woning:appartement"] = [new(Living, Pu: 3.6, Pv: 3.4), new(Dining, Pu: 3.2, Pv: 3.2), new(Plant, "left")],
        ["kerk:gebedshuis"] = [new(Benches, Pu: 5.0, Pv: 1.6)],
        ["station"] = [new(Benches, Pu: 5.0, Pv: 3.0), Green],
        ["garage:werkplaats"] = [new(Carlift, Pu: 4.2, Pv: 6.0), new(Benchwork, "right"), new(Storage, "left")],
        ["garage:schuur"] = [new(Storage, Pu: 3.6, Pv: 3.0)],
        ["garage:box"] = [new(Storage, Pu: 3.6, Pv: 3.0), new(Benchwork, "right")],
        ["garage:stal"] = [new(Storage, Pu: 3.6, Pv: 3.2)],
        ["garage:kas"] = [new(Grow, Pu: 3.4, Pv: 1.6)],
    };

    private static bool IsBig(Box hall)
    {
        double w = hall.U1 - hall.U0, d = hall.V1 - hall.V0;
        return w * d >= MinArea && Math.Max(w, d) >= MinSide && Math.Min(w, d) >= 5;
    }

    // lay a stamp when the whole box fits with an aisle around it
    private static void Lay(Canvas p, Stamp s, double cu, double cv, Box area, ref int items)
    {
        if (!p.Fits(new Box(cu - s.W / 2, cu + s.W / 2, cv - s.D / 2, cv + s.D / 2), area, Aisle)) return;
        var placed = new List<Item>();
        foreach (var t in s.Items)
        {
            var it = p.Add(t.Type, cu + t.Du, cv + t.Dv, t.W, t.D, t.Face, h: t.H, area: area, solid: t.Solid, color: t.Color, row: t.Row);
            if (it is null)
            {
                foreach (var q in placed) p.Items.Remove(q);
                return;
            }
            placed.Add(it);
        }
        items += placed.Count;
        if (s.Npc is { } n && p.Npc.Count < MaxNpc && p.Rnd() < n.Chance) p.NpcAt(n.Role, cu + n.Du, cv + n.Dv, n.Face, n.Pose, n.Pose == "sit" ? p.Npc.Count : null);
    }

    public static void Fill(Canvas p, string kind, string? sub)
    {
        var kit = Kits.GetValueOrDefault(kind + ":" + (sub ?? "null")) ?? Kits.GetValueOrDefault(kind);
        if (kit is null || !IsBig(p.Hall) || p.Density <= 0) return;
        var hall = p.Hall;
        var area = new Box(hall.U0 + Margin, hall.U1 - Margin, hall.V0 + Entry, hall.V1 - Margin);
        if (area.U1 - area.U0 < 3 || area.V1 - area.V0 < 3) return;
        var items = 0;
        foreach (var pass in kit)
        {
            var s = pass.Stamp;
            if (pass.Wall is not null)
            {
                // along a side wall from the entrance zone to the back, the stamp turned a quarter
                var left = pass.Wall == "left";
                var cu = left ? area.U0 + s.D / 2 : area.U1 - s.D / 2;
                var rot = left ? FE : FW;
                var sgn = left ? -1 : 1;
                var turned = s with
                {
                    W = s.D, D = s.W,
                    Items = s.Items.Select(t => t with { Du = sgn * t.Dv, Dv = t.Du, Face = t.Face == FD ? rot : t.Face }).ToArray(),
                };
                for (var v = area.V0 + s.W / 2; v <= area.V1 - s.W / 2 + 1e-6; v += s.W + 0.5)
                {
                    if (items >= MaxItems) return;
                    if (p.Rnd() > s.Prob * p.Density) continue;
                    Lay(p, turned, cu, v, area, ref items);
                }
                continue;
            }
            double pu = pass.Pu != 0 ? pass.Pu : s.W + 0.8, pv = pass.Pv != 0 ? pass.Pv : s.D + 0.8;
            for (var v = area.V0 + s.D / 2; v <= area.V1 - s.D / 2 + 1e-6; v += pv)
            {
                var col = 0;
                for (var u = area.U0 + s.W / 2; u <= area.U1 - s.W / 2 + 1e-6; u += pu, col++)
                {
                    if (col % 3 == 2) continue; // an aisle every third column
                    if (items >= MaxItems) return;
                    if (p.Rnd() > s.Prob * p.Density) continue;
                    Lay(p, s, u, v, area, ref items);
                }
            }
        }
    }
}
