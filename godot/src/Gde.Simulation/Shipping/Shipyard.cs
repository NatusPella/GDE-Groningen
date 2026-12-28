namespace Gde.Shipping;

public enum LaunchPhase { Waiting, Sliding, Falling, Floating, Gone }

/// <summary>Q: metres inland of the quay (negative on the water). Height is above the water.</summary>
public readonly record struct HullPose(double Q, double Roll, double Pitch, double Height, LaunchPhase Phase);

/// <summary>
/// The invented shipyard De Kielhaal at Zoutkamp (game/js/werf.js): on the days of the agenda a ship waits on the
/// slip and goes into the water at three o'clock. Everything follows from the clock, so it is the same for everybody.
/// </summary>
public static class Shipyard
{
    public const double QuayX = -18261, QuayY = -12382, LaunchHour = 15;
    public const double Length = 90, Beam = 13.6, Keel = 4.1, WaterSurface = -2.3;
    public const double Wait = 5, Accel = 1.2, StartQ = 20, EdgeQ = Beam / 2, Tip = 1.7, EndQ = -19, Settle = 20;
    private const double MaxRoll = 0.49, SlipSlope = 0.02, Cradle = 0.6, SlipLength = 28;
    public const double SailAfter = Wait + 30, SailFor = 240, SailSpeed = 4;

    /// <summary>The unit way from the quay to the water, and along the quay.</summary>
    public static readonly (double X, double Y) ToWater = Unit(0.7576, -0.6527);
    public static readonly (double X, double Y) Along = (-ToWater.Y, ToWater.X);
    public static readonly double Heading = Math.Atan2(ToWater.Y, ToWater.X) - Math.PI / 2;

    private static (double, double) Unit(double x, double y)
    {
        var l = Math.Sqrt(x * x + y * y);
        return (x / l, y / l);
    }

    public static (double X, double Y) ToWorld(double along, double inland) =>
        (QuayX + Along.X * along - ToWater.X * inland, QuayY + Along.Y * along - ToWater.Y * inland);

    public static (double Along, double Inland) ToYard(double x, double y)
    {
        double dx = x - QuayX, dy = y - QuayY;
        return (dx * Along.X + dy * Along.Y, -(dx * ToWater.X + dy * ToWater.Y));
    }

    private static readonly double Glide = Math.Sqrt(2 * (StartQ - EdgeQ) / Accel);
    public static readonly double AtEdge = Wait + Glide, Splash = AtEdge + Tip, Calm = Splash + Settle, WaveOver = Splash + 16;
    private static readonly double EdgeSpeed = Accel * Glide;

    private static double SlipHeight(double q) => -WaterSurface + SlipSlope * Math.Clamp(q, 0, SlipLength) + Cradle + Keel;

    /// <summary>The ship <paramref name="u"/> seconds after the siren; negative is before it.</summary>
    public static HullPose At(double u)
    {
        if (u < Wait) return new HullPose(StartQ, 0, 0, SlipHeight(StartQ), LaunchPhase.Waiting);
        if (u < AtEdge)
        {
            var v = u - Wait;
            var q = StartQ - 0.5 * Accel * v * v;
            return new HullPose(q, 0, 0, SlipHeight(q), LaunchPhase.Sliding);
        }
        if (u < Splash)
        {
            var w = u - AtEdge;
            var f = w / Tip;
            var fall = Math.Max(0, w - 0.3);
            return new HullPose(EdgeQ - (EdgeSpeed * w - 0.55 * w * w), MaxRoll * f * f, -0.04 * f, Math.Max(0, SlipHeight(EdgeQ) - 4 * fall * fall), LaunchPhase.Falling);
        }
        var x = u - Splash;
        var rest = EndQ + (EdgeQ - EdgeSpeed * Tip + 0.55 * Tip * Tip - EndQ) * Math.Exp(-x / 3.4);
        return new HullPose(rest, MaxRoll * Math.Exp(-0.32 * x) * Math.Cos(Math.Tau * x / 5.6), 0.05 * Math.Exp(-0.4 * x) * Math.Sin(Math.Tau * x / 4.2),
            1.6 * Math.Exp(-0.55 * x) * Math.Sin(Math.Tau * x / 3), u - SailAfter > SailFor ? LaunchPhase.Gone : LaunchPhase.Floating);
    }

    /// <summary>Metres the ship has sailed down the basin after it lay still.</summary>
    public static double Sailed(double u) => Math.Clamp(u - SailAfter, 0, SailFor) * SailSpeed;

    /// <summary>The landward push in m/s on someone on the quay; never towards the water.</summary>
    public static double Push(double x, double y, double u)
    {
        var (l, q) = ToYard(x, y);
        var t = u - Splash;
        if (t <= 0 || u > WaveOver || q < 0 || q > 75) return 0;
        var front = 16 * Math.Pow(t, 0.85) - q;
        if (front is < -2 or > 22) return 0;
        var side = 1 - Smooth((Math.Abs(l) - 52) / 30);
        return Math.Min(12, 11 * Math.Exp(-q / 42) * Math.Exp(-Math.Pow((front - 6) / 9, 2)) * side * Math.Exp(-0.1 * t));
    }

    private static double Smooth(double v)
    {
        v = Math.Clamp(v, 0, 1);
        return v * v * (3 - 2 * v);
    }
}
