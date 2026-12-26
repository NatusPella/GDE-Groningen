namespace Gde.Pedestrians;

public enum DestinationKind { Work, School, Station, Stop, Shop, Food, Park, Nightlife, Home }

/// <summary>Daily rhythm and busyness, ported from dailyrhythm.js, simlagen.js and pedestrians.js. Pure functions.</summary>
public static class Rhythm
{
    private static readonly double[] PartEnd = [5.5, 7, 9.3, 11.5, 13.5, 16.3, 18.5, 22, 24];

    // parts: night, early, morning rush, morning, lunch, afternoon, evening rush, evening, late
    private static readonly double[][] Weekday =
    [
        [0.3, 0, 0.3, 0, 0, 0.5, 0, 3, 4], [4, 0.5, 3, 2.5, 0.3, 0.3, 0.4, 0, 0.5], [5, 3, 3.5, 3, 0.5, 0.4, 0.3, 0, 0.3],
        [2, 1, 1.2, 1.2, 3, 1, 1, 0, 0.8], [0.8, 0.6, 0.6, 0.6, 2.5, 4, 1.5, 0, 0.5], [1.2, 0.8, 1, 1, 3.5, 1.8, 1.5, 0, 0.8],
        [0.6, 0.3, 3, 3, 2, 1.5, 0.8, 0.2, 3.5], [0.2, 0, 0.6, 0.6, 0.6, 4, 2, 1.2, 2], [0, 0, 0.5, 0.3, 0, 1.5, 0.3, 3, 3.5],
    ];

    private static readonly double[][] Weekend =
    [
        [0, 0, 0.3, 0, 0, 0.6, 0, 4, 3.5], [0.6, 0, 0.8, 0.6, 0.6, 0.4, 1.2, 0, 1.5], [0.6, 0, 1, 1, 2, 1, 2, 0, 1.5],
        [0.4, 0, 1, 1, 4, 1.5, 2.5, 0, 1], [0.3, 0, 0.8, 0.8, 4, 4, 2.5, 0, 0.6], [0.3, 0, 1, 1, 4.5, 2.5, 3, 0, 0.8],
        [0.2, 0, 1.5, 1.5, 1.5, 3, 1.5, 0.5, 2], [0, 0, 0.6, 0.6, 0.3, 4.5, 1.5, 2, 1.5], [0, 0, 0.4, 0.3, 0, 1.5, 0.2, 4, 2.5],
    ];

    private static readonly double[] Pace = [1.05, 1.1, 1.18, 1, 1, 0.96, 1.1, 0.9, 0.95];
    private static readonly double[] DayGroup = [0, 0, 0.04, 0.12, 0.22, 0.2, 0.14, 0.18, 0];

    public static double Normalise(double hour) => (hour % 24 + 24) % 24;

    public static int Part(double hour)
    {
        var h = Normalise(hour);
        for (var i = 0; i < PartEnd.Length; i++)
            if (h < PartEnd[i]) return i;
        return PartEnd.Length - 1;
    }

    /// <summary>0 is Sunday.</summary>
    public static int WeekdayOfDay(int day) => ((5 + day - 1) % 7 + 7) % 7;

    // after midnight the night still belongs to the evening before
    public static int EffectiveWeekday(double hour, int day) => Normalise(hour) < 6 ? (WeekdayOfDay(day) + 6) % 7 : WeekdayOfDay(day);

    public static bool IsWeekend(double hour, int day) => EffectiveWeekday(hour, day) is 0 or 6;

    public static DestinationKind PickDestination(double hour, int day, double roll)
    {
        var weights = (IsWeekend(hour, day) ? Weekend : Weekday)[Part(hour)];
        var total = 0.0;
        for (var i = 0; i < weights.Length; i++) total += weights[i];
        var left = roll * total;
        for (var i = 0; i < weights.Length; i++)
        {
            left -= weights[i];
            if (left < 0) return (DestinationKind)i;
        }
        return DestinationKind.Home;
    }

    public static double PaceAt(double hour, int day) => IsWeekend(hour, day) ? Math.Min(Pace[Part(hour)], 1) * 0.96 : Pace[Part(hour)];

    public static double NightlifeScale(double hour, int day)
    {
        var part = Part(hour);
        if (part is not (7 or 8 or 0)) return 0;
        var busy = EffectiveWeekday(hour, day) is 4 or 5 or 6;
        if (part == 7) return Normalise(hour) < 21 ? 0 : busy ? 0.6 : 0.3;
        return busy ? 1 : 0.65;
    }

    /// <summary>Share of the walkers standing in a chatting group.</summary>
    public static double DayGroupShare(double hour, int day, double wet)
    {
        var share = DayGroup[Part(hour)];
        var weekday = EffectiveWeekday(hour, day);
        var h = Normalise(hour);
        if (weekday is 2 or 5 or 6 && h is >= 9 and < 17) share *= 1.6; // market days
        if (weekday is 0 or 6) share *= 1.3;
        return share * (1 - 0.85 * Math.Clamp(wet, 0, 1));
    }

    /// <summary>Share of the full crowd that is out at this hour, with a ramp of an hour around day and night.</summary>
    public static double HourFactor(double hour, int day, bool centre, double wet)
    {
        var h = Normalise(hour);
        var night = centre ? 0.7 : 0.25;
        var factor = h < 7 ? night : h < 8 ? night + (1 - night) * (h - 7) : h < 22 ? 1 : h < 23 ? 1 - (1 - night) * (h - 22) : night;
        if (IsWeekend(hour, day) && h is >= 6 and < 10) factor *= 0.7;
        return factor * (1 - Math.Clamp(wet, 0, 1) * (centre ? 0.35 : 0.5));
    }
}
