using Gde.Core;

namespace Gde.Vehicles;

public sealed partial class VehicleSystem
{
    public void Tick(SimContext context)
    {
        var dt = context.Delta;
        TickSpikes(context);
        _sailTime = context.Tick * context.Delta;
        for (var i = 0; i < _vehicles.Count; i++)
        {
            var v = _vehicles[i];
            v.HitCooldown = Math.Max(0, v.HitCooldown - dt);
            if (v.TowedBy is not null) continue;
            if (v.Sink != SinkPhase.None)
            {
                Sinking(v, context);
                continue;
            }
            // also a moored one: the tide lifts the sea
            if (v.Spec.Family == VehicleFamily.Boat) v.Z = world.FloatHeight(v.X, v.Y) ?? v.Z;
            if (v.Disabled) Burn(v, context);
            var manned = v.Driver is { } driver && context.Find(driver) is { Connected: true };
            if (!manned) v.Input = new DriveInput { Assist = v.Input.Assist, GearDown = true };
            Burn(v, manned, dt);
            if (manned && v.Spec.Family is not (VehicleFamily.Plane or VehicleFamily.Helicopter or VehicleFamily.Boat)
                && DriverAssist?.Invoke(v.Driver!.Value) is { } assist && v.Input.Assist != assist)
                v.Input = v.Input with { Assist = assist };
            if (manned && StartHeld?.Invoke(v.Driver!.Value) == true) v.Input = new DriveInput { Assist = v.Input.Assist, Brake = 1 };
            if (manned && v.Spec.Id == "laadmachine")
            {
                // game/js/laadarm.js: calm, like hydraulics
                v.ArmLift = Math.Clamp(v.ArmLift + v.Input.Pitch * 0.45 * dt, 0, 0.75);
                v.BucketTilt = Math.Clamp(v.BucketTilt + v.Input.Yaw * dt, -0.9, 0.45);
            }
            Alarm(v, manned, dt);
            if (manned)
            {
                CleanDriving(v, v.Driver!.Value, context);
                if (context.Tick % 30 == 0) Sermon(v, v.Driver!.Value, context);
            }
            if (v.Spec.Heavy) FetchAirliner(v, context);
            if (!manned && AtRest(v)) continue;
            double speed = v.Speed, heading = v.Heading;
            Move(v, manned, context);
            if (v.Towing is { } id && Find(id) is { } trailer)
            {
                Swing(v, trailer, speed, heading, dt);
                Follow(v, trailer, dt);
                double x = trailer.X, y = trailer.Y;
                Obstacles(trailer, x, y, context);
                var shoved = Math.Sqrt((trailer.X - x) * (trailer.X - x) + (trailer.Y - y) * (trailer.Y - y));
                if (shoved > 1e-4) Knock(trailer, (trailer.X - x) / shoved, (trailer.Y - y) / shoved, Math.Abs(v.Speed));
                v.X += trailer.X - x;
                v.Y += trailer.Y - y;
            }
        }
        for (var i = 0; i < _vehicles.Count; i++)
        {
            var v = _vehicles[i];
            for (var seat = 0; seat < v.Occupants.Length; seat++)
            {
                if (v.Occupants[seat] is not { } id || context.Find(id) is not { Connected: true } player) continue;
                player.Position = v.SeatPosition(seat);
                player.Heading = v.Heading;
            }
        }
        if (context.Tick % 60 == 0) ClearWrecks(context);
    }

    private static bool AtRest(Vehicle v) => v.Speed == 0 && v.DriftX == 0 && v.DriftY == 0 && v.Spin == 0 && v.Hop == 0 && v.HopSpeed == 0 && (!v.Spec.Flies || v.OnGround);

