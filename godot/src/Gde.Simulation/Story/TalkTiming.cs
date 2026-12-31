using System.Text.Json;

namespace Gde.Story;

/// <summary>
/// Where the speech of each recording begins and ends (data-src/audio/voice_trim.json, scripts/voice_trim.mjs). The
/// recordings carry silence at both ends; talk is timed on the speech, not on the file. Presentation only: it decides
/// nothing in the world, so every player may read it for themselves.
/// </summary>
public static class VoiceTimes
{
    private static Dictionary<string, double[]> _bounds = new(StringComparer.Ordinal);

    public static int Count => _bounds.Count;

    /// <param name="directory">The data of the audio (data-src/audio). Without the file every recording is taken whole.</param>
    public static void Load(string directory)
    {
        var file = Path.Combine(directory, "voice_trim.json");
        if (File.Exists(file)) _bounds = JsonSerializer.Deserialize<Dictionary<string, double[]>>(File.ReadAllText(file)) ?? _bounds;
    }

    // story data says "audio/voicelines/...", the audio side works from game/audio
    private static string Key(string clip) => clip.StartsWith("audio/", StringComparison.Ordinal) ? clip[6..] : clip;

    /// <summary>Where the speech starts and ends in the file, or null when it was not measured.</summary>
    public static (double From, double To)? Bounds(string clip) =>
        _bounds.TryGetValue(Key(clip), out var at) ? (at[0], at[1]) : null;

    /// <summary>How long is spoken: of a recording when measured, else <paramref name="fallback"/>.</summary>
    public static double Speech(string? clip, double fallback) =>
        clip is not null && Bounds(clip) is var (from, to) ? to - from : fallback;
}

/// <summary>
/// The silence between two lines of a talk, from the end of the speech of one to the start of the next. People answer
/// fast: a tenth to a quarter of a second, an interruption starts while the other is still talking, and only a meant
/// pause is longer than half a second. A negative gap is an overlap.
/// </summary>
public static class TalkTiming
{
    public const double Reply = 0.12, Continue = 0.2, Answer = 0.08, Cut = -0.18, MostOverlap = 0.4, Meant = 0.6;
    private const double Spread = 0.07;

    /// <param name="previous">The speaker and words of the line before; the words may be empty.</param>
    /// <param name="authored">What the data asks for this line; it wins.</param>
    /// <param name="seed">Something of the line, so the same line always gets the same variation.</param>
    public static double Gap((string Speaker, string Words) previous, (string Speaker, string Words) line, double? authored, string seed)
    {
        if (authored is { } meant) return Math.Max(-MostOverlap, meant);
        var before = previous.Words.TrimEnd('"', '”', '’', ' ');
        // a line that breaks off is talked into
        if (before.EndsWith('—') || before.EndsWith('-') || before.EndsWith('–')) return Cut;
        var basis = previous.Speaker == line.Speaker ? Continue
            : before.EndsWith('?') || line.Words.Length <= 14 ? Answer : Reply;
        return basis + Spread * (Hash(seed) % 2001 / 1000.0 - 1);
    }

    // not string.GetHashCode: that differs from run to run
    private static int Hash(string text)
    {
        var hash = 17;
        foreach (var c in text) hash = hash * 31 + c & 0x7fffff;
        return hash;
    }
}
