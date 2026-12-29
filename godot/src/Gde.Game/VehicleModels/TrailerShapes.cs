using Gde.Vehicles;
using Godot;
using static Gde.Game.VehicleModels.MeshBuilder;

namespace Gde.Game.VehicleModels;

/// <summary>Carts, semi trailers, the tractors that pull them, the removal lorry and the loads (game/js/aanhanger3d.js, lading3d.js).</summary>
internal static class TrailerShapes
{
    private static readonly Color Trim = Hex(0x1f2022), Dark = Hex(0x2a2b2d), Steel = Hex(0x6b6e72), Alu = Hex(0xa7adb3),
        Wood = Hex(0x8a5a2b), Glass = Hex(0x4a6675), Tail = Hex(0xa3211b), White = Hex(0xeeeee8), Strap = Hex(0xf2d21c);

    private static readonly float[] Both = [-1, 1];

    /// <summary>A cart behind a tow ball: the origin is its axle, the drawbar reaches <paramref name="axle"/> ahead.</summary>
    public static void Cart(MeshBuilder b, string id, float length, float width, float axle)
    {
        float front = axle - 0.8f, back = -(length - axle), middle = (front + back) / 2, l = front - back, hw = width / 2;
        b.Data.WheelRadius = 0.27f;
        b.Beam(new Vector3(0, 0.45f, front), new Vector3(0, 0.45f, axle), 0.09f, Dark);
        b.Box(new Vector3(width - 0.3f, 0.08f, l), new Vector3(0, 0.45f, middle), Dark);
        var double_ = id is "caravan" or "paardentrailer";
        foreach (var s in Both)
        {
            b.Wheel(s * (hw - 0.1f), 0.27f, 0, 0.27f, 0.2f);
            if (double_) b.Wheel(s * (hw - 0.1f), 0.27f, -0.6f, 0.27f, 0.2f);
            b.Box(new Vector3(0.24f, 0.05f, double_ ? 1.3f : 0.7f), new Vector3(s * (hw - 0.1f), 0.61f, double_ ? -0.3f : 0), Dark);
            b.Box(new Vector3(0.2f, 0.1f, 0.04f), new Vector3(s * (hw - 0.22f), 0.55f, back - 0.01f), Tail, Surface.TailLamp);
        }
        // the jockey leg under the drawbar, up while it is coupled
        b.Spin(Motion.Leg, Vector3.Zero);
        b.Box(new Vector3(0.08f, 0.45f, 0.08f), new Vector3(0, 0.24f, axle - 0.35f), Dark);
        b.Still();
        if (id == "boottrailer")
        {
            b.Box(new Vector3(width - 0.45f, 0.3f, l), new Vector3(0, 0.72f, middle), White);
            b.Box(new Vector3(width - 0.35f, 0.08f, l - 0.3f), new Vector3(0, 0.9f, middle), Hex(0x1f5f8a));
            b.Box(new Vector3((width - 0.45f) / 2, 0.22f, 0.35f), new Vector3(0, 0.72f, front + 0.1f), White);
            b.Box(new Vector3(0.2f, 0.4f, 0.18f), new Vector3(0, 0.75f, back - 0.05f), Dark);
            return;
        }
        var top = id == "caravan" ? 2.45f : id == "paardentrailer" ? 2.3f : 1.85f;
        var skin = id == "aanhanger-gesloten" ? Alu : White;
        if (id == "caravan") Tourer(b, back, front, width, top);
        else
        {
            b.Box(new Vector3(width - 0.12f, top - 0.55f, l), new Vector3(0, (0.55f + top) / 2, middle), skin);
            b.Box(new Vector3(width - 0.3f, 0.08f, l - 0.3f), new Vector3(0, top + 0.04f, middle), skin);
        }
        if (b.Far) return;
        foreach (var s in Both)
        {
            var x = s * (hw - 0.05f);
            if (id == "caravan")
            {
                b.Box(new Vector3(0.03f, 0.45f, l * 0.24f), new Vector3(x, 1.75f, middle + l * 0.22f), Glass, Surface.Glass);
                b.Box(new Vector3(0.03f, 0.45f, l * 0.2f), new Vector3(x, 1.75f, middle - l * 0.27f), Glass, Surface.Glass);
                b.Paint(new Vector3(0.025f, 0.14f, l - 0.7f), new Vector3(x, 1.2f, middle));
            }
            else if (id == "paardentrailer")
            {
                b.Box(new Vector3(0.03f, 0.34f, l * 0.22f), new Vector3(x, 1.85f, middle + l * 0.28f), Glass, Surface.Glass);
                b.Box(new Vector3(0.025f, 0.5f, l), new Vector3(x, 1.3f, middle), Wood);
            }
            else b.Box(new Vector3(0.025f, 0.05f, l), new Vector3(x, 1.2f, middle), Dark);
        }
        if (id == "caravan") b.Box(new Vector3(0.035f, 1.4f, 0.55f), new Vector3(-(hw - 0.04f), 1.3f, middle), Alu);
    }

