using System.Globalization;

namespace Gde.Core;

/// <summary>
/// The culture of everything a player reads. A web build runs with invariant globalization, where asking for
/// "nl-NL" throws; there the parts the game uses are filled in by hand.
/// </summary>
public static class DutchCulture
{
    public static readonly CultureInfo Culture = Find();

    private static CultureInfo Find()
    {
        try { return CultureInfo.GetCultureInfo("nl-NL"); }
        catch (CultureNotFoundException) { return Build(); }
    }

    /// <summary>Numbers and dates as nl-NL writes them, without the culture data of the system.</summary>
    public static CultureInfo Build()
    {
        var culture = (CultureInfo)CultureInfo.InvariantCulture.Clone();
        var numbers = culture.NumberFormat;
        numbers.NumberDecimalSeparator = numbers.CurrencyDecimalSeparator = numbers.PercentDecimalSeparator = ",";
        numbers.NumberGroupSeparator = numbers.CurrencyGroupSeparator = numbers.PercentGroupSeparator = ".";
        var dates = culture.DateTimeFormat;
        dates.DayNames = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];
        dates.AbbreviatedDayNames = ["zo", "ma", "di", "wo", "do", "vr", "za"];
        dates.MonthNames = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december", ""];
        dates.MonthGenitiveNames = dates.MonthNames;
        dates.AbbreviatedMonthNames = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec", ""];
        dates.AbbreviatedMonthGenitiveNames = dates.AbbreviatedMonthNames;
        dates.ShortDatePattern = "dd-MM-yyyy";
        dates.LongDatePattern = "dddd d MMMM yyyy";
        dates.ShortTimePattern = "HH:mm";
        dates.LongTimePattern = "HH:mm:ss";
        return CultureInfo.ReadOnly(culture);
    }
}
