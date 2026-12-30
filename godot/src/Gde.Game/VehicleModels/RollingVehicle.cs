using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// A single vehicle model outside a <see cref="VehicleFleet"/>: whoever moves it, its wheels roll and its front
/// wheels steer by the way it went.
/// </summary>
public partial class RollingVehicle : MeshInstance3D
{
    public VehicleSpec Spec = null!;
    public Color Paint;
    public VehicleLights Lights;

    /// <summary>Who drives it when it moves; 0 is a passer-by of its own.</summary>
    public int DriverSeed;

    /// <summary>Somebody of the scene already sits in it.</summary>
    public bool Occupied;

    // somebody is at the wheel as long as it moves, and a moment after
    private const double StillSeated = 0.6;
    private static readonly List<RollingVehicle> Live = [];
    private static readonly CrewDraw Crew = new();
    private double _driven;

    public override void _EnterTree() => Live.Add(this);
    public override void _ExitTree() => Live.Remove(this);

    /// <summary>The drivers of every single vehicle that moves, every frame before the figures are drawn.</summary>
    public static void Drivers(IRiderSink riders, TrafficInsides insides, Vector3 camera)
    {
        foreach (var v in Live)
        {
            if (v._driven <= 0 || v.Occupied || v.Spec.TwoWheeled || !v.IsVisibleInTree() || v.GetViewport() is SubViewport) continue;
            var pose = v.GlobalTransform;
            var forward = pose.Basis.Z;
            var heading = MathF.Atan2(forward.Z, forward.X);
            var seed = v.DriverSeed != 0 ? v.DriverSeed : (int)(v.GetInstanceId() % int.MaxValue);
            Crew.Draw(riders, insides, (long)v.GetInstanceId(), v.Spec, pose, heading, pose.Origin.DistanceSquaredTo(camera), 0, true,
                (v.Lights & VehicleLights.Wrecked) != 0, null, false, new RiderWho(seed));
        }
    }

    private Vector3 _was;
    private float _yaw, _turned;
    private bool _placed;

    public override void _Process(double delta)
    {
        if (!IsVisibleInTree()) return;
        var basis = GlobalBasis;
        var forward = basis.Z.Normalized();
        var at = GlobalPosition;
        var yaw = MathF.Atan2(forward.X, forward.Z);
        var moved = at - _was;
        var (was, placed) = (_yaw, _placed);
        (_was, _yaw, _placed) = (at, yaw, true);
        if (!placed) return;
        // the map lies in x and z of the scene, so the angle there runs the other way round
        var rolled = WheelSpin.Rolled(0, moved.X, moved.Z, Math.Atan2(forward.Z, forward.X), delta);
        _driven = rolled != 0 && (Lights & VehicleLights.Off) == 0 ? StillSeated : _driven - delta;
        if (rolled == 0) return;
        _turned = WheelSpin.Advance(_turned, rolled, Models.WheelRadius(Spec) * basis.Scale.X);
        Models.Apply(this, Paint, Lights, _turned, WheelAngle.FromPath(Math.IEEERemainder(was - yaw, Math.Tau), rolled, Spec.Length));
    }
}
