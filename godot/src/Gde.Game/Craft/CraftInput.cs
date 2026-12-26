using Gde.Core;
using Gde.Vehicles;

namespace Gde.Game.Craft;

/// <summary>Which keys are held, however the game reads them.</summary>
public record struct CraftKeys(bool W, bool S, bool A, bool D, bool Space, bool Ctrl, bool Shift, bool Q, bool E, bool K, bool G,
    bool Up, bool Down, bool Left, bool Right, bool H);

/// <summary>
/// Turns held keys into the drive command of one player (game/js/planecontrol.js, helictl.js). Flaps and gear
/// toggle on the press and stay.
/// </summary>
public sealed class CraftInput
{
    private const double RampUp = 0.22, RampDown = 0.12, Expo = 0.35;
    private double _up, _yaw, _forward, _side;
    private bool _flapsHeld, _gearHeld;

    public int Flaps { get; private set; }
    public bool Gear { get; private set; } = true;
    /// <summary>The relaxed flying mode: no stall, no crash.</summary>
    public bool Assist { get; set; } = true;

    public static bool IsCraft(VehicleFamily family) => family is VehicleFamily.Boat or VehicleFamily.Plane or VehicleFamily.Helicopter;

    public void Reset()
    {
        _up = _yaw = _forward = _side = 0;
        Flaps = 0;
        Gear = true;
    }

    public DriveCommand Command(PlayerId player, Vehicle vehicle, in CraftKeys keys, double dt)
    {
        static double Axis(bool plus, bool minus) => (plus ? 1 : 0) - (minus ? 1 : 0);
        switch (vehicle.Spec.Family)
        {
            case VehicleFamily.Plane:
                if (keys.K && !_flapsHeld) Flaps = (Flaps + 1) % 4;
                if (keys.G && !_gearHeld) Gear = !Gear;
                (_flapsHeld, _gearHeld) = (keys.K, keys.G);
                if (vehicle.OnGround) Gear = true;
                var roll = Axis(keys.D, keys.A) + (Assist ? Axis(keys.Right, keys.Left) : 0);
                return new DriveCommand(player, Throttle: Axis(keys.W, keys.S), Steer: Math.Clamp(roll, -1, 1),
                    Brake: keys.Shift ? 1 : 0, Pitch: Axis(keys.Space || keys.Up, keys.Ctrl || keys.Down), Yaw: Axis(keys.E, keys.Q),
                    Assist: Assist, Flaps: Flaps, GearDown: Gear);
            case VehicleFamily.Helicopter:
                _up = Shape(_up, Axis(keys.Space || keys.Up, keys.Ctrl || keys.Down), dt);
                _yaw = Shape(_yaw, Axis(keys.D, keys.A), dt);
                _forward = Shape(_forward, Axis(keys.W, keys.S), dt);
                _side = Shape(_side, Axis(keys.E, keys.Q), dt);
                return new DriveCommand(player, Throttle: Curve(_forward), Steer: Curve(_yaw), Pitch: Curve(_up), Yaw: Curve(_side),
                    Sprint: keys.Shift, Assist: Assist);
            default:
                return new DriveCommand(player, Throttle: Axis(keys.W || keys.Up, keys.S || keys.Down),
                    Steer: Axis(keys.D || keys.Right, keys.A || keys.Left), Brake: keys.Space ? 1 : 0, Horn: keys.H, Assist: Assist);
        }
    }

    /// <summary>A tap is a small movement, holding is full deflection.</summary>
    private static double Shape(double current, double target, double dt)
    {
        var growing = Math.Abs(target) > Math.Abs(current) && (current == 0 || Math.Sign(target) == Math.Sign(current));
        var step = dt / (growing ? RampUp : RampDown);
        var d = target - current;
        return Math.Abs(d) <= step ? target : current + Math.Sign(d) * step;
    }

    private static double Curve(double x) => (1 - Expo) * x + Expo * x * x * x;
}
