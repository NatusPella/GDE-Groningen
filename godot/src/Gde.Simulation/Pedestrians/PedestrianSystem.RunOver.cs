using Gde.Core;
using Gde.Police;
using Gde.Vehicles;

namespace Gde.Pedestrians;

/// <summary>
/// A walker was run into. <paramref name="DirX"/>/<paramref name="DirY"/> is the way the body is thrown; whoever
/// looks decides from their own setting whether blood shows (constitution 6b: adults only, nothing lasting).
/// </summary>
public sealed record PedestrianRunOver(EntityId Target, WorldPos Where, double DirX, double DirY, double Speed, bool Dead, bool Light, PlayerId? By) : IEvent;

public sealed partial class PedestrianSystem
{
    // game/js/pedestrians.js and vehiclehit.js
    public const double HitMinSpeed = 4, FlingSpeed = 7, MaxLaunch = 20, DeadSeconds = 20;
    private const float FullHealth = 40;
    private const double BodyRadius = 0.35, BodyMass = 1.4, SlideFriction = 3.2, RehitSeconds = 0.6;

    private readonly float[] _health;
    private readonly bool[] _dead;
    private readonly long[] _hitAt;
    private readonly double[] _slideX, _slideY;

    /// <summary>Whether a straight line crosses no wall, so that a thrown body stays outside the buildings.</summary>
    public Func<double, double, double, double, bool>? Walls { get; set; }

    public bool IsDead(EntityId id) => Find(id) is >= 0 and var i && _dead[i];

    private void Slide(int i, double dt)
    {
        if (_slideX[i] == 0 && _slideY[i] == 0) return;
        double x = _x[i] + _slideX[i] * dt, y = _y[i] + _slideY[i] * dt;
        if (Walls?.Invoke(_x[i], _y[i], x, y) == false) (_slideX[i], _slideY[i]) = (0, 0);
        else (_x[i], _y[i]) = (x, y);
        var keep = Math.Exp(-SlideFriction * dt);
        _slideX[i] *= keep;
        _slideY[i] *= keep;
        if (Sq(_slideX[i]) + Sq(_slideY[i]) < 0.04) (_slideX[i], _slideY[i]) = (0, 0);
    }

    /// <summary>One vehicle against everybody on foot, after it moved (pedestrians.js checkVehicleImpact).</summary>
    public void RunOver(Vehicle v, SimContext context)
    {
        if (v.Wrecked || v.Spec.Family == VehicleFamily.Boat || v.Spec.Flies && !v.OnGround) return;
        double halfLength = v.Spec.Length / 2 + BodyRadius, halfWidth = v.Spec.Width / 2 + BodyRadius;
        double fx = Math.Cos(v.Heading), fy = Math.Sin(v.Heading);
        var reach = halfLength + halfWidth;
        for (var i = 0; i < _high; i++)
        {
            if (!_alive[i] || _dead[i]) continue;
            double dx = _x[i] - v.X, dy = _y[i] - v.Y;
            if (Math.Abs(dx) > reach || Math.Abs(dy) > reach) continue;
            double along = dx * fx + dy * fy, across = dy * fx - dx * fy;
            double inAlong = halfLength - Math.Abs(along), inAcross = halfWidth - Math.Abs(across);
            if (inAlong <= 0 || inAcross <= 0) continue;
            // out through the nearest side
            double out_, nx, ny;
            if (inAlong < inAcross) (out_, nx, ny) = (inAlong, along < 0 ? -fx : fx, along < 0 ? -fy : fy);
            else (out_, nx, ny) = (inAcross, across < 0 ? fy : -fy, across < 0 ? -fx : fx);
            double px = _x[i] + nx * out_, py = _y[i] + ny * out_;
            if (Walls?.Invoke(_x[i], _y[i], px, py) != false) (_x[i], _y[i]) = (px, py);
            var speed = Math.Abs(v.Speed);
            if (speed < HitMinSpeed || _mood[i] == Mood.Down && context.Tick - _hitAt[i] < Ticks(RehitSeconds)) continue;
            Knock(i, v, speed, nx, ny, context);
        }
    }

    private void Knock(int i, Vehicle v, double speed, double nx, double ny, SimContext context)
    {
        var light = v.Spec.Family is VehicleFamily.Bicycle or VehicleFamily.Scooter or VehicleFamily.Motorcycle;
        var mass = Math.Clamp(v.Spec.Length * v.Spec.Width, 0.3, 40);
        var share = Math.Clamp(mass / (mass + BodyMass), 0.3, 0.97);
        var sign = v.Speed < 0 ? -1 : 1;
        double vx = Math.Cos(v.Heading) * sign * speed * share + nx * speed * 0.35, vy = Math.Sin(v.Heading) * sign * speed * share + ny * speed * 0.35;
        var h = Math.Sqrt(vx * vx + vy * vy);
        if (h > MaxLaunch) (vx, vy, h) = (vx * MaxLaunch / h, vy * MaxLaunch / h, MaxLaunch);

        _health[i] -= (float)(light ? 8 + speed * 2 : speed < FlingSpeed ? 10 + speed * 2.5 : 999);
        var dead = _health[i] <= 0;
        var down = dead ? DeadSeconds : speed < FlingSpeed ? 1.2 + context.Random.NextDouble() * 0.8 : 2.4 + context.Random.NextDouble();
        var target = new EntityId(_id[i]);
        var driver = v.Driver;
        v.Speed *= light ? 0.6 : 0.94;

        React(i, Mood.Down, Pose.Down, v.X, v.Y, down, context);
        (_dead[i], _hitAt[i], _slideX[i], _slideY[i]) = (dead, context.Tick, vx, vy);
        var where = new WorldPos(_x[i], _y[i], v.Z);
        context.Publish(new PedestrianImpact(target, speed, new WorldPos(v.X, v.Y, v.Z)));
        context.Publish(new PedestrianRunOver(target, where, vx / Math.Max(h, 1e-6), vy / Math.Max(h, 1e-6), speed, dead, light, driver));
        // knocking somebody over on a bike or scooter is a scene, not a crime
        var offence = driver is not null && (dead || !light);
        Disturb(DisturbanceKind.Crash, where, offence ? 30 : 14, context);
        // one report (pedestrians.js checkVehicleImpact); the police decide whether it was seen or a witness calls
        if (offence) context.Publish(new PoliceOffence(driver!.Value, dead ? Offence.PedKill : Offence.PedHit, where));
    }
}