    private void Move(Vehicle v, bool manned, SimContext context)
    {
        if (v.Input.Stamp != 0) v.StampSteps++;
        var dt = context.Delta;
        var spec = v.Spec;
        var load = v.Towing is { } id && Find(id) is { } trailer ? 1 / (1 + 0.25 * trailer.Spec.TrailerMass) : 1;
        // small steps so a fast vehicle does not pass through a thin wall
        var fastest = Math.Abs(v.Speed) + Math.Abs(v.DriftX) + Math.Abs(v.DriftY) + Math.Abs(v.VerticalSpeed) + spec.Accel * dt;
        var steps = Math.Clamp((int)Math.Ceiling(fastest * dt / Math.Clamp(spec.Radius, 0.2, 0.6)), 1, 12);
        var h = dt / steps;
        for (var i = 0; i < steps; i++)
        {
            double fromX = v.X, fromY = v.Y, fromHeading = v.Heading;
            switch (spec.Family)
            {
                case VehicleFamily.Plane:
                    double sinking = -v.VerticalSpeed, roll = v.Roll, pitch = v.Pitch;
                    var outcome = Flight.Plane(v, h, world, Wind?.Invoke(v.X, v.Y) ?? default);
                    if (outcome is Flight.Outcome.SoftLanding or Flight.Outcome.HardLanding)
                        context.Publish(new AircraftLanded(v.Id, outcome == Flight.Outcome.HardLanding, sinking, v.Speed, v.X, v.Y));
                    else if (outcome == Flight.Outcome.Crash && spec.Heavy)
                    {
                        TowHome(v, Water(v.X, v.Y), context);
                        return;
                    }
                    else if (outcome == Flight.Outcome.Crash)
                    {
                        context.Publish(new AircraftCrashed(v.Id, sinking, roll, pitch));
                        Damage(v, 1000, context);
                    }
                    break;
                case VehicleFamily.Helicopter:
                    var sink = Flight.Helicopter(v, h, world, manned, Wind?.Invoke(v.X, v.Y) ?? default);
                    if (sink > 0) Damage(v, Flight.LandingDamage(sink), context);
                    break;
                default:
                    var (top, pull) = Geared(v, h);
                    var power = PowerFactor?.Invoke(v) ?? 1;
                    if (manned && spec.Id == Sailboat && Breeze is { } breeze) Sail(v, h, world.Grip(v.X, v.Y), load, breeze());
                    else Physics.Drive(v, h, world.Grip(v.X, v.Y) * (GripFactor?.Invoke(v) ?? 1), top * power, load, pull * power);
                    break;
            }
            Obstacles(v, fromX, fromY, context);
            StayOutOfBank(v, fromX, fromY);
            Booms(v, fromX, fromY, context);
            Others(v, context);
            if (spec.Family != VehicleFamily.Boat && !spec.Flies) KerbTyre(v, fromX, fromY, fromHeading, context);
            if (spec.Family == VehicleFamily.Boat) StayAfloat(v, fromX, fromY, fromHeading, context);
            else if (spec.Heavy && v.OnGround && Water(v.X, v.Y) && !OnStand(v))
            {
                TowHome(v, true, context);
                return;
            }
            else if (!spec.Heavy && (!spec.Flies || v.OnGround))
            {
                Ditch(v, h);
                StayDry(v, fromX, fromY, context);
            }
            if (v.Sink != SinkPhase.None) return;
        }
        if (!spec.Flies && spec.Family != VehicleFamily.Boat)
        {
            var (cx, cy) = world.Carry(v.X, v.Y, v.Z, dt);
            v.X += cx;
            v.Y += cy;
            v.Speed = Math.Clamp(v.Speed, -world.SpeedCap(v.X, v.Y, v.Z), world.SpeedCap(v.X, v.Y, v.Z));
            v.Z = world.GroundHeight(v.X, v.Y, v.Z);
        }
        if (!spec.Flies && spec.Family != VehicleFamily.Boat) Bounced(v, dt);
        if (spec.Family == VehicleFamily.Bicycle && (v.Input.Trick || !v.Bike.Idle))
        {
            v.Speed *= v.Bike.Step(manned && v.Input.Trick && !v.Fallen, v.Input.Throttle, v.Input.Brake, v.Speed, Physics.TopSpeed(v), dt);
            v.Pitch = v.Bike.Pitch;
            v.Z += v.Bike.Lift;
        }
        Burnfuel(v, manned, context);
    }

