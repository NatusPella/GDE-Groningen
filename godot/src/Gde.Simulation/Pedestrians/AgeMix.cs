namespace Gde.Pedestrians;

/// <summary>The kind of spot, for who walks there (leeftijdverdeling.js plekVoorWijk).</summary>
public enum AgePlace { Standard, Centre, StudentQuarter, Nightlife, Residential, Park }

/// <summary>
/// Who walks where and when: three age groups by neighbourhood, hour, weekday and kind of spot
/// (leeftijdverdeling.js). Pure.
/// </summary>
public static class AgeMix
{
    public static double TimeFactor(AgeGroup group, double hour)
    {
        var h = Rhythm.Normalise(hour);
        bool night = h is >= 23 or < 5.5, late = h is >= 21 and < 23, early = h is >= 5.5 and < 8;
        return group switch
        {
            AgeGroup.Student => night ? 0.5 : late ? 1.2 : early ? 0.5 : h < 11 ? 0.7 : h is >= 14 and < 21 ? 1.3 : 1,
            AgeGroup.Elderly => night ? 0.05 : late ? 0.25 : early ? 0.8 : h is >= 9 and < 17 ? 1.4 : 1,
            _ => night ? 0.5 : late ? 0.8 : 1,
        };
    }

    /// <summary>Student, adult and elderly factor of a spot. Weekday 0 is Sunday.</summary>
    public static (double Student, double Adult, double Elderly) PlaceFactor(AgePlace place, double hour, int weekday)
    {
        var u = Rhythm.Normalise(hour);
        var weekend = weekday is 0 or 6;
        return place switch
        {
            AgePlace.Residential => (0.7, 1, 1.2),
            AgePlace.Centre => (1.6, 1, 0.9 * (u >= 20 ? 0.5 : 1)),
            AgePlace.StudentQuarter => (3.2, 0.8, 0.4),
            AgePlace.Park => ((u is >= 13 and < 22 ? 2.4 : 1.2) * (weekend ? 1.3 : 1), 1, 1.8),
            AgePlace.Nightlife => ((u >= 21 || u < 5 ? 3.5 : 1.5) * (weekday is 5 or 6 or 0 && (u >= 21 || u < 5) ? 1.3 : 1), 1, u >= 22 || u < 6 ? 0.12 : 0.4),
            _ => (1, 1, 1),
        };
    }

    /// <summary>The shares of the three groups, summing to 1. The base shares come from who lives there.</summary>
    public static (double Student, double Adult, double Elderly) Shares(double student, double adult, double elderly, double hour, int weekday, AgePlace place)
    {
        var f = PlaceFactor(place, hour, weekday);
        var s = student * TimeFactor(AgeGroup.Student, hour) * f.Student;
        var a = adult * TimeFactor(AgeGroup.Adult, hour) * f.Adult;
        var e = elderly * TimeFactor(AgeGroup.Elderly, hour) * f.Elderly;
        var total = s + a + e;
        return total > 0 ? (s / total, a / total, e / total) : (0.2, 0.64, 0.16);
    }
}
