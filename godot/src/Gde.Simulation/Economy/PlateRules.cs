using System.Text.RegularExpressions;

namespace Gde.Economy;

/// <summary>
/// A number plate of one's own (game/js/vehiclelook.js cleanPlate): invented text of at most eight signs. Nothing that
/// could be a real Dutch plate, no swearing and no brands.
/// </summary>
public static partial class PlateRules
{
    public const int Most = 8;

    [GeneratedRegex("KUT|LUL|HOER|NSB|FUCK|SHIT|NAZI|HITLER|SS\\b|ISIS|BMW|AUDI|FORD|OPEL|VOLVO|FIAT|MERC|TESLA|SEAT|MAZDA|TOYOTA")]
    private static partial Regex Banned();
    [GeneratedRegex("^[A-Z0-9]{2}-[A-Z0-9]{2}-[A-Z0-9]{2}$")]
    private static partial Regex Real();

    /// <summary>The text as a plate carries it, or empty when it may not be.</summary>
    public static string Clean(string? text)
    {
        if (text is null) return "";
        var kept = new string([.. text.ToUpperInvariant().Where(c => c is >= 'A' and <= 'Z' or >= '0' and <= '9' or ' ' or '-')]);
        var full = string.Join(' ', kept.Split(' ', StringSplitOptions.RemoveEmptyEntries));
        if (Banned().IsMatch(full.Replace(" ", "").Replace("-", ""))) return "";
        var plate = full.Length > Most ? full[..Most].TrimEnd() : full;
        return Real().IsMatch(plate) ? "" : plate;
    }
}
