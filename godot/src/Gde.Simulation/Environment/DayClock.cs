namespace Gde.Environment;

/// <summary>
/// Long days, short nights: the clock runs faster at night and a little slower by day, while a game day
/// stays <see cref="DaySeconds"/> real seconds (game/js/clockpace.js). "Day second" is the real second since
/// midnight; "hour" is the clock the player reads.
/// </summary>
public static class DayClock
{
    public const double DaySeconds = 24 * 60;
    public const double StartHour = 17.5;
    private const double Night = 2.5, Edge = 1.6;

    // from, to, tempo (game hours per real minute); 0 = what is left for the day
    private static readonly (double From, double To, double Rate)[] Parts = Build();
    private static readonly double[] Start = Starts();

    private static (double, double, double)[] Build()
    {
        (double From, double To, double Rate)[] parts = [(0, 4, Night), (4, 5, Edge), (5, 22.5, 0), (22.5, 23.5, Edge), (23.5, 24, Night)];
        double fixedSeconds = 0;
        foreach (var p in parts)
            if (p.Rate > 0) fixedSeconds += (p.To - p.From) * 60 / p.Rate;
        var dayRate = 17.5 * 60 / (DaySeconds - fixedSeconds);
        for (var i = 0; i < parts.Length; i++)
            if (parts[i].Rate == 0) parts[i].Rate = dayRate;
        return parts;
    }

    private static double[] Starts()
    {
        var start = new double[Parts.Length];
        double s = 0;
        for (var i = 0; i < Parts.Length; i++)
        {
            start[i] = s;
            s += (Parts[i].To - Parts[i].From) * 60 / Parts[i].Rate;
        }
        return start;
    }

    public static double Wrap(double value, double period) => (value % period + period) % period;

    /// <summary>A usable hour in [0, 24); noon for NaN or infinity.</summary>
    public static double WrapHour(double hour) => double.IsFinite(hour) ? Wrap(hour, 24) : 12;

    public static double ToDaySeconds(double hour)
    {
        var h = WrapHour(hour);
        for (var i = 0; i < Parts.Length; i++)
            if (h >= Parts[i].From && h < Parts[i].To) return Start[i] + (h - Parts[i].From) * 60 / Parts[i].Rate;
        return 0;
    }

    public static double ToHour(double daySeconds)
    {
        var t = Wrap(daySeconds, DaySeconds);
        for (var i = Parts.Length - 1; i >= 0; i--)
            if (t >= Start[i]) return Math.Min(Parts[i].To, Parts[i].From + (t - Start[i]) * Parts[i].Rate / 60);
        return 0;
    }
}
