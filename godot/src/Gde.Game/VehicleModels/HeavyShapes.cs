using Godot;
using static Gde.Game.VehicleModels.MeshBuilder;

namespace Gde.Game.VehicleModels;

/// <summary>Trucks, trailers, buses, tractors, farm machines and rail carriages.</summary>
internal static class HeavyShapes
{
    private static readonly Color Trim = Hex(0x1f2022), Steel = Hex(0x6b6e72), Chrome = Hex(0xb9bcbf), Glass = Hex(0x4a6675),
        Head = Hex(0xf2efe4), Tail = Hex(0xa3211b), Amber = Hex(0xd9822b), Cargo = Hex(0xd8d8d2), White = Colors.White;

    private static void Sides(Action<float> draw) { draw(-1); draw(1); }

    private static void Lamps(MeshBuilder b, float front, float rear, float x, float headY, float tailY)
    {
        Sides(s =>
        {
            if (!float.IsNaN(front))
            {
                b.Box(new Vector3(0.3f, 0.16f, 0.06f), new Vector3(s * x, headY, front), Head, Surface.HeadLamp);
                if (!b.Far) b.Box(new Vector3(0.1f, 0.16f, 0.08f), new Vector3(s * (x + 0.24f), headY, front - 0.01f), Amber, s > 0 ? Surface.IndicatorLeft : Surface.IndicatorRight);
            }
            if (float.IsNaN(rear)) return;
            b.Box(new Vector3(0.26f, 0.18f, 0.06f), new Vector3(s * x, tailY, rear), Tail, Surface.TailLamp);
            if (!b.Far) b.Box(new Vector3(0.1f, 0.18f, 0.08f), new Vector3(s * (x + 0.22f), tailY, rear + 0.01f), Amber, s > 0 ? Surface.IndicatorLeft : Surface.IndicatorRight);
        });
    }

    internal static void Axle(MeshBuilder b, float z, float hw, float radius, bool steered = false) =>
        Sides(s => b.Wheel(s * (hw - 0.19f), radius, z, radius, 0.34f, steered));

    /// <summary>A flat fronted lorry cab from <paramref name="back"/> to <paramref name="front"/>.</summary>
    internal static void Cab(MeshBuilder b, float back, float front, float hw, float floor = 0.75f)
    {
        b.Loft([Ring.Chamfer(back, hw, hw, floor, 1.75f), Ring.Chamfer(front, hw, hw, floor, 1.75f)], (_, _) => (White, Surface.Paint));
        b.Loft([Ring.Chamfer(back, hw, hw * 0.95f, 1.73f, 2.85f, 0.2f), Ring.Chamfer(front - 0.5f, hw, hw * 0.95f, 1.73f, 2.85f, 0.2f), Ring.Chamfer(front - 0.05f, hw * 0.98f, hw * 0.92f, 1.73f, 2.5f, 0.1f)],
            (r, _) => (r == 1 ? Glass : White, r == 1 ? Surface.Glass : Surface.Paint));
        if (b.Far) return;
        b.Box(new Vector3(hw * 1.8f, 0.7f, 0.06f), new Vector3(0, 2.14f, front - 0.04f), Glass, Surface.Glass);
        b.Box(new Vector3(hw * 1.3f, 0.45f, 0.05f), new Vector3(0, 1.3f, front), Trim);
        b.Box(new Vector3(hw * 2, 0.3f, 0.18f), new Vector3(0, floor - 0.1f, front - 0.02f), Trim);
        Sides(s =>
        {
            b.Box(new Vector3(0.04f, 0.65f, 0.9f), new Vector3(s * (hw + 0.005f), 2.12f, front - 1.05f), Glass, Surface.Glass);
            b.Box(new Vector3(0.14f, 0.45f, 0.1f), new Vector3(s * (hw + 0.14f), 2.05f, front - 0.3f), Trim);
        });
    }

