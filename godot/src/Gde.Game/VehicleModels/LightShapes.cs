using Godot;
using static Gde.Game.VehicleModels.MeshBuilder;

namespace Gde.Game.VehicleModels;

/// <summary>Two wheelers. A rider wears the paint colour; the frame of a ridden bike is dark.</summary>
internal static class TwoWheelShapes
{
    private static readonly Color Trim = Hex(0x1f2022), Chrome = Hex(0xb9bcbf), Head = Hex(0xf2efe4), Tail = Hex(0xa3211b),
        Skin = Hex(0xd99e7a), Jeans = Hex(0x23273a), White = Colors.White;

    private static Vector3 P(float y, float z, float x = 0) => new(x, y, z);

    private static void Lamps(MeshBuilder b, Vector3 front, Vector3 rear)
    {
        b.Box(new Vector3(0.1f, 0.09f, 0.06f), front, Head, Surface.HeadLamp);
        b.Box(new Vector3(0.08f, 0.06f, 0.05f), rear, Tail, Surface.TailLamp);
    }

    private static void Rider(MeshBuilder b, Vector3 hip, Vector3 hands, float footY, float footZ, float upright, bool helmet)
    {
        var shoulder = hip + new Vector3(0, 0.55f, (1 - upright) * 0.45f);
        b.Beam(hip, shoulder, 0.3f, White, Surface.Paint);
        foreach (var s in (ReadOnlySpan<float>)[-1, 1])
        {
            var knee = new Vector3(s * 0.14f, (hip.Y + footY) / 2 + 0.1f, (hip.Z + footZ) / 2 + 0.2f);
            b.Beam(hip + new Vector3(s * 0.1f, 0, 0), knee, 0.13f, Jeans);
            b.Beam(knee, new Vector3(s * 0.14f, footY, footZ), 0.11f, Jeans);
            b.Beam(shoulder + new Vector3(s * 0.2f, -0.05f, 0), hands + new Vector3(s * 0.22f, 0, 0), 0.08f, White, Surface.Paint);
        }
        var head = shoulder + new Vector3(0, 0.25f, 0.04f);
        b.Box(new Vector3(0.2f, 0.24f, 0.22f), head, Skin);
        if (helmet) b.Box(new Vector3(0.28f, 0.18f, 0.3f), head + new Vector3(0, 0.08f, -0.02f), Hex(0xe8e6e0));
    }

    public static void Bicycle(MeshBuilder b, string id, float length, float width, bool rider)
    {
        var fat = id == "fatbike";
        var radius = fat ? 0.31f : 0.33f;
        var tyre = fat ? 0.14f : 0.045f;
        var hl = length / 2;
        float front = hl - radius, rear = -hl + radius;
        var cargo = id == "bakfiets";
        b.Data.WheelRadius = radius;
        var (frame, surface) = rider ? (Trim, Surface.Matte) : (White, Surface.Paint);
        var head = cargo ? front - 0.95f : front - 0.12f;
        var crank = P(0.3f, rear + 0.45f);
        var seat = P(0.86f, rear + 0.3f);
        var neck = P(0.86f, head - 0.04f);
        var bar = P(1.08f, head - 0.1f);
        b.Wheel(0, radius, front, radius, tyre, steered: true, thin: true);
        b.Wheel(0, radius, rear, radius, tyre, thin: true);
        var thick = b.Far ? 0.07f : fat ? 0.08f : 0.045f;
        foreach (var (from, to) in (ReadOnlySpan<(Vector3, Vector3)>)[(P(radius, rear), crank), (crank, seat), (P(radius, rear), seat), (crank, neck), (seat + P(-0.14f, 0.05f), neck)])
            b.Beam(from, to, thick, frame, surface);
        b.Spin(Motion.Steer, P(radius, front));
        b.Beam(P(radius, front), bar, thick, frame, surface);
        b.Still();
        if (cargo)
        {
            b.Beam(crank, P(0.3f, front - 0.2f), 0.07f, frame, surface);
            b.Box(new Vector3(width, 0.4f, 0.75f), P(0.55f, front - 0.55f), Hex(0x8a6a44));
            b.Box(new Vector3(width - 0.1f, 0.05f, 0.65f), P(0.76f, front - 0.55f), Trim);
        }
        b.Box(new Vector3(0.14f, 0.06f, 0.28f), seat + P(0.04f, -0.02f), Trim);
        b.Spin(Motion.Steer, P(radius, front));
        b.Beam(bar + P(0, 0, -width / 2), bar + P(0, 0, width / 2), 0.035f, Trim);
        b.Still();
        Lamps(b, P(cargo ? 0.62f : 0.82f, cargo ? front - 0.17f : front + 0.02f), P(0.62f, rear - 0.14f));
        if (rider) Rider(b, seat + P(0.14f, 0), bar, 0.32f, crank.Z, id is "omafiets" or "bakfiets" or "transportfiets" ? 0.85f : 0.6f, false);
        if (b.Far) return;
        b.Box(new Vector3(0.24f, 0.03f, 0.04f), crank, Chrome, Surface.Chrome);
        b.Box(new Vector3(0.09f, 0.03f, 0.34f), P(radius * 2 + 0.05f, rear - 0.02f), frame, surface);
        b.Box(new Vector3(0.09f, 0.03f, 0.34f), P(radius * 2 + 0.05f, front - 0.04f), frame, surface);
        if (id == "omafiets") foreach (var s in (ReadOnlySpan<float>)[-1, 1]) b.Box(new Vector3(0.01f, 0.24f, 0.4f), P(0.52f, rear - 0.02f, s * 0.05f), Trim);
        if (id == "transportfiets") { b.Box(new Vector3(0.42f, 0.2f, 0.34f), P(0.82f, front + 0.02f), Hex(0x8a6a44)); b.Box(new Vector3(0.26f, 0.03f, 0.4f), P(0.72f, rear - 0.05f), Trim); }
    }

