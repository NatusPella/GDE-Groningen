namespace Gde.Game.Audio;

/// <summary>A damaged engine coughs under throttle, more often as it gets worse (enginesputter.js).</summary>
public sealed class EngineSputter
{
    public const double Below = 40, MinSpeed = 3;
    private const double GapFar = 6.5, GapNear = 2.4;
    private double _wait = GapFar;

    public static double Gap(double health) => GapFar + (GapNear - GapFar) * Math.Clamp(1 - health / Below, 0, 1);

    /// <summary>True when a cough is due now; <paramref name="random"/> 0..1 keeps the rhythm uneven.</summary>
    public bool Step(double delta, double health, double speed, double throttle, double random = 0.5)
    {
        if (!(health > 0 && health < Below && throttle > 0 && Math.Abs(speed) >= MinSpeed)) return false;
        _wait -= delta;
        if (_wait > 0) return false;
        _wait = Gap(health) * (0.75 + random * 0.5);
        return true;
    }
}