    // the rounded body of a touring caravan: a sloping nose, a soft back and a domed roof with a vent
    private static void Tourer(MeshBuilder b, float back, float front, float width, float top)
    {
        var w = width - 0.1f;
        Ring At(float z, float narrower, float floor, float roof, float cut) => Ring.Chamfer(z, w - narrower, w - narrower - 0.06f, floor, roof, cut);
        b.Loft([
            At(back, 0.4f, 0.85f, top - 0.38f, 0.3f), At(back + 0.08f, 0.14f, 0.66f, top - 0.16f, 0.3f), At(back + 0.28f, 0.02f, 0.55f, top - 0.03f, 0.3f),
            At(back + 0.6f, 0, 0.55f, top, 0.3f), At(front - 0.9f, 0, 0.55f, top, 0.3f), At(front - 0.5f, 0.02f, 0.55f, top - 0.1f, 0.3f),
            At(front - 0.22f, 0.08f, 0.6f, top - 0.34f, 0.3f), At(front - 0.06f, 0.2f, 0.72f, top - 0.7f, 0.3f), At(front, 0.42f, 0.9f, top - 1.0f, 0.2f),
        ], (_, _) => (White, Surface.Matte));
        if (b.Far) return;
        b.Box(new Vector3(width * 0.5f, 0.34f, 0.03f), new Vector3(0, 1.45f, front + 0.012f), Glass, Surface.Glass);
        b.Box(new Vector3(width * 0.55f, 0.4f, 0.03f), new Vector3(0, 1.55f, back - 0.012f), Glass, Surface.Glass);
        b.Loft([Ring.Chamfer(-0.3f, 0.5f, 0.4f, top - 0.02f, top + 0.09f, 0.05f), Ring.Chamfer(0.2f, 0.5f, 0.4f, top - 0.02f, top + 0.09f, 0.05f)], (_, _) => (Alu, Surface.Matte));
    }

    /// <summary>The tank or the low deck behind a fifth wheel; the closed ones are in <see cref="HeavyShapes.Trailer"/>.</summary>
    public static void Deck(MeshBuilder b, string id, float length, float width)
    {
        float hl = length / 2, hw = width / 2;
        if (id == "tankoplegger")
        {
            var sides = b.Far ? 8 : 16;
            b.Cylinder(new Vector3(0, 2.3f, 0), 2, 1.08f, length - 0.2f, sides, Hex(0xc9ced3), Surface.Chrome);
            if (b.Far) return;
            foreach (var z in (ReadOnlySpan<float>)[-hl + 1.4f, 0, hl - 1.4f])
            {
                b.Cylinder(new Vector3(0, 2.3f, z), 2, 1.11f, 0.12f, sides, Alu);
                b.Box(new Vector3(1.4f, 0.36f, 0.5f), new Vector3(0, 1.42f, z), Dark);
            }
            b.Box(new Vector3(0.6f, 0.05f, length - 1.6f), new Vector3(0, 3.42f, 0), Alu);
            return;
        }
        b.Box(new Vector3(width - 0.1f, 0.12f, length), new Vector3(0, 1.3f, 0), Wood);
        b.Box(new Vector3(width - 0.1f, 1.0f, 0.12f), new Vector3(0, 1.85f, hl - 0.06f), Dark);
    }

