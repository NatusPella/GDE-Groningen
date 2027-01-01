using System.Text.RegularExpressions;

namespace Gde.Settings;

/// <summary>
/// Video cards that call themselves a card of their own but cannot draw the world at the level that goes with that
/// (#2068: a laptop chip of 2012 ran at 9 pictures a second): the older mobile chips and the low end of the old series.
/// </summary>
public static partial class WeakGpu
{
    [GeneratedRegex(@"\b(GT|GTS|GTX) ?[1-8]\d{2}M?\b|\bGeForce [1-8]\d{2}(M|MX)\b|\b9[1-4]0MX\b|\bGT \d{2,3}\b|\bMX ?[1-3]\d{2}\b|\bHD [4-8]\d{3}M\b", RegexOptions.IgnoreCase)]
    private static partial Regex Old();

    public static bool Is(string adapter) => Old().IsMatch(adapter);
}

/// <summary>
/// Says once, when the game stays slow for half a minute of play. What happens then depends on whose level it is: one
/// the game chose goes a step down, one the player chose stays and gets advice.
/// </summary>
public sealed class SlowWatch
{
    public const double Window = 30, TooSlow = 1.0 / 25;

    private double _time;
    private int _frames;

    public bool Update(double delta)
    {
        // a hitch of loading says nothing about the machine
        if (delta > 0.5) return false;
        _time += delta;
        _frames++;
        if (_time < Window) return false;
        var slow = _time / _frames > TooSlow;
        (_time, _frames) = (0, 0);
        return slow;
    }
}
