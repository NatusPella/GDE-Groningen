namespace Gde.Ui;

/// <summary>The rules of a sector wheel (radio, weapons): which sector a direction points at and what a held key means.</summary>
public static class WheelRules
{
    /// <summary>The dead zone as a share of the reach: a small nudge of mouse or stick changes nothing.</summary>
    public const double MouseDead = 0.35, StickDead = 0.5;
    /// <summary>A key held this long opens the wheel; let go sooner and it is a tap.</summary>
    public const double HoldSeconds = 0.3;

    /// <summary>
    /// The sector a direction points at, -1 inside the dead zone. x to the right, y down; sector 0 is on top, then clockwise.
    /// </summary>
    public static int Sector(double x, double y, int count, double dead)
    {
        if (count <= 0 || !double.IsFinite(x) || !double.IsFinite(y) || Math.Sqrt(x * x + y * y) < dead) return -1;
        var angle = Math.Atan2(x, -y);
        if (angle < 0) angle += Math.Tau;
        return (int)Math.Floor((angle + Math.PI / count) / (Math.Tau / count)) % count;
    }

    /// <summary>The mouse moves a pointer of its own that stays within the reach (length 1).</summary>
    public static (double X, double Y) Move(double x, double y, double dx, double dy, double reachPixels)
    {
        x += dx / reachPixels;
        y += dy / reachPixels;
        var length = Math.Sqrt(x * x + y * y);
        return length > 1 ? (x / length, y / length) : (x, y);
    }

    /// <summary>One step round a list, from nothing to the first or the last.</summary>
    public static int Step(int at, int direction, int count) =>
        count <= 0 ? -1 : at < 0 || at >= count ? direction > 0 ? 0 : count - 1 : ((at + Math.Sign(direction)) % count + count) % count;
}

/// <summary>A key that does one thing on a tap and another when held.</summary>
public sealed class HoldKey
{
    public enum Result { None, Tap, Open }

    private double _held = -1;

    public bool Waiting => _held >= 0;

    public void Press() => _held = 0;

    public void Cancel() => _held = -1;

    /// <summary>Every frame after <see cref="Press"/>: tap on an early release, open once when held long enough.</summary>
    public Result Step(bool down, double delta)
    {
        if (_held < 0) return Result.None;
        if (!down)
        {
            _held = -1;
            return Result.Tap;
        }
        if ((_held += delta) < WheelRules.HoldSeconds) return Result.None;
        _held = -1;
        return Result.Open;
    }
}
