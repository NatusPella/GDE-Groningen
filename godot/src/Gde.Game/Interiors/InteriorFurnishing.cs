using System.Globalization;
using Gde.Interiors;

namespace Gde.Game.Interiors;

/// <summary>
/// The furniture of a layout, a shape per kind, and the small things that make a room lived in (interiorbuild3d.js,
/// interiordressing.js). Pure and seeded: every screen dresses the same room the same way, and nothing here is solid.
/// </summary>
public static class InteriorFurnishing
{
    private const int White = 0xf2efe8, Steel = 0x9aa0a6, Dark = 0x2c2f33, Glass = 0xbfe0f0, Leaf = 0x4f8f4a;
    private static readonly int[] Ceramic = [0xf2efe8, 0xd8e2ea, 0xe8d6b8, 0xc85a3a, 0x3a5a8a], Books = [0x8a2a2a, 0x2a3a66, 0x4a6a3a, 0xcbb894, 0xc8943c],
        Cloth = [0x8a2a2a, 0x4a6a3a, 0xcbb894, 0x2a3a66, 0xc8943c, 0x9a5a4a, 0x3a6a6a, 0xd8b8c8], Flowers = [0xd84a4a, 0xf0c040, 0xf2efe8, 0xb84ad8, 0xf08a3a],
        Bottles = [0x3a7a4a, 0x7a4a2a, 0xd8c890, 0x2a4a6a],
        Groceries = [0xd83a30, 0xf0b020, 0x3a8a3a, 0xf08030, 0x2a68b0, 0xf2efe8, 0xe8d24a],
        Fruit = [0xd83a30, 0xf08a20, 0xe8d24a, 0x6aa83a];

    public static int Hex(string color) => int.Parse(color.AsSpan(1), NumberStyles.HexNumber, CultureInfo.InvariantCulture);

    public static List<Box> Build(Layout layout, PlanTable table, ulong seed, bool dressing = true, Func<Item, bool>? modelled = null)
    {
        var boxes = new List<Box>();
        var random = new Gde.Core.DeterministicRandom(seed ^ 0x5bd1e995);
        // trolleys stand in a supermarket only: its shelves hold food, not books
        var market = layout.Items.Any(i => i.Type == "trolley");
        foreach (var item in layout.Items)
        {
            var at = new Placer(boxes, item);
            var color = Hex(table.Items[item.Type].Color);
            // a piece with a model is drawn from that; only what lies on it comes from here
            if (market && item.Type is "shelf" or "gondola") Rack(at, item, color, random);
            else if (modelled?.Invoke(item) != true) Shape(at, item, color, random);
            var bare = boxes.Count;
            Dress(at, item, random);
            // dressed and taken away again, so the furniture itself does not change with the setting
            if (!dressing) boxes.RemoveRange(bare, boxes.Count - bare);
        }
        // a room without a rug gets one in the middle of the floor
        if (!layout.Items.Any(i => i.Type == "rug") && layout.Palette.Accent.Length == 7)
        {
            var hall = layout.Hall;
            double u = (hall.U0 + hall.U1) / 2, v = (hall.V0 + hall.V1) / 2;
            boxes.Add(new Box(new Rect(u - 0.9, u + 0.9, v - 0.7, v + 0.7), 0, 0.012f, Placer.Shade(Hex(layout.Palette.Accent), 0.8)));
        }
        return boxes;
    }

    private static T Pick<T>(Gde.Core.DeterministicRandom random, T[] list) => list[random.Below(list.Length)];

    // a supermarket rack: cans, bottles and packs in runs of one product, and a bin of fruit on top of the low ones
    internal static void Rack(List<Box> boxes, Item item, int color, Gde.Core.DeterministicRandom random) => Rack(new Placer(boxes, item), item, color, random);

