namespace Gde.Cutscenes;

/// <summary>Skipping a film takes holding the key (#1551, game/js/skiphold.js): one fresh press held this long skips
/// once; a key that stays down does not skip the next film as well (#1341).</summary>
public sealed class SkipHold
{
    public const double Seconds = 0.7;
    private double? _held;

    public double Share => (_held ?? 0) / Seconds;

    public void Press() => _held = 0;
    public void Cancel() => _held = null;

    /// <summary>True once, when the press was held long enough.</summary>
    public bool Step(double delta, bool down)
    {
        if (_held is null) return false;
        if (!down) _held = null;
        else _held += Math.Clamp(delta, 0, 0.25);
        if (_held is null || _held < Seconds) return false;
        _held = null;
        return true;
    }
}
