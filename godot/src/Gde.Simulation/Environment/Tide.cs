namespace Gde.Environment;

/// <summary>A tide gauge: place, mean level, the lowest and highest level of a month, amplitude and phase per constituent.</summary>
public sealed record TideStation(string Name, double X, double Y, double Mean, double Lowest, double Highest, (double Amplitude, double Phase)[] Waves);

/// <summary>
/// The tide of the Waddenzee, Eems and Dollard (game/js/getij.js): harmonic constants fitted to the astronomical water level
/// of Rijkswaterstaat. It hangs on the shared calendar day and clock only, so every player sees the same sea.
/// </summary>
public static class Tide
{
    // degrees per hour: M2 S2 N2 2N2 MU2 K1 O1 Q1 M4 MS4 MN4 M6 2MS6 MSf
    private static readonly double[] Speeds = [28.9841042, 30, 28.4397295, 27.8953548, 27.9682084, 15.0410686, 13.9430356, 13.3986609, 57.9682084, 58.9841042, 57.4238337, 86.9523127, 87.9682084, 1.0158958];
    // hours from the start of the fit to midnight before day 1 (14 August)
    private const double FirstDay = 1776;

    public static readonly TideStation[] Stations =
    [
        new("eemshaven", 17080, -25825, -0.039, -1.8375, 1.5656, [(1.206, 71.9), (0.19, 19), (0.178, 117.8), (0.154, 122), (0.192, 308.7), (0.121, 228.4), (0.109, 154.1), (0.032, 185.3), (0.088, 330.8), (0.039, 283.1), (0.031, 15.5), (0.047, 289.6), (0.032, 238), (0.034, 259.1)]),
        new("delfzijl", 24184, -12535, 0.045, -2.1055, 1.7673, [(1.36, 91.8), (0.211, 43.5), (0.193, 138.1), (0.184, 138.5), (0.236, 323.7), (0.128, 241.2), (0.111, 165.2), (0.032, 194.3), (0.177, 6.4), (0.07, 323.1), (0.059, 47.5), (0.069, 325), (0.046, 277.7), (0.044, 274.7)]),
        new("lauwersoog", -24883, -20671, -0.038, -1.6604, 1.3457, [(1.044, 46.6), (0.17, 351.5), (0.156, 96.8), (0.125, 88.4), (0.161, 276.4), (0.114, 221.1), (0.104, 146.6), (0.03, 178.5), (0.113, 274.6), (0.045, 231.9), (0.036, 319.8), (0.044, 205.3), (0.027, 152.8), (0.031, 261.4)]),
        new("schiermonnikoog", -27143, -41405, -0.033, -1.6519, 1.3353, [(1.035, 48.7), (0.173, 353.8), (0.157, 98.3), (0.121, 94.9), (0.153, 281.6), (0.111, 221.1), (0.105, 148), (0.031, 180.2), (0.115, 273.1), (0.047, 230.4), (0.039, 317.3), (0.035, 191), (0.022, 141.2), (0.031, 263.2)]),
        new("dollard", 42868, -2239, 0.102, -1.8623, 1.8252, [(1.368, 110.9), (0.191, 62.2), (0.151, 158), (0.22, 158.9), (0.303, 343.3), (0.12, 256.8), (0.104, 183.5), (0.026, 211.6), (0.147, 51.6), (0.043, 1), (0.039, 76.9), (0.063, 29.7), (0.03, 348.6), (0.068, 293)]),
    ];

    public static TideStation Nearest(double x, double y)
    {
        var best = Stations[0];
        var near = double.MaxValue;
        foreach (var s in Stations)
        {
            var d = (s.X - x) * (s.X - x) + (s.Y - y) * (s.Y - y);
            if (d < near) (best, near) = (s, d);
        }
        return best;
    }

    /// <summary>Water level in metres above NAP.</summary>
    public static double Level(TideStation station, int day, double hour)
    {
        var t = FirstDay + (day - 1) * 24 + hour;
        var h = station.Mean;
        for (var i = 0; i < Speeds.Length; i++)
            h += station.Waves[i].Amplitude * Math.Cos((Speeds[i] * t - station.Waves[i].Phase) * Math.PI / 180);
        return h;
    }

    /// <summary>Metres the drawn sea stands above its baked level (the boezem); never below it.</summary>
    public static double Lift(double level) => Math.Max(0, 0.93 + 0.55 * level);

    /// <summary>0 at high water, 1 at the lowest low water.</summary>
    public static double Lowness(TideStation station, double level) =>
        Math.Clamp((station.Highest - level) / (station.Highest - station.Lowest), 0, 1);
}
