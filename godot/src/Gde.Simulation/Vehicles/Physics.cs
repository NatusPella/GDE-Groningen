namespace Gde.Vehicles;

/// <summary>Arcade driving for wheels and hulls, ported from game/js/vehicle.js and vehicle/tuning.js.</summary>
internal static class Physics
{
    public const double ReverseFactor = 0.25, MaxDrift = 8, MaxSpin = 3.5;
    private const double DriftDecay = 4.5, SlideDecay = 2.2, BoatDecay = 1.3, SpinDecay = 2.5;

    public static double TopSpeed(Vehicle v)
    {
        var spec = v.Spec;
        var top = spec.TopSpeed;
        if (v.FlatTyre) top *= spec.TwoWheeled ? Tyres.TwoWheelTopShare : Tyres.TopShare;
        if (spec.TwoWheeled && v.Health < 90) top *= 0.45 + 0.55 * (v.Health / 90);
        if (v.Input.Sprint && spec.Family == VehicleFamily.Bicycle) top *= spec.Electric ? 1.15 : 1.3;
        return top;
    }

    public static double MaxYawRate(VehicleSpec spec, double speed, double grip)
    {
        var s = Math.Abs(speed);
        if (s < 1e-3) return 0;
        return Math.Min(Math.Min(s / spec.TurnRadius, spec.TurnRate), spec.Grip * (0.45 + 0.55 * grip) / s);
    }

    private static double CoastDrag(Vehicle v, double s) => v.Spec.Family switch
    {
        VehicleFamily.Boat => 0.45 + 0.05 * s,
        VehicleFamily.Bicycle when !v.Spec.Electric => 0.32 + 0.035 * s,
        VehicleFamily.Bicycle or VehicleFamily.Scooter or VehicleFamily.Motorcycle => 0.8 + 0.06 * s,
        VehicleFamily.Bus => 1.1 + 0.05 * s,
        VehicleFamily.Trailer => 3.2,
        _ => v.Disabled ? 0.8 + 0.04 * s : (1.6 + 0.09 * s) * v.Spec.CoastFactor * (v.Spec.Id == "tankwagen" ? TankerCoast : 1),
    };

    public const double TankerAccel = 0.55, TankerBrake = 0.45, TankerCoast = 0.6, TankerGrip = 0.42;

