namespace Gde.Game.Audit;

/// <summary>
/// One thing that can move, as drawn in this frame. <paramref name="Pose"/> is the state of its animation (wheel angle,
/// feet, bones); null when the animation runs in a shader and only <paramref name="Animated"/> says it is on.
/// </summary>
/// <param name="Angle">The period of the pose values when they are angles, 0 otherwise.</param>
/// <param name="Working">Its parts must go round although it may stand still (the rotor of a hovering helicopter).</param>
public readonly record struct AuditMover((string Source, long Id) Key, string Name, double X, double Y, double Height,
    float[]? Pose, bool Animated = true, float Angle = 0, bool Working = false);

/// <summary>Where the views hand over what they draw; null outside an audit, so it costs nothing.</summary>
public static class AuditProbe
{
    public static List<AuditMover>? Movers;

    /// <summary>What was loaded on the main thread since the last frame, to lay beside a slow one.</summary>
    public static List<string>? Loads;
}

/// <summary>
/// Follows movers over successive frames: what travels while its animation does not change slides over the ground
/// (a tractor with still wheels, a walker without steps), what works and does not turn stands dead.
/// </summary>
public sealed class MotionWatch
{
    private const double Window = 1, Gap = 0.5, Jump = 40, Speed = 0.7, LeastChange = 0.15;

    private sealed class Track
    {
        public double At, From, X, Y, Distance, Change;
        public float[]? Pose;
        public bool Animated;
    }

    private readonly Dictionary<(string, long), Track> _tracks = [];
    private readonly HashSet<(string, int, int)> _told = [];

    /// <summary>Call once per drawn frame with everything drawn in it; <paramref name="time"/> in seconds.</summary>
    public void Feed(double time, IReadOnlyList<AuditMover> movers, List<AuditHit> into)
    {
        foreach (var mover in movers)
        {
            if (!_tracks.TryGetValue(mover.Key, out var track)) _tracks[mover.Key] = track = new Track { At = double.MinValue };
            var passed = time - track.At;
            if (passed <= 0) continue;
            var step = Math.Sqrt((mover.X - track.X) * (mover.X - track.X) + (mover.Y - track.Y) * (mover.Y - track.Y));
            // first sight, out of sight for a while, or put somewhere else: nothing to compare with
            if (passed > Gap || step / passed > Jump)
                (track.From, track.Distance, track.Change, track.Animated) = (time, 0, 0, false);
            else
            {
                track.Distance += step;
                if (mover.Pose is { } pose && track.Pose is { } was && pose.Length == was.Length)
                    for (var i = 0; i < pose.Length; i++)
                    {
                        double change = pose[i] - was[i];
                        if (mover.Angle > 0) change = Math.IEEERemainder(change, mover.Angle);
                        track.Change += Math.Abs(change);
                    }
                track.Animated |= mover.Animated;
            }
            (track.At, track.X, track.Y, track.Pose) = (time, mover.X, mover.Y, mover.Pose);
            var span = time - track.From;
            if (span < Window) continue;
            var still = mover.Pose is null ? !track.Animated : !track.Animated || track.Change < LeastChange;
            var moving = track.Distance / span > Speed;
            if (still && (moving || mover.Working) && _told.Add((mover.Name, (int)(mover.X / 500), (int)(mover.Y / 500))))
                into.Add(new("glide", mover.X, mover.Y, mover.Height,
                    moving ? $"{mover.Name}, {track.Distance / span:0} m/s" : mover.Name));
            (track.From, track.Distance, track.Change, track.Animated) = (time, 0, 0, false);
        }
    }
}
