namespace Gde.Ui;

/// <summary>
/// The Dutch under a Gronings or Frisian line (subtitles.js): looked up by the exact text, or by the fragments of
/// it that are known.
/// </summary>
public sealed class DialectHelp(IReadOnlyDictionary<string, string> dutch)
{
    // longest first, so a whole sentence wins over a word in it
    private readonly string[] _keys = [.. dutch.Keys.OrderByDescending(k => k.Length)];

    // longer than this before the colon is a sentence, not a name
    private const int LongestName = 30;

    /// <summary>A subtitle "Name: line" in its two parts; the name is "" without one.</summary>
    public static (string Name, string Line) Split(string subtitle)
    {
        var at = subtitle.IndexOf(": ", StringComparison.Ordinal);
        return at is > 0 and <= LongestName ? (subtitle[..at], subtitle[(at + 2)..]) : ("", subtitle);
    }

    /// <summary>The line in Dutch, or null when nothing in it needs translating.</summary>
    public string? For(string line)
    {
        if (dutch.TryGetValue(line, out var whole)) return whole == line ? null : whole;
        // some entries are written without the apostrophe of 't and 'n
        var bare = System.Text.RegularExpressions.Regex.Replace(line, @"(?<!\p{L})'([tTnN])(?= )", "$1");
        if (dutch.TryGetValue(bare, out whole)) return whole;
        return Fragments(line) ?? (bare == line ? null : Fragments(bare));
    }

    private string? Fragments(string line)
    {
        var result = line;
        foreach (var key in _keys)
        {
            var at = result.IndexOf(key, StringComparison.Ordinal);
            if (at >= 0 && Bounded(result, at, key.Length)) result = result[..at] + dutch[key] + result[(at + key.Length)..];
        }
        return result == line ? null : result;
    }

    // never half a word
    private static bool Bounded(string text, int at, int length) =>
        (at == 0 || !char.IsLetter(text[at - 1])) && (at + length == text.Length || !char.IsLetter(text[at + length]));
}
