using Gde.Core;

namespace Gde.Vehicles;

/// <summary>The hidden state of an aircraft that a guest needs to fly it itself.</summary>
public readonly record struct CraftFlightState(double Lever, double Rotor, double VerticalSpeed, double Pitch, double Roll,
    double DriftX, double DriftY, double Spin, bool OnGround, bool ClimbOut, bool Disabled);

/// <summary>
/// Something the own vehicle can bump into, where this guest sees it: a car of the traffic (no spec) or another
/// vehicle of the world.
/// </summary>
public readonly record struct PredictedBody(double X, double Y, double Z, double Heading, double Speed, string? Spec);

/// <summary>
/// What a guest sees of the vehicle it drives or flies itself: its own input applied at once, pulled towards what
/// the host says. The host's word is a little old, so it is compared with where this vehicle was, not only where
/// it is. Bumps move it at once too; damage, money and the police stay with the host.
/// </summary>
public sealed class DrivePrediction(VehicleSystem vehicles)
{
    // ten seconds of steps: the input the host names must still be on the trail on a very slow line
    private const int History = 300;
    private const double Snap = 6, Pull = 0.15;
    // how much a difference in heading (rad) and in lever or rotor counts as metres, to find the right moment
    private const double TurnMetres = 3, DialMetres = 20;

    private record struct Moment(double X, double Y, double Z, double Heading, double Speed, CraftFlightState Flight, int Stamp = 0);

    private readonly Moment[] _trail = new Moment[History];
    private Vehicle? _car;
    private EntityId _id;
    private int _count, _next;
    private double _impact, _quiet;
    private int _stamp;
    private bool _aligned;
    // what a correction moved and the picture has not yet caught up with
    private double _slackX, _slackY, _slackZ, _slackTurn;
    private const double Ease = 5, FarSlack = 3;

    public bool Active => _car is not null;
    public WorldPos Position => _car!.Position;
    public double Heading => _car!.Heading;
    /// <summary>Where it is drawn: a correction of the host is eased in here instead of shaking the picture.</summary>
    public WorldPos Drawn => new(_car!.X + _slackX, _car.Y + _slackY, _car.Z + _slackZ);
    public double DrawnHeading => _car!.Heading + _slackTurn;
    public double Speed => _car!.Speed;
    /// <summary>How far a bike is up on one wheel.</summary>
    public double Tilt => _car!.Bike.Pitch;
    public string Spec => _car!.Spec.Id;

    /// <summary>The flat tyre the host says the own vehicle has: it drives like that here too.</summary>
    public void SetFlat(FlatWheel wheel)
    {
        if (_car is not null) _car.FlatWheel = wheel;
    }

    public void Stop()
    {
        _car = null;
        _impact = 0;
    }

    /// <summary>One fixed step with what the driver is doing now.</summary>
    public void Step(in DriveInput input, double dt, ReadOnlySpan<PredictedBody> bodies = default)
    {
        if (_car is null) return;
        var closing = vehicles.Predict(_car, input, dt, bodies);
        _quiet -= dt;
        // the same threshold and pause as the host has between two bangs
        if (closing >= 3 && _quiet <= 0) (_impact, _quiet) = (Math.Min(1, closing / 14), 0.35);
        _stamp = input.Stamp;
        var left = Math.Exp(-Ease * dt);
        (_slackX, _slackY, _slackZ, _slackTurn) = (_slackX * left, _slackY * left, _slackZ * left, _slackTurn * left);
        _trail[_next] = Now();
        _next = (_next + 1) % History;
        _count = Math.Min(_count + 1, History);
    }

    /// <summary>The strength of a bang that was felt since the last call, 0 when there was none.</summary>
    public double TakeImpact()
    {
        var impact = _impact;
        _impact = 0;
        return impact;
    }

    /// <summary>A newer state of a road vehicle from the host.</summary>
    public void Correct(EntityId id, string spec, double x, double y, double heading, double speed) =>
        Correct(id, spec, new WorldPos(x, y), heading, speed, null);

