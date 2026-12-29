using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// What an upgrade adds to the outside (game/js/tuning*.js shows more; the shop here sells performance parts
/// only). Same frame as the vehicle models: +Z forward, y = 0 on the road.
/// </summary>
internal static class TuningKit
{
    public static MeshData Geometry(VehicleSpec spec, TuningParts parts)
    {
        var b = new MeshBuilder(false);
        var body = new BodyShape(Models.Geometry(spec, VehicleLod.Near));
        if (spec.TwoWheeled) TwoWheels(b, body, spec, parts);
        else FourWheels(b, body, spec, parts);
        return b.Data;
    }

    // every part lies on or against the bodywork of this model (BodyShape), so nothing floats or sinks into it
    private static void FourWheels(MeshBuilder b, BodyShape body, VehicleSpec spec, TuningParts parts)
    {
        float length = (float)spec.Length, width = (float)spec.Width, hl = length / 2, hw = width / 2;
        Color black = MeshBuilder.Hex(0x161718), chrome = MeshBuilder.Hex(0xc4c8cc), red = MeshBuilder.Hex(0xc4221c);
        float Rear(float x, float y) => body.Rear(x, y) ?? -hl;
        float Side(float y, float z) => body.Side(y, z) is { } x && x > hw * 0.5f ? x : hw;
        if (parts.HasFlag(TuningParts.Engine))
        {
            // an air intake on a bonnet; a van or a bus has none, so there it is an intake in the nose
            var z = hl - 0.6f;
            if (body.Top(0, z) is { } top && top < 1.3f) b.Box(new Vector3(width * 0.34f, 0.12f, 0.45f), new Vector3(0, top + 0.02f, z), black);
            else b.Box(new Vector3(width * 0.34f, 0.16f, 0.06f), new Vector3(0, 0.62f, (body.Front(0, 0.62f) ?? hl) + 0.02f), black);
        }
        if (parts.HasFlag(TuningParts.Exhaust))
            foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                b.Cylinder(new Vector3(s * hw * 0.55f, 0.4f, Rear(s * hw * 0.55f, 0.45f) + 0.02f), 2, 0.07f, 0.18f, 8, chrome, Surface.Chrome);
        if (parts.HasFlag(TuningParts.Grip))
        {
            // a wing on the boot lid, or a lip along the roof edge where the back stands straight up
            var z = Rear(0, 0.8f) + 0.16f;
            var deck = new[] { -0.08f, 0, 0.08f }.Select(d => body.Top(0, z + d)).Max() ?? 1.1f;
            var high = deck < 1.4f ? 0.16f : 0.03f;
            b.Box(new Vector3(width * 0.86f, 0.05f, 0.24f), new Vector3(0, deck + high, z), black);
            foreach (var s in (ReadOnlySpan<float>)[-1, 1])
            {
                var foot = body.Top(s * hw * 0.55f, z) ?? deck;
                if (deck + high - foot > 0.02f) b.Box(new Vector3(0.07f, deck + high - foot, 0.1f), new Vector3(s * hw * 0.55f, (deck + high + foot) / 2, z), black);
                b.Box(new Vector3(0.08f, 0.1f, length * 0.42f), new Vector3(s * (Side(0.4f, 0) - 0.02f), 0.34f, 0), black);
            }
        }
        if (parts.HasFlag(TuningParts.Brakes))
            foreach (var z in (ReadOnlySpan<float>)[-hl + 0.75f, hl - 0.8f])
                foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                    b.Box(new Vector3(0.02f, 0.12f, 0.08f), new Vector3(s * (hw + 0.012f), 0.38f, z - 0.1f), red);
        if (parts.HasFlag(TuningParts.Diff))
        {
            var z = Rear(0, 0.45f) + 0.16f;
            foreach (var x in (ReadOnlySpan<float>)[-0.4f, 0, 0.4f]) b.Box(new Vector3(0.05f, 0.12f, 0.26f), new Vector3(x * hw, 0.3f, z), black);
        }
    }

    private static void TwoWheels(MeshBuilder b, BodyShape body, VehicleSpec spec, TuningParts parts)
    {
        float hl = (float)spec.Length / 2, wheel = Models.WheelRadius(spec), axle = hl - wheel;
        Color black = MeshBuilder.Hex(0x161718), chrome = MeshBuilder.Hex(0xc4c8cc), red = MeshBuilder.Hex(0xc4221c);
        if (parts.HasFlag(TuningParts.Engine))
        {
            // round the middle of the frame, or on the deck of a step
            if (body.Top(0, 0) is { } top) b.Box(new Vector3(0.14f, 0.12f, 0.22f), new Vector3(0, Math.Min(top, 0.55f) - 0.03f, 0), black);
        }
        // a pipe low along one side, from the frame back past the rear axle
        if (parts.HasFlag(TuningParts.Exhaust))
            b.Cylinder(new Vector3(0.1f, wheel, -axle * 0.55f), 2, 0.035f, axle, 8, chrome, Surface.Chrome);
        if (parts.HasFlag(TuningParts.Grip))
            foreach (var z in (ReadOnlySpan<float>)[-axle, axle])
                foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                    b.Cylinder(new Vector3(s * 0.065f, wheel, z), 0, wheel * 0.22f, 0.02f, 10, red, Surface.Matte);
        if (parts.HasFlag(TuningParts.Brakes))
            foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                b.Box(new Vector3(0.03f, 0.1f, 0.06f), new Vector3(s * 0.06f, wheel + wheel * 0.35f, axle - 0.04f), red);
        if (parts.HasFlag(TuningParts.Diff))
            b.Box(new Vector3(0.12f, 0.1f, 0.1f), new Vector3(0, wheel, -axle), black);
    }
}
