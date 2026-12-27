using Gde.Vehicles;

namespace Gde.Racing;

/// <summary>What Henk's rolling road reads: km/h, seconds to 100 (null when it never gets there) and the braking
/// distance in metres from <see cref="BrakeFromKmh"/>.</summary>
public readonly record struct DynoReading(int TopKmh, double? Seconds100, int BrakeMetres, int BrakeFromKmh);

/// <summary>Henk's rolling road (game/js/vehicle/rollenbank.js): no test track, the figures come out of the same
/// pull as <see cref="Physics"/> uses on a dry road, so a part that changes the driving changes its figures.</summary>
public static class Dyno
{
    private const double Hundred = 100 / 3.6, Step = 0.01, Longest = 60;

    /// <param name="speed">The upgrades on top speed, pull and brakes, as factors.</param>
    public static DynoReading Measure(VehicleSpec spec, double speed = 1, double accel = 1, double brake = 1)
    {
        var (top, pull, stop) = (spec.TopSpeed * speed, spec.Accel * accel, spec.Brake * brake);
        var carLike = spec.Family is VehicleFamily.Car or VehicleFamily.Truck or VehicleFamily.Tractor;
        var floor = carLike ? 0.2 : spec.Family == VehicleFamily.Bus ? 0.12 : 0.3;
        double? seconds = null;
        if (top >= Hundred && pull > 0)
        {
            double v = 0, t = 0;
            while (t < Longest)
            {
                var headroom = Math.Clamp(1 - v / top, 0, 1);
                v += pull * (floor + (1 - floor) * (carLike ? Math.Sqrt(headroom) : headroom)) * Step;
                t += Step;
                if (v >= Hundred) { seconds = Math.Round(t, 1); break; }
            }
        }
        var from = Math.Min(Hundred, top);
        return new DynoReading((int)Math.Round(top * 3.6), seconds, stop > 0 ? (int)Math.Round(from * from / (2 * stop)) : 0, (int)Math.Round(from * 3.6));
    }
}
