namespace Gde.Pedestrians;

/// <summary>
/// The daily events with people (worldlife.js): market, street artist, student party, fair, walking group, joggers and
/// tourists. Which run follows from the day, the hour and the weather, so everyone sees the same.
/// </summary>
public static class DayEvents
{
    public const int MaxFigures = 80;

    /// <summary>Spot: offset from the place; Wet: share of the figures that stays in rain.</summary>
    public sealed record DayEvent(string Id, string Place, double Dx, double Dy, double Radius, double Wet, Pose Pose);

    public static readonly DayEvent[] All =
    [
        new("markt", "vismarkt", 0, 0, 22, 0.5, Pose.HandOver),
        new("artiest", "grotemarkt", 6, -4, 7, 0, Pose.Clap),
        new("studentenfeest", "plantsoen", 26, 8, 11, 0.7, Pose.Drink),
        new("kermis", "nieuwemarkt", 0, 0, 15, 0.5, Pose.Gesture),
        new("wandelgroep", "plantsoen", -20, 6, 26, 0, Pose.Talk),
        new("hardloper", "plantsoen", 0, 0, 40, 0.6, Pose.None),
        new("toerist", "grotemarkt", -8, 10, 12, 0.6, Pose.Photo),
    ];

    /// <summary>How many figures the event has now; 0 when it is not on.</summary>
    public static int Count(DayEvent e, int day, double hour, double wetness)
    {
        var h = Rhythm.Normalise(hour);
        // the small hours belong to the evening before
        var count = h < 6 ? Planned(e.Id, day - 1, h + 24) : 0;
        if (count == 0) count = Planned(e.Id, day, h);
        return wetness > 0.35 ? (int)Math.Round(count * e.Wet) : count;
    }

    private static int Planned(string id, int day, double h)
    {
        var weekday = Rhythm.WeekdayOfDay(day);
        bool In(double from, double to) => h >= from && h < to;
        switch (id)
        {
            case "markt":
                return weekday is 2 or 5 or 6 && In(8, 17) ? 18 : 0;
            case "artiest":
                var start = 11 + (int)(Roll(day, 13) * 6);
                return Roll(day, 11) < 0.6 && In(start, start + 3) ? 9 : 0;
            case "studentenfeest":
                return Roll(day, 15) < (weekday is 4 or 5 or 6 ? 0.75 : 0.22) && In(20, 26) ? 16 : 0;
            case "kermis":
                return Roll((day + 1) / 3, 16) < 0.34 && In(14, 23.5) ? 20 : 0;
            case "wandelgroep":
                var walk = 9 + (int)(Roll(day, 32) * 3);
                return Roll(day, 31) < 0.55 && In(walk, walk + 2.5) ? 7 : 0;
            case "hardloper":
                return Roll(day, 41) < 0.8 && (In(6, 9) || In(17.5, 20)) ? 5 : 0;
            case "toerist":
                return Roll(day, 51) < 0.85 && In(10, 18) ? 6 : 0;
            default:
                return 0;
        }
    }

    private static double Roll(int day, int channel)
    {
        var x = unchecked(((ulong)(uint)(day + 1) * 0x9E3779B97F4A7C15) ^ ((ulong)(channel + 7) * 0xBF58476D1CE4E5B9));
        x = unchecked((x ^ (x >> 27)) * 0x94D049BB133111EB);
        return ((x ^ (x >> 31)) >> 11) * (1.0 / (1UL << 53));
    }
}