    /// <summary>A tractor unit: cab, fifth wheel and no body.</summary>
    public static void Unit(MeshBuilder b, string id, float length, float width)
    {
        float hl = length / 2, hw = width / 2;
        const float radius = 0.5f;
        b.Data.WheelRadius = radius;
        var sleeper = id == "vrachttrekker-slaap";
        var cabBack = hl - (sleeper ? 2.7f : 2.0f);
        HeavyShapes.Cab(b, cabBack, hl, hw);
        b.Box(new Vector3(width * 0.42f, 0.25f, length - 0.3f), new Vector3(0, 0.72f, -0.1f), Trim);
        HeavyShapes.Axle(b, hl - 1.2f, hw, radius, true);
        var rear = -1.6f;
        HeavyShapes.Axle(b, rear, hw, radius);
        if (id == "vrachttrekker-drieas") HeavyShapes.Axle(b, rear - 1.15f, hw, radius);
        b.Box(new Vector3(1.3f, 0.1f, 1.3f), new Vector3(0, 1.08f, rear + 0.1f), Dark);
        foreach (var s in Both)
        {
            b.Box(new Vector3(0.5f, 0.07f, 1.15f), new Vector3(s * (hw - 0.28f), radius * 2 + 0.06f, rear), Dark);
            b.Box(new Vector3(0.26f, 0.18f, 0.06f), new Vector3(s * (hw - 0.45f), 0.85f, -hl - 0.01f), Tail, Surface.TailLamp);
        }
    }

    public static void Removal(MeshBuilder b, float length, float width)
    {
        float hl = length / 2, hw = width / 2;
        HeavyShapes.Truck(b, length, width, false);
        // a taller box than the ordinary lorry, with a tail lift
        var front = hl - 2.15f;
        b.Paint(new Vector3(width + 0.02f, 0.5f, front + hl), new Vector3(0, 3.35f, (front - hl) / 2));
        if (b.Far) return;
        b.Box(new Vector3(width - 0.2f, 0.9f, 0.1f), new Vector3(0, 1.25f, -hl - 0.08f), Steel);
    }

    /// <summary>A ladder and pipes on the roof of a van.</summary>
    public static void Ladders(MeshBuilder b, float roof, float length, float width)
    {
        float z = -length * 0.12f, l = length * 0.62f;
        foreach (var at in (ReadOnlySpan<float>)[-0.4f, 0.4f]) b.Box(new Vector3(width * 0.82f, 0.05f, 0.07f), new Vector3(0, roof + 0.1f, z + at * l), Dark);
        foreach (var x in (ReadOnlySpan<float>)[0.12f, 0.5f]) b.Box(new Vector3(0.05f, 0.07f, l), new Vector3(x, roof + 0.17f, z + 0.1f), Alu);
        if (b.Far) return;
        for (var i = 0; i <= 10; i++) b.Box(new Vector3(0.36f, 0.04f, 0.04f), new Vector3(0.31f, roof + 0.17f, z + 0.15f - l / 2 + i * (l - 0.1f) / 10), Alu);
        foreach (var x in (ReadOnlySpan<float>)[-0.18f, -0.34f, -0.5f])
            b.Box(new Vector3(0.09f, 0.09f, l * 1.08f), new Vector3(x, roof + 0.18f, z - 0.1f), x > -0.2f ? Steel : Wood);
        b.Box(new Vector3(0.44f, 0.12f, 0.06f), new Vector3(0.31f, roof + 0.17f, z + 0.1f + l / 2), Tail);
    }

