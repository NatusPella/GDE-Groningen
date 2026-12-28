namespace Gde.Saving;

/// <summary>
/// A record id of the JavaScript game as this game knows it: the difficulty comes out of the prefix
/// ("difficulty:uitdagend:padel", difficulty.js) and golf and fierljeppen get the id of their activity.
/// </summary>
public static class OldRecords
{
    public const string Standard = "standaard";

    public static (string Id, string Mode) Split(string key)
    {
        var (id, mode) = (key, Standard);
        if (key.Split(':', 3) is ["difficulty", var level, var rest] && level is "ontspannen" or "uitdagend") (id, mode) = (rest, level);
        if (id.StartsWith("golf-range-", StringComparison.Ordinal) || id.StartsWith("golf-midget-", StringComparison.Ordinal)) id = id["golf-".Length..];
        else if (id == "fierljep") id = "fierljep-duel";
        return (id, mode);
    }
}
