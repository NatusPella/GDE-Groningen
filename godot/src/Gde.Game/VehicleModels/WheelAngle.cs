using Gde.Vehicles;

namespace Gde.Game.VehicleModels;

/// <summary>
/// The angle of the front wheels as the vehicle shader takes it: radians, positive to the left of the model. The
/// simulation steers the other way round (positive is right).
/// </summary>
public static class WheelAngle
{
    private const double Most = 0.5, MostTwoWheels = 0.3, FadeSpeed = 25, Fade = 0.55;

    /// <summary>From the steering of a vehicle, -1..1 (game/js/models3d_vehicles.js wheelSteerAngle).</summary>
    public static float FromSteer(double steer, double speed, VehicleFamily family)
    {
        var most = family is VehicleFamily.Bicycle or VehicleFamily.Scooter or VehicleFamily.Motorcycle ? MostTwoWheels : Most;
        return (float)(-Math.Clamp(steer, -1, 1) * most * (1 - Fade * Math.Min(1, Math.Abs(speed) / FadeSpeed)));
    }

    /// <summary>
    /// For a vehicle whose steering nobody tells: from how it turned over a piece of road.
    /// <paramref name="forward"/> is negative when it went backwards.
    /// </summary>
    public static float FromPath(double turned, double forward, double length)
    {
        if (Math.Abs(forward) < 0.005) return 0;
        return (float)-Math.Clamp(Math.Atan(length * 0.6 * turned / forward), -Most, Most);
    }
}

/// <summary>How far the wheels of a drawn vehicle turn. A vehicle that moves never stands on still wheels.</summary>
public static class WheelSpin
{
    // further than this in one frame is a jump (put elsewhere, the origin moved), not driving
    private const double Jump = 5, Still = 0.0002;

    /// <summary>
    /// Metres the wheels rolled this frame: by the speed, and when nobody tells a speed by how far the vehicle went
    /// along its own nose (negative is backwards). Sliding sideways turns nothing.
    /// </summary>
    public static double Rolled(double speed, double movedX, double movedY, double heading, double delta)
    {
        if (speed != 0) return speed * delta;
        if (Math.Abs(movedX) > Jump || Math.Abs(movedY) > Jump) return 0;
        var along = movedX * Math.Cos(heading) + movedY * Math.Sin(heading);
        return Math.Abs(along) > Still ? along : 0;
    }

    /// <summary>The new angle of the wheels, kept within two turns so the pedals that go at half the pace do not jump.</summary>
    public static float Advance(float turned, double rolled, double radius) => (float)((turned + rolled / radius) % (2 * Math.Tau));
}

/// <summary>The wheels of the rail carriages, which the baked models do not mark as turning.</summary>
public static class RailWheels
{
    /// <summary>Height of an axle above the rail, metres.</summary>
    public const float Axle = 0.46f;

    /// <summary>Whether a triangle of a carriage is part of a wheel: by its colour and where it sits.</summary>
    public static bool Is(byte r, byte g, byte b, float innerX, float outerX, float top) =>
        (r, g, b) is (0x2e, 0x2e, 0x2e) or (0x79, 0x79, 0x78) or (0x8f, 0x8f, 0x8e) && innerX >= 0.45f && outerX <= 0.85f && top <= 0.95f;

    /// <summary>Where the axles are along the carriage, from the middles of the wheel triangles.</summary>
    public static List<float> Axles(IEnumerable<float> middles)
    {
        List<float> axles = [];
        float low = 0, high = 0;
        var any = false;
        foreach (var z in middles.Order())
        {
            // further than this past the last triangle is the next wheel
            if (any && z - high > 0.35f) axles.Add((low + high) / 2);
            if (!any || z - high > 0.35f) low = z;
            (high, any) = (z, true);
        }
        if (any) axles.Add((low + high) / 2);
        return axles;
    }
}

/// <summary>The step of an animal without a rig: it goes with the ground it covers.</summary>
public static class WalkStep
{
    /// <summary>The new phase of the step, radians; <paramref name="leg"/> is how long its legs are, metres.</summary>
    public static float Advance(float phase, double moved, double leg) => (float)((phase + moved / Math.Max(0.08, leg) * 2) % Math.Tau);
}
