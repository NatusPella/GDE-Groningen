namespace Gde.Moves;

/// <summary>Jumping, crouching and the view of one player, from game/js/player.js. Local: others see the position and the pose.</summary>
public sealed class Stance
{
    public const double JumpSpeed = 3.45, Gravity = 9.8, CrouchSpeed = 1.4, StandEye = 1.62, CrouchEye = 1.05;

    private double _rising;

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

    public void Step(double delta, bool crouch)
    {
        if (Airborne)
        {
            _rising -= Gravity * delta;
            Height += _rising * delta;
            if (Height <= 0) (Height, _rising) = (0, 0);
        }
        Crouching = crouch && !Airborne;
    }

    public void Reset() => (_rising, Height, Crouching) = (0, 0, false);
}
