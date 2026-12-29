namespace Gde.Ui;

/// <summary>
/// The driver's traction lever (game/js/treincabine.js): notches that stay where you leave them, four of power and three
/// of braking. One press is one notch; holding the key slides it on.
/// </summary>
public sealed class CabLever
{
    public const int Lowest = -3, Highest = 4;
    private const double RepeatFirst = 0.45, Repeat = 0.28;
    private double _hold;
    private int _way;

    public int Notch { get; private set; }

    public int Step(double delta, bool up, bool down)
    {
        var way = up ? 1 : down ? -1 : 0;
        if (way != _way)
        {
            (_way, _hold) = (way, RepeatFirst);
            Notch = Math.Clamp(Notch + way, Lowest, Highest);
        }
        else if (way != 0 && (_hold -= delta) <= 0)
        {
            _hold = Repeat;
            Notch = Math.Clamp(Notch + way, Lowest, Highest);
        }
        return Notch;
    }

    public void Reset() => (Notch, _way, _hold) = (0, 0, 0);
}
