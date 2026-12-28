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