    /// <summary>A newer state from the host. Starts predicting at the first one of a vehicle.</summary>
    /// <param name="stamp">The input of this guest the host had driven up to, 0 when it does not say.</param>
    public void Correct(EntityId id, string spec, WorldPos at, double heading, double speed, CraftFlightState? flight, int stamp = 0)
    {
        if (_car is null || id != _id)
        {
            Restart(id, spec, at, heading, speed, flight);
            return;
        }
        var host = new Moment(at.X, at.Y, flight is null ? 0 : at.Height, heading, speed, flight ?? default);
        Moment near;
        double best, pull = Pull;
        if (stamp != 0)
        {
            // the host names the input it got to: compare with where this vehicle was after that very one
            if (!At(stamp, out near)) return;
            best = Distance(host, near, flight is not null);
            // the first time it is all of the difference: the prediction started from an old picture
            if (!_aligned) (pull, _aligned) = (1, true);
        }
        else near = Nearest(host, flight is not null, out best);
        var far = Math.Max(Snap, Math.Abs(speed) * 0.3);
        if (pull < 1 && Square(host.X - near.X) + Square(host.Y - near.Y) > far * far)
        {
            Restart(id, spec, at, heading, speed, flight);
            return;
        }
        double dx = (host.X - near.X) * pull, dy = (host.Y - near.Y) * pull, dz = flight is null ? 0 : (host.Z - near.Z) * pull;
        var turn = Math.IEEERemainder(heading - near.Heading, Math.Tau) * pull;
        var ds = (stamp != 0 || flight is not null || best > 0.25) ? (speed - near.Speed) * pull : 0;
        var d = flight is { } f ? Difference(f, near.Flight, pull) : default;
        (_slackX, _slackY, _slackZ, _slackTurn) = (_slackX - dx, _slackY - dy, _slackZ - dz, _slackTurn - turn);
        if (Square(_slackX) + Square(_slackY) + Square(_slackZ) > FarSlack * FarSlack) (_slackX, _slackY, _slackZ, _slackTurn) = (0, 0, 0, 0);
        _car.X += dx;
        _car.Y += dy;
        _car.Z += dz;
        _car.Heading += turn;
        _car.Speed += ds;
        if (flight is { } told)
        {
            _car.Lever += d.Lever;
            _car.Rotor += d.Rotor;
            _car.VerticalSpeed += d.VerticalSpeed;
            _car.Pitch += d.Pitch;
            _car.Roll += d.Roll;
            _car.DriftX += d.DriftX;
            _car.DriftY += d.DriftY;
            _car.Spin += d.Spin;
            // taking off and landing are the host's word once it has had time to hear of it
            if (told.OnGround == near.Flight.OnGround) { }
            else if (Math.Abs(told.VerticalSpeed) + Math.Abs(host.Z - near.Z) > 1) _car.OnGround = told.OnGround;
            _car.Disabled = told.Disabled;
        }
        for (var i = 0; i < _count; i++)
        {
            ref var m = ref _trail[i];
            m.X += dx;
            m.Y += dy;
            m.Z += dz;
            m.Heading += turn;
            m.Speed += ds;
            if (flight is null) continue;
            var t = m.Flight;
            m.Flight = t with
            {
                Lever = t.Lever + d.Lever, Rotor = t.Rotor + d.Rotor, VerticalSpeed = t.VerticalSpeed + d.VerticalSpeed,
                Pitch = t.Pitch + d.Pitch, Roll = t.Roll + d.Roll, DriftX = t.DriftX + d.DriftX, DriftY = t.DriftY + d.DriftY, Spin = t.Spin + d.Spin,
            };
        }
    }