    /// <summary>A kick scooter, ridden standing.</summary>
    public static void Step(MeshBuilder b, float length, float width, bool rider)
    {
        var hl = length / 2;
        const float radius = 0.12f;
        b.Data.WheelRadius = radius;
        b.Wheel(0, radius, hl - radius, radius, 0.07f, steered: true);
        b.Wheel(0, radius, -hl + radius, radius, 0.07f);
        var (frame, surface) = rider ? (Trim, Surface.Matte) : (White, Surface.Paint);
        b.Box(new Vector3(0.18f, 0.06f, length - 0.35f), P(0.17f, -0.03f), frame, surface);
        b.Spin(Motion.Steer, P(0.16f, hl - radius));
        b.Beam(P(0.16f, hl - radius), P(1.1f, hl - radius - 0.1f), 0.055f, frame, surface);
        b.Beam(P(1.1f, hl - radius - 0.1f, -width / 2), P(1.1f, hl - radius - 0.1f, width / 2), 0.04f, Trim);
        b.Still();
        Lamps(b, P(1.0f, hl - radius - 0.04f), P(0.26f, -hl + 0.04f));
        if (rider) Rider(b, P(1.0f, -0.15f), P(1.1f, hl - radius - 0.1f), 0.22f, -0.1f, 0.9f, false);
    }

    public static void Moped(MeshBuilder b, float length, float width, bool classic, bool rider)
    {
        var hl = length / 2;
        const float radius = 0.24f;
        b.Data.WheelRadius = radius;
        float front = hl - radius, rear = -hl + radius;
        b.Wheel(0, radius, front, radius, 0.1f, steered: true);
        b.Wheel(0, radius, rear, radius, 0.12f);
        var (body, surface) = rider ? (Trim, Surface.Matte) : (White, Surface.Paint);
        var bar = P(1.02f, front - 0.18f);
        b.Beam(P(radius, front), bar, 0.07f, Chrome, Surface.Chrome);
        if (classic)
        {
            b.Box(new Vector3(0.22f, 0.2f, 0.45f), P(0.68f, 0.12f), body, surface);
            b.Box(new Vector3(0.24f, 0.26f, 0.3f), P(0.36f, -0.02f), Chrome, Surface.Chrome);
            b.Box(new Vector3(0.16f, 0.1f, 0.5f), P(0.72f, -0.34f), Trim);
            b.Beam(P(radius, rear), P(0.66f, -0.1f), 0.07f, body, surface);
        }
        else
        {
            b.Box(new Vector3(0.36f, 0.1f, 0.5f), P(0.28f, 0.05f), Trim);
            b.Loft([Ring.Chamfer(rear - 0.18f, 0.14f, 0.12f, 0.4f, 0.68f), Ring.Chamfer(rear + 0.1f, 0.2f, 0.18f, 0.28f, 0.75f), Ring.Chamfer(-0.12f, 0.18f, 0.16f, 0.26f, 0.7f)], (_, _) => (body, surface));
            b.Box(new Vector3(0.24f, 0.09f, 0.55f), P(0.79f, -0.38f), Trim);
            b.Loft([Ring.Chamfer(front - 0.3f, 0.2f, 0.16f, 0.28f, 0.95f), Ring.Chamfer(front - 0.16f, 0.18f, 0.12f, 0.45f, 0.98f)], (_, _) => (body, surface));
        }
        b.Spin(Motion.Steer, P(radius, front));
        b.Beam(bar + P(0, 0, -width / 2), bar + P(0, 0, width / 2), 0.045f, Trim);
        b.Still();
        Lamps(b, bar + P(-0.08f, 0.1f), P(0.66f, rear - 0.2f));
        if (rider) Rider(b, P(0.92f, -0.3f), bar, 0.34f, 0.12f, 0.85f, true);
    }

