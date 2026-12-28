namespace Gde.Baker.Interiors;

/// <summary>A box of a furniture shape: a across its front, c towards its front, y up.</summary>
internal readonly record struct ShapePart(double A0, double A1, double C0, double C1, double Y0, double Y1, int Color, int Group);

/// <summary>A piece as the drawing sees it. Y0 and Color are null when the layout does not give them.</summary>
internal sealed record FurnitureItem(string Type, double U, double V, double W, double D, double? H, double? Y0, int? Color, bool Glass, bool Double, string Tag, bool Solid);

/// <summary>The furniture as boxes: the DRAW table of interiorbuild3d.js and shapeOf of tools/interior-bake/building.mjs.</summary>
internal sealed class Shapes
{
    private const int Solid = 0, Lamp = 1, Glass = 2;
    private const int Wood = 0x8a6440, WoodDark = 0x5a3d26, WoodLight = 0xb8956a, Steel = 0x8e949a, Dark = 0x2c2f33, White = 0xece8de, GlassColor = 0xcfe6f2;
    private static readonly int[] Products = [0xd8423a, 0xf2c24a, 0x4f9a52, 0xf2efe6, 0x3a6ad8, 0xd88a3a, 0x8a4fb0];

    private readonly Dictionary<string, ulong> _ids = new(StringComparer.Ordinal);

    /// <summary>Shape id to its boxes, in the order they were first asked for.</summary>
    public Dictionary<ulong, List<ShapePart>> All { get; } = [];

    /// <summary>The id of the shape of one piece; k is its place in the items of its level.</summary>
    public ulong Of(FurnitureItem it, int accent, string kind, string? sub, int k)
    {
        static double Half(double v) => Js.Round(v * 20) / 20;
        double w = Half(it.W), d = Half(it.D), h = Half(it.H ?? 1);
        var color = it.Color ?? accent;
        var variant = (int)(Math.Abs(Js.Round(it.U * 7 + it.V * 13) + k) % 3);
        var key = $"{it.Type}|{Js.Num(w)}|{Js.Num(d)}|{Js.Num(h)}|{(it.Y0 is { } y ? Js.Num(y) : "")}|{color}|{accent}|{(it.Glass ? 1 : 0)}|{it.Tag}|{(it.Solid ? 1 : 0)}|{kind}|{sub}|{variant}";
        if (_ids.TryGetValue(key, out var id)) return id;
        id = RecordWriter.Key64(key);
        _ids[key] = id;

        var parts = new List<ShapePart>();
        var item = it with { W = w, D = d, H = h, U = variant * 1.7, V = variant * 2.3 };
        Draw(new Pen(parts, item, w, d, h, variant, color));

        // the small things on it: the dressing with the piece alone, facing the door (a = u, c = -v)
        var alone = new DressInput(new Box(-50, 50, -50, 50), 0, [],
            [new Piece(it.Type, 0, 0, w, d, h, 0, it.Solid, it.Tag.Length > 0)], []);
        foreach (var b in Dressing.Dress(alone, new DressContext(kind, sub, (uint)(id & 0xffffffff), 3)))
            parts.Add(new ShapePart(b.U0, b.U1, -b.V1, -b.V0, b.Y0, b.Y1, b.Color, b.Group));
        All[id] = parts;
        return id;
    }

    private sealed record Pen(List<ShapePart> Parts, FurnitureItem It, double W, double D, double H, int Variant, int Color)
    {
        public void Box(double a0, double a1, double c0, double c1, double y0, double y1, int color, int group = Solid)
        {
            if (a1 - a0 > 1e-4 && c1 - c0 > 1e-4 && y1 - y0 > 1e-4) Parts.Add(new ShapePart(a0, a1, c0, c1, y0, y1, color, group));
        }

        public double R(double n) => Math.Abs(Fdlibm.Sin((Variant + 1) * 12.9898 + n * 78.233) * 43758.5453) % 1;

        public void Goods(int n, double a0, double a1, double c0, double c1, double y0, double y1, int[] colors)
        {
            var w = (a1 - a0) / n;
            for (var i = 0; i < n; i++)
            {
                var top = y0 + (y1 - y0) * (0.7 + 0.3 * R(i + y0 * 5));
                Box(a0 + i * w + 0.02, a0 + (i + 1) * w - 0.02, c0, c1, y0, top, colors[(int)Math.Floor(R(i * 3 + y0) * colors.Length)]);
            }
        }
    }

