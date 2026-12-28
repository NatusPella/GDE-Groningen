using Gde.Vehicles;
using Godot;

namespace Gde.Game.Driving;

/// <summary>
/// The insides that are not a car (game/js/businterieur3d.js, bootinterieur3d.js, cockpitlayout.js, cabin3d.js): the
/// saloon of a bus, the wheelhouse of a boat, the flight deck of a plane or helicopter and the cab of a machine.
/// All around the eye of the one at the wheel; -Z is forward.
/// </summary>
public static class Cabins
{
    private static readonly StandardMaterial3D
        Dark = new() { AlbedoColor = new Color(0.13f, 0.13f, 0.15f), Roughness = 0.9f },
        Trim = new() { AlbedoColor = new Color(0.27f, 0.28f, 0.31f), Roughness = 0.7f },
        Lining = new() { AlbedoColor = new Color(0.62f, 0.63f, 0.66f), Roughness = 0.95f },
        Floor = new() { AlbedoColor = new Color(0.24f, 0.25f, 0.28f), Roughness = 0.95f },
        Seat = new() { AlbedoColor = new Color(0.16f, 0.3f, 0.5f), Roughness = 0.9f },
        Pole = new() { AlbedoColor = new Color(0.92f, 0.72f, 0.12f), Roughness = 0.4f },
        Wood = new() { AlbedoColor = new Color(0.45f, 0.3f, 0.17f), Roughness = 0.7f },
        Dial = new() { AlbedoColor = new Color(0.82f, 0.8f, 0.72f), EmissionEnabled = true, Emission = new Color(0.35f, 0.32f, 0.24f) },
        Screen = new() { AlbedoColor = new Color(0.08f, 0.2f, 0.2f), EmissionEnabled = true, Emission = new Color(0.06f, 0.2f, 0.2f) };

    /// <summary>Whether this family has an inside of its own here.</summary>
    public static bool Has(VehicleFamily family) =>
        family is VehicleFamily.Bus or VehicleFamily.Boat or VehicleFamily.Plane or VehicleFamily.Helicopter or VehicleFamily.Tractor;

    public static Node3D Build(VehicleSpec spec)
    {
        var root = new Node3D();
        switch (spec.Family)
        {
            case VehicleFamily.Bus: Bus(root, (float)spec.Length); break;
            case VehicleFamily.Boat: Boat(root, (float)spec.Length); break;
            case VehicleFamily.Plane or VehicleFamily.Helicopter: Flight(root, spec.Family == VehicleFamily.Helicopter); break;
            default: Machine(root); break;
        }
        return root;
    }