    public static void Motorcycle(MeshBuilder b, string id, float length, float width, bool rider)
    {
        var hl = length / 2;
        const float radius = 0.31f;
        b.Data.WheelRadius = radius;
        float front = hl - radius, rear = -hl + radius;
        var high = id == "landloper" ? 0.12f : 0;
        b.Wheel(0, radius, front, radius, 0.12f, steered: true);
        b.Wheel(0, radius, rear, radius, 0.17f);
        var (body, surface) = rider ? (Trim, Surface.Matte) : (White, Surface.Paint);
        var bar = P(1.04f + high + (id == "klassieker" ? 0.06f : id == "stormvogel" ? -0.1f : 0), front - 0.3f);
        foreach (var s in (ReadOnlySpan<float>)[-1, 1]) b.Beam(P(radius, front, s * 0.09f), bar + P(-0.04f, 0.04f, s * 0.09f), 0.05f, Chrome, Surface.Chrome);
        b.Box(new Vector3(0.28f, 0.32f, 0.55f), P(0.46f + high, -0.02f), Trim);
        b.Loft([Ring.Chamfer(-0.16f, 0.12f, 0.1f, 0.68f + high, 0.86f + high), Ring.Chamfer(0.1f, 0.19f, 0.15f, 0.66f + high, 0.98f + high), Ring.Chamfer(0.36f, 0.13f, 0.1f, 0.68f + high, 0.9f + high)], (_, _) => (body, surface));
        b.Box(new Vector3(0.24f, 0.1f, 0.6f), P(0.8f + high, -0.44f), Trim);
        b.Box(new Vector3(0.18f, 0.12f, 0.35f), P(0.8f + high, rear - 0.05f), body, surface);
        b.Beam(P(radius, rear), P(0.45f + high, -0.1f), 0.1f, Trim);
        b.Cylinder(P(0.4f + high, rear + 0.1f, -0.2f), 2, 0.06f, 0.65f, 6, Chrome, Surface.Chrome);
        b.Spin(Motion.Steer, P(radius, front));
        b.Beam(bar + P(0, 0, -width / 2), bar + P(0, 0, width / 2), 0.045f, Trim);
        b.Still();
        if (id is "stormvogel" or "dwarsligger")
            b.Loft([Ring.Chamfer(front - 0.45f, 0.19f, 0.17f, 0.45f, 0.95f), Ring.Chamfer(front - 0.1f, 0.12f, 0.07f, 0.68f, 1.0f)], (_, _) => (body, surface));
        if (id == "dwarsligger")
        {
            b.Oriented(P(1.18f, front - 0.2f), new Vector3(0.34f, 0.3f, 0.03f), new Basis(Vector3.Right, -0.4f), Hex(0x6c8797), Surface.Glass);
            foreach (var s in (ReadOnlySpan<float>)[-1, 1]) b.Box(new Vector3(0.2f, 0.28f, 0.45f), P(0.65f, rear, s * 0.24f), body, surface);
        }
        Lamps(b, bar + P(-0.14f, 0.12f), P(0.82f + high, rear - 0.24f));
        if (!b.Far)
            foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                b.Box(new Vector3(0.07f, 0.05f, 0.05f), P(0.8f + high, rear - 0.2f, s * 0.14f), Hex(0xd9822b), s > 0 ? Surface.IndicatorLeft : Surface.IndicatorRight);
        if (rider) Rider(b, P(0.95f + high, -0.3f), bar, 0.38f, 0.05f, id == "stormvogel" ? 0.3f : 0.7f, true);
    }
}
