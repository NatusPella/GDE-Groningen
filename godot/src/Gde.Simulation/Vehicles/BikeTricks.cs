namespace Gde.Vehicles;

/// <summary>
/// Tricks on an ordinary bicycle in the open world (game/js/bewegingrules.js): with the trick key held a wheelie,
/// a stoppie while braking, and a bunny hop on a short tap of the brake. Per vehicle and so per rider.
/// </summary>
public struct BikeTricks
{
    public const double MinSpeed = 2.5, TopShare = 0.75, WheeliePitch = 0.5, WheelieMax = 2.6, Rise = 3.2, Fall = 4.5, Drag = 0.35;
    public const double HopTap = 0.22, HopSpeed = 3.1, HopCooldown = 0.6, StoppieSpeed = 3.5, StoppiePitch = -0.32, StoppieMax = 2.2;
    private const double Gravity = 9.81;

    /// <summary>Nose up is positive.</summary>
    public double Pitch;
    /// <summary>Height above the road during a hop.</summary>
    public double Lift;
    private double _rising, _held, _nosed, _brake, _cooldown;
    private bool _lost;

    public readonly bool Airborne => Lift > 0 || _rising > 0;
    public readonly bool Idle => Pitch == 0 && !Airborne && _brake == 0 && _cooldown == 0 && !_lost;

    /// <returns>The factor the speed is slowed by in this step.</returns>
    public double Step(bool trick, double throttle, double brake, double speed, double top, double dt)
    {
        speed = Math.Abs(speed);
        var ok = trick && throttle > 0 && speed >= MinSpeed && speed <= top * TopShare;
        if (!trick) _lost = false;
        _cooldown = Math.Max(0, _cooldown - dt);
        if (trick && brake > 0.5) _brake += dt;
        else
        {
            if (trick && _brake > 0 && _brake < HopTap && speed >= MinSpeed && _cooldown <= 0 && !Airborne)
                (_rising, _cooldown) = (HopSpeed, HopCooldown);
            _brake = 0;
        }
        var want = 0.0;
        if (trick && brake > 0.5 && speed >= StoppieSpeed && !_lost && !ok)
        {
            if ((_nosed += dt) > StoppieMax) (_lost, _nosed) = (true, 0);
            else want = StoppiePitch;
        }
        else _nosed = 0;
        if (ok && !_lost)
        {
            if ((_held += dt) > WheelieMax) (_lost, _held) = (true, 0);
            else want = WheeliePitch;
        }
        else if (!ok) _held = 0;
        Pitch += (want - Pitch) * Math.Min(1, dt * (want > Pitch ? Rise : Fall));
        if (Math.Abs(Pitch) < 0.01 && want == 0) Pitch = 0;
        if (Airborne)
        {
            Lift += _rising * dt;
            _rising -= Gravity * dt;
            if (Lift <= 0) (Lift, _rising) = (0, 0);
        }
        return Pitch > 0.15 ? Math.Pow(1 - Drag * 0.1, dt * 10) : 1;
    }
}