    /// <param name="load">Factor on accel and brake for a towed trailer.</param>
    public static void Drive(Vehicle v, double dt, double grip, double top, double load, double engine = 1)
    {
        var spec = v.Spec;
        // a full tanker of frying fat pulls away slowly, brakes late and runs wide (heavyload.js)
        var tanker = spec.Id == "tankwagen";
        if (tanker) (load, grip) = (load * TankerAccel, grip * TankerGrip);
        var boat = spec.Family == VehicleFamily.Boat;
        var bus = spec.Family == VehicleFamily.Bus;
        var carLike = spec.Family is VehicleFamily.Car or VehicleFamily.Truck or VehicleFamily.Tractor;
        var input = v.Input;
        var throttle = v.Disabled || v.Wrecked || v.Fallen || (spec.TankLitres > 0 && v.Fuel <= 0) ? 0 : input.Throttle;
        var steerInput = v.Fallen ? 0 : input.Steer;
        var sprint = input.Sprint && spec.Family == VehicleFamily.Bicycle && top > spec.TopSpeed * 0.99;
        var accel = spec.Accel * load * (sprint ? 1.8 : 1);
        var brakeMax = spec.Brake * load * (0.4 + 0.6 * grip) * (tanker ? TankerBrake / TankerAccel : 1) * (v.FlatTyre ? Tyres.BrakeShare : 1);
        var brake = input.Brake;
        var abs = Math.Abs(v.Speed);
        var handbrake = !boat && !bus && brake > 0 && abs > 9 && Math.Abs(steerInput) > 0.3;
        var against = throttle != 0 && abs > 0.3 && Math.Sign(throttle) != Math.Sign(v.Speed);
        v.PedalTime = against ? v.PedalTime + dt : 0;
        // braking to a stop with the pedal held pauses a beat before reversing
        if (v.HoldStill > 0)
        {
            if (Math.Sign(throttle) != v.HoldSign) v.HoldStill = 0;
            else { v.HoldStill -= dt; throttle = 0; }
        }
        var decel = brake * brakeMax * (handbrake ? 0.32 : 1);
        if (against) decel = Math.Max(decel, brakeMax * Math.Min(1, 0.6 + v.PedalTime * (bus ? 1.3 : 1.6)) * Math.Abs(throttle));
        if (decel > 0)
        {
            var step = decel * dt;
            if (against && abs <= step) { v.HoldStill = 0.3; v.HoldSign = Math.Sign(throttle); }
            v.Speed = v.Speed > 0 ? Math.Max(0, v.Speed - step) : Math.Min(0, v.Speed + step);
        }
        else if (throttle != 0)
        {
            var limit = throttle > 0 ? top : top * ReverseFactor;
            var headroom = limit > 0 ? Math.Clamp(1 - abs / limit, 0, 1) : 0;
            var floor = carLike ? 0.2 : bus ? 0.12 : spec.Family == VehicleFamily.Bicycle && !spec.Electric ? 0.45 : 0.3;
            v.Speed += throttle * (throttle > 0 ? engine : 1) * accel * (floor + (1 - floor) * (carLike ? Math.Sqrt(headroom) : headroom)) * dt;
        }
        else
        {
            var drag = CoastDrag(v, abs) * dt;
            v.Speed = v.Speed > 0 ? Math.Max(0, v.Speed - drag) : Math.Min(0, v.Speed + drag);
        }
        // a tyre that goes at speed: the car loses its pace on the rim instead of dropping to the new top at once
        var most = v.FlatTyre ? Math.Max(top, abs - Tyres.EaseDown * dt) : top;
        v.Speed = Math.Clamp(v.Speed, -most * ReverseFactor, most);

        var pull = Tyres.Pull(v.FlatWheel, spec.TwoWheeled, v.Speed, Math.Max(brake, against ? 1 : 0), grip, v.X, v.Y);
        var target = Math.Clamp(steerInput + pull, -1, 1);
        var returning = Math.Abs(target) < Math.Abs(v.Steer) || target * v.Steer < 0;
        var bike = spec.Family == VehicleFamily.Bicycle && !spec.Electric;
        var rate = (returning ? (bike ? 12 : 9) : (bike ? 8 : 5)) * (bus || spec.MassFactor > 1 ? 0.7 : 1) * dt;
        v.Steer += Math.Clamp(target - v.Steer, -rate, rate);

        var yaw = v.Steer * MaxYawRate(spec, v.Speed, grip) * (handbrake ? 1.6 : 1) * (v.Speed < 0 ? -1 : 1);
        var driftKeep = 1.0;
        var slipAngle = 0.0;
        var fullHandbrake = handbrake && brake >= 1;
        if (carLike)
        {
            if (v.Speed > 2)
            {
                double c = Math.Cos(v.Heading), s = Math.Sin(v.Heading);
                var lateral = -v.DriftX * s + v.DriftY * c;
                slipAngle = Math.Atan2(lateral, v.Speed + v.DriftX * c + v.DriftY * s);
            }
            if (fullHandbrake) v.Sliding = true;
            else if (v.Sliding && (Math.Abs(slipAngle) < 0.08 || abs < 5)) v.Sliding = false;
            if (v.Sliding && Math.Abs(slipAngle) > 0.12 && abs > 8)
            {
                if (input.Assist)
                {
                    var over = Math.Max(0, Math.Abs(slipAngle) - 0.55);
                    yaw += Math.Clamp(Math.Sign(slipAngle) * (Math.Abs(slipAngle) * 0.5 + over * 5), -2.5, 2.5) * Math.Min(1, abs / 14);
                }
                if (throttle > 0 && grip >= 0.97) driftKeep = (input.Assist ? 0.25 : 0.6) * (v.Boost.Diff ? 0.5 : 1);
            }
        }
        var oldHeading = v.Heading;
        v.Heading = Wrap(v.Heading + (yaw + v.Spin) * dt);
        if (v.Spin != 0)
        {
            v.Spin *= Math.Exp(-SpinDecay * dt);
            if (Math.Abs(v.Spin) < 0.02) v.Spin = 0;
        }

        // past the grip limit part of the old velocity carries on sideways
        var slip = boat ? 0.72 : handbrake ? (fullHandbrake ? (input.Assist ? 0.3 : 0.45) : 0.5) : abs > top * 0.8 && Math.Abs(v.Steer) > 0.6 ? 0.85 : 1;
        if (slip >= 1 && v.Sliding && throttle > 0 && abs > 10 && grip >= 0.97 && Math.Abs(slipAngle) > 0.15 && Math.Abs(v.Steer) > 0.2)
            slip = input.Assist ? 0.5 : 0.7;
        if (grip < 0.97 && !boat && abs > 7 && (Math.Abs(v.Steer) > 0.35 || brake > 0.5 || against)) slip = Math.Min(slip, 0.35 + 0.65 * grip);
        if (slip < 1)
        {
            var k = (1 - slip) * v.Speed;
            v.DriftX = Math.Clamp(v.DriftX + k * (Math.Cos(oldHeading) - Math.Cos(v.Heading)), -MaxDrift, MaxDrift);
            v.DriftY = Math.Clamp(v.DriftY + k * (Math.Sin(oldHeading) - Math.Sin(v.Heading)), -MaxDrift, MaxDrift);
        }

        v.X += (Math.Cos(v.Heading) * v.Speed + v.DriftX) * dt;
        v.Y += (Math.Sin(v.Heading) * v.Speed + v.DriftY) * dt;
        if (v.DriftX != 0 || v.DriftY != 0)
        {
            var wet = grip < 0.97;
            var decayRate = (handbrake || wet ? SlideDecay * (wet ? 0.5 + 0.5 * grip : 1) : boat ? BoatDecay : DriftDecay) * driftKeep;
            var decay = Math.Exp(-decayRate * dt);
            v.DriftX *= decay;
            v.DriftY *= decay;
            if (v.DriftX * v.DriftX + v.DriftY * v.DriftY < 0.0009) v.DriftX = v.DriftY = 0;
        }
        // lean for the presentation layer
        v.Roll = spec.TwoWheeled ? (v.Fallen ? 1.35 : Math.Clamp(Math.Atan(v.Speed * yaw / 9.81), -0.8, 0.8)) : 0;
    }

    public static double Wrap(double a)
    {
        while (a > Math.PI) a -= 2 * Math.PI;
        while (a < -Math.PI) a += 2 * Math.PI;
        return a;
    }
}