    // the same "chance" per spot everywhere, so one load looks the same for everyone
    private static float Noise(float i)
    {
        var s = MathF.Sin(i * 127.1f + 31.7f) * 43758.5453f;
        return s - MathF.Floor(s);
    }

    /// <summary>The load of an open trailer, on the floor it has.</summary>
    public static void Load(MeshBuilder b, string model, Cargo cargo, float length, float width, float axle)
    {
        var cart = model == "bagagekar";
        // the baggage cart is drawn round its own middle, the deck trailer over its whole length
        float x0 = cart ? -length / 2 + 0.08f : -length / 2 + 0.5f, x1 = cart ? -length / 2 + 1.62f : length / 2 - 0.2f;
        float y = cart ? 0.9f : 1.36f, wide = width - (cart ? 0.5f : 0.3f), l = x1 - x0, mid = (x0 + x1) / 2;
        var small = l < 3;
        void Box(float z, float at, float x, float dz, float dy, float dx, Color color) => b.Box(new Vector3(dx, dy, dz), new Vector3(x, at, z), color);
        switch (cargo)
        {
            case Cargo.Empty: break;
            case Cargo.Potatoes or Cargo.Beets or Cargo.Onions or Cargo.Grain:
                var (light, deep) = cargo switch
                {
                    Cargo.Potatoes => (Hex(0xb08a58), Hex(0x9a764a)),
                    Cargo.Beets => (Hex(0xd8cbab), Hex(0xb8a888)),
                    Cargo.Onions => (Hex(0xc8893a), Hex(0xa96f2c)),
                    _ => (Hex(0xd9b84a), Hex(0xc4a23c)),
                };
                var high = small ? 0.55f : 1.05f;
                foreach (var s in Both) Box(mid, y + high * 0.4f, s * wide / 2, l, high * 0.8f, 0.07f, Wood);
                foreach (var z in (ReadOnlySpan<float>)[x0, x1]) Box(z, y + high * 0.4f, 0, 0.07f, high * 0.8f, wide, Wood);
                Box(mid, y + high * 0.33f, 0, l - 0.1f, high * 0.66f, wide - 0.12f, deep);
                var n = Math.Max(2, (int)MathF.Round(l / 0.55f));
                for (var i = 0; i < n; i++)
                    for (var k = -1; k <= 1; k++)
                    {
                        var h = high * (k != 0 ? 0.16f : 0.34f) * (0.6f + Noise(i * 3 + k));
                        Box(x0 + (i + 0.5f) * (l / n), y + high * 0.66f + h / 2, k * wide * 0.27f, l / n * 0.9f, h, wide * 0.28f, Noise(i * 7 + k) > 0.5f ? light : deep);
                    }
                break;
            case Cargo.Hay:
                if (small)
                    for (var z = x0 + 0.45f; z < x1 - 0.3f; z += 0.95f) b.Cylinder(new Vector3(0, y + 0.45f, z), 0, 0.45f, wide - 0.1f, 10, Hex(0xc9b35a));
                else
                    for (var layer = 0; layer < 2; layer++)
                        for (var z = x0 + 0.7f + layer * 0.55f; z < x1 - 0.5f - layer * 0.55f; z += 1.3f)
                            Box(z, y + 0.45f + layer * 0.85f, 0, 1.2f, 0.82f, wide, Hex(layer == 1 ? 0xbfa84e : 0xc9b35au));
                break;
            case Cargo.Fruit:
                var layers = small ? 1 : 3;
                for (var z = x0 + 0.45f; z < x1 - 0.35f; z += 0.82f)
                    foreach (var s in Both)
                    {
                        for (var k = 0; k < layers; k++) Box(z, y + 0.2f + k * 0.42f, s * wide * 0.24f, 0.74f, 0.36f, wide * 0.44f, Wood);
                        Box(z, y + 0.41f + (layers - 1) * 0.42f, s * wide * 0.24f, 0.62f, 0.08f, wide * 0.36f, Hex(Noise(z * 5 + s) > 0.3f ? 0xb8402f : 0x8fb04au));
                    }
                break;
            case Cargo.Logs or Cargo.Pipes:
                var logs = cargo == Cargo.Logs;
                var r = logs ? small ? 0.17f : 0.36f : small ? 0.14f : 0.3f;
                var per = (int)MathF.Floor(wide / (r * 2));
                for (var k = 0; k < 3; k++)
                    for (var i = 0; i < per - k; i++)
                        b.Cylinder(new Vector3((i - (per - k - 1) / 2f) * r * 2, y + r + k * r * 1.72f, mid), 2, r, l - 0.3f, b.Far ? 6 : 9,
                            logs ? Hex((i + k) % 2 == 1 ? 0x7a5230 : 0x6b4527u) : Hex(0x9aa0a6));
                if (logs)
                    foreach (var s in Both)
                        foreach (var z in (ReadOnlySpan<float>)[x0 + l * 0.15f, x1 - l * 0.15f]) Box(z, y + r * 2.4f, s * (wide / 2 + 0.04f), 0.09f, r * 4.8f, 0.07f, Dark);
                break;
            case Cargo.Pallets:
                var p = 0;
                for (var z = x0 + 0.7f; z < x1 - 0.5f; z += 1.3f, p++)
                {
                    var h = 0.8f + Noise(p) * 0.9f;
                    Box(z, y + 0.07f, 0, 1.15f, 0.14f, wide, Wood);
                    Box(z, y + 0.14f + h / 2, 0, 1.05f, h, wide - 0.1f, Hex((p % 3) switch { 0 => 0x5a7392u, 1 => 0xeeeee8u, _ => 0x9a6a4au }));
                }
                break;
            case Cargo.Machine:
                // a made-up digger on transport
                var yellow = Hex(0xd9a21f);
                var at = x0 + l * 0.38f;
                foreach (var s in Both) Box(at, y + 0.24f, s * wide * 0.34f, 2.8f, 0.46f, 0.4f, Dark);
                Box(at, y + 0.56f, 0, 1.6f, 0.2f, wide * 0.6f, Dark);
                Box(at - 0.2f, y + 0.98f, 0, 1.9f, 0.66f, wide * 0.8f, yellow);
                Box(at + 0.25f, y + 1.72f, wide * 0.18f, 0.95f, 0.85f, wide * 0.34f, yellow);
                Box(at + 1.9f, y + 1.25f, -wide * 0.14f, 2.6f, 0.24f, 0.24f, yellow);
                Box(at + 3.15f, y + 0.75f, -wide * 0.14f, 0.2f, 1.0f, 0.2f, yellow);
                Box(at + 3.3f, y + 0.25f, -wide * 0.14f, 0.6f, 0.4f, 0.6f, Alu);
                break;
            default:
                ReadOnlySpan<(float F, float Long, float High, uint Color)> crates = small
                    ? [(0.3f, 0.5f, 0.56f, 0x8a5a2b), (0.75f, 0.34f, 0.32f, 0x4a5a3a)]
                    : [(0.18f, 2.4f, 1.3f, 0x4a5a3a), (0.47f, 2.6f, 0.9f, 0xa7adb3), (0.79f, 2.0f, 1.6f, 0x8a5a2b)];
                foreach (var (f, deepZ, h, color) in crates)
                {
                    Box(x0 + l * f, y + h / 2, 0, deepZ, h, wide - 0.3f, Hex(color));
                    if (!small) foreach (var d in Both) Box(x0 + l * f + d * deepZ * 0.3f, y + h + 0.01f, 0, 0.07f, 0.03f, wide - 0.26f, Strap);
                }
                break;
        }
    }
}
