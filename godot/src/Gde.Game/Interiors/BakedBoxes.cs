using Gde.Interiors;

namespace Gde.Game.Interiors;

/// <summary>
/// A baked floor as boxes in the door frame: the shell (interiorbuild3d.js), the furniture from the baked shapes and the
/// small things of the room. Without Godot, so it can be tested.
/// </summary>
public static class BakedBoxes
{
    private const int White = 0xece8de, Dark = 0x2c2f33, Glass = 0xcfe6f2, Wood = 0x8a6440, WoodLight = 0xb8956a, WoodDark = 0x5a3d26;
    public const byte Solid = 0, Glow = 1, Pane = 2;

    public static List<DressBox> Build(BakedInterior interior, BakedLevel level, Func<ulong, IReadOnlyList<ShapeBox>> shape, bool dressing = true,
        Func<Item, bool>? modelled = null)
    {
        var boxes = new List<DressBox>(1024);
        Shell(boxes, interior, level);
        // trolleys stand in a supermarket only: its racks hold food instead of the baked rows of books
        var market = level.Layout.Items.Any(i => i.Type == "trolley");
        var racks = new List<Box>();
        var random = new Gde.Core.DeterministicRandom((ulong)level.Layout.Items.Count * 2654435761UL);
        foreach (var item in level.Layout.Items)
        {
            // InteriorView draws a bicycle as the fleet's own
            if (item.Type == "bike") continue;
            // a piece with a model is drawn from that
            if (modelled?.Invoke(item) == true) continue;
            if (market && item.Type is "shelf" or "gondola")
            {
                InteriorFurnishing.Rack(racks, item, Hex(level.Layout.Palette.Accent), random);
                continue;
            }
            foreach (var b in shape(item.Shape))
            {
                var (u0, v0) = Map(item, b.A0, b.C0);
                var (u1, v1) = Map(item, b.A1, b.C1);
                boxes.Add(new DressBox(new Rect(Math.Min(u0, u1), Math.Max(u0, u1), Math.Min(v0, v1), Math.Max(v0, v1)), b.Y0, b.Y1, b.Color, b.Material));
            }
        }
        foreach (var b in racks) boxes.Add(new DressBox(b.Rect, (float)b.Y0, (float)b.Y1, b.Color, b.Glow ? Glow : Solid));
        if (dressing) boxes.AddRange(level.Dressing);
        if (level.Stairs is { } st && level.Floor == 0) Staircase(boxes, st);
        return boxes;
    }

    private static (double U, double V) Map(Item item, double a, double c) => item.Face switch
    {
        Face.Door => (item.U + a, item.V - c),
        Face.East => (item.U + c, item.V + a),
        Face.Back => (item.U - a, item.V + c),
        _ => (item.U - c, item.V - a),
    };

    private static void Add(List<DressBox> boxes, double u0, double u1, double v0, double v1, double y0, double y1, int color, byte material = Solid)
    {
        if (u1 - u0 > 1e-4 && v1 - v0 > 1e-4 && y1 - y0 > 1e-4) boxes.Add(new DressBox(new Rect(u0, u1, v0, v1), (float)y0, (float)y1, color, material));
    }

