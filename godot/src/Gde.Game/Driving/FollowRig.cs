using Gde.Vehicles;

namespace Gde.Vehicles;

/// <summary>
/// How far the follow camera hangs, in metres: game/js scene3d.js (ORBIT_RADIUS, followCameraPose) and cammath.js
/// vehicleCamRig. Radius is the arm, Eye the height of its pivot above the feet or the road, Ahead how far past a tall
/// vehicle the camera looks.
/// </summary>
public readonly record struct FollowRig(double Radius, double Eye, double Ahead)
{
    /// <summary>atan2(5.2 - 1.3, 9): 23.4 degrees (cameraplan.js DEFAULT_PITCH).</summary>
    public static readonly double DefaultPitch = Math.Atan2(3.9, 9);

    private static readonly double Orbit = Math.Sqrt(2 * 2.6 * 2.6);
    private const double FootEye = 1.3, TallRoof = 2.4, CarRoof = 1.45;

    public static readonly FollowRig Foot = new(Orbit, FootEye, 0);

    /// <summary>
    /// The view that shows the world (the setting "classic camera" turns it off): this much lower than the player's own
    /// tilt, hanging a little further back and looking past the player, so that facades and sky come into the picture.
    /// All three are fixed for a vehicle: nothing here moves with speed.
    /// </summary>
    public static readonly double ScenicDrop = 7 * Math.PI / 180;

    public const double ScenicArm = 1.1;

    /// <summary>
    /// How far past the player the scenic view looks. At the wheel much less: looking further ahead pushes the vehicle
    /// down the picture, behind the cards at the bottom of the screen.
    /// </summary>
    public double ScenicAhead(bool driving) => Math.Max(Ahead, Radius * (driving ? 0.2 : 0.45));

    /// <param name="roof">Height of the model in metres.</param>
    public static FollowRig Of(VehicleSpec spec, double roof)
    {
        var scale = spec.Family switch
        {
            VehicleFamily.Helicopter => 4.4,
            VehicleFamily.Bus => spec.Rear is not null ? 5.2 : Math.Clamp(spec.Length / 2.5, 3.2, 4.4),
            _ => Math.Clamp(spec.Length / 2.4, 1.35, 3.2),
        };
        var eye = FootEye + (scale - 1) * 0.55;
        var ground = !spec.Flies && !spec.TwoWheeled && spec.Family != VehicleFamily.Boat;
        if (!ground || roof <= TallRoof) return new(Orbit * scale, eye, 0);
        return new(Orbit * Math.Max(scale, roof / 1.5), Math.Max(eye, roof * 0.8), Math.Min(3, (roof - CarRoof) * 1.2));
    }
}
