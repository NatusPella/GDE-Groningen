using System.Text.RegularExpressions;

namespace Gde.Ui;

/// <summary>
/// What a screen reader calls a control: its own words, else the words of the signs inside it, else its tooltip,
/// else the name beside it. No engine, so the tests run it.
/// </summary>
public static partial class AccessNames
{
    /// <summary>Text as it is read: no markup, arrows or line breaks.</summary>
    public static string Clean(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return "";
        var lines = Markup().Replace(text.Replace("[lb]", "\u0001"), "").Replace('\u0001', '[').Replace("‹", "").Replace("›", "").Split('\n', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
        return Spaces().Replace(string.Join(", ", lines), " ").Trim();
    }

    public static string Name(string? own, IEnumerable<string> inside, string? tooltip, string? beside = null)
    {
        var words = new List<string>();
        foreach (var text in inside.Prepend(own ?? ""))
        {
            var word = Clean(text);
            if (word.Length > 0 && !words.Contains(word)) words.Add(word);
        }
        if (words.Count > 0) return string.Join(", ", words);
        var tip = Clean(tooltip);
        return tip.Length > 0 ? tip : Clean(beside);
    }

    /// <summary>The tooltip as extra words, only when it says more than the name.</summary>
    public static string Description(string name, string? tooltip)
    {
        var tip = Clean(tooltip);
        return tip.Length == 0 || name.Contains(tip, StringComparison.OrdinalIgnoreCase) ? "" : tip;
    }

    [GeneratedRegex(@"\[/?[a-z_]+(=[^\]]*)?\]")]
    private static partial Regex Markup();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();
}
