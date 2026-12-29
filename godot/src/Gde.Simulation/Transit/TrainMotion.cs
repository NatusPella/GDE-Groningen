namespace Gde.Transit;

/// <summary>Pulling away, cruising and braking over a stretch of track.</summary>
public static class TrainMotion
{
    /// <summary>Distance and speed a time after pulling away from standing.</summary>
    public static (double Distance, double Speed) PullAway(double seconds, double top, double acceleration = TrainPlan.Acceleration)
    {
        var full = top / acceleration;
        return seconds <= full
            ? (0.5 * acceleration * seconds * seconds, acceleration * seconds)
            : (0.5 * top * full + top * (seconds - full), top);
    }

    /// <summary>Seconds from standing to standing over a distance.</summary>
    public static double Duration(double distance, double top, double acceleration = TrainPlan.Acceleration) =>
        distance >= top * top / acceleration ? distance / top + top / acceleration : 2 * Math.Sqrt(distance / acceleration);

    public static (double Distance, double Speed) Between(double seconds, double distance, double top, double acceleration = TrainPlan.Acceleration)
    {
        var total = Duration(distance, top, acceleration);
        if (seconds >= total) return (distance, 0);
        if (seconds <= total / 2) return PullAway(Math.Max(0, seconds), top, acceleration);
        var (rest, speed) = PullAway(total - seconds, top, acceleration);
        return (distance - rest, speed);
    }
}
