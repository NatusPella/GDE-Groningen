using Gde.Vehicles;

namespace Gde.Game.Craft;

/// <summary>Where the camera stands and looks, in world coordinates (x east, y south, height up).</summary>
public readonly record struct CameraPose(double X, double Y, double Height, double LookX, double LookY, double LookHeight, double Fov);

/// <summary>
/// Camera for boats, aircraft and the balloon: it hangs on an arm whose direction, length and height are
/// smoothed, so it swings around a turning craft instead of cutting through it (game/js/helicam.js).
/// </summary>
public sealed class ChaseCamera
{
    private const double Rate = 4, MaxTurn = 2, FovRate = 3, GroundClear = 3, BalloonTurn = 0.55;
    private double _direction, _back, _up, _fov;
    private bool _placed;
    // the ground under a craft is stepped: the camera's lowest height goes over the steps evenly
    private readonly Driving.HeightEase _floor = new(), _rolling = new();

    public void Reset()
    {
        _placed = false;
        _floor.Reset();
        _rolling.Reset();
    }

    /// <param name="look">Extra yaw and pitch from the mouse, radians.</param>
    /// <param name="drawn">Where the craft is drawn this frame, between two ticks; its own state when not given.</param>
    public CameraPose Follow(Vehicle v, double groundHeight, double dt, double look = 0, double tilt = 0, Driving.Pose? drawn = null)
    {
        var (atX, atY, atZ, way) = drawn is { } d0 ? (d0.X, d0.Y, d0.Height, d0.Heading) : (v.X, v.Y, v.Z, v.Heading);
        var heli = v.Spec.Family == VehicleFamily.Helicopter;
        var speed = heli ? Math.Sqrt(v.DriftX * v.DriftX + v.DriftY * v.DriftY) : Math.Abs(v.Speed);
        var (back, up, ahead, fov) = v.Spec.Family switch
        {
            VehicleFamily.Helicopter => (20 + speed * 0.4, 6 + speed * 0.1, 14 + speed * 0.5, 58 + Math.Clamp(speed / 40, 0, 1) * 8),
            VehicleFamily.Plane when v.Spec.Heavy => (46 + speed * 0.2, 12.0, 30.0, 60 + Math.Clamp(speed / 70, 0, 1) * 8),
            VehicleFamily.Plane => (18 + speed * 0.15, 5.0, 20.0, 60 + Math.Clamp(speed / 60, 0, 1) * 10),
            _ => (9 + v.Spec.Length + speed * 0.2, 3.5 + v.Spec.Length * 0.25, 8.0, 62.0),
        };
        var direction = way;
        if (heli && speed > 4)
        {
            var d = Math.IEEERemainder(Math.Atan2(v.DriftY, v.DriftX) - way, Math.Tau);
            var fade = Math.Clamp(1 - (Math.Abs(d) - 2.2) / 0.7, 0, 1);
            direction += Math.Clamp(d, -0.6, 0.6) * fade * Math.Clamp((speed - 4) / 14, 0, 1);
        }
        Ease(direction, back, up, fov, dt, MaxTurn);
        // taking off and landing roll over steps; in the air the camera keeps to the craft itself
        if (v.OnGround) atZ = _rolling.Step(atZ, dt);
        else _rolling.Reset();
        return Pose(atX, atY, atZ, _floor.Step(groundHeight, dt), ahead, 1, look, tilt);
    }

    public CameraPose Follow(Balloon b, double dt, double look = 0, double tilt = 0, Driving.Pose? drawn = null)
    {
        var (atX, atY, atZ) = drawn is { } d0 ? (d0.X, d0.Y, d0.Height) : (b.X, b.Y, b.GroundHeight + b.Altitude);
        var drift = b.Vx * b.Vx + b.Vy * b.Vy > 0.09 ? Math.Atan2(b.Vy, b.Vx) : _direction;
        Ease(drift, 22 + Math.Min(14, b.Altitude * 0.04), 9, 62, dt, BalloonTurn);
        return Pose(atX, atY, atZ, _floor.Step(b.GroundHeight, dt), 0, 4.5, look, tilt);
    }

    private void Ease(double direction, double back, double up, double fov, double dt, double maxTurn)
    {
        if (!_placed)
        {
            (_direction, _back, _up, _fov, _placed) = (direction, back, up, fov, true);
            return;
        }
        var s = 1 - Math.Exp(-Rate * dt);
        _direction += Math.Clamp(Math.IEEERemainder(direction - _direction, Math.Tau) * s, -maxTurn * dt, maxTurn * dt);
        _back += (back - _back) * s;
        _up += (up - _up) * s;
        _fov += (fov - _fov) * (1 - Math.Exp(-FovRate * dt));
    }

    private CameraPose Pose(double x, double y, double z, double ground, double ahead, double lookUp, double look, double tilt)
    {
        var yaw = _direction + look;
        var length = Math.Sqrt(_back * _back + _up * _up);
        var pitch = Math.Clamp(Math.Atan2(_up, _back) + tilt, -0.2, 1.3);
        var back = Math.Cos(pitch) * length;
        return new CameraPose(x - Math.Cos(yaw) * back, y - Math.Sin(yaw) * back, Math.Max(ground + GroundClear, z + Math.Sin(pitch) * length),
            x + Math.Cos(yaw) * ahead, y + Math.Sin(yaw) * ahead, z + lookUp, _fov);
    }
}
