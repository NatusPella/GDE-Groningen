namespace Gde.Ui;

/// <summary>"Wat is er nieuw" (game/js/whatsnew.js): shown once when this computer last ran another version.</summary>
public static class WhatsNew
{
    public const int MostLines = 40;

    /// <param name="seen">The version that was seen last; empty when none was stored.</param>
    /// <param name="returning">There is a saved game: somebody who played before this was remembered.</param>
    public static bool Due(string seen, string current, bool returning) =>
        current.Length > 0 && current != "dev" && (seen.Length > 0 ? seen != current : returning);

    /// <summary>The lines of the newest released version of the changelog, without the leading dash.</summary>
    public static (string Version, List<string> Lines) Latest(string changelog)
    {
        var version = "";
        var lines = new List<string>();
        foreach (var raw in changelog.Split('\n'))
        {
            var line = raw.TrimEnd('\r', ' ');
            if (line.StartsWith("## [", StringComparison.Ordinal))
            {
                if (version.Length > 0) break;
                var end = line.IndexOf(']');
                if (end > 4 && char.IsDigit(line[4])) version = line[4..end];
            }
            else if (version.Length > 0 && line.StartsWith("- ", StringComparison.Ordinal) && lines.Count < MostLines)
                lines.Add(line[2..].Replace("**", "").Replace("`", ""));
        }
        return (version, lines);
    }
}
