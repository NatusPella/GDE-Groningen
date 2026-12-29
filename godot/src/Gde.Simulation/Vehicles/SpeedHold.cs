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
        (Target, _working) = (speed, false);
        return true;
    }

    public const double WorkStart = 0.5;
    private bool _working;

    /// <summary>
    /// Field work (game/js/werkcruise.js): the tractor keeps the pace of the job, not the one you happen to drive.
    /// False while it stands still.
    /// </summary>
    public bool ToggleWork(double speed, double target)
    {
        if (On) { Target = 0; return true; }
        if (speed < WorkStart) return false;
        (Target, _working) = (target, true);
        return true;
    }

    public void Release() => Target = 0;

    /// <summary>The throttle to drive with: the own one while not holding.</summary>
    public double Throttle(double own, double brake, double speed)
    {
        if (!On) return own;
        if (brake > 0 || own < 0 || speed < (_working ? WorkStart : MinSpeed * 0.5))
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
