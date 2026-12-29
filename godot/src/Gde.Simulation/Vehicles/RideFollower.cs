using Gde.Core;

namespace Gde.Vehicles;

/// <summary>
/// The vehicle a guest rides along in, carried on from the newest word of the host instead of shown in the past.
/// The camera and the model both go by this, so they never part.
/// </summary>
public sealed class RideFollower
{
    // no further ahead than this when the line falls silent: the vehicle waits there
    private const double LongestGuess = 0.35, Snap = 8, Catch = 8;

    private double _x, _y, _z, _heading, _speed;
    private double _hostX, _hostY, _hostZ, _hostHeading, _vx, _vy, _vz, _turn, _age;
    private long _id, _tick;

    public bool Active { get; private set; }
    public WorldPos Position => new(_x, _y, _z);
    public double Heading => _heading;
    public double Speed => _speed;

    public void Stop() => Active = false;

    /// <summary>A newer state from the host, stamped with its step.</summary>
    public void Correct(long id, long tick, WorldPos at, double heading, double speed)
    {
        if (Active && id == _id && tick == _tick) return;
        var fresh = !Active || id != _id || tick < _tick;
        var span = (tick - _tick) * Simulation.TickSeconds;
        if (fresh || span > 1) (_vx, _vy, _vz, _turn) = (Math.Cos(heading) * speed, Math.Sin(heading) * speed, 0, 0);
        else
        {
            (_vx, _vy, _vz) = ((at.X - _hostX) / span, (at.Y - _hostY) / span, (at.Height - _hostZ) / span);
            _turn = Math.IEEERemainder(heading - _hostHeading, Math.Tau) / span;
        }
        (_id, _tick, _age, _speed, Active) = (id, tick, 0, speed, true);
        (_hostX, _hostY, _hostZ, _hostHeading) = (at.X, at.Y, at.Height, heading);
        if (fresh || at.DistanceTo(Position) > Snap) (_x, _y, _z, _heading) = (at.X, at.Y, at.Height, heading);
    }

    /// <summary>One fixed step.</summary>
    public void Step(double dt)
    {
        if (!Active) return;
        var guessing = _age < LongestGuess;
        _age += dt;
        var ahead = Math.Min(_age, LongestGuess);
        if (guessing) (_x, _y, _z, _heading) = (_x + _vx * dt, _y + _vy * dt, _z + _vz * dt, _heading + _turn * dt);
        var k = Math.Min(1, Catch * dt);
        _x += (_hostX + _vx * ahead - _x) * k;
        _y += (_hostY + _vy * ahead - _y) * k;
        _z += (_hostZ + _vz * ahead - _z) * k;
        _heading += Math.IEEERemainder(_hostHeading + _turn * ahead - _heading, Math.Tau) * k;
    }
}