    public static void Truck(MeshBuilder b, float length, float width, bool tanker)
    {
        float hl = length / 2, hw = width / 2, radius = 0.5f;
        b.Data.WheelRadius = radius;
        var cabBack = hl - 2.0f;
        Cab(b, cabBack, hl, hw);
        b.Box(new Vector3(width * 0.42f, 0.25f, length - 0.3f), new Vector3(0, 0.72f, -0.1f), Trim);
        Axle(b, hl - 1.2f, hw, radius, true);
        Axle(b, -hl + 1.5f, hw, radius);
        if (tanker)
        {
            var sides = b.Far ? 8 : 14;
            var middle = (cabBack - 0.25f - hl) / 2;
            var long_ = cabBack - 0.25f + hl;
            b.Cylinder(new Vector3(0, 1.95f, middle), 2, hw * 0.93f, long_ - 0.2f, sides, White, Surface.Paint);
            if (!b.Far)
            {
                foreach (var z in (ReadOnlySpan<float>)[-hl + 0.6f, middle, cabBack - 0.9f])
                    b.Cylinder(new Vector3(0, 1.95f, z), 2, hw * 0.95f, 0.12f, sides, Chrome, Surface.Chrome);
                b.Box(new Vector3(0.6f, 0.14f, long_ * 0.6f), new Vector3(0, 1.95f + hw * 0.93f, middle), Steel);
            }
        }
        else
        {
            var back = -hl;
            var front = cabBack - 0.15f;
            b.Box(new Vector3(width, 2.2f, front - back), new Vector3(0, 2.05f, (front + back) / 2), Cargo);
            if (!b.Far)
            {
                Sides(s => b.Paint(new Vector3(0.02f, 0.3f, front - back - 0.1f), new Vector3(s * (hw + 0.006f), 1.35f, (front + back) / 2)));
                b.Box(new Vector3(0.02f, 2.0f, 0.02f), new Vector3(0, 2.05f, back - 0.005f), Trim);
            }
        }
        Sides(s => b.Box(new Vector3(0.36f, 0.06f, 1.2f), new Vector3(s * (hw - 0.2f), radius * 2 + 0.08f, -hl + 1.5f), Trim));
        Lamps(b, hl + 0.02f, -hl - 0.01f, hw - 0.45f, 0.95f, 0.85f);
    }

