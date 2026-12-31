namespace Gde.Vehicles;

/// <summary>Fixed wing (game/js/arcadeplane.js) and helicopter (game/js/heliflight.js).</summary>
internal static class Flight
{
    private const double LandSink = 4, CrashSink = 9, Ceiling = 600, FlapStep = 2, FlapDrag = 0.18, FlapMax = 58, GearDrag = 0.12,
        Energy = 0.5, GroundEffectHeight = 5.3, GroundSink = 0.55;
    // light: half of the wind that blows across the nose carries the craft along (at most about 2 m/s)
    private const double CrosswindShare = 0.5;

    public enum Outcome { None, SoftLanding, HardLanding, Crash }

    /// <summary>The relaxed mode (Assist) never crashes: it bounces back up off anything that is not a runway.</summary>
    public static Outcome Plane(Vehicle v, double dt, IVehicleWorld world, (double X, double Y) wind = default)
    {
        var spec = v.Spec;
        var h = PlaneHandling.Of(spec);
        var input = v.Input;
        var assist = input.Assist;
        var dead = v.Disabled || v.Wrecked;
        v.Lever = dead ? 0 : Math.Clamp(v.Lever + input.Throttle * h.Spool * dt, 0, 1);
        var throttle = v.Lever;
        var gear = assist || v.OnGround || input.GearDown;
        var flaps = assist || v.Speed > FlapMax ? 0 : Math.Clamp(input.Flaps, 0, 3);
        var fault = v.Air;
        var lift = 1 + fault.LiftLoss;
        var stall = (h.Stall - FlapStep * flaps) * lift;
        if (assist && !v.OnGround && !dead)
            throttle = Math.Max(throttle, Math.Clamp((stall * 1.35 - v.Speed) / (stall * 0.25), 0, 1) * 0.85);
        // a damaged engine gives less and now and then drops away for a moment
        throttle *= 1 - fault.PowerLoss;
        if (fault.Sputter > 0 && Math.Sin(fault.Clock * 9) > 0.55) throttle *= 1 - 0.3 * fault.Sputter;
        var wobble = Math.Sin(fault.Clock * 2.3) * fault.YawWobble
            + (fault.GearLoss > 0.3 ? fault.GearLoss * 0.12 * Math.Sin(fault.Clock * 0.9) : 0);
        var rudder = Math.Clamp(input.Yaw + wobble, -1, 1);
        var steer = Math.Clamp(input.Steer + fault.RollBias, -1, 1);
        var topSpeed = fault.LiftLoss > 0.005 ? spec.TopSpeed * (0.85 + 0.15 * (1 - fault.PowerLoss)) : spec.TopSpeed;
        var dragK = 1 + FlapDrag * flaps + (!v.OnGround && gear ? GearDrag : 0);
        var trade = v.OnGround || assist ? 0 : -9.81 * Energy * Math.Sin(v.Pitch);
        v.Speed = Math.Clamp(v.Speed + (throttle * spec.Accel + trade - h.Drag * dragK * v.Speed * v.Speed
            - (v.OnGround ? h.Rolling + (input.Brake > 0 ? spec.Brake : 0) : 0)) * dt, 0, topSpeed);

        if (v.OnGround)
        {
            v.Roll = v.Pitch = v.VerticalSpeed = 0;
            v.Heading = Physics.Wrap(v.Heading + Math.Clamp(rudder + input.Steer, -1, 1) * h.GroundTurn * Math.Min(1, v.Speed / 8) * dt);
            var pulled = input.Pitch > 0.1 && v.Speed >= (h.Liftoff - FlapStep * flaps) * lift;
            var byItself = assist && throttle > 0.4 && v.Speed >= (h.Liftoff - FlapStep * flaps) * lift + 6;
            if ((v.Speed >= (h.Rotate - FlapStep * flaps) * (1 + fault.LiftLoss * 0.6) && pulled) || byItself)
            {
                v.OnGround = false;
                v.VerticalSpeed = 3;
                v.Z += 0.3;
                v.ClimbOut = assist;
            }
        }
        else
        {
            var rollMax = assist ? Math.Min(0.6, h.RollMax) : h.RollMax;
            var pitchMax = assist ? Math.Min(h.ClimbMax, input.Pitch >= 0 || v.ClimbOut ? 0.34 : 0.26) : h.ClimbMax;
            var above = v.Z - world.GroundHeight(v.X, v.Y);
            if (v.ClimbOut && (!assist || above > 30 || input.Pitch < -0.1)) v.ClimbOut = false;
            var pull = v.ClimbOut ? Math.Max(input.Pitch, 0.35) : input.Pitch;
            v.Roll += (steer * rollMax - v.Roll) * Math.Min(1, (assist ? 0.6 * h.RollRate : h.RollRate) * dt);
            v.Pitch += (pull * pitchMax - v.Pitch) * Math.Min(1, (assist ? 0.75 * h.PitchRate : h.PitchRate) * dt);
            var turn = Math.Sin(v.Roll) * spec.TurnRate * (assist ? 1.35 * Math.Max(0.6, v.Speed / h.Cruise) : v.Speed / h.Cruise);
            v.Heading = Physics.Wrap(v.Heading + (turn + rudder * h.RudderRate) * dt);
            var stalled = !assist && v.Speed < stall;
            var target = Math.Sin(v.Pitch) * v.Speed * 0.6 - (stalled ? 9.8 * (1 - v.Speed / stall) * 1.4 + 2.5 : 0) - (dead ? 6 : 0);
            if (!assist && !stalled && target < 0 && above < GroundEffectHeight)
                target *= GroundSink + (1 - GroundSink) * Math.Max(0, above) / GroundEffectHeight;
            // landing help: over a runway the sink eases off near the ground
            if (assist && !dead && above < 14 && world.SurfaceAt(v.X, v.Y) == Surface.Runway)
            {
                var sink = -(1.2 + Math.Max(0, above) * 0.4);
                if (v.Lever <= 0.35) target = Math.Min(target, sink * 0.8);
                target = Math.Max(target, sink);
            }
            v.VerticalSpeed += (target - v.VerticalSpeed) * Math.Min(1, h.SinkRate * dt);
            if (stalled) v.Pitch = Math.Min(v.Pitch, -0.15);
            v.Z += v.VerticalSpeed * dt;
            if (v.Z > Ceiling) { v.Z = Ceiling; v.VerticalSpeed = Math.Min(v.VerticalSpeed, 0); }
        }
        var ground = Math.Cos(v.Pitch) * v.Speed * dt;
        v.X += Math.Cos(v.Heading) * ground;
        v.Y += Math.Sin(v.Heading) * ground;
        if (!v.OnGround && !assist) Crosswind(v, dt, wind);
        var g = world.GroundHeight(v.X, v.Y);
        if (v.OnGround) { v.Z = g; return Outcome.None; }
        if (v.Z > g) return Outcome.None;

        var sinking = -v.VerticalSpeed;
        var runway = world.SurfaceAt(v.X, v.Y) == Surface.Runway;
        bool landed, soft;
        if (assist && !dead)
        {
            if (!runway)
            {
                v.Z = g + 6;
                v.VerticalSpeed = 5;
                v.Pitch = Math.Max(v.Pitch, 0.1);
                v.Roll *= 0.3;
                v.Speed = Math.Max(v.Speed, stall * 1.35);
                return Outcome.None;
            }
            landed = true;
            soft = sinking < LandSink && v.Speed <= stall * 2 * 1.15 && v.Pitch > -0.3;
        }
        else
        {
            landed = runway && gear && sinking < CrashSink && Math.Abs(v.Roll) < 0.25 && Math.Abs(v.Pitch) < 0.3
                && v.Speed >= stall * 0.8 && sinking < LandSink * 2.2;
            soft = sinking < LandSink && v.Speed <= stall * 2 && v.Pitch > -0.22;
        }
        v.Z = g;
        v.OnGround = true;
        v.VerticalSpeed = v.Pitch = v.Roll = 0;
        if (landed) return soft ? Outcome.SoftLanding : Outcome.HardLanding;
        v.Speed = 0;
        return Outcome.Crash;
    }

