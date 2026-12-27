namespace Gde.Moves;

/// <summary>
/// A vehicle that is wedged while its driver keeps the throttle down (game/js/vastlopen.js): a hint after six
/// seconds, and holding the free key for a second and a half sets it loose.
/// </summary>
public sealed class StuckNet
{
    public const double StillSeconds = 6, HoldSeconds = 1.5;
    private const double StillSpeed = 0.4;

    private double _still, _held;
    private bool _hinted;

    public (bool Hint, bool Free) Step(double delta, bool driving, bool gas, double speed, bool holding)
    {
        delta = double.IsFinite(delta) && delta > 0 ? Math.Min(delta, 0.25) : 0;
        if (!driving || !gas || Math.Abs(speed) >= StillSpeed)
        {
            (_still, _held) = (0, 0);
            if (!driving || Math.Abs(speed) > 2) _hinted = false;
            return default;
        }
        _still += delta;
        if (_still < StillSeconds) return default;
        var hint = !_hinted;
        _hinted = true;
        _held = holding ? _held + delta : 0;
        if (_held < HoldSeconds) return (hint, false);
        (_still, _held) = (0, 0);
        return (hint, true);
    }
}
