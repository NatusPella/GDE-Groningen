using System.Text.RegularExpressions;

namespace Gde.Game.Menu;

/// <summary>
/// The error file made fit to show and copy (game/js/errorlog.js): the last lines, without the player's own folder or
/// name and without network addresses. Engine free.
/// </summary>
public static partial class ErrorReport
{
    public const int Lines = 30, Width = 200;

    [GeneratedRegex(@"\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b")]
    private static partial Regex Address();

    [GeneratedRegex(@"(?i)([\\/](?:Users|home)[\\/])[^\\/:\r\n]+")]
    private static partial Regex UserFolder();

    public static List<string> Clean(IReadOnlyList<string> lines, string userName)
    {
        var shown = new List<string>(Lines);
        for (var i = Math.Max(0, lines.Count - Lines); i < lines.Count; i++)
        {
            var line = Address().Replace(UserFolder().Replace(lines[i], "$1~"), "x.x.x.x");
            if (userName.Length > 2) line = line.Replace(userName, "~", StringComparison.OrdinalIgnoreCase);
            shown.Add(line.Length > Width ? line[..Width] + "…" : line);
        }
        return shown;
    }
}
