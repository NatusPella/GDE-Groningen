using Gde.Core;

namespace Gde.Vehicles;

/// <summary>
/// What a guest sees of the car it drives itself: its own input applied at once, pulled towards what the host
/// says. The host's word is a little old, so it is compared with where this car was, not only where it is.
/// </summary>
public sealed class DrivePrediction(VehicleSystem vehicles)
{
    private const int History = 30;
    private const double Snap = 6, Pull = 0.15;

    private readonly (double X, double Y, double Heading)[] _trail = new (double, double, double)[History];
    private Vehicle? _car;
    private EntityId _id;
    private int _count, _next;

    public bool Active => _car is not null;
    public WorldPos Position => _car!.Position;
    public double Heading => _car!.Heading;
    public double Speed => _car!.Speed;
    /// <summary>How far a bike is up on one wheel.</summary>
    public double Tilt => _car!.Bike.Pitch;

    /// <summary>Aircraft and passengers are not predicted: show the host's own picture.</summary>
    public bool Covers(string spec) => !vehicles.Catalog[spec].Flies;

    public void Stop() => _car = null;

    /// <summary>One fixed step with what the driver is doing now.</summary>
    public void Step(in DriveInput input, double dt)
    {
        if (_car is null) return;
        vehicles.Predict(_car, input, dt);
        _trail[_next] = (_car.X, _car.Y, _car.Heading);
        _next = (_next + 1) % History;
        _count = Math.Min(_count + 1, History);
    }

    /// <summary>A newer state from the host. Starts predicting at the first one of a vehicle.</summary>
    public void Correct(EntityId id, string spec, double x, double y, double heading, double speed)
    {
        if (_car is null || id != _id)
        {
            Restart(id, spec, x, y, heading, speed);
            return;
        }
        var near = (_car.X, _car.Y, _car.Heading);
        var best = Square(x - _car.X) + Square(y - _car.Y);
        for (var i = 0; i < _count; i++)
        {
            var p = _trail[i];
            var d = Square(x - p.X) + Square(y - p.Y);
            if (d < best) (best, near) = (d, p);
        }
        if (best > Square(Snap))
        {
            Restart(id, spec, x, y, heading, speed);
            return;
        }
        double dx = (x - near.X) * Pull, dy = (y - near.Y) * Pull;
        var turn = Math.IEEERemainder(heading - near.Heading, Math.Tau) * Pull;
        _car.X += dx;
        _car.Y += dy;
        _car.Heading += turn;
        for (var i = 0; i < _count; i++) _trail[i] = (_trail[i].X + dx, _trail[i].Y + dy, _trail[i].Heading + turn);
        if (best > 0.25) _car.Speed += (speed - _car.Speed) * Pull;
    }

    private void Restart(EntityId id, string spec, double x, double y, double heading, double speed)
    {
        _car = // the guest has the upgrades from the shared save of the host
        vehicles.Ghost(spec, x, y, heading, speed, vehicles.Find(id)?.Boost ?? DriveBoost.None);
        _id = id;
        (_count, _next) = (0, 0);
    }

    private static double Square(double v) => v * v;
}