    public static void Trailer(MeshBuilder b, string id, float length, float width, float axle)
    {
        float hl = length / 2, hw = width / 2;
        var z = hl - axle;
        if (id == "bagagekar")
        {
            b.Data.WheelRadius = 0.25f;
            b.Paint(new Vector3(width - 0.3f, 0.4f, 1.6f), new Vector3(0, 0.65f, -hl + 0.85f));
            b.Box(new Vector3(width - 0.45f, 0.05f, 1.45f), new Vector3(0, 0.86f, -hl + 0.85f), Trim);
            b.Beam(new Vector3(0, 0.45f, -hl + 1.6f), new Vector3(0, 0.45f, hl), 0.08f, Steel);
            Sides(s => b.Wheel(s * (hw - 0.08f), 0.25f, z, 0.25f, 0.16f));
            Lamps(b, float.NaN, -hl + 0.02f, hw - 0.4f, 0, 0.65f);
            return;
        }
        if (IsCart(id)) { TrailerShapes.Cart(b, id, length, width, axle); return; }
        b.Data.WheelRadius = 0.5f;
        b.Box(new Vector3(width * 0.5f, 0.22f, length - 0.2f), new Vector3(0, 1.1f, 0), Trim);
        foreach (var offset in (ReadOnlySpan<float>)[1.35f, 0, -1.35f]) Axle(b, z + offset, hw, 0.5f);
        // landing legs: down when it stands loose, drawn up while coupled
        b.Spin(Motion.Leg, Vector3.Zero);
        Sides(s => b.Box(new Vector3(0.14f, 1.0f, 0.14f), new Vector3(s * hw * 0.6f, 0.55f, hl - 3.0f), Steel));
        b.Still();
        if (id is "tankoplegger" or "dieplader") TrailerShapes.Deck(b, id, length, width);
        else if (id == "kipper")
        {
            b.Loft([Ring.Chamfer(-hl + 0.1f, hw * 0.75f, hw, 1.22f, 2.7f), Ring.Chamfer(hl - 0.3f, hw * 0.75f, hw, 1.22f, 2.7f)], (_, _) => (White, Surface.Paint));
            b.Box(new Vector3(width - 0.3f, 0.3f, length - 0.8f), new Vector3(0, 2.62f, -0.1f), Hex(0x8a6a44));
            if (!b.Far)
                for (var k = -hl + 1.2f; k < hl - 0.8f; k += 1.6f)
                    Sides(s => b.Paint(new Vector3(0.06f, 1.2f, 0.14f), new Vector3(s * (hw * 0.9f), 1.95f, k), 0.75f));
        }
        else
        {
            var cool = id == "koeloplegger";
            var front = hl - (cool ? 0.55f : 0.05f);
            var (color, surface) = cool ? (Cargo, Surface.Matte) : (White, Surface.Paint);
            b.Box(new Vector3(width, 2.65f, front + hl), new Vector3(0, 2.55f, (front - hl) / 2), color, surface);
            if (cool) b.Box(new Vector3(width - 0.3f, 1.1f, 0.5f), new Vector3(0, 3.2f, front + 0.25f), Steel);
            if (!b.Far)
            {
                if (cool) Sides(s => b.Paint(new Vector3(0.02f, 0.35f, length - 1), new Vector3(s * (hw + 0.006f), 2.0f, -0.3f)));
                else if (id == "zeiloplegger")
                    for (var k = -hl + 0.7f; k < front - 0.3f; k += 0.9f)
                        Sides(s => b.Box(new Vector3(0.02f, 2.5f, 0.06f), new Vector3(s * (hw + 0.006f), 2.55f, k), Trim));
                b.Box(new Vector3(0.02f, 2.5f, 0.02f), new Vector3(0, 2.55f, -hl - 0.005f), Trim);
                b.Box(new Vector3(width - 0.1f, 0.1f, 0.1f), new Vector3(0, 0.6f, -hl + 0.15f), Trim);
            }
        }
        Lamps(b, float.NaN, -hl - 0.01f, hw - 0.4f, 0, 1.12f);
    }

    private static bool IsCart(string id) => id is "aanhanger-gesloten" or "caravan" or "boottrailer" or "paardentrailer";

    public static void Bus(MeshBuilder b, float length, float width)
    {
        float hl = length / 2, hw = width / 2, radius = 0.5f;
        b.Data.WheelRadius = radius;
        float front = hl - 2.3f, rear = -hl + MathF.Min(2.6f, length * 0.27f);
        RoadShapes.LowerBody(b, [(hl, 1.25f), (-hl, 1.25f)], hw, 0.32f, radius, front, rear, 0.1f);
        // window band in lit glass, then the roof
        b.Loft([Ring.Chamfer(-hl + 0.03f, hw - 0.02f, hw * 0.96f, 1.23f, 2.5f, 0.02f), Ring.Chamfer(hl - 0.04f, hw - 0.02f, hw * 0.96f, 1.23f, 2.5f, 0.02f)],
            (_, _) => (Glass, Surface.LitWindow));
        b.Loft([Ring.Chamfer(-hl + 0.02f, hw * 0.97f, hw * 0.88f, 2.48f, 3.0f, 0.16f), Ring.Chamfer(hl - 0.03f, hw * 0.97f, hw * 0.88f, 2.48f, 3.0f, 0.16f)],
            (_, _) => (White, Surface.Paint));
        Sides(s =>
        {
            b.Box(new Vector3(0.02f, 0.12f, length - 0.1f), new Vector3(s * (hw + 0.008f), 1.08f, 0), Hex(0x3fc6d4));
            b.Wheel(s * (hw - 0.17f), radius, front, radius, 0.32f, true);
            b.Wheel(s * (hw - 0.17f), radius, rear, radius, 0.32f);
        });
        b.Box(new Vector3(width * 0.7f, 0.28f, 0.04f), new Vector3(0, 2.66f, hl - 0.01f), Hex(0xf2a72c), Surface.Sign);
        Lamps(b, hl + 0.01f, -hl - 0.01f, hw - 0.5f, 0.75f, 0.95f);
        if (b.Far) return;
        for (var z = -hl + 1.1f; z < hl - 0.6f; z += 1.35f)
            Sides(s => b.Paint(new Vector3(0.05f, 1.28f, 0.1f), new Vector3(s * (hw - 0.02f), 1.86f, z)));
        // doors on the kerb side (right is -X)
        foreach (var z in (ReadOnlySpan<float>)[hl - 1.0f, -0.3f])
        {
            b.Box(new Vector3(0.05f, 2.05f, 1.15f), new Vector3(-hw, 1.45f, z), Glass, Surface.LitWindow);
            b.Box(new Vector3(0.07f, 2.05f, 0.06f), new Vector3(-hw, 1.45f, z), Trim);
        }
        b.Paint(new Vector3(width * 0.5f, 0.22f, length * 0.35f), new Vector3(0, 3.08f, -hl * 0.3f), 0.8f);
        Sides(s => b.Box(new Vector3(0.12f, 0.4f, 0.12f), new Vector3(s * (hw + 0.16f), 2.2f, hl - 0.1f), Trim));
    }