    private static void Shell(List<DressBox> boxes, BakedInterior interior, BakedLevel level)
    {
        var layout = level.Layout;
        var hall = layout.Hall;
        var look = layout.Look!;
        double h = layout.Height;
        int wall = Hex(layout.Palette.Wall), floor = Hex(layout.Palette.Floor), accent = Hex(layout.Palette.Accent);
        var warm = interior.Kind is "woning" or "horeca";

        // floor: tiles, boards or one colour
        var tile = look.FloorPattern == 1 ? 1.0 : look.FloorPattern == 2 ? 1.25 : 0;
        if (tile > 0)
        {
            var i = 0;
            for (var u = hall.U0; u < hall.U1 - 1e-6; u += tile, i++)
            {
                var k = 0;
                for (var v = hall.V0; v < hall.V1 - 1e-6; v += tile, k++)
                    Add(boxes, u, Math.Min(hall.U1, u + tile), v, Math.Min(hall.V1, v + tile), -0.05, 0.015, (i + k) % 2 == 1 ? Placer.Shade(floor, 0.82) : floor);
            }
        }
        else if (warm || interior.Kind == "bibliotheek")
        {
            var i = 0;
            for (var v = hall.V0; v < hall.V1 - 1e-6; v += 0.8, i++)
                Add(boxes, hall.U0, hall.U1, v, Math.Min(hall.V1, v + 0.8), -0.05, 0.015, Placer.Shade(floor, i % 2 == 1 ? 0.93 : 1));
        }
        else Add(boxes, hall.U0, hall.U1, hall.V0, hall.V1, -0.05, 0.015, floor);
        Add(boxes, hall.U0, hall.U1, hall.V0, hall.V1, h, h + 0.05, look.Ceiling);

        // side and back walls with a skirting board and, in homes and pubs, wainscoting
        const double t = 0.08, lip = 0.012;
        var skirt = Placer.Shade(wall, 0.62);
        Add(boxes, hall.U0 - t, hall.U0, hall.V0, hall.V1, 0, h, wall);
        Add(boxes, hall.U1, hall.U1 + t, hall.V0, hall.V1, 0, h, wall);
        Add(boxes, hall.U0, hall.U1, hall.V1, hall.V1 + t, 0, h, wall);
        Add(boxes, hall.U0, hall.U0 + lip, hall.V0, hall.V1, 0, 0.12, skirt);
        Add(boxes, hall.U1 - lip, hall.U1, hall.V0, hall.V1, 0, 0.12, skirt);
        Add(boxes, hall.U0, hall.U1, hall.V1 - lip, hall.V1, 0, 0.12, skirt);
        if (warm)
        {
            var wain = Placer.Shade(wall, 0.8);
            Add(boxes, hall.U0, hall.U0 + lip / 2, hall.V0, hall.V1, 0.12, 1, wain);
            Add(boxes, hall.U1 - lip / 2, hall.U1, hall.V0, hall.V1, 0.12, 1, wain);
            Add(boxes, hall.U0, hall.U1, hall.V1 - lip / 2, hall.V1, 0.12, 1, wain);
        }
        if (interior.Kind != "garage")
        {
            var cornice = Placer.Shade(look.Ceiling, 0.97);
            Add(boxes, hall.U0, hall.U0 + 0.07, hall.V0, hall.V1, h - 0.09, h, cornice);
            Add(boxes, hall.U1 - 0.07, hall.U1, hall.V0, hall.V1, h - 0.09, h, cornice);
            Add(boxes, hall.U0, hall.U1, hall.V1 - 0.07, hall.V1, h - 0.09, h, cornice);
        }

        Front(boxes, interior, level, wall, accent);

        for (var i = 0; i < layout.Walls.Count; i++)
        {
            var w = layout.Walls[i];
            var height = i < layout.WallHeights.Count ? layout.WallHeights[i] : h;
            Add(boxes, w.U0, w.U1, w.V0, w.V1, 0, height, Placer.Shade(wall, 0.97));
            // the lintel over a doorway in a partition is the wall above 2.1 m
        }
        foreach (var (u, v) in layout.Lamps)
        {
            if (look.Pendant)
            {
                Add(boxes, u - 0.01, u + 0.01, v - 0.01, v + 0.01, h - 0.55, h - 0.01, Dark);
                Add(boxes, u - 0.25, u + 0.25, v - 0.25, v + 0.25, h - 0.7, h - 0.52, Placer.Shade(look.Lamp, 0.9), Glow);
            }
            else Add(boxes, u - 0.45, u + 0.45, v - 0.2, v + 0.2, h - 0.05, h - 0.01, look.Lamp, Glow);
        }
    }

