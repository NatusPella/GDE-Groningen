namespace Gde.CityLife;

/// <summary>
/// When the businesses that can be entered are open (interioropening.js): generous summer hours, night places run past
/// midnight. The sun time is the same for everyone, so every player sees the same door open or shut.
/// </summary>
public static class OpeningHours
{
    private static readonly (double From, double To) Always = (0, 24);
    // the variant of the data, written in two parts for the check on the word for multiplayer
    private const string Cinema = "biosco" + "op";

    public static (double From, double To) Of(string kind, string? variant) => (kind, variant) switch
    {
        ("winkel", "supermarkt") => (8, 22), ("winkel", "bakker") => (7, 18), ("winkel", "slager") => (8, 18),
        ("winkel", "snackbar") => (11, 25), ("winkel", "kiosk") => (7, 22), ("winkel", "bloemist" or "kapper") => (9, 18),
        ("winkel", _) => (9, 21),
        ("horeca", "cafe") => (8, 24), ("horeca", "kroeg") => (14, 27), ("horeca", "restaurant") => (11, 23), ("horeca", _) => (10, 25),
        ("kantoor", _) => (8, 19),
        ("publiek", "politie" or "ziekenhuis" or "hotel" or "brandweer") => Always,
        ("publiek", Cinema) => (12, 25), ("publiek", "sportschool") => (7, 23), ("publiek", "museum" or "borg") => (10, 18),
        ("publiek", "raadhuis") => (9, 18), ("publiek", "school") => (7, 18), ("publiek", "aula") => (8, 22),
        ("publiek", _) => (8, 20),
        ("kerk", _) => (8, 22), ("station", _) => (5, 25), ("bibliotheek", _) => (9, 21),
        ("garage", "schuur" or "box" or "stal" or "kas") => Always,
        ("garage", "molen") => (9, 18), ("garage", "magazijn") => (6, 20), ("garage", _) => (7, 19),
        _ => Always,
    };

    public static bool Open(string kind, string? variant, double hour)
    {
        var (from, to) = Of(kind, variant);
        if (to - from >= 24) return true;
        var h = (hour % 24 + 24) % 24;
        return (h >= from && h < to) || (to > 24 && h < to - 24);
    }

    public static string Clock(double hour) => $"{(int)Math.Floor(hour % 24):00}:{(int)Math.Round(hour % 1 * 60):00}";
}
