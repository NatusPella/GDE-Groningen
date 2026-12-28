namespace Gde.Moves;

/// <summary>Jumping, crouching and the view of one player, from game/js/player.js. Local: others see the position and the pose.</summary>
public sealed class Stance
{
    public const double JumpSpeed = 3.45, Gravity = 9.8, CrouchSpeed = 1.4, StandEye = 1.62, CrouchEye = 1.05;
    /// <summary>game/js player.js WALK_SPEED (a light jog) and RUN_SPEED.</summary>
    public const double WalkSpeed = 3.0, RunSpeed = 6.8;

    private double _rising;

    /// <summary>Below 1 for a high and slow jump.</summary>
    public double GravityFactor { get; set; } = 1;

    /// <summary>Height above the ground of a jump.</summary>
    public double Height { get; private set; }
    public bool Airborne => Height > 0 || _rising > 0;
    public bool Crouching { get; private set; }

    public double Eye => (Crouching ? CrouchEye : StandEye) + Height;

    public bool Jump()
    {
        if (Airborne) return false;
        (_rising, Crouching) = (JumpSpeed, false);
        return true;
    }

    /// <summary>Returns the speed at which the feet hit the ground in this step, 0 when they did not.</summary>
    public double Step(double delta, bool crouch)
    {
        var impact = 0.0;
        if (Airborne)
        {
            _rising -= Gravity * GravityFactor * delta;
            Height += _rising * delta;
            if (Height <= 0)
            {
                impact = Math.Max(0, -_rising);
                (Height, _rising) = (0, 0);
            }
        }
        Crouching = crouch && !Airborne;
        return impact;
    }

    /// <summary>The ground fell away: the same spot is now this much higher above it.</summary>
    public void Drop(double metres) => Height += Math.Max(0, metres);

    /// <summary>Comes down this far without speeding up, so it lands softly.</summary>
    public void Sink(double metres) => (_rising, Height) = (0, Math.Max(0, Height - Math.Max(0, metres)));

    /// <summary>A small hop off a roof or ledge.</summary>
    public void Hop(double speed) => (_rising, Crouching) = (speed, false);

    /// <summary>Stands still at this height, on something that carries the player.</summary>
    public void Perch(double height) => (_rising, Height, Crouching) = (0, height, false);

    public void Reset() => (_rising, Height, Crouching) = (0, 0, false);
}