    /// <summary>Throws a road vehicle up; it falls back and bounces a little less each time.</summary>
    public void Bounce(Vehicle v, double speed)
    {
        if (v.Spec.Flies || v.Spec.Family == VehicleFamily.Boat || v.Sink != SinkPhase.None) return;
        v.HopSpeed = Math.Max(v.HopSpeed, Math.Min(9, speed));
    }

    private static void Bounced(Vehicle v, double dt)
    {
        if (v.Hop == 0 && v.HopSpeed == 0) return;
        v.HopSpeed -= 9.81 * dt;
        v.Hop += v.HopSpeed * dt;
        if (v.Hop <= 0) (v.Hop, v.HopSpeed) = (0, v.HopSpeed < -2 ? -v.HopSpeed * 0.5 : 0);
        v.Z += v.Hop;
    }

    // nitro and a manual box change what the engine gives; in a gear that is too low the speed eases down on the engine
    private (double Top, double Pull) Geared(Vehicle v, double dt)
    {
        var top = Top(v) * (v.Boosting ? NitroTop : 1);
        var pull = v.Boosting ? NitroPull : 1;
        if (!v.Manual || Gearbox.Tops(v.Spec) is not { } tops) return (top, pull);
        var full = Physics.TopSpeed(v);
        var throttle = v.Input.Throttle;
        if (v.Speed < -0.2 || (throttle < 0 && v.Speed < 0.3)) return (top, pull);
        var gearTop = v.Gear < 1 ? 0 : tops[Math.Min(v.Gear, tops.Length) - 1] * full / 0.93;
        var torque = v.Gear < 1 ? 0 : Gearbox.Torque(Gearbox.Revs(tops, v.Gear, v.Speed, full));
        var limit = Math.Max(Math.Min(top, gearTop), Math.Abs(v.Speed) - 2.4 * dt);
        return (limit, throttle > 0 ? pull * torque : pull);
    }

    /// <summary>Per vehicle, 1 is ordinary (the streken).</summary>
    public Func<Vehicle, double>? GripFactor { get; set; }
    public Func<Vehicle, double>? PowerFactor { get; set; }
    /// <summary>The wind at a spot in m/s (x east, y south): it pushes a flying craft sideways. Null is a still day.</summary>
    public Func<double, double, (double X, double Y)>? Wind { get; set; }

    private double Top(Vehicle v)
    {
        var top = Physics.TopSpeed(v);
        var surface = world.SurfaceAt(v.X, v.Y);
        // a fast boat only opens up where the water is wide
        if (v.Spec.Family == VehicleFamily.Boat) return surface == Surface.OpenWater ? top : Math.Min(top, 14);
        if (surface != Surface.Grass) return top;
        var meadow = Math.Min(top, Math.Max(20, top * (0.75 + 0.25 * v.Spec.Offroad)));
        // ease down instead of clamping in one step
        return Math.Max(meadow, Math.Min(top, Math.Abs(v.Speed) - 2.5 * Simulation.TickSeconds));
    }

    public const double FuelLowShare = 0.15;

    private void Burnfuel(Vehicle v, bool manned, SimContext context)
    {
        var spec = v.Spec;
        if (spec.TankLitres <= 0 || v.Fuel <= 0 || !manned) return;
        var metres = Math.Abs(v.Speed) * context.Delta;
        var hourly = Math.Abs(v.Speed) > 0.3 ? spec.LitresPerHourDrive : spec.LitresPerHourIdle;
        var had = v.Fuel;
        v.Fuel = Math.Max(0, v.Fuel - metres / 1000 * spec.LitresPerKm - hourly * context.Delta / GameHourSeconds);
        var low = spec.TankLitres * FuelLowShare;
        if (v.Fuel <= 0) context.Publish(new FuelEmpty(v.Id));
        else if (had >= low && v.Fuel < low) context.Publish(new FuelLow(v.Id));
    }

