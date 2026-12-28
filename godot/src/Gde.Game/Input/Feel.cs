namespace Gde.Game.Controls;

/// <summary>Stick shaping, tap-to-hold and which device was used last.</summary>
public static class Feel
{
    /// <summary>Radial dead zone that starts again at zero and is full just before the edge.</summary>
    public static (double X, double Y) Stick(double x, double y, double dead, double outer = 0.04)
    {
        var length = Math.Sqrt(x * x + y * y);
        if (!(length >= dead)) return (0, 0);
        var factor = Math.Min(1, (length - dead) / Math.Max(0.05, 1 - dead - outer)) / length;
        return (x * factor, y * factor);
    }

    /// <summary>Finer steering for small deflections, full lock stays full lock.</summary>
    public static double Steer(double x, double curve)
    {
        var c = Math.Clamp(x, -1, 1);
        return c * (1 - curve) + c * c * c * curve;
    }

    /// <summary>
    /// A partly pressed pedal holds its own cruising speed instead of creeping to the top (pedalfeel.js): half a pedal
    /// cruises at about 71 percent. A key, a full pedal and braking against the direction go through unchanged.
    /// </summary>
    public static double Pedal(double throttle, double speed, double top, double reverseShare = 0.25)
    {
        if (!double.IsFinite(throttle) || throttle == 0) return 0;
        var direction = Math.Sign(throttle);
        var pressed = Math.Abs(throttle);
        if (pressed >= 0.98) return direction;
        if (speed * direction < -0.3 || !(top > 0)) return throttle;
        var cruise = (direction > 0 ? top : top * reverseShare) * Math.Sqrt(pressed);
        return throttle * Math.Clamp((cruise - speed * direction) / (cruise * 0.12), 0, 1);
    }
}

/// <summary>The last real input wins. A nudged mouse does not take the pad glyphs away while the pad is in use.</summary>
public sealed class DeviceTracker
{
    private const double QuietSeconds = 1.5, MouseMove = 6;
    private double _padAt = double.NegativeInfinity;

    public InputDevice Current { get; private set; }

    public bool Pad(double now)
    {
        _padAt = now;
        return Switch(InputDevice.Pad);
    }

    public bool Keyboard(double now) => Switch(InputDevice.Keyboard);

    /// <summary>Mouse movement or wheel.</summary>
    public bool Mouse(double now, double distance = double.MaxValue) =>
        distance > MouseMove && now - _padAt >= QuietSeconds && Switch(InputDevice.Keyboard);

    private bool Switch(InputDevice device)
    {
        if (Current == device) return false;
        Current = device;
        return true;
    }
}
