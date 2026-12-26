using Godot;
using static Gde.Game.VehicleModels.MeshBuilder;

namespace Gde.Game.VehicleModels;

/// <summary>Side profile of a car, the numbers of carProfile in models3d_vehicles.js. z is measured from the middle.</summary>
internal readonly record struct CarProfile(float Nose, float Hood, float Belt, float Roof, float XA, float XB, float XC, float XD, float Deck, float Tail, float Front, float Rear, float Wheel)
{
    public static CarProfile Hatch(float h) => new(0.58f, 0.82f, 0.93f, 1.47f, h - 1.0f, h - 1.75f, -h + 0.5f, -h + 0.12f, 0.98f, 0.94f, h - 0.75f, -h + 0.7f, 0.32f);
    public static CarProfile Sedan(float h) => new(0.6f, 0.84f, 0.95f, 1.45f, h - 1.3f, h - 2.0f, -h + 1.35f, -h + 0.8f, 0.98f, 0.8f, h - 0.85f, -h + 0.95f, 0.32f);
    public static CarProfile Wagon(float h) => new(0.6f, 0.85f, 0.95f, 1.5f, h - 1.25f, h - 1.95f, -h + 0.3f, -h + 0.1f, 0.98f, 0.92f, h - 0.9f, -h + 1.0f, 0.32f);
    public static CarProfile Sport(float h) => new(0.45f, 0.7f, 0.82f, 1.25f, h - 1.5f, h - 2.2f, -h + 1.25f, -h + 0.35f, 0.86f, 0.74f, h - 0.9f, -h + 0.95f, 0.32f);
    public static CarProfile Suv(float h) => new(0.78f, 1.02f, 1.12f, 1.74f, h - 1.2f, h - 1.9f, -h + 0.32f, -h + 0.1f, 1.14f, 1.08f, h - 0.95f, -h + 1.0f, 0.38f);
    public static CarProfile Pickup(float h) => new(0.74f, 0.98f, 1.02f, 1.7f, h - 1.1f, h - 1.75f, -h + 2.0f, -h + 1.85f, 0.96f, 0.92f, h - 0.95f, -h + 0.95f, 0.36f);
    public static CarProfile Van(float h) => new(0.85f, 1.05f, 1.08f, 2.08f, h - 0.45f, h - 1.1f, -h + 0.04f, -h + 0.02f, 1.08f, 1.04f, h - 0.8f, -h + 1.05f, 0.34f);
}

internal static class RoadShapes
{
    private static readonly Color Trim = Hex(0x1f2022), Chrome = Hex(0xb9bcbf), Glass = Hex(0x4a6675), Head = Hex(0xf2efe4),
        Tail = Hex(0xa3211b), Amber = Hex(0xd9822b), Plate = Hex(0xe3bb1c), White = Colors.White;

    private static (Color, Surface) PaintSkin(int section, int edge) => (White, Surface.Paint);

    /// <summary>A body that dips up over the wheels: the top line is the profile, the underside the sill and arches.</summary>
    internal static void LowerBody(MeshBuilder b, ReadOnlySpan<(float Z, float Y)> top, float halfWidth, float sill, float wheelRadius, float front, float rear, float cut = 0.07f)
    {
        var line = top.ToArray();
        Array.Sort(line, (p, q) => p.Z.CompareTo(q.Z));
        var arch = wheelRadius + 0.09f;
        var stations = new SortedSet<float>(line.Select(p => p.Z));
        if (!b.Far)
            foreach (var axle in (ReadOnlySpan<float>)[front, rear])
                foreach (var k in (ReadOnlySpan<float>)[-1.02f, -1, -0.75f, 0, 0.75f, 1, 1.02f])
                    if (axle + k * arch > line[0].Z && axle + k * arch < line[^1].Z) stations.Add(axle + k * arch);
        var rings = stations.Select(z =>
        {
            var bottom = sill;
            foreach (var axle in (ReadOnlySpan<float>)[front, rear])
            {
                var d = MathF.Abs(z - axle);
                if (!b.Far && d < arch) bottom = MathF.Max(bottom, wheelRadius + MathF.Sqrt(arch * arch - d * d));
            }
            var i = 0;
            while (i < line.Length - 2 && line[i + 1].Z < z) i++;
            var t = Math.Clamp((z - line[i].Z) / MathF.Max(1e-4f, line[i + 1].Z - line[i].Z), 0, 1);
            var y = float.Lerp(line[i].Y, line[i + 1].Y, t);
            // the plan narrows towards nose and tail
            var end = MathF.Min(z - line[0].Z, line[^1].Z - z);
            var w = halfWidth * (end < 0.35f ? 0.9f + end / 0.35f * 0.1f : 1);
            return Ring.Chamfer(z, w * 0.97f, w, MathF.Min(bottom, y - 0.08f), y, cut);
        }).ToArray();
        b.Loft(rings, (_, e) => e == Ring.Bottom ? (Trim, Surface.Matte) : (White, Surface.Paint));
    }