    private static CraftFlightState Difference(in CraftFlightState host, in CraftFlightState then, double pull) => new(
        (host.Lever - then.Lever) * pull, (host.Rotor - then.Rotor) * pull, (host.VerticalSpeed - then.VerticalSpeed) * pull,
        (host.Pitch - then.Pitch) * pull, (host.Roll - then.Roll) * pull, (host.DriftX - then.DriftX) * pull,
        (host.DriftY - then.DriftY) * pull, (host.Spin - then.Spin) * pull, false, false, false);

    private bool At(int stamp, out Moment moment)
    {
        for (var i = 0; i < _count; i++)
        {
            if (_trail[i].Stamp != stamp) continue;
            moment = _trail[i];
            return true;
        }
        moment = default;
        return false;
    }

    // the moment on the own trail closest to what the host says, also between two steps
    private Moment Nearest(in Moment host, bool flies, out double best)
    {
        var near = Now();
        best = Distance(host, near, flies);
        for (var i = 0; i < _count; i++)
        {
            var b = _trail[(_next - _count + i + History) % History];
            var d = Distance(host, b, flies);
            if (d < best) (best, near) = (d, b);
            if (i == 0) continue;
            var a = _trail[(_next - _count + i - 1 + History) % History];
            double ex = b.X - a.X, ey = b.Y - a.Y, ez = b.Z - a.Z, l2 = ex * ex + ey * ey + ez * ez;
            if (l2 < 1e-9) continue;
            var k = Math.Clamp(((host.X - a.X) * ex + (host.Y - a.Y) * ey + (host.Z - a.Z) * ez) / l2, 0, 1);
            var mid = Between(a, b, k);
            d = Distance(host, mid, flies);
            if (d < best) (best, near) = (d, mid);
        }
        return near;
    }

    private static Moment Between(in Moment a, in Moment b, double k)
    {
        double L(double x, double y) => x + (y - x) * k;
        var (f, g) = (a.Flight, b.Flight);
        return new Moment(L(a.X, b.X), L(a.Y, b.Y), L(a.Z, b.Z), a.Heading + Math.IEEERemainder(b.Heading - a.Heading, Math.Tau) * k,
            L(a.Speed, b.Speed), new CraftFlightState(L(f.Lever, g.Lever), L(f.Rotor, g.Rotor), L(f.VerticalSpeed, g.VerticalSpeed),
                L(f.Pitch, g.Pitch), L(f.Roll, g.Roll), L(f.DriftX, g.DriftX), L(f.DriftY, g.DriftY), L(f.Spin, g.Spin),
                k < 0.5 ? f.OnGround : g.OnGround, g.ClimbOut, g.Disabled));
    }

    private static double Distance(in Moment host, in Moment then, bool flies)
    {
        var d = Square(host.X - then.X) + Square(host.Y - then.Y);
        if (!flies) return d;
        // a helicopter that spools up or hovers stands on one spot: its dials tell the moments apart
        return d + Square(host.Z - then.Z) + Square(Math.IEEERemainder(host.Heading - then.Heading, Math.Tau) * TurnMetres)
            + Square((host.Flight.Lever - then.Flight.Lever) * DialMetres) + Square((host.Flight.Rotor - then.Flight.Rotor) * DialMetres);
    }

    private Moment Now()
    {
        var v = _car!;
        return new Moment(v.X, v.Y, v.Spec.Flies ? v.Z : 0, v.Heading, v.Speed, v.Spec.Flies ? VehicleSystem.FlightOf(v) : default, _stamp);
    }

    private void Restart(EntityId id, string spec, WorldPos at, double heading, double speed, CraftFlightState? flight)
    {
        _car = // the guest has the upgrades from the shared save of the host
        vehicles.Ghost(spec, at.X, at.Y, heading, speed, vehicles.Find(id)?.Boost ?? DriveBoost.None, at.Height);
        if (flight is { } f) VehicleSystem.SetFlight(_car, at.Height, f);
        _id = id;
        (_count, _next, _impact, _stamp, _aligned) = (0, 0, 0, 0, false);
        (_slackX, _slackY, _slackZ, _slackTurn) = (0, 0, 0, 0);
    }

    private static double Square(double v) => v * v;
}