    private static void Rack(Placer at, Item item, int color, Gde.Core.DeterministicRandom random)
    {
        double a = item.W / 2, c = item.D / 2, h = item.H;
        var dark = Placer.Shade(color, 0.65);
        at.Add(-a, a, -c, c, 0, 0.14, dark);
        if (item.Type != "gondola") at.Add(-a, a, -c, -c + 0.04, 0, h, 0xe8e6e0);
        foreach (var x in (ReadOnlySpan<double>)[-a, a - 0.04]) at.Add(x, x + 0.04, -c, c, 0, h, 0xc8ccd0);
        for (var level = 0.14; level < h - 0.2; level += 0.42)
        {
            at.Add(-a, a, -c, c, level, level + 0.03, 0xd8dade);
            // the price strip along the front of the board
            at.Add(-a, a, c, c + 0.01, level - 0.01, level + 0.04, 0xf4d038);
            for (var x = -a + 0.07; x < a - 0.1;)
            {
                var kind = random.Below(3);
                var product = Pick(random, Groceries);
                double wide = kind == 0 ? 0.08 : kind == 1 ? 0.06 : 0.14, tall = kind == 0 ? 0.13 : kind == 1 ? 0.3 : 0.22;
                for (var n = 3 + random.Below(3); n > 0 && x + wide < a - 0.05; n--, x += wide + 0.025)
                {
                    at.Add(x, x + wide, -c + 0.07, c - 0.05, level + 0.03, level + 0.03 + tall, product);
                    if (kind == 1) at.Add(x + 0.018, x + wide - 0.018, c - 0.09, c - 0.06, level + 0.03 + tall, level + 0.09 + tall, 0xf2efe8);
                    else at.Add(x, x + wide, c - 0.05, c - 0.042, level + 0.07, level + tall - 0.02, Placer.Shade(product, 1.25));
                }
                x += 0.04;
            }
        }
        if (h > 1.7) return;
        for (var x = -a + 0.1; x < a - 0.1; x += 0.14)
            at.Add(x, x + 0.11, -c + 0.12, c - 0.12, h, h + 0.09 + random.Below(3) * 0.02, Fruit[(int)((x + a) / 0.6) % Fruit.Length]);
    }

