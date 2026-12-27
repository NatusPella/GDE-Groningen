namespace Gde.Game.Activities;

/// <summary>Hold a key a moment to start the own race over (game/js/herkansing.js); holding it prevents accidents.</summary>
public sealed class RestartHold
{
    public const double Seconds = 0.8, Pause = 2;
    private double _held, _wait;

    public double Share => _held / Seconds;

    /// <summary>True once, when it was held long enough.</summary>
    public bool Step(double delta, bool down)
    {
        delta = Math.Clamp(delta, 0, 0.25);
        _wait = Math.Max(0, _wait - delta);
        if (!down || _wait > 0) return (_held = 0) != 0;
        if ((_held += delta) < Seconds) return false;
        (_held, _wait) = (0, Pause);
        return true;
    }

    public static string Dots(double share)
    {
        var full = Math.Clamp((int)(share * 5) + 1, 0, 5);
        return new string('●', full) + new string('○', 5 - full);
    }
}
