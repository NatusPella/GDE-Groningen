// The generator (next package) fills the fields of Canvas.
#pragma warning disable CS0649
namespace Gde.Baker.Interiors;

/// <summary>A piece of furniture of a layout: w across its front, d deep, facing one of four ways (LayoutGeometry).</summary>
internal sealed class Item
{
    public required string Type { get; init; }
    public double U { get; init; }
    public double V { get; init; }
    public double W { get; init; }
    public double D { get; init; }
    public double H { get; init; } = 1;
    public int Face { get; init; }
    public bool Solid { get; init; } = true;
    public double? Y0 { get; init; }
    public int? Color { get; init; }
    public bool? Glass { get; init; }
    public bool? Double { get; init; }
    public string? Tag { get; init; }
    public double? Row { get; init; }
    public double? Items { get; init; }
    public bool? Round { get; init; }

    public Box Rect => LayoutGeometry.RectOf(U, V, Face, W, D);

    /// <summary>The top of the piece above the floor.</summary>
    public double Top => Y0 is { } y && !Solid ? y + H : H != 0 ? H : 1;

    public bool In(HashSet<string> tags) => Tag is not null && tags.Contains(Tag);
}

/// <summary>A partition wall or a rail: a box with its height.</summary>
internal readonly record struct Wall(double U0, double U1, double V0, double V1, double H)
{
    public Box Box => new(U0, U1, V0, V1);
}

/// <summary>A doorway in a partition; Axis 'u' is a wall along u.</summary>
internal sealed record Opening(double U, double V, double W, char Axis, double H);

internal sealed record Room(string Id, string Role, Box Area, (double U, double V)? At = null)
{
    public double U0 => Area.U0;
    public double U1 => Area.U1;
    public double V0 => Area.V0;
    public double V1 => Area.V1;
    public (double U, double V) Point => At ?? ((U0 + U1) / 2, (V0 + V1) / 2);
}

internal sealed record Npc(string Role, double U, double V, int Face, string Pose, int? Seat = null);

/// <summary>A spot of use.</summary>
internal sealed record Use(string Id, double U, double V, double R, int? Face = null, string? Target = null, int? Number = null, string? Name = null);

internal sealed record LampLook(int Color, bool Pendant);

internal sealed class Palette
{
    public int Wall { get; init; }
    public int Floor { get; init; }
    public int FloorPattern { get; init; }
    public int Accent { get; init; }
    public int Ceil { get; init; }
    public int? Sign { get; init; }
    public LampLook? Lamp { get; set; }
}

internal sealed record FlatDoor(int Number, string Name, string Side, double V);

/// <summary>The corridor of a floor of flats.</summary>
internal sealed record FlatInfo(int Floor, List<FlatDoor> Doors, bool Hotel);

/// <summary>A home or a hotel room behind a door of the corridor.</summary>
internal sealed record ApartmentInfo(int Floor, int Number, string Name, bool Empty, double Area, bool Hotel);

/// <summary>What the generator returns (interiorlayout.js).</summary>
internal sealed class Layout
{
    public required string Kind { get; init; }
    public string? Sub { get; init; }
    public string? Style { get; init; }
    public uint Seed { get; init; }
    public Box Hall { get; init; }
    /// <summary>Null upstairs and on a floor of flats.</summary>
    public (double W, double H)? Door { get; init; }
    public double Height { get; init; }
    public required List<Item> Items { get; init; }
    public required List<Wall> Walls { get; init; }
    public required List<Opening> Openings { get; init; }
    public required List<Room> Rooms { get; init; }
    public required List<Npc> Npc { get; set; }
    public required List<Use> Use { get; init; }
    public required List<(double U, double V)> Lamps { get; init; }
    public required Palette Palette { get; init; }
    public double Density { get; init; }
    public Stair? Stairs { get; init; }
    public List<Wall> Rails { get; init; } = [];
    public List<Box>? Blocks { get; init; }
    public int Removed { get; set; }
    public int Cleared { get; set; }
    public Layout? Upper { get; set; }
    public int? CoreFloor { get; set; }
    public FlatInfo? Flat { get; init; }
    public ApartmentInfo? Apartment { get; set; }
}

/// <summary>The canvas of a recipe: furniture only lands where it fits.</summary>
internal sealed class Canvas
{
    public const double PartitionT = 0.12, DoorClearD = 1.6, DoorSide = 0.6, DoorZoneD = 1.2, WindowD = 0.5, ShopWindowD = 1.5;
    private const int FD = LayoutGeometry.FaceDoor, FE = LayoutGeometry.FaceEast, FB = LayoutGeometry.FaceBack, FW = LayoutGeometry.FaceWest;

    private static readonly HashSet<string> ShowsBack = ["shelf", "gondola", "rack", "bookcase", "cabinet", "fridge", "toolwall", "wardrobe", "locker", "showcase"];

