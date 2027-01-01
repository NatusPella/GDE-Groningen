using Gde.Core;

namespace Gde.Vehicles;

public sealed partial class VehicleSystem
{
    /// <summary>A vehicle that is not part of the world, to predict one driven elsewhere.</summary>
    internal Vehicle Ghost(string specId, double x, double y, double heading, double speed, DriveBoost boost, double height)
    {
        var v = new Vehicle(default, catalog[specId]) { X = x, Y = y, Heading = heading, Speed = speed };
        SetBoost(v, boost);
        v.Z = world.GroundHeight(x, y, height);
        return v;
    }

    public static CraftFlightState FlightOf(Vehicle v) => new(v.Lever, v.Rotor, v.VerticalSpeed, v.Pitch, v.Roll,
        v.DriftX, v.DriftY, v.Spin, v.OnGround, v.ClimbOut, v.Disabled || v.Wrecked);

    internal static void SetFlight(Vehicle v, double height, in CraftFlightState f)
    {
        v.Z = height;
        (v.Lever, v.Rotor, v.VerticalSpeed, v.Pitch, v.Roll) = (f.Lever, f.Rotor, f.VerticalSpeed, f.Pitch, f.Roll);
        (v.DriftX, v.DriftY, v.Spin) = (f.DriftX, f.DriftY, f.Spin);
        (v.OnGround, v.ClimbOut, v.Disabled) = (f.OnGround, f.ClimbOut, f.Disabled);
    }

    /// <summary>
    /// One step of driving or flying and bumping into things, without damage or events. Returns the speed of the
    /// hardest bump of this step.
    /// </summary>
    internal double Predict(Vehicle v, in DriveInput input, double dt, ReadOnlySpan<PredictedBody> bodies = default)
    {
        v.Input = input;
        double fromX = v.X, fromY = v.Y, fromHeading = v.Heading;
        var bang = 0.0;
        switch (v.Spec.Family)
        {
            case VehicleFamily.Plane: Flight.Plane(v, dt, world, Wind?.Invoke(v.X, v.Y) ?? default); break;
            case VehicleFamily.Helicopter: Flight.Helicopter(v, dt, world, true, Wind?.Invoke(v.X, v.Y) ?? default); break;
            default:
                var power = PowerFactor?.Invoke(v) ?? 1;
                Physics.Drive(v, dt, world.Grip(v.X, v.Y) * (GripFactor?.Invoke(v) ?? 1), Top(v) * power, 1, power);
                break;
        }
        Span<Obstacle> found = stackalloc Obstacle[32];
        var n = world.ObstaclesFor(v.X, v.Y, v.Z, v.Spec.Length / 2 + 1, found);
        if (v.Spec.Family != VehicleFamily.Bicycle) n += world.Gates(v.X, v.Y, v.Spec.Length / 2 + 1, found[n..]);
        for (var i = 0; i < n; i++)
        {
            if (found[i].Top <= v.Z + 0.05) continue;
            if (!Collision.Against(v, found[i], fromX, fromY, out var nx, out var ny, out var depth, out _, out _)) continue;
            v.X += nx * depth;
            v.Y += ny * depth;
            var (vx, vy) = Collision.Velocity(v);
            var closing = -(vx * nx + vy * ny);
            if (closing > 0) Collision.SetVelocity(v, vx + nx * closing * 1.2, vy + ny * closing * 1.2);
            bang = Math.Max(bang, closing);
        }
        StayOutOfBank(v, fromX, fromY);
        bang = Math.Max(bang, PredictBodies(v, fromX, fromY, bodies));
        if (v.Spec.Family != VehicleFamily.Boat)
        {
            Span<int> arms = stackalloc int[16];
            var booms = world.Booms(v.X, v.Y, v.Spec.Length / 2 + 1, found[..16], arms);
            for (var i = 0; i < booms; i++)
            {
                if (found[i].Top <= v.Z + 0.05) continue;
                if (!Collision.Against(v, found[i], fromX, fromY, out var nx, out var ny, out var depth, out _, out _)) continue;
                var (vx, vy) = Collision.Velocity(v);
                var closing = -(vx * nx + vy * ny);
                // fast enough and the arm gives way, which the host decides
                if (closing > BoomSnapSpeed) continue;
                v.X += nx * depth;
                v.Y += ny * depth;
                if (closing > 0) Collision.SetVelocity(v, vx + nx * closing * 1.2, vy + ny * closing * 1.2);
            }
        }
        if (v.Spec.Family == VehicleFamily.Boat) StayAfloat(v, fromX, fromY, fromHeading, null);
        else if (!v.Spec.Flies)
        {
            var (cx, cy) = world.Carry(v.X, v.Y, v.Z, dt);
            (v.X, v.Y) = (v.X + cx, v.Y + cy);
            v.Speed = Math.Clamp(v.Speed, -world.SpeedCap(v.X, v.Y, v.Z), world.SpeedCap(v.X, v.Y, v.Z));
            v.Z = world.GroundHeight(v.X, v.Y, v.Z);
        }
        if (v.Spec.Family == VehicleFamily.Boat) v.Z = world.FloatHeight(v.X, v.Y) ?? v.Z;
        // the tricks on a bike, so that who rides it sees the jump at once
        if (v.Spec.Family == VehicleFamily.Bicycle && (input.Trick || !v.Bike.Idle))
        {
            v.Speed *= v.Bike.Step(input.Trick, input.Throttle, input.Brake, v.Speed, Physics.TopSpeed(v), dt);
            v.Pitch = v.Bike.Pitch;
            v.Z += v.Bike.Lift;
        }
        return bang;
    }

    /// <summary>A car of the traffic this far above somebody drives over them, on a viaduct.</summary>
    public const double TrafficOver = 2.5;
    // the round of a car of the traffic, as GameWorld hands it to the physics of the host
    private const double TrafficRadius = 1.3, TrafficTop = 2;
    private readonly Dictionary<string, Vehicle> _others = [];

    // only the own vehicle gives way: what the other one does is up to the host
    private double PredictBodies(Vehicle v, double fromX, double fromY, ReadOnlySpan<PredictedBody> bodies)
    {
        var bang = 0.0;
        foreach (ref readonly var body in bodies)
        {
            double nx, ny, depth, share = 1, ox = 0, oy = 0;
            if (body.Spec is not { } spec)
            {
                if (body.Z + TrafficTop <= v.Z + 0.05 || body.Z >= v.Z + TrafficOver
                    || !Collision.Against(v, Obstacle.Circle(body.X, body.Y, TrafficRadius), fromX, fromY, out nx, out ny, out depth, out _, out _)) continue;
            }
            else
            {
                if (Math.Abs(v.Z - body.Z) > 2.5) continue;
                if (!_others.TryGetValue(spec, out var other)) _others[spec] = other = new Vehicle(default, catalog[spec]);
                (other.X, other.Y, other.Heading) = (body.X, body.Y, body.Heading);
                if (!Collision.Between(v, other, out nx, out ny, out depth)) continue;
                share = other.Spec.Mass / (v.Spec.Mass + other.Spec.Mass);
                (ox, oy) = (Math.Cos(body.Heading) * body.Speed, Math.Sin(body.Heading) * body.Speed);
            }
            v.X += nx * depth * share;
            v.Y += ny * depth * share;
            var (vx, vy) = Collision.Velocity(v);
            var closing = -((vx - ox) * nx + (vy - oy) * ny);
            if (closing <= 0) continue;
            Collision.SetVelocity(v, vx + nx * closing * 1.2 * share, vy + ny * closing * 1.2 * share);
            bang = Math.Max(bang, closing);
        }
        return bang;
    }
}
