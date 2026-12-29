namespace Gde.Ui;

/// <summary>
/// Why a star was given, as a sign beside the words (game/js/wantedwhyicon.js): a walker, a witness, damage, a shot,
/// traffic, a burglary, the police or drink. Null for a notice that is no reason for a star.
/// </summary>
public static class WantedWhyIcons
{
    private const string Prefix = "police.why.";

    public static string? For(string key) => !key.StartsWith(Prefix, StringComparison.Ordinal) ? null : key[Prefix.Length..] switch
    {
        "pedestrian" => "person-simple-walk",
        "witness" or "secondShot" or "theft" or "refused" => "eye",
        "rampage" => "car-profile",
        "gunfire" => "warning",
        "cyclePath" or "footwayCar" or "footwayBike" or "motorway" or "noEntry" => "path",
        "burglary" => "lock-simple-open",
        "drunk" => "beer-stein",
        _ => "police-car",
    };
}