    // the wall behind the facade with its openings: the door on the ground floor and the windows of the facade
    private static void Front(List<DressBox> boxes, BakedInterior interior, BakedLevel level, int wall, int accent)
    {
        var hall = level.Layout.Hall;
        double h = level.Layout.Height, v = hall.V0, back = hall.V0 - 0.08;
        var opens = new List<(double U0, double U1, double Y0, double Y1, bool Door)>();
        if (level.Floor == 0 && level.Apartment == 0)
        {
            var half = interior.DoorWidth / 2;
            opens.Add((-half, half, 0, interior.DoorHeight, true));
            foreach (var w in interior.Windows)
            {
                double u0 = Math.Max(hall.U0 + 0.05, w.U0), u1 = Math.Min(hall.U1 - 0.05, w.U1), y0 = Math.Max(0.05, w.Sill), y1 = Math.Min(h - 0.1, w.Top);
                if (u1 - u0 < 0.25 || y1 - y0 < 0.3 || u0 >= -half - 1e-6 && u1 <= half + 1e-6) continue;
                opens.Add((u0, u1, y0, y1, false));
            }
        }
        var cuts = new SortedSet<double> { hall.U0, hall.U1 };
        foreach (var o in opens)
            foreach (var u in (ReadOnlySpan<double>)[o.U0, o.U1])
                if (u > hall.U0 && u < hall.U1) cuts.Add(u);
        double? from = null;
        foreach (var to in cuts)
        {
            if (from is { } a)
            {
                var mid = (a + to) / 2;
                double y = 0;
                foreach (var o in opens.Where(o => mid > o.U0 && mid < o.U1).OrderBy(o => o.Y0))
                {
                    Add(boxes, a, to, back, v, y, o.Y0, wall);
                    y = Math.Max(y, o.Y1);
                }
                Add(boxes, a, to, back, v, y, h, wall);
            }
            from = to;
        }
        foreach (var o in opens)
        {
            if (o.Door)
            {
                var frame = interior.Windows.Any(w => w.Shop) ? Dark : White;
                Add(boxes, o.U0 - 0.08, o.U0, v, v + 0.03, 0, o.Y1 + 0.08, frame);
                Add(boxes, o.U1, o.U1 + 0.08, v, v + 0.03, 0, o.Y1 + 0.08, frame);
                Add(boxes, o.U0, o.U1, v, v + 0.03, o.Y1, o.Y1 + 0.08, frame);
                continue;
            }
            Add(boxes, o.U0, o.U1, back + 0.02, back + 0.03, o.Y0, o.Y1, Glass, Pane);
            Add(boxes, o.U0 - 0.05, o.U1 + 0.05, v, v + 0.08, o.Y0 - 0.035, o.Y0, White);
            Add(boxes, o.U0 - 0.04, o.U0, v, v + 0.03, o.Y0, o.Y1 + 0.04, White);
            Add(boxes, o.U1, o.U1 + 0.04, v, v + 0.03, o.Y0, o.Y1 + 0.04, White);
            Add(boxes, o.U0 - 0.04, o.U1 + 0.04, v, v + 0.03, o.Y1, o.Y1 + 0.04, White);
            if ((interior.Kind != "woning" && interior.Variant != "cafe") || o.U1 - o.U0 <= 0.7) continue;
            double cw = Math.Min(0.32, (o.U1 - o.U0) * 0.2), cy0 = Math.Max(0.5, o.Y0 - 0.45), cy1 = Math.Min(h - 0.1, o.Y1 + 0.2);
            Add(boxes, o.U0 - 0.04, o.U0 - 0.04 + cw, v + 0.03, v + 0.07, cy0, cy1, accent);
            Add(boxes, o.U1 + 0.04 - cw, o.U1 + 0.04, v + 0.03, v + 0.07, cy0, cy1, accent);
            Add(boxes, o.U0 - 0.06, o.U1 + 0.06, v + 0.03, v + 0.06, cy1, cy1 + 0.03, Dark);
        }
    }

    private static void Staircase(List<DressBox> boxes, Stairs st)
    {
        var run = st.VRamp - st.VBot;
        var steps = Math.Max(1, (int)Math.Round(st.Rise / 0.19));
        for (var i = 0; i < steps; i++)
            Add(boxes, st.U0, st.U1, st.VBot + i * run / steps, st.VBot + (i + 1) * run / steps, 0, (i + 1) * st.Rise / steps, i % 2 == 1 ? Wood : WoodLight);
        for (var i = 0; i <= 4; i++)
        {
            var v = st.VBot + 0.1 + i * (run - 0.2) / 4;
            var y = st.Rise * (v - st.VBot) / run;
            var rail = st.U0 + st.U1 > 0 ? st.U0 : st.U1; // the side away from the wall
            Add(boxes, rail - 0.03, rail + 0.03, v - 0.03, v + 0.03, y, y + 0.9, WoodDark);
        }
    }

    private static int Hex(string color) => InteriorFurnishing.Hex(color);
}