    // the arm of a lowered level crossing stops a driven vehicle; above this speed it snaps off (vehicle.js resolveBoomCollisions)
    private const double BoomSnapSpeed = 11, BoomSnapDamage = 6;

    private void Booms(Vehicle v, double fromX, double fromY, SimContext context)
    {
        if (v.Driver is null || v.Spec.Family == VehicleFamily.Boat) return;
        Span<Obstacle> found = stackalloc Obstacle[16];
        Span<int> arms = stackalloc int[16];
        var n = world.Booms(v.X, v.Y, v.Spec.Length / 2 + 1, found, arms);
        for (var i = 0; i < n; i++)
        {
            if (found[i].Top <= v.Z + 0.05) continue;
            if (!Collision.Against(v, found[i], fromX, fromY, out var nx, out var ny, out var depth, out var px, out var py)) continue;
            var (vx, vy) = Collision.Velocity(v);
            var closing = -(vx * nx + vy * ny);
            if (closing > BoomSnapSpeed)
            {
                world.SnapBoom(arms[i]);
                v.Speed *= 0.85;
                Impact(v, closing, context);
                Damage(v, BoomSnapDamage, context);
                continue;
            }
            v.X += nx * depth;
            v.Y += ny * depth;
            if (closing <= 0) continue;
            double ix = nx * closing * 1.2, iy = ny * closing * 1.2;
            Collision.SetVelocity(v, vx + ix, vy + iy);
            if (closing > 2) Collision.Twist(v, px, py, ix * 0.5, iy * 0.5);
            Impact(v, closing, context);
        }
    }

    private void Obstacles(Vehicle v, double fromX, double fromY, SimContext context)
    {
        Span<Obstacle> found = stackalloc Obstacle[32];
        var n = world.ObstaclesFor(v.X, v.Y, v.Z, v.Spec.Length / 2 + 1, found);
        if (v.Spec.Family != VehicleFamily.Bicycle) n += world.Gates(v.X, v.Y, v.Spec.Length / 2 + 1, found[n..]);
        for (var i = 0; i < n; i++)
        {
            if (found[i].Top <= v.Z + 0.05) continue;
            if (!Collision.Against(v, found[i], fromX, fromY, out var nx, out var ny, out var depth, out var px, out var py)) continue;
            v.X += nx * depth;
            v.Y += ny * depth;
            var (vx, vy) = Collision.Velocity(v);
            var closing = -(vx * nx + vy * ny);
            if (closing <= 0) continue;
            double ix = nx * closing * 1.2, iy = ny * closing * 1.2;
            Collision.SetVelocity(v, vx + ix, vy + iy);
            if (closing > 2) Collision.Twist(v, px, py, ix * 0.5, iy * 0.5);
            Impact(v, closing, context);
            v.Dents.Add(v.Heading, nx, ny, closing);
            CrashTyre(v, px - nx * v.Spec.Radius - v.X, py - ny * v.Spec.Radius - v.Y, closing, context);
            Strike(v, v.X - nx * v.Spec.Length, v.Y - ny * v.Spec.Length, closing);
            var damage = v.Spec.Flies && !v.OnGround ? Math.Max(0, (closing - 2.5) * 2.6) : Collision.WallDamage(closing);
            Damage(v, damage, context);
        }
    }

    // a bank too steep to drive up from here (beside a lower road): it stops as a wall does
    private void StayOutOfBank(Vehicle v, double fromX, double fromY)
    {
        if (v.Spec.Flies || v.Spec.Family == VehicleFamily.Boat || !world.InBank(v.X, v.Y, v.Z) || world.InBank(fromX, fromY, v.Z)) return;
        (v.X, v.Y) = (fromX, fromY);
        v.Speed *= -0.2;
        if (Math.Abs(v.Speed) < 0.3) v.Speed = 0;
        v.DriftX = v.DriftY = 0;
    }

