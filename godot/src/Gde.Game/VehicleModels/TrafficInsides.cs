using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// What shows of the inside of the vehicles nearby through their glass (game/js/cabin3d.js, autointerieur.js): the backs
/// of the front seats and a steering wheel that turns with the steering. Two draw calls for all of them together.
/// </summary>
public sealed class TrafficInsides
{
    private const int Most = 40;
    private const float Reach = 45;

    private readonly MultiMesh _seats, _wheels;
    private int _seatCount, _wheelCount;

    public TrafficInsides(Node parent)
    {
        _seats = Add(parent, new BoxMesh { Size = new Vector3(0.42f, 0.56f, 0.12f), Material = Paint(new Color(0.16f, 0.17f, 0.2f)) }, Most * 2);
        _wheels = Add(parent, new TorusMesh { InnerRadius = 0.15f, OuterRadius = 0.19f, Rings = 16, RingSegments = 4, Material = Paint(new Color(0.07f, 0.07f, 0.08f)) }, Most);
    }

    private static StandardMaterial3D Paint(Color colour) => new() { AlbedoColor = colour, Roughness = 0.9f };

    private static MultiMesh Add(Node parent, Mesh mesh, int most)
    {
        var many = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = mesh, InstanceCount = most, VisibleInstanceCount = 0 };
        parent.AddChild(new MultiMeshInstance3D
        {
            Multimesh = many, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            CustomAabb = new Aabb(new Vector3(-5000, -100, -5000), new Vector3(10000, 1000, 10000)),
        });
        return many;
    }

    /// <summary>Where the driver's wheel is in a model (+Z forward, +X left), or null without a cab.</summary>
    private static Vector3? Helm(VehicleSpec spec) => spec.Family switch
    {
        VehicleFamily.Car => new Vector3(0.38f, 0.98f, (float)spec.Length * 0.06f),
        VehicleFamily.Truck => new Vector3(0.55f, 1.95f, (float)spec.Length / 2 - 0.55f),
        VehicleFamily.Bus => new Vector3(0.7f, 1.45f, (float)spec.Length / 2 - 0.7f),
        VehicleFamily.Tractor => new Vector3(0, 1.95f, -0.2f),
        _ => null,
    };

    public void Begin() => (_seatCount, _wheelCount) = (0, 0);

    /// <param name="steer">Angle of the front wheels, radians.</param>
    public void Add(VehicleSpec spec, Transform3D pose, float steer, float distanceSquared)
    {
        if (distanceSquared > Reach * Reach || _wheelCount == Most || Helm(spec) is not { } helm) return;
        // tilted back towards the driver, turned about its own column
        var wheel = new Basis(Vector3.Right, -1.15f) * new Basis(Vector3.Up, Math.Clamp(steer * 4, -2.5f, 2.5f));
        _wheels.SetInstanceTransform(_wheelCount++, pose * new Transform3D(wheel, helm));
        foreach (var side in (ReadOnlySpan<float>)[1, -1])
        {
            if (spec.Family == VehicleFamily.Tractor && side < 0) break;
            var seat = new Vector3(helm.X * side, helm.Y - 0.1f, helm.Z - 0.65f);
            _seats.SetInstanceTransform(_seatCount++, pose * new Transform3D(Basis.Identity, seat));
        }
    }

    public void End() => (_seats.VisibleInstanceCount, _wheels.VisibleInstanceCount) = (_seatCount, _wheelCount);
}
