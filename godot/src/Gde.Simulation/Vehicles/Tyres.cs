namespace Gde.Vehicles;

/// <summary>
/// The one wheel of a vehicle that is flat. Value - 1 holds the corner: bit 0 the right side, bit 1 the rear. A two
/// wheeler only has a front and a rear; the side says nothing there.
/// </summary>
public enum FlatWheel : byte { None, FrontLeft, FrontRight, RearLeft, RearRight }

/// <summary>
/// The rules of a flat tyre: where it comes from and how it drives. A flat has a clear cause (a hard crash, a kerb at
/// speed, a spike strip, glass) and is never a matter of chance while driving calmly.
/// </summary>
public static class Tyres
{
    /// <summary>Closing speed in m/s from which a crash flattens the wheel on that corner; a light two wheeler sooner.</summary>
    public const double CrashSpeed = 12, TwoWheelCrashSpeed = 8;
    /// <summary>A kerb taken this fast, or sliding this fast sideways, costs the tyre.</summary>
    public const double KerbSpeed = 22, KerbSlide = 3.5;
    /// <summary>What is left of the top speed and of the brakes.</summary>
    public const double TopShare = 0.65, TwoWheelTopShare = 0.55, BrakeShare = 0.8;
    /// <summary>How fast a car that was too fast for its rim eases down, m/s per second.</summary>
    public const double EaseDown = 4;
    /// <summary>The most a flat ever steers: the driver keeps enough lock to hold it.</summary>
    public const double MostPull = 0.35;

    public static FlatWheel At(bool front, bool right) => (FlatWheel)(1 + (right ? 1 : 0) + (front ? 0 : 2));
    public static bool Front(this FlatWheel w) => w is FlatWheel.FrontLeft or FlatWheel.FrontRight;
    public static bool Right(this FlatWheel w) => w is FlatWheel.FrontRight or FlatWheel.RearRight;

    /// <summary>Whether this kind of vehicle has tyres that can go flat.</summary>
    public static bool Has(VehicleSpec spec) =>
        !spec.Heavy && (spec.TwoWheeled || spec.Family is VehicleFamily.Car or VehicleFamily.Truck or VehicleFamily.Tractor);

    /// <summary>
    /// The corner nearest to something that lies at (dx, dy) from the middle of the vehicle. Dead ahead or dead astern
    /// has no side of its own: then <paramref name="tie"/> picks.
    /// </summary>
    public static FlatWheel Corner(double heading, double dx, double dy, bool tie)
    {
        double c = Math.Cos(heading), s = Math.Sin(heading);
        double along = dx * c + dy * s, across = dy * c - dx * s;
        var right = Math.Abs(across) < 0.1 * Math.Sqrt(dx * dx + dy * dy) ? tie : across > 0;
        return At(along >= 0, right);
    }

    /// <summary>
    /// What a flat adds to the steering (-1..1, positive to the right). It grows with speed and under braking, and it
    /// is uneven: it follows the road under the wheels, so it is the same for the host and for who predicts.
    /// </summary>
    /// <param name="braking">0 to 1.</param>
    /// <param name="grip">Grip of the surface; below 0.97 is wet or soft.</param>
    public static double Pull(FlatWheel wheel, bool twoWheeled, double speed, double braking, double grip, double x, double y)
    {
        if (wheel == FlatWheel.None) return 0;
        var fast = Math.Clamp((Math.Abs(speed) - 1) / 11, 0, 1);
        if (fast <= 0) return 0;
        // a front wheel tugs at the hands, a rear wheel makes the tail wander
        var lead = twoWheeled ? 0 : (wheel.Front() ? 0.15 : 0.07) * (wheel.Right() ? 1 : -1);
        var wobble = twoWheeled ? 0.14 : wheel.Front() ? 0.08 : 0.12;
        var soft = grip < 0.97;
        lead *= (1 + 0.8 * Math.Clamp(braking, 0, 1)) * (soft ? 0.8 : 1) * (1 + 0.6 * Noise(x / 17, y / 17));
        wobble *= (soft ? 1.5 : 1) * (1 + 0.5 * Math.Clamp(braking, 0, 1));
        return Math.Clamp((lead + wobble * Noise(x / 4.5 + 31, y / 4.5 + 7)) * fast, -MostPull, MostPull);
    }

    // smooth noise -1..1 over the map, one value per cell of size 1
    private static double Noise(double x, double y)
    {
        double ix = Math.Floor(x), iy = Math.Floor(y), u = x - ix, v = y - iy;
        u *= u * (3 - 2 * u);
        v *= v * (3 - 2 * v);
        double a = Value(ix, iy), b = Value(ix + 1, iy), c = Value(ix, iy + 1), d = Value(ix + 1, iy + 1);
        return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    }

    private static double Value(double x, double y)
    {
        var h = unchecked((ulong)((long)x * 73856093L ^ (long)y * 19349663L));
        h ^= h >> 13;
        h = unchecked(h * 0x9E3779B97F4A7C15UL);
        return (h >> 40) / (double)(1 << 23) - 1;
    }
}