    private void Others(Vehicle a, SimContext context)
    {
        for (var i = 0; i < _vehicles.Count; i++)
        {
            var b = _vehicles[i];
            if (b == a || b.Sink != SinkPhase.None || b.Id == a.Towing || b.Id == a.TowedBy || Math.Abs(a.Z - b.Z) > 2.5) continue;
            var reach = (a.Spec.Length + b.Spec.Length) / 2;
            if (Math.Abs(a.X - b.X) > reach || Math.Abs(a.Y - b.Y) > reach) continue;
            if (!Collision.Between(a, b, out var nx, out var ny, out var depth)) continue;
            // a towed trailer is as immovable as its tractor allows: only the other side gives way
            double ma = a.Spec.Mass, mb = b.TowedBy is null ? b.Spec.Mass : double.MaxValue / 4;
            var share = mb / (ma + mb);
            a.X += nx * depth * share;
            a.Y += ny * depth * share;
            b.X -= nx * depth * (1 - share);
            b.Y -= ny * depth * (1 - share);
            var (ax, ay) = Collision.Velocity(a);
            var (bx, by) = Collision.Velocity(b);
            var closing = -((ax - bx) * nx + (ay - by) * ny);
            if (closing <= 0) continue;
            if (b.TowedBy is not null) Knock(b, -nx, -ny, closing);
            var impulse = 1.2 * closing / (1 / ma + 1 / mb);
            Collision.SetVelocity(a, ax + nx * impulse / ma, ay + ny * impulse / ma);
            Collision.SetVelocity(b, bx - nx * impulse / mb, by - ny * impulse / mb);
            Impact(a, closing, context);
            PoliceCarHit(a, b, closing, context);
            PoliceCarHit(b, a, closing, context);
            a.Dents.Add(a.Heading, nx, ny, closing);
            b.Dents.Add(b.Heading, -nx, -ny, closing);
            CrashTyre(a, b.X - a.X, b.Y - a.Y, closing, context);
            CrashTyre(b, a.X - b.X, a.Y - b.Y, closing, context);
            Strike(a, b.X, b.Y, closing);
            Strike(b, a.X, a.Y, closing);
            Damage(a, Collision.VehicleDamage(closing, Math.Clamp(b.Spec.Mass / ma, 0.25, 1.6)), context);
            Damage(b, Collision.VehicleDamage(closing, Math.Clamp(ma / b.Spec.Mass, 0.25, 1.6)), context);
        }
    }

    // only a police car that nobody took and that still is one (pedestrians.js copBump)
    private static void PoliceCarHit(Vehicle own, Vehicle other, double closing, SimContext context)
    {
        if (closing < Gde.Police.PoliceRules.CopClosing || own.Driver is not { } driver) return;
        if (other.Spec.Id != "politie" || other.Driver is not null || other.StolenBy is not null || other.Wrecked) return;
        context.Publish(new Gde.Police.PoliceOffence(driver, Gde.Police.Offence.CopBump, own.Position));
    }

    private static void Impact(Vehicle v, double closing, SimContext context)
    {
        if (closing < 3 || v.HitCooldown > 0) return;
        v.HitCooldown = 0.35;
        context.Publish(new VehicleImpact(v.Id, v.Position, Math.Min(1, closing / 14)));
    }

    /// <summary>Raw damage, scaled as in game/js/vehicle.js applyImpactDamage.</summary>
    /// <summary>A police car in the back or the flank: the same harm as any crash, and a shove.</summary>
    private void Rammed(Gde.Police.PoliceRam ram, SimContext context)
    {
        if (VehicleOf(ram.Player) is not { } v) return;
        var closing = Math.Clamp(ram.Closing, 0, 14);
        v.DriftX += Math.Cos(ram.Direction) * closing * 0.4;
        v.DriftY += Math.Sin(ram.Direction) * closing * 0.4;
        CrashTyre(v, -Math.Cos(ram.Direction), -Math.Sin(ram.Direction), closing, context);
        Damage(v, Collision.VehicleDamage(closing, 1), context);
    }

