namespace Gde.Cutscenes;

/// <summary>The vehicles a film puts on the ground: which one of the fleet, and how much room it takes.</summary>
public static class FilmVehicles
{
    /// <summary>The vehicle of the register for a prop kind, or null when the kind is not a road vehicle.</summary>
    public static string? Id(string kind) => kind switch
    {
        "auto" => "escapade", "politie" => "politie", "bakkie" => "laadbak", "bestelbus" => "klusbus", "kantoorwagen" => "bezorgbus",
        "limo" => "trekkerlimo", "snackwagen" => "fjordfrituur", "streekbus" => "streekbus", "tankwagen" => "tankwagen", "trekker" => "trekker",
        "scooter" => "snorscooter", "fiets" => "stadsfiets", "taxi" => "taxi",
        _ => null,
    };

    /// <summary>Metres along and across the facing of the prop; null for what is no obstacle of that size.</summary>
    public static (double Long, double Wide)? Size(string kind) => kind switch
    {
        "auto" or "taxi" => (4, 1.65), "politie" => (4.3, 1.8), "bakkie" => (5.2, 1.95), "bestelbus" or "kantoorwagen" => (5, 2),
        "limo" => (5.6, 2), "snackwagen" => (5.4, 2.1), "streekbus" => (12, 2.55), "tankwagen" => (7.2, 2.35), "trekker" => (4.3, 2.3),
        "frituuraanhanger" => (2.8, 1.7), "botsauto" => (1.8, 1.3), "scooter" => (1.7, 0.62), "stoptrein" => (17.5, 2.9),
        _ => null,
    };
}
