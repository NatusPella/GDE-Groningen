using System.Globalization;
using System.Text;

namespace Gde.Ui;

/// <summary>Something that can be found on the map. Kind is the word under the name ("Station", "Wijk").</summary>
public sealed record SearchEntry(string Name, string Kind, double X, double Y)
{
    internal string Folded { get; } = MapSearch.Fold(Name);
}

/// <summary>
/// The search field of the big map (mapview.js): accents and capitals do not count; a name that starts with what
/// you typed goes first, then one with a word that does, and of equals the nearest.
/// </summary>
public static class MapSearch
{
    public const int Most = 8;

    public static string Fold(string text)
    {
        var folded = new StringBuilder(text.Length);
        foreach (var c in text.Normalize(NormalizationForm.FormD))
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark) folded.Append(char.ToLowerInvariant(c));
        return folded.ToString().Trim();
    }

    public static List<SearchEntry> Find(string query, IEnumerable<SearchEntry> entries, double x, double y, int most = Most)
    {
        var wanted = Fold(query);
        if (wanted.Length == 0) return [];
        var found = new List<(int Rank, double Far, SearchEntry Entry)>();
        foreach (var entry in entries)
        {
            var at = entry.Folded.IndexOf(wanted, StringComparison.Ordinal);
            if (at < 0) continue;
            var rank = at == 0 ? entry.Folded.Length == wanted.Length ? 0 : 1 : entry.Folded[at - 1] is ' ' or '-' or '\'' ? 2 : 3;
            found.Add((rank, (entry.X - x) * (entry.X - x) + (entry.Y - y) * (entry.Y - y), entry));
        }
        found.Sort((a, b) => a.Rank != b.Rank ? a.Rank.CompareTo(b.Rank) : a.Far.CompareTo(b.Far));
        var result = new List<SearchEntry>(most);
        // one shop name can stand in the data many times; the nearest one is enough
        var seen = new HashSet<(string, string)>();
        foreach (var (_, _, entry) in found)
        {
            if (result.Count == most) break;
            if (seen.Add((entry.Folded, entry.Kind))) result.Add(entry);
        }
        return result;
    }
}