    public Box Hall;
    public readonly double DoorWidth, DoorHeight, Height, Density;
    public readonly Mulberry32 Random;
    public List<Item> Items = [];
    public readonly List<Wall> Walls = [];
    public readonly List<Opening> Openings = [];
    public readonly List<Room> Rooms = [];
    public readonly List<Npc> Npc = [];
    public readonly List<Use> Uses = [];
    public readonly List<(double U, double V)> Lamps = [];
    public readonly List<Box> Reserved;
    public List<HallWindow> Windows = [];
    public Stair? Stairs;
    public string? Style;
    public Look? Look;
    public Profile? Profile;
    public bool OpenPlan, NoFill;
    public int PickFabric, PickFabric2;
    public Palette? Palette;

    public Canvas(Box hall, double doorWidth, double doorHeight, Mulberry32 random, double height, double density, List<Box>? reserved = null)
    {
        Hall = hall;
        (DoorWidth, DoorHeight, Random, Height, Density) = (doorWidth, doorHeight, random, height, density);
        Reserved = reserved ?? [FrontReserve(hall, doorWidth)];
    }

    /// <summary>The reserved zone behind the front door.</summary>
    public static Box FrontReserve(Box hall, double doorWidth) =>
        new(-doorWidth / 2 - DoorSide, doorWidth / 2 + DoorSide, hall.V0 - 0.5, hall.V0 + DoorClearD);

    public static bool Meet(Box a, Box b, double g = 0) => a.U0 < b.U1 + g && a.U1 > b.U0 - g && a.V0 < b.V1 + g && a.V1 > b.V0 - g;

    public double W => Hall.U1 - Hall.U0;
    public double D => Hall.V1 - Hall.V0;
    public double Rnd() => Random.Next();
    public int Index(int n) => (int)Math.Floor(Rnd() * n);
    public bool Chance(double p) => Rnd() < p * Density;

    private static bool BlocksWindow(Item it, List<HallWindow> windows)
    {
        if (!it.Solid && it.Y0 is null && it.H <= 0.06) return false;
        var r = it.Rect;
        var top = it.Top;
        var lo = it.Y0 is { } y && !it.Solid ? y : 0;
        foreach (var w in windows)
        {
            if (r.U0 >= w.U1 - 1e-3 || r.U1 <= w.U0 + 1e-3 || top <= w.Sill + 0.02 || lo >= w.Top) continue;
            if (r.V0 < w.V0 + WindowD - 1e-3) return true;
            if (w.Shop && it.Face == FB && ShowsBack.Contains(it.Type) && r.V0 < w.V0 + ShopWindowD - 1e-3) return true;
        }
        return false;
    }

    private static bool Outside(Box r, Box a) => r.U0 < a.U0 - 1e-6 || r.U1 > a.U1 + 1e-6 || r.V0 < a.V0 - 1e-6 || r.V1 > a.V1 + 1e-6;

    /// <summary>Plan.fits. <paramref name="deco"/>: a thing that is not solid; floor lies under everything, y0 hangs.</summary>
    public bool Fits(Box r, Box? area = null, double gap = 0.04, bool deco = false, double? decoY0 = null)
    {
        if (Outside(r, area ?? Hall) || Outside(r, Hall)) return false;
        if (deco && decoY0 is null) return true;
        foreach (var q in Reserved)
            if (Meet(r, q)) return false;
        foreach (var w in Walls)
            if (Meet(r, w.Box)) return false;
        foreach (var it in Items)
        {
            if (!it.Solid || !Meet(r, it.Rect, deco ? 0 : gap)) continue;
            if (deco && it.H < decoY0!.Value - 0.05) continue;
            return false;
        }
        return true;
    }

    /// <summary>Add an item; null when it does not fit.</summary>
    public Item? Add(string type, double u, double v, double w, double d, int face, double h = 1, Box? area = null, bool solid = true,
        double? y0 = null, int? color = null, bool? glass = null, string? tag = null, double? row = null, double? items = null, bool? isDouble = null, bool? round = null)
    {
        var it = new Item { Type = type, U = u, V = v, W = w, D = d, Face = face, H = h, Solid = solid, Y0 = y0, Color = color, Glass = glass, Tag = tag, Row = row, Items = items, Double = isDouble, Round = round };
        if (!Fits(it.Rect, area, 0.04, !solid, solid ? null : y0)) return null;
        if (Windows.Count > 0 && BlocksWindow(it, Windows)) return null;
        Items.Add(it);
        return it;
    }

