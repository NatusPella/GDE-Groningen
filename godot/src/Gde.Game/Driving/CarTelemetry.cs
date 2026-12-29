using System.Globalization;
using Gde.Vehicles;

namespace Gde.Game.Driving;

/// <summary>The numbers behind the handling of one vehicle, for tuning (--car-debug).</summary>
/// <param name="Slip">Angle between where the nose points and where it goes, degrees; positive slides to the right.</param>
/// <param name="Yaw">How fast it turns now, degrees a second, and the most the tyres allow at this speed.</param>
public readonly record struct CarTelemetry(double Kmh, double TopKmh, double Slip, double Grip, double Yaw, double MaxYaw, double Steer,
    double Drift, bool Sliding)
{
    private const double Degrees = 180 / Math.PI;

    public static CarTelemetry Of(Vehicle v, double grip, double top, double yawRate)
    {
        double c = Math.Cos(v.Heading), s = Math.Sin(v.Heading);
        var ahead = v.Speed + v.DriftX * c + v.DriftY * s;
        var across = v.DriftY * c - v.DriftX * s;
        var max = Math.Abs(v.Speed) < 1e-3 ? 0
            : Math.Min(Math.Min(Math.Abs(v.Speed) / v.Spec.TurnRadius, v.Spec.TurnRate), v.Spec.Grip * (0.45 + 0.55 * grip) / Math.Abs(v.Speed));
        var slip = Math.Abs(ahead) < 0.5 && Math.Abs(across) < 0.5 ? 0 : Math.Atan2(across, Math.Abs(ahead)) * Degrees;
        return new(v.Speed * 3.6, top * 3.6, slip, grip, yawRate * Degrees, max * Degrees, v.Steer, Math.Sqrt(v.DriftX * v.DriftX + v.DriftY * v.DriftY), Math.Abs(slip) > 0.12 * Degrees);
    }

    public string Text(string vehicle) => string.Format(CultureInfo.InvariantCulture,
        "{0}\nsnelheid {1:0} van {2:0} km/u\nsliphoek {3:0.0}°{4}\ngrip {5:0.00}\ndraaisnelheid {6:0} van {7:0} °/s\nstuur {8:+0.00;-0.00;0.00}\nzijwaarts {9:0.0} m/s",
        vehicle, Kmh, TopKmh, Slip, Sliding ? " (glijdt)" : "", Grip, Yaw, MaxYaw, Steer, Drift);
}
