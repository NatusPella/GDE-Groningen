using Gde.Core;

namespace Gde.Environment;

/// <summary>A day of the game calendar that has something going on. Days are numbers; day 1 is the first of the summer.</summary>
public sealed partial record SpecialDay(string Id, int From, int To, int Weekdays, int Rank, string Icon, bool Open, bool HasCard)
{
    public TextKey Name => new($"env.day.{Id}.name");
    public TextKey CardTitle => new($"env.day.{Id}.title");
    public TextKey CardBody => new($"env.day.{Id}.body");

    public bool On(int day) => Weekdays != 0 ? (Weekdays & (1 << Calendar.WeekdayOf(day))) != 0 : day >= From && day <= To;
}

/// <summary>One Groningen summer (game/js/calendar.js). The player never sees a date; it is internal.</summary>
public static class Calendar
{
    public const int LastSummerDay = 40;
    public const int OntzetDay = 15;
    public const int EpilogueDay = 29;
    private const int SunHoldDay = 19; // from 1 September the sun stays where it was: it remains summer
    private static readonly DateOnly First = new(2026, 8, 14);

    public static DateOnly DateOf(int day) => First.AddDays(day - 1);

    /// <summary>0 is Sunday.</summary>
    public static int WeekdayOf(int day) => (int)DateOf(day).DayOfWeek;

    public static bool IsNazomer(int day) => day > LastSummerDay;

    public static double SunDeclinationDegrees(int day)
    {
        var dayOfYear = DateOf(Math.Clamp(day, 1, SunHoldDay)).DayOfYear;
        return 23.44 * Math.Sin(2 * Math.PI * (284 + dayOfYear) / 365.0);
    }

    /// <summary>The most important special day, or null. Allocation free.</summary>
    public static SpecialDay? Special(int day)
    {
        SpecialDay? best = null;
        for (var i = 0; i < SpecialDay.All.Count; i++)
        {
            var s = SpecialDay.All[i];
            if (s.Open && s.On(day) && (best is null || s.Rank > best.Rank)) best = s;
        }
        return best;
    }

    /// <summary>All special days on a day, most important first.</summary>
    public static IEnumerable<SpecialDay> SpecialsOn(int day) => SpecialDay.All.Where(s => s.Open && s.On(day)).OrderByDescending(s => s.Rank);

    /// <summary>Coming special days (today included), without the weekly market.</summary>
    public static IEnumerable<SpecialDay> Upcoming(int day, int count = 4) =>
        SpecialDay.All.Where(s => s.Open && s.Weekdays == 0 && s.To >= day)
            .OrderBy(s => Math.Max(s.From, day)).ThenByDescending(s => s.Rank).Take(count);
}
