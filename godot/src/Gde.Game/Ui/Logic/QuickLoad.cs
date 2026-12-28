namespace Gde.Ui;

/// <summary>Quick load (snelladenregels.js): the key twice, so one stray press never throws the game away.</summary>
public sealed class QuickLoad
{
    public const double Window = 3;
    private double _armed = double.NegativeInfinity;

    /// <summary>True on the second press within the window.</summary>
    public bool Press(double now)
    {
        if (now - _armed <= Window)
        {
            _armed = double.NegativeInfinity;
            return true;
        }
        _armed = now;
        return false;
    }
}
