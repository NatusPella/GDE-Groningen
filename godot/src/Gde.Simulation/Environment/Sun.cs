namespace Gde.Environment;

public enum DayPhase { Day, Twilight, Night }

public enum DayPart { Night, Dawn, Morning, Day, Evening, Dusk }

/// <summary>The one definition of night, by the sun (game/js/sunrules.js, weerdag.js). Pure.</summary>
public static class Sun
{
    public const double NightOn = 0.5;
    private const double Latitude = 53.2 * Math.PI / 180;
    private const double SummerStretch = 1.55;

    public static double SmoothStep(double a, double b, double x)
    {
        var t = Math.Clamp((x - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
    }

    /// <summary>The sun runs with the clock around midday and is pulled towards the day at the edges.</summary>
    public static double SolarHour(double hour)
    {
        var d = DayClock.WrapHour(hour) - 12;
        return 12 + Math.Sign(d) * Math.Pow(Math.Abs(d) / 12, SummerStretch) * 12;
    }

    public static double HourAngle(double solarHour) => (solarHour - 12) * 15 * Math.PI / 180;

    public static double ElevationDegrees(double hour, double declinationDegrees)
    {
        var dec = declinationDegrees * Math.PI / 180;
        var s = Math.Sin(Latitude) * Math.Sin(dec) + Math.Cos(Latitude) * Math.Cos(dec) * Math.Cos(HourAngle(SolarHour(hour)));
        return Math.Asin(Math.Clamp(s, -1, 1)) * 180 / Math.PI;
    }

    /// <summary>0 by day, 1 deep in the night, smooth in the twilight.</summary>
    public static double NightFactor(double elevationDegrees) => SmoothStep(4, -8, elevationDegrees);

    public static DayPhase Phase(double nightFactor) => nightFactor > NightOn ? DayPhase.Night : nightFactor > 0 ? DayPhase.Twilight : DayPhase.Day;

    public static DayPart Part(double hour, double elevationDegrees)
    {
        if (NightFactor(elevationDegrees) > NightOn) return DayPart.Night;
        var morning = DayClock.WrapHour(hour) < 12;
        if (elevationDegrees < 4) return morning ? DayPart.Dawn : DayPart.Dusk;
        if (elevationDegrees < 18) return morning ? DayPart.Morning : DayPart.Evening;
        return DayPart.Day;
    }
}
