using Gde.Core;

namespace Gde.Vehicles;

/// <summary>
/// A vehicle over the edge of the water, from game/js/vehicle.js: it flies on with its momentum, drops to the surface (where
/// it is wrecked), floats a moment and sinks. Who sits in it gets out with the exit key, or is let out once it is under.
/// </summary>
public sealed partial class VehicleSystem
{
    private const double Gravity = 9.8, FloatSeconds = 1.6, SinkSeconds = 3.6, SunkBelow = 2.8, LetOutBelow = 1.4;

    /// <summary>Water with nothing over it, for whatever drives: a bridge is dry.</summary>
    private bool Water(double x, double y) => world.SurfaceAt(x, y) is Surface.Water or Surface.OpenWater;

    /// <summary>Slow against the quay is a tap; faster than 9 m/s goes over the edge.</summary>
    private void StayDry(Vehicle v, double fromX, double fromY, SimContext context)
    {
        var nose = v.Speed >= 0 ? v.Spec.Length / 2 : -v.Spec.Length / 2;
        var slow = Math.Abs(v.Speed) <= 9;
        var probe = slow ? nose : 0;
        if (!Water(v.X + Math.Cos(v.Heading) * probe, v.Y + Math.Sin(v.Heading) * probe)) return;
        // a wreck does not stop at the quay: pushed over, it goes in
        if (slow && !v.Wrecked && !Water(fromX, fromY))
        {
            (v.X, v.Y) = (fromX, fromY);
            v.Speed *= -0.12;
            if (Math.Abs(v.Speed) < 0.3) v.Speed = 0;
            v.DriftX = v.DriftY = 0;
            return;
        }
        if (Water(v.X, v.Y)) Plunge(v);
    }

    private void Plunge(Vehicle v)
    {
        var (vx, vy) = Collision.Velocity(v);
        v.SinkDirection = v.Speed < 0 ? 1 : -1;
        (v.DriftX, v.DriftY, v.Speed, v.Spin, v.Steer, v.VerticalSpeed, v.SinkTime) = (vx, vy, 0, 0, 0, 0, 0);
        v.Disabled = v.Boosting = false;
        v.Sink = SinkPhase.Falling;
        v.Input = default;
        if (v.Towing is { } id && Find(id) is { } trailer) trailer.TowedBy = null;
        if (v.TowedBy is { } tow && Find(tow) is { } tractor) tractor.Towing = null;
        v.Towing = v.TowedBy = null;
    }

    private void Sinking(Vehicle v, SimContext context)
    {
        if (v.Sink == SinkPhase.Sunk) return;
        var dt = context.Delta;
        var level = world.WaterLevel(v.X, v.Y);
        var small = v.Spec.TwoWheeled;
        var floating = level - (small ? 0.35 : 0.55);
        v.SinkTime += dt;
        if (v.Sink == SinkPhase.Falling)
        {
            v.VerticalSpeed -= Gravity * dt;
            v.Z += v.VerticalSpeed * dt;
            v.X += v.DriftX * dt;
            v.Y += v.DriftY * dt;
            v.Pitch = Math.Clamp(v.Pitch + v.SinkDirection * dt * 1.8, -0.6, 0.6);
            if (v.Z <= floating) Splash(v, floating, small, context);
            return;
        }
        var drag = Math.Exp(-2.2 * dt);
        v.DriftX *= drag;
        v.DriftY *= drag;
        double x = v.X + v.DriftX * dt, y = v.Y + v.DriftY * dt;
        if (Water(x, y)) (v.X, v.Y) = (x, y);
        else v.DriftX = v.DriftY = 0;

        if (v.Sink == SinkPhase.Floating)
        {
            v.Z = floating - 0.15 * Math.Min(1, v.SinkTime / FloatSeconds);
            v.Pitch += (v.SinkDirection * 0.12 - v.Pitch) * Math.Min(1, dt * 3);
            if (v.SinkTime >= FloatSeconds) (v.Sink, v.SinkTime) = (SinkPhase.Going, 0);
            return;
        }
        var k = Math.Min(1, v.SinkTime / (small ? SinkSeconds / 2 : SinkSeconds));
        var from = floating - 0.15;
        v.Z = from + (level - SunkBelow - from) * k * k;
        v.Pitch += (v.SinkDirection * 0.45 - v.Pitch) * Math.Min(1, dt * 1.5);
        if (v.Z < level - LetOutBelow || k >= 1) LetOut(v, context);
        if (k < 1) return;
        v.Sink = SinkPhase.Sunk;
        v.DriftX = v.DriftY = v.VerticalSpeed = 0;
    }

    private void Splash(Vehicle v, double floating, bool small, SimContext context)
    {
        (v.Z, v.Sink, v.SinkTime, v.VerticalSpeed) = (floating, SinkPhase.Floating, 0, 0);
        v.DriftX *= 0.45;
        v.DriftY *= 0.45;
        Wreck(v, context);
        context.Publish(new VehicleSplashed(v.Id, v.Position));
        for (var seat = 0; seat < v.Occupants.Length; seat++)
            if (v.Occupants[seat] is { } rider) context.Publish(new PlayerPlunged(rider, v.Id, small));
        // nobody stays on a bike that goes under
        if (small) LetOut(v, context);
    }

    private void LetOut(Vehicle v, SimContext context)
    {
        for (var seat = 0; seat < v.Occupants.Length; seat++)
            if (v.Occupants[seat] is { } id && context.Find(id) is { } player) IntoTheWater(v, seat, player, context);
    }

    // beside the hull, on the driver's side first
    private void IntoTheWater(Vehicle v, int seat, Player player, SimContext context)
    {
        double side = v.Spec.Radius + 0.5, x = v.X, y = v.Y;
        var near = seat % 2 == 0 ? -1 : 1;
        for (var attempt = 0; attempt < 2; attempt++)
        {
            var lateral = attempt == 0 ? near * side : -near * side;
            double ex = v.X - Math.Sin(v.Heading) * lateral, ey = v.Y + Math.Cos(v.Heading) * lateral;
            if (!Water(ex, ey)) continue;
            (x, y) = (ex, ey);
            break;
        }
        v.Occupants[seat] = null;
        if (seat == 0) v.Input = default;
        player.Position = new WorldPos(x, y, world.WaterLevel(x, y));
        context.Publish(new VehicleExited(player.Id, v.Id));
    }
}