/// <summary>Runs the vehicles against the walkers each tick; also tells the walkers what to step aside for.</summary>
public sealed class RunOverSystem(PedestrianSystem walkers, VehicleSystem vehicles) : ISystem
{
    public string Key => "pedestrians.runover";

    public void Tick(SimContext context)
    {
        var list = vehicles.Vehicles;
        for (var i = 0; i < list.Count; i++)
            if (Math.Abs(list[i].Speed) > 0.3)
                walkers.RunOver(list[i], context);
    }
}

/// <summary>The moving or honking vehicles of players, for <see cref="PedestrianSystem"/> to step aside for.</summary>
public sealed class VehicleObstacles(Func<VehicleSystem> vehicles, Func<Gde.Traffic.TrafficSystem>? traffic = null) : IPedestrianObstacles
{
    // moving vehicles are left out: walkers step aside for those, or are run over
    public int CopySolids(Span<Gde.Moves.Solid> buffer)
    {
        var list = vehicles().Vehicles;
        var n = 0;
        for (var i = 0; i < list.Count && n < buffer.Length; i++)
        {
            var v = list[i];
            if (Math.Abs(v.Speed) > 0.3 || v.Spec.Family == VehicleFamily.Boat || v.Spec.Flies && !v.OnGround) continue;
            buffer[n++] = new(v.X, v.Y, v.Heading, v.Spec.Length / 2, v.Spec.Radius, double.MinValue, double.MaxValue);
        }
        if (traffic is null) return n;
        foreach (var car in traffic().Vehicles)
            if (car.Kind == Gde.Traffic.VehicleKind.Car && Math.Abs(car.Speed) <= 0.3 && n < buffer.Length)
                buffer[n++] = new(car.Position.X, car.Position.Y, car.Heading, 2.1, 0.9, double.MinValue, double.MaxValue);
        return n;
    }

    public int CopyTo(Span<Obstacle> buffer)
    {
        var list = vehicles().Vehicles;
        var n = 0;
        for (var i = 0; i < list.Count && n < buffer.Length; i++)
        {
            var v = list[i];
            if (Math.Abs(v.Speed) <= 0.3 && !v.Input.Horn || v.Spec.Family == VehicleFamily.Boat || v.Spec.Flies && !v.OnGround) continue;
            buffer[n++] = new Obstacle(v.X, v.Y, v.Heading, v.Speed, v.Spec.Length / 2, v.Spec.Width / 2, v.Input.Horn, false);
        }
        return n;
    }
}

public sealed partial class PedestrianSystem
{
    /// <summary>Everybody inside one piece of a train is put beside the track; a moving train kills (railway.js hitPedestrian).</summary>
    public void Strike(WorldPos at, double heading, double halfLength, double halfWidth, double speed, SimContext context)
    {
        double dx = Math.Cos(heading), dy = Math.Sin(heading);
        for (var i = 0; i < _high; i++)
        {
            if (!_alive[i] || _dead[i]) continue;
            double along = (_x[i] - at.X) * dx + (_y[i] - at.Y) * dy, across = (_y[i] - at.Y) * dx - (_x[i] - at.X) * dy;
            var inside = halfWidth + BodyRadius - Math.Abs(across);
            if (Math.Abs(along) > halfLength + BodyRadius || inside <= 0) continue;
            var side = across >= 0 ? 1 : -1;
            double nx = -dy * side, ny = dx * side;
            (_x[i], _y[i]) = (_x[i] + nx * inside, _y[i] + ny * inside);
            if (speed < 2) continue;
            var target = new EntityId(_id[i]);
            double vx = dx * speed * 0.6 + nx * 4, vy = dy * speed * 0.6 + ny * 4;
            var h = Math.Sqrt(vx * vx + vy * vy);
            if (h > MaxLaunch) (vx, vy, h) = (vx * MaxLaunch / h, vy * MaxLaunch / h, MaxLaunch);
            _health[i] = 0;
            React(i, Mood.Down, Pose.Down, at.X, at.Y, DeadSeconds, context);
            (_dead[i], _hitAt[i], _slideX[i], _slideY[i]) = (true, context.Tick, vx, vy);
            context.Publish(new PedestrianRunOver(target, new WorldPos(_x[i], _y[i], at.Height), vx / h, vy / h, speed, true, false, null));
        }
    }
}
