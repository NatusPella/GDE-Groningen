namespace Gde.Ui;

/// <summary>
/// The picture cards of a big release, on the news page below the lines of the version: for its own releases and for
/// who comes from before it.
/// </summary>
public static class NewsCards
{
    /// <summary>The release the cards are about.</summary>
    public static readonly Version About = new(0, 75, 0);

    /// <summary>One card each: the picture data-src/news/{id}.jpg and the texts news.{id}.title and news.{id}.text.</summary>
    public static readonly string[] Ids = ["engine", "province", "traffic", "weather", "photo", "together"];

    /// <param name="seen">The version that was seen last; empty when none was stored.</param>
    /// <param name="returning">There is a saved game or the old desktop app was used on this computer.</param>
    public static bool Due(string seen, string current, bool returning) =>
        Number(current) is { } now && now >= About && (Number(seen) is { } before ? before < About : returning);

    /// <summary>Whether the news page shows the cards.</summary>
    public static bool Shown(string seen, string current, bool returning) =>
        Due(seen, current, returning) || Number(current) is not { } now || (now.Major == About.Major && now.Minor == About.Minor);

    // "v0.75.0" or "0.75.0-rc1"; null for a build from the repository
    private static Version? Number(string text) =>
        Version.TryParse(text.TrimStart('v').Split('-', '+')[0], out var version) ? version : null;
}
