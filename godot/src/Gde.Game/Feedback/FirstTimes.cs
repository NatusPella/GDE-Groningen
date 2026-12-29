namespace Gde.Game.Feedback;

/// <summary>
/// "Eerste keer" (game/js/eerstekeer.js): one short joke the first time somebody does something new. Kept with the
/// lessons already seen, so per device and per player, never in a save and never over the net.
/// </summary>
public static class FirstTimes
{
    public const string Purchase = "eerste-koop";

    public static string ForShop(string shop) => shop switch
    {
        "kleding" => "eerste-kleding",
        "kapper" => "eerste-kapper",
        "tuning" or "spuit" or "fietsenmaker" => "eerste-tuning",
        "super" => "eerste-super",
        "snack" => "eerste-snack",
        "fietsen" => "eerste-fietsen",
        "jacht" => "eerste-jacht",
        "garagebox" => "eerste-garagebox",
        _ => "eerste-winkel",
    };

    public static string TextId(string id) => "first." + id;

    /// <summary>True the first time; <paramref name="seenNow"/> is then the list with this one in it.</summary>
    public static bool Take(string id, string seen, out string seenNow)
    {
        seenNow = seen;
        if (seen.Split(',').Contains(id)) return false;
        seenNow = seen.Length == 0 ? id : seen + "," + id;
        return true;
    }
}
