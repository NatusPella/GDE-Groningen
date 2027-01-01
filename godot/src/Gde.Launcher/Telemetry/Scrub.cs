using System.Text.RegularExpressions;

namespace Gde.Telemetry;

/// <summary>
/// Takes what can point at a person out of an error message before it leaves the computer: paths, addresses, e-mail,
/// quoted text (that is where names stand) and the names of the user and the machine. Rather too much than too little.
/// </summary>
public static partial class Scrub
{
    public const int MaxMessage = 300;

    [GeneratedRegex(@"\b[a-z][a-z0-9+.\-]*://[^\s'""<>)]+", RegexOptions.IgnoreCase)]
    private static partial Regex Urls();

    [GeneratedRegex(@"[^\s@'""<>()]+@[^\s@'""<>()]+\.[^\s@'""<>()]+")]
    private static partial Regex Mail();

    // folder names hold spaces, so a path runs to the end of the line, a quote or a colon
    [GeneratedRegex(@"(?:\b[a-z]:[\\/]|\\\\)[^:*?""'<>|\r\n]*", RegexOptions.IgnoreCase)]
    private static partial Regex WindowsPaths();

    [GeneratedRegex(@"(?<![\w.<>])/(?:[^/:'""\r\n]+/)+[^:'""\r\n]*|(?<![\w.<>])~/[^:'""\r\n]*")]
    private static partial Regex UnixPaths();

    // an apostrophe inside a word (can't) opens or closes nothing
    [GeneratedRegex(@"(?<!\p{L})'[^'\r\n]*'(?!\p{L})|""[^""\r\n]*""|[‘“„][^’”\r\n]*[’”]")]
    private static partial Regex Quoted();

    [GeneratedRegex(@"\b\d{1,3}(?:\.\d{1,3}){3}\b|(?<![\w:])(?:[0-9a-f]{0,4}:){3,7}[0-9a-f]{0,4}(?![\w:])", RegexOptions.IgnoreCase)]
    private static partial Regex Addresses();

    [GeneratedRegex(@"^[a-z0-9_.:\-]{1,64}$", RegexOptions.IgnoreCase)]
    private static partial Regex Ids();

    /// <summary>A content id (step, activity, film). Anything else, such as free text, is not one.</summary>
    public static bool IsId(string? text) => text is not null && Ids().IsMatch(text);

    public static string Message(string text, IEnumerable<string>? names = null)
    {
        text = Urls().Replace(text, "<url>");
        text = Mail().Replace(text, "<email>");
        text = Quoted().Replace(text, "'…'");
        text = WindowsPaths().Replace(text, "<pad>");
        text = UnixPaths().Replace(text, "<pad>");
        text = Addresses().Replace(text, "<adres>");
        text = Names(text, names ?? OwnNames());
        return text.Length > MaxMessage ? text[..MaxMessage] : text;
    }

    public static string Names(string text, IEnumerable<string> names)
    {
        foreach (var name in names)
            if (name.Length > 1)
                text = Regex.Replace(text, $@"(?<![\p{{L}}\d]){Regex.Escape(name)}(?![\p{{L}}\d])", "<naam>", RegexOptions.IgnoreCase);
        return text;
    }

    public static IEnumerable<string> OwnNames() => [Environment.UserName, Environment.MachineName];
}