    private const double Boost = 40, Back = 9, Side = 11, Climb = 8, Sink = 7, Accel = 7, BoostAccel = 9.5, Coast = 3.5,
        VerticalAccel = 12, YawAcc = 6, SoftHeight = 100, MaxHeight = 125, CrashVz = 11, LandVz = 4.5;

    /// <summary>Returns the downward speed of a touchdown, or 0. Horizontal velocity lives in DriftX/DriftY.</summary>
    public static double Helicopter(Vehicle v, double dt, IVehicleWorld world, bool manned, (double X, double Y) wind = default)
    {
        var input = v.Input;
        var dead = v.Disabled || v.Wrecked;
        v.Rotor = Math.Clamp(v.Rotor + (dead || !manned ? -dt / 8 : dt / 2.4), 0, 1);
        var ready = v.Rotor >= 0.85;
        var help = dead ? Autorotation.Steering : 1;
        double up = dead ? 0 : input.Pitch, yaw = input.Steer * help, forward = input.Throttle * help, side = input.Yaw * help;

        v.Spin += (yaw * v.Spec.TurnRate * (v.OnGround && !ready ? 0 : 1) - v.Spin) * Math.Min(1, dt * YawAcc);
        v.Heading = Physics.Wrap(v.Heading + v.Spin * dt);
        double c = Math.Cos(v.Heading), s = Math.Sin(v.Heading);
        var ahead = forward > 0 ? forward * (input.Sprint ? Boost : v.Spec.TopSpeed) : forward * Back;
        double tx = c * ahead - s * side * Side, ty = s * ahead + c * side * Side;
        var rate = forward != 0 || side != 0 ? (input.Sprint ? BoostAccel : Accel) : Coast;
        if (v.OnGround) { tx = ty = 0; rate = 10; }
        // without power it keeps the speed it has until the pilot asks for something else
        if (dead && !v.OnGround && forward == 0 && side == 0) { tx = v.DriftX; ty = v.DriftY; }
        double dx = tx - v.DriftX, dy = ty - v.DriftY;
        var length = Math.Sqrt(dx * dx + dy * dy);
        var step = rate * dt;
        if (length > step) { dx *= step / length; dy *= step / length; }
        v.DriftX += dx;
        v.DriftY += dy;

        var ground = world.LandingHeight(v.X, v.Y, v.Z);
        var above = Math.Max(0, v.Z - ground);
        var targetUp = up > 0 ? Climb * up : up < 0 ? Sink * up : 0;
        if (dead)
        {
            (v.Flare, v.FlareUsed) = Autorotation.Flare(v.Flare, v.FlareUsed, input.Pitch > 0.1 && !v.OnGround, above, dt);
            targetUp = -Autorotation.Sink(Math.Sqrt(v.DriftX * v.DriftX + v.DriftY * v.DriftY), v.Flare > 0);
        }
        else if (!ready) targetUp = Math.Min(targetUp, manned ? 0 : -Sink);
        // landing assist: the sink rate eases off close to the ground
        if (targetUp < 0 && !dead) targetUp = Math.Max(targetUp, -(1.6 + above * 0.55));
        if (v.Z > SoftHeight && targetUp > 0) targetUp *= Math.Clamp((MaxHeight - v.Z) / (MaxHeight - SoftHeight), 0, 1);
        v.VerticalSpeed += Math.Clamp(targetUp - v.VerticalSpeed, -VerticalAccel * dt, VerticalAccel * dt);
        if (v.OnGround && ready && up > 0 && !dead) v.OnGround = false;

        v.X += v.DriftX * dt;
        v.Y += v.DriftY * dt;
        if (!v.OnGround && !input.Assist) Crosswind(v, dt, wind);
        v.Speed = v.DriftX * c + v.DriftY * s;
        v.Pitch = -Math.Clamp(v.Speed / 40, -0.3, 0.3);
        if (v.OnGround) { v.Z = world.LandingHeight(v.X, v.Y, v.Z); v.VerticalSpeed = 0; v.FlareUsed = false; return 0; }
        v.Z += v.VerticalSpeed * dt;
        ground = world.LandingHeight(v.X, v.Y, v.Z);
        if (v.Z > ground) return 0;
        var impact = Math.Max(0, -v.VerticalSpeed);
        v.Z = ground;
        v.VerticalSpeed = 0;
        v.OnGround = true;
        v.DriftX = v.DriftY = v.Speed = 0;
        return impact;
    }

    // only the part across the heading: head and tail wind would change the speed the pilot reads
    private static void Crosswind(Vehicle v, double dt, (double X, double Y) wind)
    {
        double c = Math.Cos(v.Heading), s = Math.Sin(v.Heading);
        var across = (wind.Y * c - wind.X * s) * CrosswindShare * dt;
        v.X -= s * across;
        v.Y += c * across;
    }

    public static double LandingDamage(double sink) => sink >= CrashVz ? 1000 : sink > LandVz ? (sink - LandVz) * 8 : 0;
}
