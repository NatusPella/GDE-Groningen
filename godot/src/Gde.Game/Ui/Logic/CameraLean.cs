namespace Gde.Ui;

public enum LeanKind { None, Car, Bike, Other }

/// <summary>
/// The camera leans into bends and opens up a little in a drift (game/js/camlean.js). Presentation of this player only.
/// </summary>
public sealed class CameraLean
{
    private const double Rate = 5, FullYaw = 1.1, SpeedFrom = 3, SpeedTo = 18, SlipFrom = 0.2, SlipTo = 0.7, DriftFov = 3;

    private double _angle = double.NaN;
    private LeanKind _kind;

    /// <summary>Radians, positive in a right-hand bend.</summary>
    public double Roll { get; private set; }
    /// <summary>Degrees on top of the field of view.</summary>
    public double Fov { get; private set; }

    /// <param name="angle">The course of the vehicle; it grows in a right turn.</param>
    public void Step(LeanKind kind, double angle, double speed, double slip, double delta, bool on)
    {
        if (!(delta > 0)) return;
        double roll = 0, fov = 0;
        // straight from a car onto a bike is no turn
        if (kind != _kind) (_angle, _kind) = (double.NaN, kind);
        if (kind != LeanKind.None && on && double.IsFinite(angle))
        {
            if (!double.IsNaN(_angle))
            {
                var rate = Math.IEEERemainder(angle - _angle, Math.Tau) / delta;
                var share = Math.Clamp((Math.Abs(speed) - SpeedFrom) / (SpeedTo - SpeedFrom), 0, 1);
                var most = kind switch { LeanKind.Bike => 0.07, LeanKind.Car => 0.03, _ => 0.02 };
                roll = Math.Clamp(rate / FullYaw, -1, 1) * share * most;
            }
            if (kind == LeanKind.Car)
                fov = DriftFov * Math.Clamp((Math.Abs(slip) - SlipFrom) / (SlipTo - SlipFrom), 0, 1) * Math.Clamp((Math.Abs(speed) - 8) / 8, 0, 1);
            _angle = angle;
        }
        else _angle = double.NaN;
        var k = 1 - Math.Exp(-Rate * delta);
        Roll += (roll - Roll) * k;
        Fov += (fov - Fov) * k;
        if (Math.Abs(Roll) < 1e-5) Roll = 0;
        if (Fov < 1e-3) Fov = 0;
    }
}
