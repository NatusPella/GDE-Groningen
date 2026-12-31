namespace Gde.Ui;

/// <summary>
/// "Wat is er nieuw": the main menu has a button for it, with a dot until the news of this version has been opened.
/// What it shows is the changelog section of exactly this version.
/// </summary>
public static class WhatsNew
{
    public const int MostLines = 40;

    /// <summary>Whether the button carries a dot, and the version to remember as seen.</summary>
    /// <param name="seen">The version whose news was seen last; empty when none was stored.</param>
    /// <param name="returning">There is a saved game: somebody who played before this was remembered.</param>
    /// <param name="something">This version has something to show.</param>
    public static (bool Dot, string Seen) AtStart(string seen, string current, bool returning, bool something)
    {
        if (current.Length == 0 || current == "dev" || seen == current) return (false, seen);
        // to a new player nothing is new, and a version without news leaves nothing to open
        if ((seen.Length == 0 && !returning) || !something) return (false, current);
        return (true, seen);
    }

    /// <summary>The lines of the section of this version, without the leading dash; empty when it has none.</summary>
    public static List<string> For(string changelog, string version)
    {
        var exact = version.TrimStart('v');
        var lines = Section(changelog, v => v == exact).Lines;
        // a trial build ("0.76.0-rc1") carries the notes of the version it becomes
        return lines.Count > 0 ? lines : Section(changelog, v => v == exact.Split('-', '+')[0]).Lines;
    }

    /// <summary>The newest released version of the changelog, for a build from the repository.</summary>
    public static (string Version, List<string> Lines) Latest(string changelog) => Section(changelog, _ => true);

    private static (string Version, List<string> Lines) Section(string changelog, Func<string, bool> wanted)
    {
        var version = "";
        var lines = new List<string>();
        var open = false;
        foreach (var raw in changelog.Split('\n'))
        {
            var line = raw.TrimEnd('\r', ' ');
            if (line.StartsWith("## [", StringComparison.Ordinal))
            {
                if (version.Length > 0) break;
                var end = line.IndexOf(']');
                if (end > 4 && char.IsDigit(line[4]) && wanted(line[4..end])) version = line[4..end];
                open = false;
            }
            else if (version.Length == 0) continue;
            else if (line.StartsWith("- ", StringComparison.Ordinal))
            {
                open = lines.Count < MostLines;
                if (open) lines.Add(Plain(line[2..]));
            }
            // a bullet goes on over indented lines
            else if (open && line.Length > 0 && char.IsWhiteSpace(line[0])) lines[^1] += " " + Plain(line.TrimStart());
            else open = false;
        }
        return (version, lines);
    }

    private static string Plain(string text) => text.Replace("**", "").Replace("`", "");
}
