namespace Gde.Ui;

/// <summary>
/// Badly hurt, under a quarter of the health (game/js/lowhealth.js): how far the picture drains, and when the heart and the
/// heavy breath are heard. Pure; every player hears and sees only their own.
/// </summary>
public sealed class LowHealthPulse
{
    public const double Threshold = 25;
    private double _beat, _breath;

    /// <summary>0 at the threshold and above, 1 at (almost) dead; follows the health smoothly.</summary>
    public double Level { get; private set; }

    /// <summary>1 on a heartbeat, then fading; the red edge throbs along.</summary>
    public double Throb { get; private set; }

    public static double Target(double health) =>
        health <= 0 ? 1 : health >= Threshold ? 0 : Math.Min(1, 1 - health / Threshold);

    /// <summary>One frame. Returns which of the two sounds starts now.</summary>
    public (bool Heart, bool Breath) Step(double health, double delta)
    {
        var target = Target(health);
        Level += (target - Level) * Math.Min(1, delta * (target > Level ? 3 : 2.5));
        Throb = Math.Max(0, Throb - delta * 3);
        if (target <= 0)
        {
            if (Level < 0.01) Level = 0;
            _beat = 0;
            return default;
        }
        var heart = (_beat -= delta) <= 0;
        var breath = (_breath -= delta) <= 0;
        if (heart) (_beat, Throb) = (1 - 0.45 * Level, 1);
        if (breath) _breath = 2.6 - 0.8 * Level;
        return (heart, breath);
    }
}
