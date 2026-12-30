namespace Gde.Game.Driving;

/// <summary>
/// The automatic look at the horizon (the setting "autohorizon"): where the surroundings are open, high up or at speed
/// the camera levels out a few degrees and hangs a little further back. Deliberately small and slow, so that nothing is
/// felt: at most half a degree per second, and nothing at all for a while after the player moved the camera or for as
/// long as they hold a tilt of their own.
/// </summary>
public sealed class HorizonEase
{
    /// <summary>At most this much flatter and this much further back.</summary>
    public const double MaxDrop = 4 * Math.PI / 180, MaxArm = 0.1;

    /// <summary>A tilt this far from the default is the player's own choice and is left alone.</summary>
    public const double OwnTilt = 0.12;

    private const double HoldSeconds = 8, Rate = 0.12, Tau = 3;
    private double _hold;

    /// <summary>0 is the normal view, 1 the whole of the horizon view.</summary>
    public double Share { get; private set; }

    public void Looked() => _hold = HoldSeconds;

    /// <param name="ownTilt">The player's tilt minus the default.</param>
    public double Step(double wanted, double ownTilt, double delta)
    {
        if (_hold > 0)
        {
            _hold -= delta;
            return Share;
        }
        if (Math.Abs(ownTilt) > OwnTilt) return Share;
        var step = (Math.Clamp(wanted, 0, 1) - Share) * (1 - Math.Exp(-delta / Tau));
        return Share += Math.Clamp(step, -Rate * delta, Rate * delta);
    }

    /// <summary>After a cut there is nothing to ease from.</summary>
    public void Snap(double wanted) => Share = Math.Clamp(wanted, 0, 1);
}
