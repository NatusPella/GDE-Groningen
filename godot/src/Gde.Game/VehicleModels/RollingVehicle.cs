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
        if (rolled == 0) return;
        _turned = WheelSpin.Advance(_turned, rolled, Models.WheelRadius(Spec) * basis.Scale.X);
        Models.Apply(this, Paint, Lights, _turned, WheelAngle.FromPath(Math.IEEERemainder(was - yaw, Math.Tau), rolled, Spec.Length));
    }
}