    /// <summary>Head, tail and indicator lamps, bumpers and plates on the two end faces.</summary>
    internal static void EndDetails(MeshBuilder b, float hl, float hw, float headY, float tailY, float bumperY = 0.42f)
    {
        foreach (var s in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Box(new Vector3(0.34f, 0.13f, 0.06f), new Vector3(s * hw * 0.66f, headY, hl), Head, Surface.HeadLamp);
            b.Box(new Vector3(0.28f, 0.16f, 0.06f), new Vector3(s * hw * 0.68f, tailY, -hl), Tail, Surface.TailLamp);
            if (b.Far) continue;
            var side = s > 0 ? Surface.IndicatorLeft : Surface.IndicatorRight;
            b.Box(new Vector3(0.09f, 0.1f, 0.08f), new Vector3(s * hw * 0.88f, headY, hl - 0.01f), Amber, side);
            b.Box(new Vector3(0.09f, 0.14f, 0.08f), new Vector3(s * hw * 0.9f, tailY, -hl + 0.01f), Amber, side);
        }
        if (b.Far) return;
        foreach (var s in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Box(new Vector3(hw * 1.8f, 0.16f, 0.12f), new Vector3(0, bumperY, s * (hl - 0.02f)), Trim);
            b.Box(new Vector3(0.5f, 0.11f, 0.02f), new Vector3(0, bumperY, s * (hl + 0.05f)), Plate);
        }
    }

    public static void Car(MeshBuilder b, CarProfile p, float length, float width, bool boxy = false, bool chromeGrille = false)
    {
        float hl = length / 2, hw = width / 2;
        var pickup = p.XD > -hl + 1.2f;
        if (boxy)
            LowerBody(b, [(hl, p.Nose), (hl - 0.05f, p.Hood), (p.XA, p.Belt), (p.XD, p.Belt), (-hl + 0.04f, p.Deck), (-hl, p.Tail)], hw, 0.3f, p.Wheel, p.Front, p.Rear, 0.05f);
        else
            LowerBody(b, [(hl, p.Nose), (hl - 0.22f, p.Hood), ((hl - 0.22f + p.XA) / 2, p.Hood + 0.05f), (p.XA, p.Belt), (p.XD, p.Belt), (-hl + 0.08f, p.Deck - 0.05f), (-hl, p.Tail - 0.1f)], hw, 0.3f, p.Wheel, p.Front, p.Rear, 0.12f);
        Greenhouse(b, p, hw);
        Wheels(b, p.Wheel, hw, p.Front, p.Rear);
        EndDetails(b, hl, hw, p.Nose + 0.02f, p.Tail - 0.14f);
        if (pickup)
            foreach (var s in (ReadOnlySpan<float>)[-1, 1])
            {
                b.Paint(new Vector3(0.1f, 0.3f, p.XD + hl - 0.1f), new Vector3(s * (hw - 0.06f), p.Belt + 0.1f, (p.XD - hl) / 2));
                if (s < 0) b.Paint(new Vector3(width - 0.1f, 0.3f, 0.08f), new Vector3(0, p.Belt + 0.1f, -hl + 0.06f));
            }
        if (b.Far) return;
        foreach (var s in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Paint(new Vector3(0.16f, 0.12f, 0.2f), new Vector3(s * (hw + 0.07f), p.Belt + 0.07f, p.XA - 0.12f), 0.85f);
            // door seams and handles
            foreach (var z in (ReadOnlySpan<float>)[p.XA - 0.05f, (p.XA + p.XC) / 2 - 0.1f])
                b.Box(new Vector3(0.012f, p.Belt - 0.42f, 0.02f), new Vector3(s * (hw + 0.002f), (p.Belt + 0.36f) / 2, z), Trim);
            b.Box(new Vector3(0.03f, 0.04f, 0.14f), new Vector3(s * (hw + 0.01f), p.Belt - 0.12f, (p.XA + p.XC) / 2 + 0.06f), Chrome, Surface.Chrome);
        }
        b.Box(new Vector3(width * 0.42f, 0.14f, 0.04f), new Vector3(0, p.Nose - 0.02f, hl), chromeGrille ? Chrome : Trim, chromeGrille ? Surface.Chrome : Surface.Matte);
    }

