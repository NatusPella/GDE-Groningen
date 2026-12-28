namespace Gde.Ui;

/// <summary>A boat making waves: where it is, the direction it sails and how high its wave stands beside the hull.</summary>
public readonly record struct WakeSource(double X, double Y, double CosHeading, double SinHeading, double Strength);

/// <summary>
/// The wake as a field of waves (kielzogveld.js): behind a fast boat a V that dies out with the distance and lifts what
/// floats in it. Only what is drawn moves; the simulation keeps its boats level.
/// </summary>
public static class WakeField
{
    public const int Most = 4;
    public const double Reach = 70, Spread = 0.36, Top = 0.22, MinSpeed = 5;

    public static double Strength(double speed, double length) =>
        speed < MinSpeed ? 0 : Math.Min(Top, 0.55 * 0.12 * Math.Sqrt(Math.Max(1, length)) * Math.Min(1.6, speed / 6));

    public static double Height(in WakeSource w, double x, double y)
    {
        double dx = x - w.X, dy = y - w.Y, behind = -(dx * w.CosHeading + dy * w.SinHeading);
        if (behind < 0.8 || behind > Reach) return 0;
        var aside = Math.Abs(-dx * w.SinHeading + dy * w.CosHeading);
        var arm = behind * Spread + 1.4;
        if (aside > arm + 1.6) return 0;
        var crest = Math.Max(0, 1 - Math.Abs(aside - arm) * 0.7);
        var across = 0.6 + 0.4 * Math.Cos(behind * 0.9 - 1.2);
        return w.Strength * across * (0.5 + 0.5 * crest) / (1 + behind * 0.07);
    }
}
