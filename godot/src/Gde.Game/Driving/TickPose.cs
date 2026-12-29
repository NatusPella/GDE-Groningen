namespace Gde.Game.Driving;

/// <summary>Where something stood after a tick; the heading is in whatever way the caller reads it.</summary>
public readonly record struct Pose(double X, double Y, double Height, double Heading);

/// <summary>
/// Draws something that moves in fixed steps between the last two of them, with the same share of a tick as the
/// models (VehicleFleet). The camera has to see it exactly where it is drawn: any difference between the two is
/// speed times the step, and shakes the whole picture.
/// </summary>
public sealed class TickPose
{
    // more than this in one tick is being put somewhere else, not moving
    private const double Jump = 12;

    private long _key;
    private bool _known;
    private Pose _was, _now;

    public bool Holds(long key) => _known && _key == key;

    public void Reset() => _known = false;

    /// <param name="key">What is followed; another one starts anew.</param>
    public void Tick(long key, in Pose now)
    {
        var anew = !Holds(key) || Math.Abs(now.X - _now.X) + Math.Abs(now.Y - _now.Y) + Math.Abs(now.Height - _now.Height) > Jump;
        (_was, _now, _key, _known) = (anew ? now : _now, now, key, true);
    }

    /// <param name="blend">How far into the next tick this frame is, 0 to 1.</param>
    public Pose At(double blend) => new(_was.X + (_now.X - _was.X) * blend, _was.Y + (_now.Y - _was.Y) * blend,
        _was.Height + (_now.Height - _was.Height) * blend, _was.Heading + Math.IEEERemainder(_now.Heading - _was.Heading, Math.Tau) * blend);
}
