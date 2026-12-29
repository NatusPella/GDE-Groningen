using Gde.Core;

namespace Gde.Vehicles;

public sealed partial class VehicleSystem
{
    /// <summary>A vehicle that is not part of the world, to predict one driven elsewhere.</summary>
    internal Vehicle Ghost(string specId, double x, double y, double heading, double speed, DriveBoost boost)
    {
        var v = new Vehicle(default, catalog[specId]) { X = x, Y = y, Heading = heading, Speed = speed };
        SetBoost(v, boost);
        v.Z = world.GroundHeight(x, y);
        return v;
    }

    /// <summary>One step of driving and bumping into walls, without damage or events. Not for aircraft.</summary>
    internal void Predict(Vehicle v, in DriveInput input, double dt)
    {
        v.Input = input;
        double fromX = v.X, fromY = v.Y, fromHeading = v.Heading;
        var power = PowerFactor?.Invoke(v) ?? 1;
        Physics.Drive(v, dt, world.Grip(v.X, v.Y) * (GripFactor?.Invoke(v) ?? 1), Top(v) * power, 1, power);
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
        }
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
        if (v.Spec.Family == VehicleFamily.Boat) StayAfloat(v, fromX, fromY, fromHeading);
        else
        {
            var (cx, cy) = world.Carry(v.X, v.Y, v.Z, dt);
            (v.X, v.Y) = (v.X + cx, v.Y + cy);
            v.Speed = Math.Clamp(v.Speed, -world.SpeedCap(v.X, v.Y, v.Z), world.SpeedCap(v.X, v.Y, v.Z));
            v.Z = world.HeightFor(v.X, v.Y, v.Z);
        }
        if (v.Spec.Family == VehicleFamily.Boat) v.Z = world.FloatHeight(v.X, v.Y) ?? v.Z;
        // the tricks on a bike, so that who rides it sees the jump at once
        if (v.Spec.Family == VehicleFamily.Bicycle && (input.Trick || !v.Bike.Idle))
        {
            v.Speed *= v.Bike.Step(input.Trick, input.Throttle, input.Brake, v.Speed, Physics.TopSpeed(v), dt);
            v.Pitch = v.Bike.Pitch;
            v.Z += v.Bike.Lift;
        }
    }
}