    private static void Greenhouse(MeshBuilder b, CarProfile p, float hw)
    {
        float low = hw * 0.93f, high = hw * 0.8f, roof = p.Roof - 0.05f, y = p.Belt - 0.02f;
        var rings = new[]
        {
            Ring.Chamfer(p.XD + 0.03f, low, low * 0.97f, y, y + 0.05f, 0.02f),
            Ring.Chamfer(p.XC, low, high, y, roof),
            Ring.Chamfer(p.XB, low, high, y, roof),
            Ring.Chamfer(p.XA + 0.03f, low, low * 0.97f, y, y + 0.05f, 0.02f),
        };
        // the middle strip is the roof; the sloped strips are the rear window and windscreen
        b.Loft(rings, (r, e) => r == 1 && e is Ring.Top or Ring.LeftUpper or Ring.RightUpper ? (White, Surface.Paint) : (Glass, Surface.Glass));
        if (b.Far) return;
        b.Paint(new Vector3(high * 2 - 0.02f, 0.05f, p.XB - p.XC + 0.04f), new Vector3(0, roof + 0.015f, (p.XB + p.XC) / 2));
        foreach (var s in (ReadOnlySpan<float>)[-1, 1])
        {
            Vector3 At(float z, bool top) => new(s * (top ? high : low), top ? roof - 0.03f : p.Belt, z);
            b.Beam(At(p.XA, false), At(p.XB, true), 0.07f, White, Surface.Paint);
            b.Beam(At(p.XD + 0.06f, false), At(p.XC, true), 0.09f, White, Surface.Paint);
            var mid = (p.XB + p.XC) / 2;
            b.Beam(At(mid, false), At(mid, true), 0.07f, Trim);
        }
    }

    internal static void Wheels(MeshBuilder b, float radius, float hw, float front, float rear, float width = 0.22f)
    {
        b.Data.WheelRadius = radius;
        foreach (var s in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Wheel(s * (hw - width / 2 + 0.015f), radius, front, radius, width, steered: true);
            b.Wheel(s * (hw - width / 2 + 0.015f), radius, rear, radius, width);
        }
    }

    private static void Beacons(MeshBuilder b, float y, float z, float width)
    {
        var blue = Hex(0x1d55ff);
        b.Box(new Vector3(width, 0.05f, 0.28f), new Vector3(0, y, z), Trim);
        b.Box(new Vector3(width * 0.38f, 0.12f, 0.24f), new Vector3(width * 0.29f, y + 0.08f, z), blue, Surface.BeaconA);
        b.Box(new Vector3(width * 0.38f, 0.12f, 0.24f), new Vector3(-width * 0.29f, y + 0.08f, z), blue, Surface.BeaconB);
    }

    public static void Police(MeshBuilder b, float length, float width)
    {
        var p = CarProfile.Wagon(length / 2);
        Car(b, p, length, width);
        float hw = width / 2;
        foreach (var s in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Box(new Vector3(0.02f, 0.2f, length * 0.62f), new Vector3(s * (hw + 0.006f), 0.68f, -0.1f), Hex(0x1f4fa8));
            b.Box(new Vector3(0.02f, 0.07f, length * 0.62f), new Vector3(s * (hw + 0.008f), 0.54f, -0.1f), Hex(0xe8762b));
        }
        Beacons(b, p.Roof, (p.XB + p.XC) / 2 + 0.3f, width * 0.66f);
    }

    public static void TaxiSign(MeshBuilder b, CarProfile p) =>
        b.Box(new Vector3(0.6f, 0.18f, 0.26f), new Vector3(0, p.Roof + 0.08f, (p.XB + p.XC) / 2), Hex(0xf3d34a), Surface.Sign);

    public static void Van(MeshBuilder b, float length, float width)
    {
        float hl = length / 2, hw = width / 2;
        var p = CarProfile.Van(hl);
        var back = p.XB - 0.8f;
        // cab: low body and greenhouse; behind it the closed cargo box
        LowerBody(b, [(hl, p.Nose), (hl - 0.12f, p.Hood), (p.XA, p.Belt), (back, p.Belt), (-hl, p.Belt)], hw, 0.3f, p.Wheel, p.Front, p.Rear);
        Greenhouse(b, p with { XC = back + 0.12f, XD = back }, hw);
        b.Loft([Ring.Chamfer(-hl + 0.02f, hw, hw * 0.93f, p.Belt - 0.03f, p.Roof, 0.12f), Ring.Chamfer(back + 0.1f, hw, hw * 0.93f, p.Belt - 0.03f, p.Roof, 0.12f)], PaintSkin);
        Wheels(b, p.Wheel, hw, p.Front, p.Rear, 0.24f);
        EndDetails(b, hl, hw, p.Nose + 0.04f, 0.8f);
        if (b.Far) return;
        foreach (var s in (ReadOnlySpan<float>)[-1, 1])
        {
            b.Box(new Vector3(0.2f, 0.28f, 0.14f), new Vector3(s * (hw + 0.09f), p.Belt + 0.2f, p.XA - 0.15f), Trim);
            b.Box(new Vector3(0.012f, 1.3f, 0.02f), new Vector3(s * (hw + 0.002f), 1.3f, -0.2f), Trim);
        }
        b.Box(new Vector3(0.02f, 1.4f, 0.02f), new Vector3(0, 1.25f, -hl + 0.015f), Trim);
    }

