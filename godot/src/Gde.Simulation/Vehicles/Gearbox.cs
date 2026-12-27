namespace Gde.Vehicles;

/// <summary>
/// Manual shifting, from game/js/gearbox.js (without clutch and stalling): a gear runs out at a share of the top speed, the pull
/// follows the revs, and a downshift that would over-rev is refused. The automatic drives as before.
/// </summary>
public static class Gearbox
{
    private const double RedFraction = 0.93;

    private static readonly double[] Car = [0.15, 0.3, 0.48, 0.7, 1.05], Sport = [0.12, 0.22, 0.34, 0.5, 0.72, 1.05],
        Truck = [0.1, 0.2, 0.33, 0.5, 0.75, 1.05], Short = [0.22, 0.45, 0.72, 1.05], Motor = [0.11, 0.2, 0.31, 0.45, 0.68, 1.05];

    /// <summary>The gear tops, or null for what has no gearbox (bicycles, boats, aircraft, trailers).</summary>
    public static double[]? Tops(VehicleSpec spec) => spec.Electric ? null : spec.Family switch
    {
        VehicleFamily.Car => spec.Id is "wervelwind" or "raket" or "politie" ? Sport : Car,
        VehicleFamily.Truck => Truck,
        VehicleFamily.Bus or VehicleFamily.Tractor => Short,
        VehicleFamily.Motorcycle => Motor,
        VehicleFamily.Scooter when spec.Length >= 1.4 => Short,
        _ => null,
    };

    /// <summary>0 to 1 and more: where the revs are, 1 is the limiter.</summary>
    public static double Revs(double[] tops, int gear, double speed, double top) =>
        gear < 1 || top <= 0 ? 0 : RedFraction * Math.Abs(speed) / top / tops[Math.Min(gear, tops.Length) - 1];

    /// <summary>Weak under idle, full from half the range, a slight drop towards the redline, nothing on the limiter.</summary>
    public static double Torque(double revs) =>
        revs >= 1 ? 0 : revs < 0.14 ? 0.32 : revs < 0.5 ? 0.32 + 0.74 * (revs - 0.14) / 0.36 : revs < 0.86 ? 1.06 : 1.06 - 0.31 * (revs - 0.86) / 0.14;

    /// <summary>The gear after one shift, or the same one when there is none or the engine would over-rev.</summary>
    public static int Shift(double[] tops, int gear, int direction, double speed, double top)
    {
        var next = Math.Clamp(gear + Math.Sign(direction), 0, tops.Length);
        return next < gear && next >= 1 && Revs(tops, next, speed, top) > 0.98 ? gear : next;
    }

    /// <summary>The gear the automatic would be in: where a manual box starts when the driver takes over.</summary>
    public static int Fitting(double[] tops, double speed, double top)
    {
        var gear = 1;
        while (gear < tops.Length && Math.Abs(speed) > tops[gear - 1] * top) gear++;
        return gear;
    }
}
