namespace Gde.Ui;

/// <summary>A line that can be found: the label, extra words to find it by, and where it stands.</summary>
public sealed record SearchLine(string Id, string Label, string Place, string Extra = "");

/// <summary>Type a word and jump to a screen, a setting or an action (pausesearch.js).</summary>
public static class MenuSearch
{
    public static List<SearchLine> Find(IReadOnlyList<SearchLine> lines, string query, int max = 8)
    {
        var words = query.ToLowerInvariant().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (words.Length == 0) return [.. lines.Take(max)];
        var hits = new List<(int Score, int Order, SearchLine Line)>();
        for (var i = 0; i < lines.Count; i++)
        {
            var line = lines[i];
            var label = line.Label.ToLowerInvariant();
            var all = $"{label} {line.Extra} {line.Place}".ToLowerInvariant();
            var score = 0;
            foreach (var word in words)
            {
                if (label.StartsWith(word, StringComparison.Ordinal)) continue;
                if (label.Split(' ', '-').Any(part => part.StartsWith(word, StringComparison.Ordinal))) score += 1;
                else if (label.Contains(word)) score += 2;
                else if (all.Contains(word)) score += 4;
                else { score = -1; break; }
            }
            if (score >= 0) hits.Add((score, i, line));
        }
        return [.. hits.OrderBy(h => h.Score).ThenBy(h => h.Order).Take(max).Select(h => h.Line)];
    }
}