    /// <summary>Flush against a wall of an area; along is u (back/front) or v (left/right) of the centre.</summary>
    public Item? OnWall(Box area, string side, string type, double along, double w, double d, double h = 1, bool solid = true,
        double? y0 = null, int? color = null, string? tag = null, double? row = null)
    {
        var (u, v, face) = side switch
        {
            "back" => (along, area.V1 - d / 2, FD),
            "front" => (along, area.V0 + d / 2, FB),
            "left" => (area.U0 + d / 2, along, FE),
            _ => (area.U1 - d / 2, along, FW),
        };
        return Add(type, u, v, w, d, face, h, area, solid, y0, color, null, tag, row);
    }

    /// <summary>A run of units along a wall between two coordinates.</summary>
    public List<Item> Run(Box area, string side, string type, double w, double d, double from, double to, double h = 1, bool solid = true,
        double? y0 = null, int? color = null, string? tag = null, double? row = null, double gap = 0.04, double skip = 0)
    {
        var result = new List<Item>();
        for (var a = from + w / 2; a <= to - w / 2 + 1e-6; a += w + gap)
        {
            if (skip != 0 && Rnd() < skip) continue;
            if (OnWall(area, side, type, a, w, d, h, solid, y0, color, tag, row) is { } it) result.Add(it);
        }
        return result;
    }

    /// <summary>A partition wall with a doorway; axis 'u' = a wall at fixed v along u.</summary>
    public void Partition(char axis, double at, double from, double to, double doorAt, double doorW = 1.0, double? h = null)
    {
        var height = h ?? Height;
        const double t = PartitionT / 2;
        void Segment(double a, double b)
        {
            if (b - a < 0.05) return;
            Walls.Add(axis == 'u' ? new Wall(a, b, at - t, at + t, height) : new Wall(at - t, at + t, a, b, height));
        }
        Segment(from, doorAt - doorW / 2);
        Segment(doorAt + doorW / 2, to);
        Openings.Add(axis == 'u' ? new Opening(doorAt, at, doorW, axis, 2.1) : new Opening(at, doorAt, doorW, axis, 2.1));
        var c = axis == 'u'
            ? new Box(doorAt - doorW / 2 - DoorSide, doorAt + doorW / 2 + DoorSide, at - DoorZoneD, at + DoorZoneD)
            : new Box(at - DoorZoneD, at + DoorZoneD, doorAt - doorW / 2 - DoorSide, doorAt + doorW / 2 + DoorSide);
        Reserved.Add(c);
        // whatever was placed in the wall or in the doorway before the partition is taken away
        var first = axis == 'u' ? new Box(from, doorAt - doorW / 2, at - t, at + t) : new Box(at - t, at + t, from, doorAt - doorW / 2);
        var second = axis == 'u' ? new Box(doorAt + doorW / 2, to, at - t, at + t) : new Box(at - t, at + t, doorAt + doorW / 2, to);
        Items = Items.Where(it => !it.Solid || !(Meet(it.Rect, c) || Meet(it.Rect, first) || Meet(it.Rect, second))).ToList();
    }

    /// <summary>A plain wall without a doorway.</summary>
    public void PlainWall(char axis, double at, double from, double to, double? h = null)
    {
        if (to - from < 0.05) return;
        const double t = PartitionT / 2;
        Walls.Add(axis == 'u' ? new Wall(from, to, at - t, at + t, h ?? Height) : new Wall(at - t, at + t, from, to, h ?? Height));
    }

    public void NpcAt(string role, double u, double v, int face, string pose = "stand", int? seat = null) => Npc.Add(new Npc(role, u, v, face, pose, seat));
    public void UseAt(string id, double u, double v, double r = 1.1, int? face = null, string? target = null, int? number = null, string? name = null) =>
        Uses.Add(new Use(id, u, v, r, face, target, number, name));

    public void LampGrid()
    {
        var nu = Math.Max(1, Js.Round(W / 3.6));
        var nv = Math.Max(1, Js.Round(D / 3.6));
        for (var i = 0; i < nu; i++)
            for (var k = 0; k < nv; k++)
                Lamps.Add((Hall.U0 + (i + 0.5) * W / nu, Hall.V0 + (k + 0.5) * D / nv));
    }

    /// <summary>Loose customers or guests on free spots of the floor.</summary>
    public void ScatterPeople(string role, double n, string pose = "stand", double margin = 0.9, Box? area = null)
    {
        var a = area ?? Hall;
        var tries = 0;
        double w = a.U1 - a.U0, d = a.V1 - a.V0;
        while (n > 0 && tries++ < 40)
        {
            double u = a.U0 + margin + Rnd() * (w - 2 * margin), v = a.V0 + 1.8 + Rnd() * Math.Max(0.1, d - 2.6);
            var r = new Box(u - 0.35, u + 0.35, v - 0.35, v + 0.35);
            if (!Fits(r, a) || Npc.Any(q => Js.Hypot(q.U - u, q.V - v) < 1.4)) continue;
            NpcAt(role, u, v, Index(4), pose);
            n--;
        }
    }
}
