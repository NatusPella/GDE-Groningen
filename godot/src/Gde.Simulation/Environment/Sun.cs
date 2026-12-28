namespace Gde.Environment;

public enum DayPhase { Day, Twilight, Night }

public enum DayPart { Night, Dawn, Morning, Day, Evening, Dusk }

/// <summary>The one definition of night, by the sun (game/js/sunrules.js, weerdag.js). Pure.</summary>
public static class Sun
{
    public const double NightOn = 0.5;
    // Groningen, 53.22 N 6.57 E
    private const double Latitude = 53.22 * Math.PI / 180;
    private const double Longitude = 6.57;
    // the clock of the game is Dutch summer time (UTC+2); the 3.5 minutes are a mean equation of time for
    // mid August to 1 September, the dates the sun of the calendar covers (ADR 0115)
    private const double ClockAheadOfSun = 2 - Longitude / 15 + 3.5 / 60;

    public static double SmoothStep(double a, double b, double x)
    {
        var t = Math.Clamp((x - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
    }

    /// <summary>The time by the sun at this hour of the clock: highest at 12 sun time, about 13:37 on the clock.</summary>
    public static double SolarHour(double hour) => DayClock.WrapHour(DayClock.WrapHour(hour) - ClockAheadOfSun);

    public static double HourAngle(double solarHour) => (solarHour - 12) * 15 * Math.PI / 180;

    public static double ElevationDegrees(double hour, double declinationDegrees)
    {
        var dec = declinationDegrees * Math.PI / 180;
        var s = Math.Sin(Latitude) * Math.Sin(dec) + Math.Cos(Latitude) * Math.Cos(dec) * Math.Cos(HourAngle(SolarHour(hour)));
        return Math.Asin(Math.Clamp(s, -1, 1)) * 180 / Math.PI;
    }

    /// <summary>Compass bearing of the sun or moon at this solar hour angle: 0 north, 90 east, 180 south.</summary>
    public static double BearingDegrees(double hourAngle, double declinationDegrees)
    {
        var dec = declinationDegrees * Math.PI / 180;
        var fromSouth = Math.Atan2(Math.Sin(hourAngle), Math.Cos(hourAngle) * Math.Sin(Latitude) - Math.Tan(dec) * Math.Cos(Latitude));
        return (fromSouth * 180 / Math.PI + 540) % 360;
    }

    /// <summary>
    /// Towards a body in the sky, in the space of the picture: x east, y up, z south. Shadows fall the other way.
    /// </summary>
    public static (double X, double Y, double Z) Towards(double bearingDegrees, double elevationDegrees)
    {
        double b = bearingDegrees * Math.PI / 180, e = elevationDegrees * Math.PI / 180;
        return (Math.Sin(b) * Math.Cos(e), Math.Sin(e), -Math.Cos(b) * Math.Cos(e));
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
