namespace Gde.Vehicles;

/// <summary>Holding the speed (game/js/snelheidhouden.js): per driver; gas above it takes it along, the brake lets go.</summary>
public sealed class SpeedHold
{
    public const double MinSpeed = 2.5;
    private const double Band = 0.6;

    public double Target { get; private set; }
    public bool On => Target > 0;

    /// <summary>The key. False when there is too little speed to hold.</summary>
    public bool Toggle(double speed)
    {
        if (On) { Target = 0; return true; }
        if (speed < MinSpeed) return false;
        Target = speed;
        return true;
    }

    public void Release() => Target = 0;

    /// <summary>The throttle to drive with: the own one while not holding.</summary>
    public double Throttle(double own, double brake, double speed)
    {
        if (!On) return own;
        if (brake > 0 || own < 0 || speed < MinSpeed * 0.5)
        {
            Release();
            return own;
        }
        if (own > 0 && speed >= Target)
        {
            Target = speed;
            return own;
        }
        return Math.Clamp((Target - speed) / Band, 0, 1);
    }
}
