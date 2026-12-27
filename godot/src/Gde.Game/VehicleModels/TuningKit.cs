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
        float length = (float)spec.Length, width = (float)spec.Width, hl = length / 2, hw = width / 2;
        var car = spec.Family == VehicleFamily.Car;
        Color black = MeshBuilder.Hex(0x161718), chrome = MeshBuilder.Hex(0xc4c8cc), red = MeshBuilder.Hex(0xc4221c);
        if (parts.HasFlag(TuningParts.Engine))
        {
            if (car) b.Box(new Vector3(width * 0.35f, 0.11f, 0.55f), new Vector3(0, 0.95f, hl - 0.75f), black);
            else b.Box(new Vector3(0.24f, 0.18f, 0.3f), new Vector3(0, 0.5f, 0), black);
        }
        if (parts.HasFlag(TuningParts.Exhaust))
            foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                b.Cylinder(new Vector3(s * (car ? hw * 0.55f : 0.14f), 0.36f, -hl - 0.04f), 2, car ? 0.09f : 0.06f, 0.3f, 8, chrome, Surface.Chrome);
        if (parts.HasFlag(TuningParts.Grip))
        {
            if (car)
            {
                b.Box(new Vector3(width * 0.96f, 0.06f, 0.34f), new Vector3(0, 1.22f, -hl + 0.22f), black);
                foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                {
                    b.Box(new Vector3(0.07f, 0.26f, 0.1f), new Vector3(s * hw * 0.6f, 1.09f, -hl + 0.22f), black);
                    b.Box(new Vector3(0.1f, 0.12f, length * 0.46f), new Vector3(s * (hw + 0.02f), 0.3f, 0), black);
                }
            }
            else foreach (var z in (ReadOnlySpan<float>)[-hl + 0.32f, hl - 0.32f]) b.Box(new Vector3(0.09f, 0.06f, 0.2f), new Vector3(0, 0.66f, z), red);
        }
        if (parts.HasFlag(TuningParts.Brakes))
            foreach (var z in (ReadOnlySpan<float>)[-hl + 0.75f, hl - 0.8f])
                foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                    b.Box(new Vector3(0.04f, 0.14f, 0.1f), new Vector3(s * (car ? hw + 0.04f : 0.07f), 0.38f, z - 0.12f), red);
        if (parts.HasFlag(TuningParts.Diff))
            foreach (var s in (ReadOnlySpan<float>)[-1, 0, 1])
                b.Box(new Vector3(0.05f, 0.14f, 0.3f), new Vector3(s * hw * 0.45f, 0.28f, -hl + 0.12f), black);
        return b.Data;
    }
}