    private static int Shade(int hex, double f)
    {
        var r = (int)Math.Min(255, Js.Round(((hex >> 16) & 255) * f));
        var g = (int)Math.Min(255, Js.Round(((hex >> 8) & 255) * f));
        var b = (int)Math.Min(255, Js.Round((hex & 255) * f));
        return (r << 16) | (g << 8) | b;
    }

    private static readonly (int P, int S)[] Corners = [(-1, -1), (1, -1), (-1, 1), (1, 1)];

    private static void Draw(Pen x)
    {
        double w = x.W, d = x.D, h = x.H, a = w / 2, c = d / 2;
        var color = x.Color;
        var y0 = x.It.Y0;
        switch (x.It.Type)
        {
            case "shelf":
            {
                x.Box(-a, a, -c, -c + 0.04, 0, h, WoodDark);
                x.Box(-a, -a + 0.04, -c, c, 0, h, WoodDark);
                x.Box(a - 0.04, a, -c, c, 0, h, WoodDark);
                var levels = (int)Math.Max(2, Math.Min(5, Js.Round(h / 0.4)));
                int[] colors = [color, Shade(color, 1.25), .. Products];
                for (var i = 0; i < levels; i++)
                {
                    var y = 0.15 + i * ((h - 0.2) / levels);
                    x.Box(-a, a, -c, c, y, y + 0.03, WoodLight);
                    x.Goods(4, -a + 0.05, a - 0.05, -c + 0.05, c - 0.04, y + 0.03, y + 0.03 + Math.Min(0.3, (h - 0.2) / levels - 0.06), colors);
                }
                break;
            }
            case "gondola":
                x.Box(-a, a, -c, c, 0, h * 0.55, Shade(color, 0.4));
                x.Box(-a, a, -c, c, h * 0.55, h * 0.6, White);
                x.Goods((int)Math.Max(3, Js.Round(w / 0.3)), -a + 0.04, a - 0.04, -c + 0.05, c - 0.05, h * 0.6, h * 0.6 + 0.25, [color, .. Products]);
                break;
            case "counter":
                Counter(x, x.It.Glass);
                break;
            case "bar":
                Counter(x, false);
                x.Box(-w / 2, w / 2, d / 2 + 0.02, d / 2 + 0.07, 0.2, 0.26, Steel);
                break;
            case "fridge":
            {
                x.Box(-a, a, -c, c - 0.05, 0, h, color);
                x.Box(-a + 0.04, a - 0.04, c - 0.05, c - 0.03, 0.1, h - 0.1, GlassColor, Glass);
                var n = (int)Math.Max(2, Js.Round(h / 0.45));
                for (var i = 0; i < n; i++)
                    x.Goods(4, -a + 0.06, a - 0.06, -c + 0.05, c - 0.08, 0.15 + i * (h - 0.3) / n, 0.15 + i * (h - 0.3) / n + 0.25, Products);
                x.Box(-a, a, c - 0.06, c - 0.02, h - 0.05, h, 0xe8f4ff, Lamp);
                break;
            }
            case "rack":
            {
                x.Box(-a, -a + 0.04, -0.03, 0.03, 0, h, Steel);
                x.Box(a - 0.04, a, -0.03, 0.03, 0, h, Steel);
                x.Box(-a, a, -0.025, 0.025, h - 0.1, h - 0.06, Steel);
                var n = (int)Math.Max(3, Js.Round(w / 0.16));
                for (var i = 0; i < n; i++)
                    x.Box(-a + 0.06 + i * ((w - 0.12) / n), -a + 0.06 + (i + 0.75) * ((w - 0.12) / n), -0.12, 0.12, h - 0.7, h - 0.12,
                        Products[(int)Math.Floor(x.R(i) * Products.Length)]);
                break;
            }
            case "cabin":
                x.Box(-a, a, -c, -c + 0.05, 0, h, WoodLight);
                x.Box(-a, -a + 0.05, -c, c, 0, h, WoodLight);
                x.Box(a - 0.05, a, -c, c, 0, h, WoodLight);
                x.Box(-a + 0.05, a - 0.05, c - 0.06, c - 0.02, 0.1, h - 0.1, color);
                x.Box(-a, a, -c, c, h - 0.03, h, WoodLight);
                break;
            case "mirror":
                x.Box(-w / 2, w / 2, -d / 2, d / 2, y0 ?? 0.2, (y0 ?? 0.2) + h, 0xcfe0e8, Glass);
                x.Box(-w / 2 - 0.03, w / 2 + 0.03, -d / 2, -d / 2 + 0.02, (y0 ?? 0.2) - 0.03, (y0 ?? 0.2) + h + 0.03, Dark);
                break;
            case "barber_chair":
                x.Box(-0.3, 0.3, -0.3, 0.3, 0, 0.08, Steel);
                x.Box(-0.06, 0.06, -0.06, 0.06, 0.08, 0.45, Steel);
                x.Box(-0.3, 0.3, -0.3, 0.3, 0.45, 0.58, 0x2a2a2e);
                x.Box(-0.3, 0.3, -0.34, -0.22, 0.58, 1.05, 0x2a2a2e);
                x.Box(-0.25, 0.25, 0.28, 0.4, 0.1, 0.18, Steel);
                break;
            case "sink":
                x.Box(-0.3, 0.3, -0.25, 0.25, 0, 0.85, White);
                x.Box(-0.22, 0.22, -0.18, 0.18, 0.85, 0.9, 0xb8c4cc);
                x.Box(-0.02, 0.02, -0.22, -0.18, 0.9, 1.1, Steel);
                break;
            case "bench":
                x.Box(-a, a, -c, c, h - 0.06, h, Wood);
                x.Box(-a + 0.06, -a + 0.14, -c + 0.04, c - 0.04, 0, h - 0.06, WoodDark);
                x.Box(a - 0.14, a - 0.06, -c + 0.04, c - 0.04, 0, h - 0.06, WoodDark);
                break;
            case "bike":
                x.Box(-a, -a + 0.05, -0.04, 0.04, 0.05, 0.75, Dark);
                x.Box(a - 0.05, a, -0.04, 0.04, 0.05, 0.75, Dark);
                x.Box(-a + 0.35, a - 0.35, -0.03, 0.03, 0.4, 0.46, color);
                x.Box(-a + 0.35, -a + 0.4, -0.03, 0.03, 0.4, 0.95, color);
                x.Box(a - 0.5, a - 0.2, -0.05, 0.05, 0.9, 0.95, Dark);
                break;
            case "workbench":
                x.Box(-a, a, -c, c, h - 0.05, h, WoodLight);
                x.Box(-a + 0.05, -a + 0.12, -c + 0.05, c - 0.05, 0, h - 0.05, Steel);
                x.Box(a - 0.12, a - 0.05, -c + 0.05, c - 0.05, 0, h - 0.05, Steel);
                x.Box(-a + 0.12, a - 0.12, -c + 0.05, c - 0.05, 0.25, 0.3, WoodDark);
                x.Box(-0.3, 0.1, -0.1, 0.1, h, h + 0.12, 0xc2423a);
                break;
            case "bucket":
                x.Box(-0.2, 0.2, -0.2, 0.2, 0, 0.4, 0x6f7a80);
                for (var i = 0; i < 5; i++)
                    x.Box(-0.18 + i * 0.07, -0.18 + i * 0.07 + 0.1, -0.12 + (i % 2) * 0.14, -0.02 + (i % 2) * 0.14, 0.4, 0.4 + 0.25 + (i % 3) * 0.08, color);
                break;
            case "tvwall":
            {
                var n = (int)Math.Max(1, Js.Round(w / 0.7));
                int[] screens = [0x3a6ad8, 0x35d0f0, 0xf0f4ff, 0xf08a3a];
                for (var i = 0; i < n; i++)
                {
                    var a0 = -w / 2 + i * (w / n);
                    x.Box(a0 + 0.04, a0 + w / n - 0.04, -d / 2, -d / 2 + 0.06, y0 ?? 1.5, (y0 ?? 1.5) + 0.55, Dark);
                    x.Box(a0 + 0.08, a0 + w / n - 0.08, -d / 2 + 0.06, -d / 2 + 0.065, (y0 ?? 1.5) + 0.04, (y0 ?? 1.5) + 0.51, screens[i % 4], Lamp);
                }
                break;
            }
            case "showcase":
                x.Box(-a, a, -c, c, 0, 0.7, color);
                x.Box(-a + 0.03, a - 0.03, -c + 0.03, c - 0.03, 0.7, h, GlassColor, Glass);
                x.Goods(4, -a + 0.06, a - 0.06, -c + 0.08, c - 0.08, 0.7, 0.9, Products);
                break;
            case "cabinet":
                x.Box(-w / 2, w / 2, -d / 2, d / 2, 0, h, color == 0x2e9a5a ? color : Wood);
                x.Box(-0.01, 0.01, d / 2, d / 2 + 0.01, 0.05, h - 0.05, WoodDark);
                break;
            case "table":
                x.Box(-a, a, -c, c, h - 0.05, h, WoodLight);
                x.Box(-a + 0.05, -a + 0.1, -c + 0.05, -c + 0.1, 0, h - 0.05, WoodDark);
                x.Box(a - 0.1, a - 0.05, c - 0.1, c - 0.05, 0, h - 0.05, WoodDark);
                x.Box(a - 0.1, a - 0.05, -c + 0.05, -c + 0.1, 0, h - 0.05, WoodDark);
                x.Box(-a + 0.05, -a + 0.1, c - 0.1, c - 0.05, 0, h - 0.05, WoodDark);
                break;
            case "chair":
                x.Box(-a, a, -c, c, 0.42, 0.47, Wood);
                x.Box(-a, a, -c, -c + 0.05, 0.47, 0.9, Wood);
                x.Box(-a + 0.03, a - 0.03, -c + 0.03, c - 0.03, 0, 0.42, WoodDark);
                break;
            case "stool":
                x.Box(-0.18, 0.18, -0.18, 0.18, 0.6, 0.66, 0x8a2a2a);
                x.Box(-0.04, 0.04, -0.04, 0.04, 0, 0.6, Steel);
                break;
            case "plant":
                x.Box(-0.25, 0.25, -0.25, 0.25, 0, 0.4, 0xa8693a);
                x.Box(-0.3, 0.3, -0.3, 0.3, 0.4, 0.9, 0x4f8f4a);
                x.Box(-0.2, 0.2, -0.2, 0.2, 0.9, 1.2, 0x5fa05a);
                break;
            case "crate":
                x.Box(-w / 2, w / 2, -d / 2, d / 2, 0, 0.3, Wood);
                x.Box(-w / 2 + 0.03, w / 2 - 0.03, -d / 2 + 0.03, d / 2 - 0.03, 0.3, 0.42, color);
                break;
            case "poster":
            {
                var y = y0 ?? 1.5;
                x.Box(-w / 2, w / 2, -d / 2, -d / 2 + 0.03, y, y + h, color);
                x.Box(-w / 2 + 0.08, w / 2 - 0.08, -d / 2 + 0.03, -d / 2 + 0.035, y + 0.08, y + h - 0.08, Shade(color, 0.7));
                break;
            }
            case "desk":
                x.Box(-a, a, -c, c, h - 0.04, h, WoodLight);
                x.Box(-a, -a + 0.04, -c, c, 0, h - 0.04, Steel);
                x.Box(a - 0.04, a, -c, c, 0, h - 0.04, Steel);
                x.Box(-0.2, 0.2, -c + 0.1, -c + 0.14, h, h + 0.3, Dark);
                x.Box(-0.17, 0.17, -c + 0.14, -c + 0.145, h + 0.03, h + 0.27, 0x7ab8f0, Lamp);
                x.Box(-0.18, 0.18, 0, 0.18, h, h + 0.02, 0x3a3c3e);
                break;
            case "sofa":
                x.Box(-a, a, -c, c, 0.05, 0.4, color);
                x.Box(-a, a, -c, -c + 0.22, 0.4, 0.85, Shade(color, 0.9));
                x.Box(-a, -a + 0.15, -c, c, 0.4, 0.62, Shade(color, 0.8));
                x.Box(a - 0.15, a, -c, c, 0.4, 0.62, Shade(color, 0.8));
                break;
            case "tv":
                x.Box(-w / 2, w / 2, -d / 2, d / 2, 0, 0.42, WoodDark);
                x.Box(-0.45, 0.45, -0.05, 0.03, 0.45, 0.95, Dark);
                x.Box(-0.4, 0.4, 0.03, 0.035, 0.5, 0.9, 0x2a3a5a, Lamp);
                break;
            case "bed":
                x.Box(-a, a, -c, c, 0, 0.3, WoodDark);
                x.Box(-a + 0.03, a - 0.03, -c + 0.03, c - 0.03, 0.3, 0.5, color);
                x.Box(-a, a, -c, -c + 0.08, 0.3, 0.95, WoodDark);
                x.Box(-a + 0.1, a - 0.1, -c + 0.12, -c + 0.4, 0.5, 0.62, White);
                break;
            case "wardrobe":
                x.Box(-w / 2, w / 2, -d / 2, d / 2, 0, h, Wood);
                x.Box(-0.01, 0.01, d / 2, d / 2 + 0.01, 0.05, h - 0.05, WoodDark);
                break;
            case "kitchen":
                x.Box(-a, a, -c, c, 0, h - 0.04, color);
                x.Box(-a - 0.01, a + 0.01, -c, c + 0.03, h - 0.04, h, 0x5a5e62);
                if (x.R(1) < 0.4)
                    foreach (var (p, s) in (ReadOnlySpan<(double, double)>)[(-0.18, -0.12), (0.18, -0.12), (-0.18, 0.12), (0.18, 0.12)])
                        x.Box(p - 0.07, p + 0.07, s - 0.05, s + 0.05, h, h + 0.01, Dark);
                break;
            case "rug":
                x.Box(-w / 2, w / 2, -d / 2, d / 2, 0.02, 0.035, color);
                break;
            case "floorlamp":
                x.Box(-0.02, 0.02, -0.02, 0.02, 0, 1.5, Dark);
                x.Box(-0.15, 0.15, -0.15, 0.15, 1.5, 1.8, 0xffe6b0, Lamp);
                break;
            case "pew":
                x.Box(-a, a, -c + 0.1, c, 0.4, 0.46, WoodDark);
                x.Box(-a, a, -c, -c + 0.07, 0.46, 0.95, WoodDark);
                x.Box(-a, -a + 0.06, -c, c, 0, 0.95, WoodDark);
                x.Box(a - 0.06, a, -c, c, 0, 0.95, WoodDark);
                break;
            case "altar":
                x.Box(-w / 2, w / 2, -d / 2, d / 2, 0, 1.0, 0xe6dfcf);
                x.Box(-w / 2 - 0.05, w / 2 + 0.05, -d / 2 - 0.05, d / 2 + 0.05, 1.0, 1.06, 0xf4efe2);
                x.Box(-0.04, 0.04, -0.05, 0.05, 1.06, 1.7, 0xc9a04a);
                x.Box(-0.22, 0.22, -0.05, 0.05, 1.45, 1.51, 0xc9a04a);
                break;
            case "pulpit":
                x.Box(-0.3, 0.3, -0.3, 0.3, 0, 1.6, WoodDark);
                x.Box(-0.5, 0.5, -0.5, 0.5, 1.6, 1.72, Wood);
                x.Box(-0.5, 0.5, -0.5, -0.4, 1.72, 2.3, WoodDark);
                break;
            case "candle":
                x.Box(-0.04, 0.04, -0.04, 0.04, 0, 1.2, 0xc9a04a);
                x.Box(-0.07, 0.07, -0.07, 0.07, 1.2, 1.3, 0xf4efe2);
                x.Box(-0.03, 0.03, -0.03, 0.03, 1.3, 1.42, 0xffd36a, Lamp);
                break;
            case "organ":
            {
                x.Box(-a, a, -d / 2, d / 2, 0, 2.2, 0x4a3320);
                const int n = 9;
                for (var i = 0; i < n; i++)
                {
                    var top = 4.2 + 2.2 * Fdlibm.Sin((double)i / (n - 1) * Math.PI);
                    x.Box(-a + 0.15 + i * ((w - 0.3) / n), -a + 0.15 + (i + 0.6) * ((w - 0.3) / n), -d / 2 + 0.1, -d / 2 + 0.35, 2.2, Math.Min(top, 6.2), 0xc8c2b0);
                }
                break;
            }
            case "board":
            {
                var y = y0 ?? 2.4;
                x.Box(-w / 2, w / 2, -d / 2, -d / 2 + 0.08, y, y + h, 0x16151c);
                for (var i = 0; i < 4; i++)
                    x.Box(-w / 2 + 0.2, w / 2 - 0.2, -d / 2 + 0.08, -d / 2 + 0.085, y + 0.12 + i * 0.2, y + 0.22 + i * 0.2, 0xffc24a, Lamp);
                break;
            }
            case "pillar":
                x.Box(-w / 2, w / 2, -d / 2, d / 2, 0, h, 0xe2dac6);
                x.Box(-w / 2 - 0.06, w / 2 + 0.06, -d / 2 - 0.06, d / 2 + 0.06, 0, 0.3, 0xcfc8b8);
                break;
            case "machine":
                x.Box(-w / 2, w / 2, -d / 2, d / 2, 0, h, color);
                x.Box(-0.25, 0.25, d / 2, d / 2 + 0.02, 1.1, 1.5, 0x7ab8f0, Lamp);
                break;
            case "bookcase":
            {
                x.Box(-a, a, -c, c - 0.06, 0, h, Wood);
                var n = (int)Math.Max(3, Js.Round(h / 0.38));
                int[] colors = [0x8a2a2a, 0x2a3a66, 0x4a6a3a, 0xcbb894, 0xc8943c, 0x6a4a2e];
                for (var i = 0; i < n; i++)
                {
                    var y = 0.12 + i * ((h - 0.2) / n);
                    x.Goods((int)Math.Max(4, Js.Round(w / 0.18)), -a + 0.03, a - 0.03, c - 0.06, c - 0.005, y, y + 0.3, colors);
                    if (x.It.Double) x.Box(-a + 0.03, a - 0.03, -c - 0.05, -c, y, y + 0.3, colors[i % colors.Length]);
                }
                break;
            }
            case "carlift":
                x.Box(-a, -a + 0.12, -c + 0.4, -c + 0.55, 0, 2.2, 0xc98a16);
                x.Box(a - 0.12, a, -c + 0.4, -c + 0.55, 0, 2.2, 0xc98a16);
                x.Box(-a, a, -c + 0.2, c - 0.2, 0.5, 0.58, Steel);
                x.Box(-a + 0.1, a - 0.1, -c + 0.1, c - 0.1, 0.7, 1.15, color);
                x.Box(-a + 0.2, a - 0.2, -c + 0.9, c - 0.9, 1.15, 1.55, Shade(color, 0.9));
                x.Box(-a + 0.28, a - 0.28, -c + 0.95, c - 0.95, 1.2, 1.5, 0xaed0e2, Glass);
                foreach (var (p, s) in Corners)
                    x.Box(p * (a - 0.02) - 0.09, p * (a - 0.02) + 0.09, s * (c - 0.7) - 0.3, s * (c - 0.7) + 0.3, 0.45, 0.95, Dark);
                break;
            case "tyres":
                for (var i = 0; i < 4; i++) x.Box(-0.35, 0.35, -0.35, 0.35, i * 0.25, i * 0.25 + 0.24, 0x2a2a2c);
                break;
            case "barrel":
                x.Box(-0.28, 0.28, -0.28, 0.28, 0, 0.9, color);
                x.Box(-0.29, 0.29, -0.29, 0.29, 0.3, 0.34, 0x2a2a2c);
                x.Box(-0.29, 0.29, -0.29, 0.29, 0.6, 0.64, 0x2a2a2c);
                break;
            case "toolwall":
            {
                var y = y0 ?? 0.9;
                x.Box(-w / 2, w / 2, -d / 2, -d / 2 + 0.05, y, y + h, 0xb8a37a);
                int[] tools = [Steel, 0xc2423a, 0x2f6fb8];
                for (var i = 0; i < Js.Round(w / 0.3); i++)
                    x.Box(-w / 2 + 0.1 + i * 0.3, -w / 2 + 0.16 + i * 0.3, -d / 2 + 0.05, -d / 2 + 0.09, y + 0.2 + (i % 3) * 0.3, y + 0.65 + (i % 3) * 0.3, tools[i % 3]);
                break;
            }
            case "taps":
            {
                x.Box(-a, a, -0.2, 0.2, 0, 1.0, WoodDark);
                x.Box(-a, a, -0.2, 0.2, 1.0, 1.06, Steel);
                int[] taps = [0x2f6a3a, 0x8a4a20, 0xcfd8de, 0x2a3a66, 0xc2423a];
                for (var i = 0; i < 5; i++) x.Box(-a + 0.1 + i * (w / 5), -a + 0.2 + i * (w / 5), 0.0, 0.1, 1.06, 1.4 + (i % 3) * 0.1, taps[i]);
                x.Box(-a, a, -0.2, -0.17, 1.5, 1.52, Steel);
                break;
            }
            case "coatrack":
            {
                x.Box(-0.03, 0.03, -0.03, 0.03, 0, 1.7, Dark);
                int[] coats = [0x2a3a66, 0x8a2a2a, 0x4a6a3a];
                for (var i = 0; i < 3; i++) x.Box(-0.15 + i * 0.12, -0.05 + i * 0.12, -0.1, 0.1, 0.9, 1.6, coats[i]);
                break;
            }
            case "cubicle":
                x.Box(-a, a, -c, -c + 0.06, 0, h, 0xdad6cc);
                x.Box(-a, -a + 0.06, -c, c, 0, h, 0xdad6cc);
                x.Box(a - 0.06, a, -c, c, 0, h, 0xdad6cc);
                x.Box(-a + 0.06, a - 0.06, c - 0.05, c, 0, h - 0.1, 0x9a8a6a);
                x.Box(-0.18, 0.18, -c + 0.1, -c + 0.45, 0, 0.4, White);
                break;
            case "copier":
                x.Box(-w / 2, w / 2, -d / 2, d / 2, 0, h, 0xd8d8d4);
                x.Box(-w / 2 + 0.05, w / 2 - 0.05, -d / 2 + 0.05, d / 2 - 0.05, h, h + 0.06, 0x3a3c3e);
                break;
            case "locker":
                x.Box(-w / 2, w / 2, -d / 2, d / 2, 0, h, 0x4a6a8a);
                x.Box(-0.01, 0.01, d / 2, d / 2 + 0.01, 0.1, h - 0.1, Dark);
                break;
            case "flag":
                x.Box(-0.02, 0.02, -0.02, 0.02, 0, h, Steel);
                x.Box(0.02, 0.5, -0.01, 0.01, h - 0.6, h - 0.1, 0x2f4f8a);
                break;
            case "trolley":
                x.Box(-0.22, 0.22, -0.4, 0.4, 0.2, 0.9, 0xb8bcc0);
                x.Box(-0.22, 0.22, -0.4, -0.35, 0.9, 1.0, Dark);
                x.Box(-0.2, 0.2, -0.38, 0.38, 0.05, 0.2, Dark);
                break;
            case "clock":
            {
                var y = y0 ?? 2.0;
                x.Box(-0.18, 0.18, -d / 2, -d / 2 + 0.05, y, y + 0.36, 0xece8de);
                x.Box(-0.02, 0.02, -d / 2 + 0.05, -d / 2 + 0.06, y + 0.18, y + 0.32, 0x2c2f33);
                x.Box(-0.01, 0.1, -d / 2 + 0.05, -d / 2 + 0.06, y + 0.17, y + 0.19, 0x2c2f33);
                break;
            }
            case "painting":
            {
                var y = y0 ?? 1.5;
                x.Box(-w / 2, w / 2, -d / 2, -d / 2 + 0.04, y, y + h, 0x5a3d26);
                x.Box(-w / 2 + 0.05, w / 2 - 0.05, -d / 2 + 0.04, -d / 2 + 0.045, y + 0.05, y + h - 0.05, color);
                x.Box(-w / 2 + 0.05, w / 2 - 0.05, -d / 2 + 0.045, -d / 2 + 0.05, y + 0.05, y + h * 0.45, Shade(color, 0.6));
                break;
            }
            case "noticeboard":
            {
                var y = y0 ?? 1.2;
                x.Box(-w / 2, w / 2, -d / 2, -d / 2 + 0.04, y, y + h, 0xb88a52);
                int[] notes = [0xf2efe6, 0xe8c24a, 0xd8423a, 0x3a6ad8, 0xe8e0cc];
                for (var i = 0; i < 5; i++)
                    x.Box(-w / 2 + 0.1 + i * (w - 0.2) / 5, -w / 2 + 0.1 + (i + 0.7) * (w - 0.2) / 5, -d / 2 + 0.04, -d / 2 + 0.045,
                        y + 0.15 + (i % 2) * 0.3, y + 0.5 + (i % 2) * 0.3, notes[i]);
                break;
            }
            case "coffee":
                x.Box(-w / 2, w / 2, -d / 2, d / 2, 0, 0.9, 0x6a6f73);
                x.Box(-w / 2 + 0.05, w / 2 - 0.05, -d / 2, d / 2, 0.9, h, 0x2c2f33);
                x.Box(-0.1, 0.1, d / 2, d / 2 + 0.02, 1.0, 1.15, 0xd8423a, Lamp);
                break;
            case "newsrack":
            {
                x.Box(-a, a, -0.15, 0.15, 0, h, 0x4a4d50);
                int[] papers = [0xf2efe6, 0xe8c24a, 0xc23f78, 0x3a6ad8];
                for (var i = 0; i < 4; i++) x.Box(-a + 0.03, a - 0.03, 0.15, 0.2, 0.4 + i * 0.3, 0.65 + i * 0.3, papers[i]);
                break;
            }
            case "stove":
                x.Box(-a, a, -c, c, 0, 0.9, 0x2a2b2e);
                x.Box(-a - 0.02, a + 0.02, -c - 0.02, c + 0.02, 0.9, 0.95, 0x3a3a3e);
                x.Box(-0.05, 0.05, -0.05, 0.05, 0.95, 1.9, 0x3a3a3e);
                x.Box(-0.14, 0.14, c, c + 0.02, 0.3, 0.55, 0xff9a3a, Lamp);
                break;
            case "piano":
                x.Box(-a, a, -c, c - 0.12, 0.15, 1.2, 0x1f1f24);
                x.Box(-a + 0.04, a - 0.04, c - 0.12, c, 0.7, 0.76, White);
                x.Box(-a + 0.04, a - 0.04, c - 0.06, c, 0.76, 0.8, 0x1f1f24);
                foreach (var (p, s) in Corners)
                    x.Box(p * (a - 0.06) - 0.04, p * (a - 0.06) + 0.04, s * (c - 0.06) - 0.04, s * (c - 0.06) + 0.04, 0, 0.15, Dark);
                break;
            case "bootrack":
            {
                x.Box(-a, a, -c, c, 0, 0.05, WoodDark);
                var n = (int)Math.Max(2, Js.Round(w / 0.25));
                int[] boots = [0x2a3a2a, 0x6a4a2e, 0x1f1f24];
                for (var i = 0; i < n; i++)
                    x.Box(-a + 0.04 + i * ((w - 0.08) / n), -a + 0.04 + (i + 0.7) * ((w - 0.08) / n), -c + 0.03, c - 0.03, 0.05, 0.3 + (i % 2) * 0.1, boots[i % 3]);
                break;
            }
            case "dartboard":
            {
                var y = y0 ?? 1.6;
                x.Box(-0.25, 0.25, -d / 2, -d / 2 + 0.03, y, y + 0.5, 0x16151c);
                x.Box(-0.16, 0.16, -d / 2 + 0.03, -d / 2 + 0.04, y + 0.09, y + 0.41, 0xc2423a);
                x.Box(-0.06, 0.06, -d / 2 + 0.04, -d / 2 + 0.05, y + 0.19, y + 0.31, 0x2f6a3a);
                break;
            }
        }
    }

    private static void Counter(Pen x, bool glass)
    {
        double a = x.W / 2, c = x.D / 2, h = x.H;
        x.Box(-a, a, -c, c, 0, h - 0.05, x.Color);
        x.Box(-a - 0.03, a + 0.03, -c - 0.03, c + 0.06, h - 0.05, h, White);
        if (glass) x.Box(-a + 0.05, a - 0.05, 0, c - 0.02, h, h + 0.35, GlassColor, Glass);
        x.Box(-0.25, 0.25, -c + 0.05, -c + 0.35, h, h + 0.22, Dark); // the till
        x.Box(-0.2, 0.2, -c + 0.07, -c + 0.09, h + 0.05, h + 0.2, 0x4aa8d8, Lamp);
    }
}