    public static void Tractor(MeshBuilder b, float length, float width)
    {
        float k = length / 4.3f, hw = width / 2, rearR = 0.88f * k, frontR = 0.58f * k;
        float rear = -1.05f * k, front = rear + 2.45f * k;
        b.Data.WheelRadius = rearR;
        Sides(s =>
        {
            b.Wheel(s * (hw - 0.27f), rearR, rear, rearR, 0.52f);
            b.Wheel(s * (hw - 0.24f), frontR, front, frontR, 0.36f, true);
            b.Paint(new Vector3(0.62f, 0.12f, rearR * 1.5f), new Vector3(s * (hw - 0.28f), rearR * 2 + 0.1f, rear));
        });
        b.Box(new Vector3(width * 0.36f, 0.4f, 3.0f * k), new Vector3(0, 0.85f * k, 0.3f * k), Trim);
        b.Paint(new Vector3(width * 0.4f, 0.62f * k, 1.75f * k), new Vector3(0, 1.36f * k, 0.98f * k));
        b.Box(new Vector3(width * 0.34f, 0.42f * k, 0.05f), new Vector3(0, 1.36f * k, 1.87f * k), Trim);
        // glass cab with a roof
        float cabZ = -0.5f * k, cabW = width * 0.56f, floor = 1.2f * k, roof = 2.7f * k;
        b.Paint(new Vector3(cabW, 0.45f, 1.5f * k), new Vector3(0, floor + 0.2f, cabZ));
        b.Box(new Vector3(cabW - 0.06f, roof - floor - 0.45f, 1.42f * k), new Vector3(0, (roof + floor + 0.45f) / 2, cabZ), Glass, Surface.Glass);
        b.Paint(new Vector3(cabW + 0.1f, 0.14f, 1.65f * k), new Vector3(0, roof + 0.05f, cabZ));
        Lamps(b, 1.88f * k + 0.01f, rear - rearR * 0.7f, width * 0.14f, 1.55f * k, 1.45f * k);
        if (b.Far) return;
        Sides(s => Sides(t => b.Box(new Vector3(0.09f, roof - floor, 0.09f), new Vector3(s * (cabW / 2 - 0.04f), (roof + floor) / 2, cabZ + t * 0.71f * k), Trim)));
        b.Cylinder(new Vector3(-width * 0.17f, 2.2f * k, 0.55f * k), 1, 0.08f, 1.2f * k, 8, Trim);
        b.Box(new Vector3(0.18f, 0.16f, 0.18f), new Vector3(cabW / 2 - 0.12f, roof + 0.2f, cabZ - 0.5f * k), Amber, Surface.BeaconA);
        b.Box(new Vector3(width * 0.45f, 0.3f, 0.25f), new Vector3(0, 0.8f * k, 2.05f * k), Steel);
    }

