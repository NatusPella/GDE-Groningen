using System.Text.Json;

namespace Gde.Game.Audio;

/// <summary>A line of a pool: its text key and the manifest speakers that have it, comma separated.</summary>
public sealed record VoiceLine(string T, string W);

public sealed record Talk(string W, string T);
public sealed record Exchange(string Id, string Trigger, string[] Needs, string[] Until, Talk[] Lines);
public sealed record Fragment(string Id, string? Part, string After, Talk[] Lines);
public sealed record Routine(Fragment[] Days, Fragment[] Flashbacks, string[] Steps);
public sealed record RadioSet(string Who, bool Emergency, string[] Lines);

/// <summary>data-src/audio/voice.json, written from the JavaScript game by export_voices.mjs.</summary>
public sealed record VoiceCatalog(Dictionary<string, VoiceLine[]> Pools, Dictionary<string, string> Hints, Routine Routine,
    Exchange[] Banter, Dictionary<string, Talk[]> Reactions, Dictionary<string, RadioSet> Atc, Dictionary<string, double[]> Places, Dictionary<string, double[]> Stations)
{
    public static VoiceCatalog Parse(string json) => JsonSerializer.Deserialize<VoiceCatalog>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;

    public static string SpeakerKey(string speaker)
    {
        Span<char> slug = stackalloc char[speaker.Length * 2];
        var n = 0;
        foreach (var c in speaker.Normalize(System.Text.NormalizationForm.FormD))
        {
            if (char.IsAsciiLetterOrDigit(c)) slug[n++] = char.ToLowerInvariant(c);
            else if (System.Globalization.CharUnicodeInfo.GetUnicodeCategory(c) == System.Globalization.UnicodeCategory.NonSpacingMark) continue;
            else if (n > 0 && slug[n - 1] != '-') slug[n++] = '-';
        }
        return "voice.who." + new string(slug[..n]).Trim('-');
    }
}

/// <summary>Picks a line of a pool, not one of the last twelve (loopbaanbarks.js), shorter for small pools.</summary>
public sealed class VoicePicker(VoiceCatalog catalog, Func<double> random)
{
    private const int Remember = 12;
    private readonly Dictionary<string, List<int>> _recent = [];

    public bool Has(string pool) => catalog.Pools.ContainsKey(pool);

    /// <summary>A line of the pool that one of these speakers has; null when there is none.</summary>
    public (string Speaker, string Line)? Pick(string pool, ReadOnlySpan<string> speakers)
    {
        if (!catalog.Pools.TryGetValue(pool, out var lines)) return null;
        var fits = new List<(int Index, string Speaker)>();
        for (var i = 0; i < lines.Length; i++)
        {
            var who = lines[i].W.Split(',');
            if (speakers.IsEmpty) fits.Add((i, who[0]));
            else
                foreach (var speaker in speakers)
                    if (who.Contains(speaker))
                    {
                        fits.Add((i, speaker));
                        break;
                    }
        }
        if (fits.Count == 0) return null;
        if (!_recent.TryGetValue(pool, out var recent)) _recent[pool] = recent = [];
        var free = fits.Where(f => !recent.Contains(f.Index)).ToList();
        if (free.Count == 0) free = fits;
        var (index, chosen) = free[(int)(random() * free.Count) % free.Count];
        recent.Add(index);
        while (recent.Count > Math.Min(Remember, fits.Count - 1)) recent.RemoveAt(0);
        return (chosen, lines[index].T);
    }
}
