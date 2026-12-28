namespace Gde.Moves;

/// <summary>What the feet throw up when they land, pull away or run (game/js/landfeel.js): only the numbers.</summary>
public sealed class LandDust
{
    public const double RunFrom = 5.2, LaunchFrom = 5.4, SlowUnder = 2.4, LandFrom = 2.2, LandFull = 7;

    private bool _slow = true;
    private double _due;

    /// <summary>How many puffs this frame: a burst on landing or on pulling away, a trickle while running.</summary>
    public int Step(double speed, double fallSpeed, bool crouching, double delta)
    {
        if (fallSpeed >= LandFrom)
        {
            _slow = false;
            return (int)Math.Round(3 + 6 * Math.Clamp(fallSpeed / LandFull, 0, 1));
        }
        var puffs = 0;
        if (speed < SlowUnder) _slow = true;
        else if (_slow && speed >= LaunchFrom)
        {
            _slow = false;
            puffs = 4;
        }
        if (speed <= RunFrom || crouching) return puffs;
        _due += Math.Clamp((speed - RunFrom) * 3 + 2, 0, 9) * delta;
        var run = (int)_due;
        _due -= run;
        return puffs + run;
    }
}