    public static void Combine(MeshBuilder b, float length, float width)
    {
        float hl = length / 2, hw = width / 2;
        b.Data.WheelRadius = 0.85f;
        var body = width * 0.62f;
        b.Paint(new Vector3(body, 1.9f, length * 0.62f), new Vector3(0, 2.0f, -hl * 0.3f));
        b.Paint(new Vector3(body * 0.85f, 0.7f, length * 0.3f), new Vector3(0, 3.3f, -hl * 0.3f), 0.85f);
        b.Box(new Vector3(1.6f, 1.35f, 1.4f), new Vector3(0, 2.75f, hl - 2.6f), Glass, Surface.Glass);
        b.Paint(new Vector3(1.75f, 0.14f, 1.55f), new Vector3(0, 3.5f, hl - 2.6f));
        b.Beam(new Vector3(0, 1.5f, hl - 2.8f), new Vector3(0, 0.7f, hl - 0.9f), 0.6f, Trim);
        // header with its reel
        b.Paint(new Vector3(width, 0.45f, 0.9f), new Vector3(0, 0.55f, hl - 0.6f));
        b.Cylinder(new Vector3(0, 1.0f, hl - 0.25f), 0, 0.36f, width - 0.2f, 6, Hex(0x8a8e92));
        Sides(s =>
        {
            b.Paint(new Vector3(0.1f, 0.9f, 1.4f), new Vector3(s * (hw - 0.05f), 0.8f, hl - 0.6f), 0.8f);
            b.Wheel(s * (body / 2 + 0.18f), 0.85f, hl - 3.1f, 0.85f, 0.55f);
            b.Wheel(s * (body / 2 + 0.05f), 0.5f, -hl + 1.0f, 0.5f, 0.36f, true);
        });
        b.Beam(new Vector3(body / 2, 3.1f, -0.2f), new Vector3(hw, 3.4f, -hl + 0.8f), 0.24f, Steel);
        Lamps(b, hl - 1.85f, -hl - 0.01f, body / 2 - 0.3f, 2.3f, 1.6f);
        b.Box(new Vector3(0.18f, 0.16f, 0.18f), new Vector3(0.7f, 3.66f, hl - 2.6f), Amber, Surface.BeaconA);
    }

    public static void Loader(MeshBuilder b, float length, float width)
    {
        float hl = length / 2, hw = width / 2;
        b.Data.WheelRadius = 0.45f;
        Sides(s =>
        {
            foreach (var z in (ReadOnlySpan<float>)[0.45f, -hl + 0.55f])
                b.Wheel(s * (hw - 0.18f), 0.45f, z, 0.45f, 0.34f, z > 0);
            b.Spin(Motion.LoadArm, new Vector3(0, 1.5f, -0.5f));
            b.Beam(new Vector3(s * 0.45f, 1.5f, -0.5f), new Vector3(s * 0.45f, 0.55f, hl - 0.5f), 0.14f, Trim);
            b.Still();
            b.Box(new Vector3(0.07f, 1.1f, 0.07f), new Vector3(s * 0.45f, 1.8f, -0.05f), Trim);
            b.Box(new Vector3(0.07f, 1.1f, 0.07f), new Vector3(s * 0.45f, 1.8f, -1.0f), Trim);
        });
        b.Paint(new Vector3(width * 0.55f, 0.75f, length * 0.62f), new Vector3(0, 0.85f, -hl * 0.3f));
        b.Box(new Vector3(1.05f, 0.1f, 1.1f), new Vector3(0, 2.38f, -0.52f), Trim);
        b.Box(new Vector3(0.45f, 0.5f, 0.45f), new Vector3(0, 1.45f, -0.75f), Trim);
        b.Spin(Motion.Bucket, new Vector3(0, 0.55f, hl - 0.55f));
        b.Box(new Vector3(width, 0.12f, 0.6f), new Vector3(0, 0.16f, hl - 0.3f), Steel);
        b.Box(new Vector3(width, 0.55f, 0.1f), new Vector3(0, 0.45f, hl - 0.6f), Steel);
        b.Still();
        Lamps(b, -hl + length * 0.62f - hl * 0.3f - 0.3f, -hl - 0.01f, 0.3f, 1.1f, 0.95f);
    }

