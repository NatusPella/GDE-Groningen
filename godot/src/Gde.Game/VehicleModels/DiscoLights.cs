using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>Streek "Disco-zwaailicht": a turning coloured lamp on every roof. Only on this screen.</summary>
public sealed class DiscoLights(Node parent) : IFleetWatcher
{
    private const int Capacity = 256;
    private const double HuePeriod = 2.4;
    private MultiMesh? _lamps, _glows;
    private double _originX, _originY, _time;
    private int _count;

    /// <summary>Call before the fleet is shown to this watcher, then <see cref="End"/>.</summary>
    public void Begin(double delta, double originX, double originY)
    {
        _lamps ??= Add(new BoxMesh { Size = new Vector3(0.55f, 0.22f, 0.3f) }, 1);
        _glows ??= Add(new CylinderMesh { TopRadius = 0.7f, BottomRadius = 0.7f, Height = 0.02f, RadialSegments = 16, Rings = 0 }, 0.3f);
        (_originX, _originY, _count) = (originX, originY, 0);
        _time += delta;
    }

    public void See(long id, VehicleSpec spec, double x, double y, double up, double heading, VehicleLights lights)
    {
        if (_count == Capacity || spec.Family == VehicleFamily.Boat || spec.Flies) return;
        var roof = spec.Id == "trekkerlimo" ? 3.0 : spec.Family switch
        {
            VehicleFamily.Bus => 3.3,
            VehicleFamily.Truck => 3.0,
            VehicleFamily.Tractor => 2.9,
            VehicleFamily.Bicycle or VehicleFamily.Scooter or VehicleFamily.Motorcycle => 2.0,
            _ => spec.Id is "klusbus" or "pakezel" or "bezorgbus" or "wendbus" ? 2.2 : 1.75,
        };
        // each lamp its own colour, spread by the golden ratio
        var hue = (float)((_time / HuePeriod + Math.Abs(id % 1000) * 0.618) % 1);
        var colour = Color.FromHsv(hue, 0.9f, 1);
        var at = new Vector3((float)(x - _originX), (float)(up + roof), (float)(y - _originY));
        var turn = new Basis(Vector3.Up, (float)(_time * 6 + id));
        _lamps!.SetInstanceTransform(_count, new Transform3D(turn, at));
        _lamps.SetInstanceColor(_count, colour);
        _glows!.SetInstanceTransform(_count, new Transform3D(Basis.Identity, at));
        _glows.SetInstanceColor(_count, colour);
        _count++;
    }

    public void End()
    {
        _lamps!.VisibleInstanceCount = _count;
        _glows!.VisibleInstanceCount = _count;
    }

    public void Hide()
    {
        if (_lamps is not null) _lamps.VisibleInstanceCount = 0;
        if (_glows is not null) _glows.VisibleInstanceCount = 0;
    }

    private MultiMesh Add(PrimitiveMesh shape, float alpha)
    {
        shape.Material = new StandardMaterial3D
        {
            ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
            VertexColorUseAsAlbedo = true,
            AlbedoColor = new Color(1, 1, 1, alpha),
            Transparency = alpha < 1 ? BaseMaterial3D.TransparencyEnum.Alpha : BaseMaterial3D.TransparencyEnum.Disabled,
        };
        var mesh = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, Mesh = shape, InstanceCount = Capacity, VisibleInstanceCount = 0 };
        parent.AddChild(new MultiMeshInstance3D
        {
            Multimesh = mesh, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            CustomAabb = new Aabb(new Vector3(-5000, -50, -5000), new Vector3(10000, 500, 10000)),
        });
        return mesh;
    }
}
