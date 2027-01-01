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

    private readonly MultiMesh _seats, _wheels, _clutter;
    private readonly MultiMesh _bodies, _heads;
    private int _seatCount, _wheelCount, _clutterCount, _figureCount;
    private const int Figures = 160;

    public TrafficInsides(Node parent)
    {
        _seats = Add(parent, new BoxMesh { Size = new Vector3(0.42f, 0.56f, 0.12f), Material = Tinted() }, Most * 2, true);
        _clutter = Add(parent, new BoxMesh { Size = new Vector3(0.34f, 0.22f, 0.3f), Material = Tinted() }, Most, true);
        _bodies = Add(parent, new BoxMesh { Size = new Vector3(0.4f, 0.55f, 0.24f), Material = Tinted() }, Figures, true);
        _heads = Add(parent, new BoxMesh { Size = new Vector3(0.21f, 0.24f, 0.21f), Material = Tinted() }, Figures, true);
        _wheels = Add(parent, new TorusMesh { InnerRadius = 0.15f, OuterRadius = 0.19f, Rings = 16, RingSegments = 4, Material = Paint(new Color(0.07f, 0.07f, 0.08f)) }, Most);
    }

    private static StandardMaterial3D Paint(Color colour) => new() { AlbedoColor = colour, Roughness = 0.9f };

    // the colour of each instance
    private static StandardMaterial3D Tinted() => new() { VertexColorUseAsAlbedo = true, Roughness = 0.9f };

    private static MultiMesh Add(Node parent, Mesh mesh, int most, bool colours = false)
    {
        var many = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = colours, Mesh = mesh, InstanceCount = most, VisibleInstanceCount = 0 };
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
        // open on top, or driven from the tractor in front: no car seats
        _ when spec.Id is "quad" or "trekkerlimo" => null,
        VehicleFamily.Car => new Vector3(0.38f, 0.98f, (float)spec.Length * 0.06f),
        VehicleFamily.Truck => new Vector3(0.55f, 1.95f, (float)spec.Length / 2 - 0.55f),
        VehicleFamily.Bus => new Vector3(0.7f, 1.8f, (float)spec.Length / 2 - 0.92f),
        VehicleFamily.Tractor => new Vector3(0, 1.95f, -0.2f),
        _ => null,
    };

    public void Begin() => (_seatCount, _wheelCount, _clutterCount, _figureCount) = (0, 0, 0, 0);

    /// <summary>Somebody far off in their seat: a body and a head are all that can be seen.</summary>
    public void Figure(in Transform3D pose, in Gde.Traffic.CabSeat seat, int seed)
    {
        if (_figureCount == Figures) return;
        var hip = new Vector3(-(float)seat.Right, (float)seat.Hip, (float)seat.Along);
        _bodies.SetInstanceColor(_figureCount, Color.FromHsv((uint)seed % 97 / 97f, 0.45f, 0.5f));
        _bodies.SetInstanceTransform(_figureCount, pose * new Transform3D(Basis.Identity, hip + new Vector3(0, 0.3f, 0)));
        _heads.SetInstanceColor(_figureCount, new Color(0.82f, 0.63f, 0.5f));
        _heads.SetInstanceTransform(_figureCount++, pose * new Transform3D(Basis.Identity, hip + new Vector3(0, 0.72f, 0)));
    }

    /// <param name="steer">Angle of the front wheels, radians.</param>
    public void Add(long id, VehicleSpec spec, Transform3D pose, float steer, float distanceSquared, bool aboard = false)
    {
        if (distanceSquared > Reach * Reach || _wheelCount == Most || Helm(spec) is not { } helm) return;
        // tilted back towards the driver, turned about its own column
        var wheel = new Basis(Vector3.Right, -1.15f) * new Basis(Vector3.Up, Math.Clamp(steer * 4, -2.5f, 2.5f));
        _wheels.SetInstanceTransform(_wheelCount++, pose * new Transform3D(wheel, helm));
        var (cover, clutter) = Gde.Ui.Upholstery.Of(id);
        foreach (var side in (ReadOnlySpan<float>)[1, -1])
        {
            if (spec.Family == VehicleFamily.Tractor && side < 0) break;
            var seat = new Vector3(helm.X * side, helm.Y - 0.1f, helm.Z - 0.65f);
            _seats.SetInstanceColor(_seatCount, new Color((Gde.Ui.Upholstery.Covers[cover] << 8) | 0xff));
            _seats.SetInstanceTransform(_seatCount++, pose * new Transform3D(Basis.Identity, seat));
        }
        // a bag, a coat or a crate beside the driver
        if (!aboard && clutter != Gde.Ui.Clutter.None && spec.Family != VehicleFamily.Tractor)
        {
            _clutter.SetInstanceColor(_clutterCount, clutter == Gde.Ui.Clutter.Bag ? new Color(0.45f, 0.2f, 0.16f) : clutter == Gde.Ui.Clutter.Coat ? new Color(0.18f, 0.28f, 0.45f) : new Color(0.55f, 0.42f, 0.24f));
            _clutter.SetInstanceTransform(_clutterCount++, pose * new Transform3D(Basis.Identity, new Vector3(-helm.X, helm.Y - 0.22f, helm.Z - 0.45f)));
        }
    }

    public void End()
    {
        (_seats.VisibleInstanceCount, _wheels.VisibleInstanceCount, _clutter.VisibleInstanceCount) = (_seatCount, _wheelCount, _clutterCount);
        (_bodies.VisibleInstanceCount, _heads.VisibleInstanceCount) = (_figureCount, _figureCount);
    }
}