    /// <summary>A passenger carriage; a head carriage has its cab towards +Z.</summary>
    public static void Train(MeshBuilder b, bool head, float length)
    {
        const float hw = 1.45f, floor = 1.0f, radius = 0.45f;
        float hl = length / 2;
        b.Data.WheelRadius = radius;
        Ring Section(float z, float w, float top) => Ring.Chamfer(z, w, w * 0.96f, floor, top, 0.35f);
        Ring[] shell = head
            ? [Section(-hl, hw, 3.9f), Section(hl - 2.4f, hw, 3.9f), Section(hl - 0.9f, hw * 0.94f, 3.4f), Section(hl, hw * 0.75f, 2.0f)]
            : [Section(-hl, hw, 3.9f), Section(hl, hw, 3.9f)];
        b.Loft(shell, (_, e) => e is Ring.Top or Ring.LeftUpper or Ring.RightUpper ? (Hex(0xa5a8ac), Surface.Matte) : (White, Surface.Paint));
        var cabEnd = head ? hl - 2.5f : hl - 0.3f;
        Sides(s =>
        {
            b.Box(new Vector3(0.04f, 0.95f, cabEnd + hl - 0.3f), new Vector3(s * (hw - 0.005f), 2.55f, (cabEnd - hl + 0.3f) / 2), Glass, Surface.LitWindow);
            b.Box(new Vector3(0.04f, 0.18f, cabEnd + hl), new Vector3(s * (hw + 0.003f), 1.35f, (cabEnd - hl) / 2), Hex(0x3fc6d4));
            foreach (var z in (ReadOnlySpan<float>)[-hl * 0.5f, hl * 0.4f])
                b.Box(new Vector3(0.06f, 2.3f, 1.3f), new Vector3(s * hw, 2.15f, z), Hex(0x303236));
        });
        foreach (var z in (ReadOnlySpan<float>)[-hl + 3.2f, hl - 3.6f])
        {
            b.Box(new Vector3(2.0f, 0.35f, 3.0f), new Vector3(0, 0.7f, z), Trim);
            foreach (var offset in (ReadOnlySpan<float>)[-0.9f, 0.9f])
                Sides(s => b.Wheel(s * 0.75f, radius, z + offset, radius, 0.14f));
        }
        b.Box(new Vector3(2.4f, 0.45f, length * 0.35f), new Vector3(0, 0.75f, 0), Hex(0x2a2b2e));
        if (head)
        {
            b.Oriented(new Vector3(0, 2.75f, hl - 0.43f), new Vector3(2.0f, 1.3f, 0.06f), new Basis(Vector3.Right, -0.55f), Glass, Surface.Glass);
            Lamps(b, hl + 0.01f, float.NaN, 0.7f, 1.6f, 0);
        }
        else b.Box(new Vector3(1.6f, 2.4f, 0.2f), new Vector3(0, 2.3f, hl), Trim);
        Lamps(b, float.NaN, -hl - 0.01f, 0.8f, 0, 1.6f);
        b.Box(new Vector3(1.6f, 2.4f, 0.2f), new Vector3(0, 2.3f, -hl), Trim);
        if (b.Far) return;
        foreach (var z in (ReadOnlySpan<float>)[-hl * 0.4f, hl * 0.2f])
            b.Box(new Vector3(1.2f, 0.16f, 2.2f), new Vector3(0, 3.96f, z), Cargo);
    }
}