    public static void Ambulance(MeshBuilder b, float length, float width)
    {
        Van(b, length, width);
        float hl = length / 2, hw = width / 2;
        foreach (var s in (ReadOnlySpan<float>)[-1, 1])
        {
            for (var z = -hl + 0.35f; z < hl - 1.6f; z += 0.55f)
                b.Box(new Vector3(0.02f, 0.24f, 0.3f), new Vector3(s * (hw + 0.008f), 0.86f, z), Hex(0x1e7a46));
            b.Box(new Vector3(0.02f, 0.1f, length - 1.6f), new Vector3(s * (hw + 0.009f), 0.66f, -0.4f), Hex(0xc8321e));
        }
        var p = CarProfile.Van(hl);
        Beacons(b, p.Roof + 0.02f, p.XB - 0.5f, width * 0.75f);
        foreach (var s in (ReadOnlySpan<float>)[-1, 1])
            b.Box(new Vector3(0.22f, 0.1f, 0.1f), new Vector3(s * 0.7f, p.Roof - 0.1f, -hl), Hex(0x1d55ff), s > 0 ? Surface.BeaconB : Surface.BeaconA);
    }

    public static void Foodtruck(MeshBuilder b, float length, float width)
    {
        float hl = length / 2, hw = width / 2;
        Van(b, length, width - 0.1f);
        var cream = Hex(0xefe6cf);
        // serving hatch on the kerb side (right is -X), with an awning and a sign on the roof
        b.Box(new Vector3(0.04f, 0.75f, 2.0f), new Vector3(-hw + 0.04f, 1.5f, -0.55f), Hex(0x6b4a22), Surface.LitWindow);
        b.Box(new Vector3(0.3f, 0.06f, 2.1f), new Vector3(-hw - 0.08f, 1.1f, -0.55f), Chrome, Surface.Chrome);
        for (var i = 0; i < 6; i++)
            b.Box(new Vector3(0.5f, 0.05f, 0.35f), new Vector3(-hw - 0.18f, 1.97f, -1.425f + i * 0.35f), i % 2 == 0 ? Hex(0xc8321e) : cream);
        b.Box(new Vector3(0.1f, 0.4f, 1.6f), new Vector3(0, 2.3f, -0.6f), Hex(0xf0b429), Surface.Sign);
    }

    public static void Quad(MeshBuilder b, float length, float width)
    {
        float hl = length / 2, hw = width / 2;
        b.Data.WheelRadius = 0.32f;
        foreach (var s in (ReadOnlySpan<float>)[-1, 1])
        {
            foreach (var z in (ReadOnlySpan<float>)[hl - 0.4f, -hl + 0.4f])
            {
                b.Wheel(s * (hw - 0.14f), 0.32f, z, 0.32f, 0.28f, steered: z > 0);
                b.Paint(new Vector3(0.4f, 0.08f, 0.7f), new Vector3(s * (hw - 0.2f), 0.7f, z));
            }
            b.Box(new Vector3(0.14f, 0.1f, 0.06f), new Vector3(s * 0.18f, 0.82f, hl - 0.28f), Head, Surface.HeadLamp);
            b.Box(new Vector3(0.14f, 0.1f, 0.06f), new Vector3(s * 0.18f, 0.72f, -hl + 0.06f), Tail, Surface.TailLamp);
        }
        b.Box(new Vector3(0.4f, 0.3f, length * 0.7f), new Vector3(0, 0.45f, 0), Trim);
        b.Paint(new Vector3(0.45f, 0.26f, 0.6f), new Vector3(0, 0.75f, 0.35f));
        b.Box(new Vector3(0.34f, 0.14f, 0.75f), new Vector3(0, 0.82f, -0.35f), Trim);
        b.Beam(new Vector3(0, 0.8f, 0.4f), new Vector3(0, 1.1f, 0.25f), 0.07f, Trim);
        b.Beam(new Vector3(-0.36f, 1.1f, 0.25f), new Vector3(0.36f, 1.1f, 0.25f), 0.05f, Chrome, Surface.Chrome);
        b.Box(new Vector3(0.7f, 0.05f, 0.35f), new Vector3(0, 0.8f, -hl + 0.2f), Trim);
    }
}
