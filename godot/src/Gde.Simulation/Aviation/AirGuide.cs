namespace Gde.Aviation;

public enum Heading { Ahead, Left, Right, Behind }

/// <summary>Bearing in degrees (0 north, 90 east), Relative in degrees to the nose (right positive), Climb in metres still to go.</summary>
public readonly record struct Guidance(double Distance, int Bearing, int Relative, Heading Side, int Minutes, double Climb);

public readonly record struct RingSample(double X, double Y, double DirX, double DirY);

/// <summary>Navigating in the air: a straight line to the goal (game/js/airguide.js) and the rings along it (airring.js).</summary>
public static class AirGuide
{
    public const double LineAhead = 700, ArriveRadius = 45, ArriveHeight = 30, StraightDegrees = 12, AltitudeBand = 15, TypicalSpeed = 30;
    public const double RingEvery = 120, RingMinLead = 25;

    public static Guidance To(double x, double y, double z, double heading, double speed, double goalX, double goalY, double? altitude = null)
    {
        double dx = goalX - x, dy = goalY - y, distance = Math.Sqrt(dx * dx + dy * dy);
        // the y axis points south
        var bearing = (int)Math.Round((Math.Atan2(dx, -dy) * 180 / Math.PI + 360) % 360) % 360;
        var rel = Math.IEEERemainder(Math.Atan2(dy, dx) - heading, Math.Tau);
        var degrees = (int)Math.Round(rel * 180 / Math.PI);
        var side = Math.Abs(degrees) <= StraightDegrees ? Heading.Ahead : Math.Abs(degrees) >= 135 ? Heading.Behind
            : degrees > 0 ? Heading.Right : Heading.Left;
        var v = Math.Max(TypicalSpeed * 0.6, Math.Abs(speed) > 5 ? Math.Abs(speed) : TypicalSpeed);
        return new Guidance(distance, bearing, degrees, side, Math.Max(1, (int)Math.Round(distance / v / 60)), altitude is { } a ? a - z : 0);
    }

    public static bool Arrived(double x, double y, double z, double goalX, double goalY, double? goalZ = null) =>
        Math.Sqrt((goalX - x) * (goalX - x) + (goalY - y) * (goalY - y)) <= ArriveRadius
        && (goalZ is not { } h || Math.Abs(z - h) <= ArriveHeight);

    /// <summary>
    /// Rings hang at whole steps from the goal, so they stand still while you fly towards them. Fills found from
    /// near to far and returns how many.
    /// </summary>
    public static int Rings(double x, double y, double goalX, double goalY, Span<RingSample> found)
    {
        double dx = goalX - x, dy = goalY - y, remaining = Math.Sqrt(dx * dx + dy * dy);
        if (!(remaining > 0)) return 0;
        var first = remaining % RingEvery;
        if (first < RingMinLead) first += RingEvery;
        double ux = dx / remaining, uy = dy / remaining;
        var n = 0;
        for (var at = first; n < found.Length && at <= remaining - RingEvery + 1e-6; at += RingEvery)
            found[n++] = new RingSample(x + ux * at, y + uy * at, ux, uy);
        return n;
    }
}
