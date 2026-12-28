namespace Gde.Game.Vr;

/// <summary>
/// The maths of the VR proof, without Godot so the tests run it. Scene coordinates are x east, z south; a heading is
/// measured as in the game: forward = (sin, cos). The tracking space is turned by <see cref="Yaw"/> and one point of it,
/// the anchor, lies on the body of the player, so that walking about the room is walking about the body.
/// </summary>
public sealed class VrRig
{
    public const double SnapStep = Math.PI / 6;
    private const double Engage = 0.7, Release = 0.35;

    private bool _snapHeld, _aiming;

    public double Yaw { get; private set; }
    public double AnchorX { get; private set; }
    public double AnchorZ { get; private set; }

    /// <summary>How dark the edge of the view is, 0 to 1: eases towards what the movement asks.</summary>
    public double Vignette { get; private set; }

    /// <summary>The head stands on the body and looks the given way.</summary>
    public void Recentre(double headX, double headZ, double forwardX, double forwardZ, double heading)
    {
        (AnchorX, AnchorZ) = (headX, headZ);
        Yaw = heading - Math.Atan2(-forwardX, -forwardZ);
    }

    /// <summary>The rotation of the origin node: its local -Z then looks along <see cref="Yaw"/>.</summary>
    public double NodeYaw => Yaw + Math.PI;

    /// <summary>Where the origin of the tracking space lies, seen from the body.</summary>
    public (double X, double Z) OriginOffset()
    {
        var (x, z) = Turned(AnchorX, AnchorZ, NodeYaw);
        return (-x, -z);
    }

    /// <summary>The heading the head looks, from its forward vector in the tracking space.</summary>
    public double HeadYaw(double forwardX, double forwardZ) => Yaw + Math.Atan2(-forwardX, -forwardZ);

    /// <summary>A push to the side turns one step, once per push, about the head. True when it turned.</summary>
    public bool SnapTurn(double stickX, double headX, double headZ)
    {
        if (Math.Abs(stickX) < Release) _snapHeld = false;
        if (_snapHeld || Math.Abs(stickX) < Engage) return false;
        _snapHeld = true;
        var old = Yaw;
        Yaw = Math.IEEERemainder(Yaw - Math.Sign(stickX) * SnapStep, Math.Tau);
        // the head keeps its place in the world
        var (x, z) = Turned(headX - AnchorX, headZ - AnchorZ, old - Yaw);
        (AnchorX, AnchorZ) = (headX - x, headZ - z);
        return true;
    }

    /// <summary>Pushing forward aims, letting go jumps. Returns (aiming, jump now).</summary>
    public (bool Aiming, bool Jump) Teleport(double stickY)
    {
        if (!_aiming && stickY > Engage) _aiming = true;
        else if (_aiming && stickY < Release)
        {
            _aiming = false;
            return (false, true);
        }
        return (_aiming, false);
    }

    public void CancelTeleport() => _aiming = false;

    public void EaseVignette(bool moving, double delta)
    {
        var target = moving ? 1.0 : 0;
        Vignette += (target - Vignette) * Math.Min(1, delta * (moving ? 10 : 5));
    }

    /// <summary>Walking input of a thumbstick (y up is forward), with a dead zone.</summary>
    public static (double Side, double Forward) Walk(double x, double y)
    {
        var length = Math.Sqrt(x * x + y * y);
        return length < 0.2 ? default : (x, y);
    }

    /// <summary>
    /// Where an arc thrown from a hand lands: false when it does not come down within <paramref name="reach"/> metres
    /// of the start. <paramref name="points"/> receives the arc for drawing.
    /// </summary>
    public static bool Arc((double X, double Y, double Z) from, (double X, double Y, double Z) aim, Func<double, double, double> ground,
        double reach, Span<(float X, float Y, float Z)> points, out (double X, double Y, double Z) hit, out int used)
    {
        const double speed = 7, gravity = 9.8, step = 0.05;
        var (x, y, z) = from;
        double vx = aim.X * speed, vy = aim.Y * speed, vz = aim.Z * speed;
        hit = default;
        for (used = 0; used < points.Length; used++)
        {
            points[used] = ((float)x, (float)y, (float)z);
            var floor = ground(x, z);
            if (y <= floor)
            {
                hit = (x, floor, z);
                points[used++] = ((float)x, (float)floor, (float)z);
                return Math.Sqrt((x - from.X) * (x - from.X) + (z - from.Z) * (z - from.Z)) <= reach;
            }
            x += vx * step;
            y += vy * step;
            z += vz * step;
            vy -= gravity * step;
        }
        return false;
    }

    // about the upright axis, as Godot turns a node
    private static (double X, double Z) Turned(double x, double z, double angle) =>
        (x * Math.Cos(angle) + z * Math.Sin(angle), -x * Math.Sin(angle) + z * Math.Cos(angle));
}