    private static void Shape(Placer at, Item item, int color, Gde.Core.DeterministicRandom random)
    {
        double a = item.W / 2, c = item.D / 2, h = item.H, y = item.Y0;
        var dark = Placer.Shade(color, 0.65);
        void Legs(double top)
        {
            foreach (var x in (ReadOnlySpan<double>)[-a + 0.05, a - 0.12])
            foreach (var z in (ReadOnlySpan<double>)[-c + 0.05, c - 0.12])
                at.Add(x, x + 0.07, z, z + 0.07, 0, top, dark);
        }
        switch (item.Type)
        {
            case "table" or "desk" or "workbench":
                at.Add(-a, a, -c, c, h - 0.06, h, color);
                Legs(h - 0.06);
                if (item.Type == "workbench") at.Add(-a, a, -c, -c + 0.05, h, h + 0.5, dark);
                break;
            case "shelf" or "bookcase" or "gondola":
                at.Add(-a, a, -c, c, 0, 0.1, dark);
                if (item.Type != "gondola") at.Add(-a, a, -c, -c + 0.04, 0, h, dark);
                for (var x = -a; x <= a; x += 2 * a - 0.04) at.Add(x, x + 0.04, -c, c, 0, h, dark);
                for (var level = 0.45; level < h; level += 0.4)
                {
                    at.Add(-a, a, -c, c, level, level + 0.04, color);
                    // goods in blocks of their own colour, so a shelf is not one bar
                    for (var x = -a + 0.08; x < a - 0.2 && level + 0.3 < h + 0.05; x += 0.22)
                        if (random.Below(5) > 0) at.Add(x, x + 0.16, -c + 0.08, c - 0.08, level + 0.04, level + 0.12 + random.Below(4) * 0.05, Pick(random, Books));
                }
                break;
            case "counter" or "bar" or "kitchen":
                at.Add(-a, a, -c, c, 0, h - 0.06, color);
                at.Add(-a - 0.03, a + 0.03, -c - 0.03, c + 0.03, h - 0.06, h, Placer.Shade(color, 0.6));
                for (var x = -a + 0.6; x < a; x += 0.6) at.Add(x, x + 0.015, c, c + 0.008, 0.08, h - 0.1, dark);
                if (item.Type == "kitchen") at.Add(-a + 0.2, -a + 0.75, -c + 0.1, c - 0.1, h, h + 0.02, Dark);
                break;
            case "chair" or "stool":
                at.Add(-a, a, -c, c, 0.42, 0.48, color);
                Legs(0.42);
                if (item.Type == "chair") at.Add(-a, a, -c, -c + 0.06, 0.48, h, color);
                break;
            case "sofa":
                at.Add(-a, a, -c, c, 0.08, 0.4, color);
                at.Add(-a, a, -c, -c + 0.2, 0.4, h, color);
                at.Add(-a, -a + 0.16, -c, c, 0.4, 0.6, dark);
                at.Add(a - 0.16, a, -c, c, 0.4, 0.6, dark);
                break;
            case "bed":
                at.Add(-a, a, -c, c, 0.1, h - 0.15, dark);
                at.Add(-a + 0.05, a - 0.05, -c + 0.05, c - 0.05, h - 0.15, h, color);
                at.Add(-a, a, -c, -c + 0.08, 0, h + 0.45, dark);
                at.Add(-a + 0.18, a - 0.18, -c + 0.14, -c + 0.5, h, h + 0.12, White);
                break;
            case "tv":
                at.Add(-a, a, -c, c, 0, 0.45, 0x5a4030);
                at.Add(-0.03, 0.03, -0.03, 0.03, 0.45, 0.55, Dark);
                at.Add(-a + 0.05, a - 0.05, -0.04, 0.02, 0.55, h, Dark);
                at.Add(-a + 0.09, a - 0.09, 0.02, 0.025, 0.6, h - 0.05, 0x3a5a7a, true);
                break;
            case "fridge":
                at.Add(-a, a, -c, c, 0, h, color);
                at.Add(-a, a, c, c + 0.005, h * 0.62, h * 0.63, Steel);
                at.Add(a - 0.14, a - 0.1, c, c + 0.04, h * 0.66, h * 0.9, Steel);
                break;
            case "wardrobe" or "cabinet" or "locker":
                at.Add(-a, a, -c, c, 0, h, color);
                for (var x = -a + 0.4; x < a - 0.1; x += 0.4) at.Add(x, x + 0.012, c, c + 0.008, 0.05, h - 0.05, dark);
                for (var x = -a + 0.3; x < a - 0.05; x += 0.4) at.Add(x, x + 0.03, c, c + 0.03, h * 0.5, h * 0.5 + 0.12, Steel);
                break;
            case "plant":
                at.Add(-0.15, 0.15, -0.15, 0.15, 0, 0.35, 0xa05a3a);
                at.Add(-0.04, 0.04, -0.04, 0.04, 0.35, 0.6, 0x5a4030);
                at.Add(-a, a, -c, c, 0.55, h - 0.15, color);
                at.Add(-a * 0.6, a * 0.6, -c * 0.6, c * 0.6, h - 0.15, h, Placer.Shade(color, 1.2));
                break;
            case "painting" or "noticeboard" or "clock":
                at.Add(-a, a, -c, c * 0.3, y, y + h, item.Type == "clock" ? Dark : 0x6a4c34);
                at.Add(-a + 0.04, a - 0.04, c * 0.3, c * 0.5, y + 0.04, y + h - 0.04, item.Type == "noticeboard" ? 0xc8a070 : item.Type == "clock" ? White : color);
                if (item.Type == "clock") at.Add(-0.01, 0.01, c * 0.5, c * 0.6, y + h / 2, y + h - 0.07, Dark);
                else if (item.Type == "painting") at.Add(-a + 0.1, a - 0.2, c * 0.5, c * 0.6, y + 0.1, y + h * 0.45, Leaf);
                else
                    for (var x = -a + 0.12; x < a - 0.2; x += 0.3) at.Add(x, x + 0.2, c * 0.5, c * 0.6, y + 0.3, y + 0.58, Pick(random, Flowers));
                break;
            // the fleet's own bicycle, which InteriorView hangs in the room
            case "bike":
                break;
            case "tyres":
                for (var i = 0; i < 4; i++) at.Add(-a + i % 2 * 0.04, a - i % 2 * 0.04, -c, c, i * 0.25, i * 0.25 + 0.23, color);
                break;
            case "barrel":
                at.Add(-a, a, -c * 0.7, c * 0.7, 0, h, color);
                at.Add(-a * 0.7, a * 0.7, -c, c, 0, h, color);
                at.Add(-a - 0.01, a + 0.01, -c - 0.01, c + 0.01, h * 0.25, h * 0.32, Dark);
                at.Add(-a - 0.01, a + 0.01, -c - 0.01, c + 0.01, h * 0.68, h * 0.75, Dark);
                break;
            case "showcase":
                at.Add(-a, a, -c, c, 0, h * 0.7, dark);
                at.Add(-a + 0.03, a - 0.03, -c + 0.03, c - 0.03, h * 0.7, h, color);
                break;
            case "altar":
                at.Add(-a, a, -c, c, 0, h - 0.05, color);
                at.Add(-a - 0.05, a + 0.05, -c - 0.05, c + 0.05, h - 0.05, h, White);
                at.Add(-0.04, 0.04, -c, -c + 0.05, h, h + 0.6, 0xc9a04a);
                at.Add(-0.2, 0.2, -c, -c + 0.05, h + 0.35, h + 0.43, 0xc9a04a);
                break;
            case "pew":
                at.Add(-a, a, -c, c, 0.4, 0.46, color);
                at.Add(-a, a, -c, -c + 0.08, 0.46, h, color);
                Legs(0.4);
                break;
            case "machine" or "machinefit":
                at.Add(-a, a, -c, c, 0, h * 0.35, dark);
                at.Add(-a * 0.5, a * 0.5, -c * 0.8, c * 0.2, h * 0.35, h, color);
                at.Add(-a * 0.3, a * 0.3, c * 0.2, c * 0.23, h * 0.65, h * 0.8, 0x60d080, true);
                at.Add(-a, a, c * 0.5, c * 0.6, h * 0.6, h * 0.65, Steel);
                break;
            default:
                at.Add(-a, a, -c, c, y, y + h, color);
                break;
        }
    }