    // no shadows: a roof over the eye would turn the dashboard black
    private static void Part(Node3D on, Material material, float w, float h, float d, float x, float y, float z, Vector3 tilt = default) =>
        on.AddChild(new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = new Vector3(w, h, d) }, Position = new Vector3(x, y, z), Rotation = tilt,
            MaterialOverride = material, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
        });

    private static void Round(Node3D on, Material material, float radius, float deep, float x, float y, float z) =>
        on.AddChild(new MeshInstance3D
        {
            Mesh = new CylinderMesh { TopRadius = radius, BottomRadius = radius, Height = deep, RadialSegments = 16 },
            Position = new Vector3(x, y, z), Rotation = new Vector3(Mathf.Pi / 2, 0, 0), MaterialOverride = material,
        });

    private static void Wheel(Node3D on, Material material, float radius, float x, float y, float z) =>
        on.AddChild(new MeshInstance3D
        {
            Mesh = new TorusMesh { InnerRadius = radius - 0.025f, OuterRadius = radius, Rings = 32, RingSegments = 8 },
            Position = new Vector3(x, y, z), Rotation = new Vector3(1.1f, 0, 0), MaterialOverride = material,
        });

    // the middle of the bus is half a metre to the right of the driver, the floor 1.35 below the eye
    private static void Bus(Node3D on, float length)
    {
        const float middle = 0.5f, floor = -1.35f;
        var back = length - 2;
        var half = back / 2 - 0.4f;
        Part(on, Floor, 2.45f, 0.05f, length, middle, floor, half);
        Part(on, Lining, 2.45f, 0.05f, length, middle, 0.55f, half);
        foreach (var side in (ReadOnlySpan<float>)[-1.22f, 1.22f])
        {
            // the wall below the windows, the edge above them and the posts between
            Part(on, Trim, 0.05f, 0.8f, length, middle + side, floor + 0.4f, half);
            Part(on, Lining, 0.06f, 0.14f, length, middle + side, 0.48f, half);
            for (var z = -0.7f; z < back; z += 1.5f) Part(on, Lining, 0.07f, 1.1f, 0.09f, middle + side, 0, z);
        }
        Part(on, Trim, 2.45f, 1.9f, 0.06f, middle, floor + 0.95f, back);
        // the dashboard with dials, a screen for the line and the door buttons
        Part(on, Dark, 2.4f, 0.35f, 0.4f, middle, -0.62f, -0.85f);
        Round(on, Dial, 0.06f, 0.01f, -0.1f, -0.47f, -0.66f);
        Round(on, Dial, 0.06f, 0.01f, 0.1f, -0.47f, -0.66f);
        Part(on, Screen, 0.26f, 0.15f, 0.03f, 0.42f, -0.4f, -0.68f);
        Wheel(on, Dark, 0.26f, 0, -0.55f, -0.45f);
        // the screen between the driver and the travellers
        Part(on, Trim, 0.7f, 0.9f, 0.05f, 0, floor + 0.45f, 0.45f);
        for (var z = 1.3f; z < back - 0.5f; z += 0.9f)
        {
            foreach (var x in (ReadOnlySpan<float>)[-0.75f, 0.75f])
            {
                Part(on, Seat, 0.85f, 0.1f, 0.42f, middle + x, floor + 0.48f, z);
                Part(on, Seat, 0.85f, 0.62f, 0.09f, middle + x, floor + 0.82f, z + 0.22f);
                Part(on, Dark, 0.08f, 0.45f, 0.08f, middle + x, floor + 0.22f, z);
            }
        }
        for (var z = 1.0f; z < back - 1; z += 2.7f)
            foreach (var x in (ReadOnlySpan<float>)[-0.3f, 0.3f]) Part(on, Pole, 0.035f, 1.9f, 0.035f, middle + x, floor + 0.95f, z);
    }

    private static void Boat(Node3D on, float length)
    {
        // the helm on a wooden console, with the compass and the gauges
        Part(on, Wood, 1.2f, 0.5f, 0.3f, 0.1f, -0.72f, -0.72f);
        Part(on, Trim, 1.24f, 0.04f, 0.34f, 0.1f, -0.46f, -0.72f);
        Wheel(on, Wood, 0.24f, 0, -0.48f, -0.5f);
        Round(on, Dial, 0.05f, 0.03f, 0.36f, -0.42f, -0.66f);
        Round(on, Dial, 0.05f, 0.03f, 0.5f, -0.42f, -0.66f);
        Part(on, Screen, 0.2f, 0.12f, 0.02f, -0.34f, -0.4f, -0.68f);
        // benches along the sides and the life ring
        foreach (var x in (ReadOnlySpan<float>)[-0.8f, 0.95f]) Part(on, Wood, 0.35f, 0.08f, 1.4f, x, -0.85f, 0.6f);
        Wheel(on, Pole, 0.2f, -0.9f, -0.5f, 0.2f);
        if (length < 7) return;
        // a tour or passenger boat: rows of benches down both sides of an aisle
        if (length >= 9)
            for (var z = 2.2f; z < length - 2.5f; z += 0.95f)
                foreach (var x in (ReadOnlySpan<float>)[-0.6f, 0.75f])
                {
                    Part(on, Wood, 0.8f, 0.07f, 0.4f, x, -0.92f, z);
                    Part(on, Wood, 0.8f, 0.45f, 0.05f, x, -0.68f, z + 0.22f);
                }
        // a wheelhouse: corner posts and a roof
        foreach (var x in (ReadOnlySpan<float>)[-1.0f, 1.15f])
            foreach (var z in (ReadOnlySpan<float>)[-0.95f, 0.9f]) Part(on, Trim, 0.07f, 1.5f, 0.07f, x, -0.25f, z);
        Part(on, Lining, 2.3f, 0.07f, 2.0f, 0.08f, 0.52f, -0.02f);
        Part(on, Trim, 2.2f, 0.06f, 0.08f, 0.08f, -0.45f, -0.95f);
    }

    private static void Flight(Node3D on, bool helicopter)
    {
        // the instrument panel with its six round dials, a radio and the glare shield
        Part(on, Dark, 1.5f, 0.45f, 0.12f, 0.38f, -0.55f, -0.75f);
        Part(on, Trim, 1.56f, 0.05f, 0.24f, 0.38f, -0.3f, -0.72f);
        for (var i = 0; i < 6; i++) Round(on, Dial, 0.055f, 0.015f, -0.14f + i % 3 * 0.15f, -0.43f - i / 3 * 0.15f, -0.68f);
        Part(on, Screen, 0.28f, 0.2f, 0.02f, 0.62f, -0.5f, -0.68f);
        foreach (var x in (ReadOnlySpan<float>)[0, 0.76f])
        {
            if (helicopter)
            {
                // the stick between the knees
                Part(on, Trim, 0.04f, 0.6f, 0.04f, x, -0.75f, -0.35f);
                Part(on, Dark, 0.08f, 0.12f, 0.06f, x, -0.43f, -0.35f);
                continue;
            }
            // the yoke
            Part(on, Trim, 0.04f, 0.04f, 0.3f, x, -0.5f, -0.55f);
            Part(on, Dark, 0.3f, 0.04f, 0.04f, x, -0.5f, -0.4f);
            foreach (var grip in (ReadOnlySpan<float>)[-0.15f, 0.15f]) Part(on, Dark, 0.04f, 0.14f, 0.04f, x + grip, -0.45f, -0.4f);
        }
        // pedestal, floor, two seats and the frame of the glass
        Part(on, Dark, 0.2f, 0.3f, 0.6f, 0.38f, -0.85f, -0.4f);
        Part(on, Floor, 1.6f, 0.05f, 2.2f, 0.38f, -1.05f, 0.1f);
        foreach (var x in (ReadOnlySpan<float>)[0, 0.76f]) Part(on, Seat, 0.5f, 0.75f, 0.1f, x, -0.5f, 0.3f);
        foreach (var x in (ReadOnlySpan<float>)[-0.45f, 0.38f, 1.21f]) Part(on, Trim, 0.05f, 0.85f, 0.05f, x, 0.05f, -0.82f);
        Part(on, Trim, 1.72f, 0.07f, 0.1f, 0.38f, 0.46f, -0.8f);
    }

    private static void Machine(Node3D on)
    {
        // a high glass cab: four thin posts and a roof
        foreach (var x in (ReadOnlySpan<float>)[-0.65f, 0.65f])
            foreach (var z in (ReadOnlySpan<float>)[-0.75f, 0.6f]) Part(on, Dark, 0.07f, 1.7f, 0.07f, x, -0.3f, z);
        Part(on, Lining, 1.45f, 0.08f, 1.55f, 0, 0.56f, -0.08f);
        Part(on, Floor, 1.35f, 0.05f, 1.4f, 0, -1.15f, -0.08f);
        // wheel on its column, the seat and the side console with the levers
        Part(on, Trim, 0.12f, 0.6f, 0.12f, 0, -0.85f, -0.6f, new Vector3(-0.35f, 0, 0));
        Wheel(on, Dark, 0.19f, 0, -0.55f, -0.48f);
        Round(on, Dial, 0.05f, 0.02f, 0, -0.58f, -0.66f);
        Part(on, Dark, 0.55f, 0.1f, 0.5f, 0, -0.78f, 0.15f);
        Part(on, Dark, 0.55f, 0.7f, 0.1f, 0, -0.42f, 0.42f);
        Part(on, Trim, 0.22f, 0.35f, 0.7f, 0.48f, -0.82f, -0.05f);
        for (var i = 0; i < 3; i++)
        {
            Part(on, Lining, 0.025f, 0.2f, 0.025f, 0.48f, -0.55f, -0.25f + i * 0.13f);
            Part(on, Pole, 0.05f, 0.05f, 0.05f, 0.48f, -0.44f, -0.25f + i * 0.13f);
        }
    }
}
