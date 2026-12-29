namespace Gde.Cutscenes;

/// <summary>
/// Skipping a film takes a fresh press that is held (#1341, #1551, game/js/skiphold.js): a short press does
/// nothing, and a key that was already down when the film opened counts for nothing until it is let go. One
/// hold skips one film. Multiplayer: each player holds on their own screen.
/// </summary>
public sealed class SkipHold
{
    public const double Seconds = 0.7;

    private double _held;
    private bool _armed;

    /// <summary>0 to 1, for the bar under the hint.</summary>
    public double Progress => _held / Seconds;

    /// <summary>A new film, a pause or a menu: the key has to be pressed anew.</summary>
    public void Reset() => (_held, _armed) = (0, false);

    /// <summary>The key went down just now: that is a fresh press.</summary>
    public void Press() => (_held, _armed) = (0, true);

    /// <summary>A ride is skipped with the same hold as a film; outside a ride a held key counts for nothing.</summary>
    public bool StepRide(bool riding, bool down, double delta)
    {
        if (riding) return Step(down, delta);
        Reset();
        return false;
    }

    /// <summary>Every frame of a film; true once, when the hold is long enough.</summary>
    public bool Step(bool down, double delta)
    {
        if (!down)
        {
            (_held, _armed) = (0, true);
            return false;
        }
        if (!_armed) return false;
        // one hitch does not count as a whole hold
        _held = Math.Min(Seconds, _held + Math.Clamp(delta, 0, 0.5));
        if (_held < Seconds) return false;
        Reset();
        return true;
    }
}