    /// <summary>Harm from something outside the vehicle system, such as a post knocked over.</summary>
    internal void Bump(Vehicle v, double raw, SimContext context) => Damage(v, raw, context);

    private void Damage(Vehicle v, double raw, SimContext context)
    {
        // the airliner bumps and stops, and nothing on it breaks (#1988)
        if (raw <= 0 || v.Wrecked || v.Spec.Heavy) return;
        if (v.Disabled) { v.BurnLeft -= raw * 0.06; return; }
        var spec = v.Spec;
        if (v.Driver is { } driver) raw *= PlayerCrash * (DriverDamage?.Invoke(driver) ?? 1);
        else if (spec.TwoWheeled && raw >= 6) v.Fallen = true;
        v.Health = Math.Max(0, v.Health - raw * CrashScale);
        if (v.Health > 0) return;
        if (spec.TwoWheeled || spec.Family is VehicleFamily.Boat or VehicleFamily.Trailer) { Wreck(v, context); return; }
        v.Disabled = true;
        v.BurnLeft = 7 + context.Random.NextDouble() * 4;
        context.Publish(new VehicleDisabled(v.Id));
    }

    private static void Wreck(Vehicle v, SimContext context)
    {
        v.Wrecked = true;
        v.Disabled = false;
        v.Health = 0;
        context.Publish(new VehicleWrecked(v.Id));
    }

    private void Burn(Vehicle v, SimContext context)
    {
        v.BurnLeft -= context.Delta;
        if (v.BurnLeft > 0) return;
        Wreck(v, context);
        context.Publish(new VehicleExploded(v.Id, v.Position));
        for (var i = 0; i < _vehicles.Count; i++)
        {
            var o = _vehicles[i];
            if (o == v || o.Wrecked || o.Spec.Family == VehicleFamily.Boat || Math.Abs(o.Z - v.Z) > 3 || Guarded?.Invoke(null, o) == true) continue;
            double dx = o.X - v.X, dy = o.Y - v.Y, d = Math.Sqrt(dx * dx + dy * dy);
            if (d > BlastReach) continue;
            var k = 1 - d / BlastReach;
            var push = 7 * k * Math.Clamp(8 / o.Spec.Mass, 0.25, 2.5) / Math.Max(d, 0.01);
            var (vx, vy) = Collision.Velocity(o);
            Collision.SetVelocity(o, vx + dx * push, vy + dy * push);
            Damage(o, 85 * k, context);
        }
    }

    /// <summary>A boat belongs on the water: at the shore it stops and bounces back.</summary>
    private void StayAfloat(Vehicle v, double fromX, double fromY, double fromHeading, SimContext? context)
    {
        double c = Math.Cos(v.Heading) * v.Spec.Length / 2, s = Math.Sin(v.Heading) * v.Spec.Length / 2;
        if (world.Floatable(v.X, v.Y) && world.Floatable(v.X + c, v.Y + s) && world.Floatable(v.X - c, v.Y - s)) return;
        (v.X, v.Y, v.Heading) = (fromX, fromY, fromHeading);
        // a bump against the quay harder than a touch is felt and heard (bootstoot.js)
        if (Math.Abs(v.Speed) > 1.2 && v.HitCooldown <= 0)
        {
            v.HitCooldown = 1.5;
            context?.Publish(new VehicleImpact(v.Id, v.Position, Math.Min(1, Math.Abs(v.Speed) / 4)));
        }
        v.Speed *= -0.25;
        v.DriftX = v.DriftY = v.Spin = 0;
        if (Math.Abs(v.Speed) < 0.05) v.Speed = 0;
    }
}