    private static void Dress(Placer at, Item item, Gde.Core.DeterministicRandom random)
    {
        double a = item.W / 2, c = item.D / 2, h = item.H;
        bool Maybe(int percent) => random.Below(100) < percent;
        void Mug(double x, double z) => at.Add(x, x + 0.08, z, z + 0.08, h, h + 0.1, Pick(random, Ceramic));
        switch (item.Type)
        {
            case "table":
                for (var side = -1; side <= 1; side += 2)
                    if (Maybe(70))
                    {
                        var z = side * (c - 0.15);
                        at.Add(-0.11, 0.11, z - 0.11, z + 0.11, h, h + 0.015, Pick(random, Ceramic));
                        if (Maybe(60)) at.Add(0.14, 0.19, z - 0.03, z + 0.02, h, h + 0.12, Glass);
                    }
                if (Maybe(50))
                {
                    at.Add(-0.05, 0.05, -0.05, 0.05, h, h + 0.18, Pick(random, Ceramic));
                    at.Add(-0.08, 0.08, -0.08, 0.08, h + 0.18, h + 0.3, Pick(random, Flowers));
                }
                break;
            case "desk":
                if (Maybe(80)) at.Add(a - 0.45, a - 0.15, -0.05, 0.16, h, h + 0.012, White);
                if (Maybe(60)) Mug(-a + 0.12, 0.05);
                at.Add(-0.25, 0.25, -c + 0.08, -c + 0.11, h + 0.08, h + 0.38, Dark);
                at.Add(-0.03, 0.03, -c + 0.09, -c + 0.11, h, h + 0.08, Dark);
                if (Maybe(70)) at.Add(-0.2, 0.2, c - 0.28, c - 0.12, h, h + 0.02, Steel);
                break;
            case "sofa":
                for (var side = -1; side <= 1; side += 2)
                    if (Maybe(80)) at.Add(side * (a - 0.42), side * (a - 0.17), -c + 0.2, -c + 0.34, 0.4, 0.68, Pick(random, Cloth));
                if (Maybe(50)) at.Add(-0.2, 0.5, -c + 0.22, c - 0.02, 0.4, 0.43, Pick(random, Cloth));
                break;
            case "bed":
                at.Add(-a + 0.04, a - 0.04, -c + 0.7, c - 0.04, h, h + 0.04, Pick(random, Cloth));
                break;
            case "kitchen":
                if (Maybe(80)) at.Add(-a + 0.3, -a + 0.55, -0.1, 0.15, h + 0.02, h + 0.16, Steel);
                if (Maybe(60)) at.Add(a - 0.4, a - 0.22, -c + 0.1, -c + 0.3, h, h + 0.24, Pick(random, Ceramic));
                break;
            case "counter":
                at.Add(a - 0.55, a - 0.2, -0.15, 0.15, h, h + 0.14, Dark);
                at.Add(a - 0.5, a - 0.25, -0.18, -0.15, h + 0.14, h + 0.3, 0x60d080, true);
                break;
            case "bar":
                for (var x = -a + 0.2; x < a - 0.2; x += 0.35)
                {
                    if (Maybe(50)) at.Add(x, x + 0.06, -c + 0.05, -c + 0.11, h, h + 0.28, Pick(random, Bottles));
                    else if (Maybe(60)) at.Add(x, x + 0.06, 0, 0.06, h, h + 0.12, Glass);
                }
                break;
            case "cabinet":
                if (Maybe(60))
                {
                    at.Add(-0.2, -0.05, -0.02, 0.02, h, h + 0.18, Dark);
                    at.Add(-0.185, -0.065, 0.02, 0.025, h + 0.02, h + 0.16, Pick(random, Flowers));
                }
                if (Maybe(50)) at.Add(0.08, 0.18, -0.05, 0.05, h, h + 0.22, Pick(random, Ceramic));
                break;
            case "workbench":
                if (Maybe(80)) at.Add(-a + 0.2, -a + 0.7, -0.1, 0.1, h, h + 0.18, 0xc23a30);
                if (Maybe(60)) at.Add(0.1, 0.5, 0, 0.06, h, h + 0.05, Steel);
                break;
        }
    }
}
