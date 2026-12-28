namespace Gde.Pedestrians;

/// <summary>
/// Districts with a voice of their own (game/js/wijkstem.js): a greeting there is sometimes about that district.
/// Multiplayer: it follows where the greeting player stands, so each player hears their own.
/// </summary>
public static class DistrictVoices
{
    public const double Chance = 0.35;
    public const int PerDistrict = 3;

    private static readonly Dictionary<string, Gde.Core.TextKey[]> Voices = new[]
    {
        "Binnenstad",
        "Oosterpoort",
        "Paddepoel",
        "Selwerd",
        "Korrewegwijk",
        "Oosterparkwijk",
        "Herewegbuurt",
        "Europapark",
        "Het Blauwe Dorp",
        "Zuiderpark",
        "A-kwartier",
        "Ebbingekwartier",
        "Noorderplantsoenbuurt",
        "Professorenbuurt",
        "Stationsgebied",
        "Westerhaven",
        "Zeeheldenbuurt",
        "Grunobuurt",
        "Damsterdiep",
        "De Hoogte",
        "Hoendiep",
        "Reitdiepswaard",
    }.ToDictionary(name => name, name => Enumerable.Range(0, PerDistrict)
        .Select(i => new Gde.Core.TextKey($"ped.district.{new string([.. name.ToLowerInvariant().Where(char.IsAsciiLetter)])}.{i}")).ToArray());

    public static IEnumerable<Gde.Core.TextKey> All => Voices.Values.SelectMany(v => v);

    /// <summary>The lines of a district, or null where everybody just says hello.</summary>
    public static Gde.Core.TextKey[]? Of(string district) => Voices.GetValueOrDefault(district);
}
