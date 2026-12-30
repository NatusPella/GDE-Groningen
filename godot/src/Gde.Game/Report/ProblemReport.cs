using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Gde.Game.Menu;

namespace Gde.Game.Reporting;

/// <summary>
/// The frame times of the last minute, for a report. Filled every frame without allocating; engine free.
/// </summary>
public sealed class FrameHistory
{
    public const double Seconds = 60, HitchMs = 50;
    public const int MostHitches = 50;

    // a minute at 500 pictures a second
    private readonly float[] _at = new float[30_000], _ms = new float[30_000];
    private int _next, _count;
    private double _now;

    /// <summary>One picture that took this long.</summary>
    public void Add(double seconds)
    {
        if (!(seconds > 0)) return;
        _now += seconds;
        _at[_next] = (float)_now;
        _ms[_next] = (float)(seconds * 1000);
        _next = (_next + 1) % _ms.Length;
        if (_count < _ms.Length) _count++;
    }

    /// <summary>The percentiles and the slow pictures of the last minute, newest hitch first.</summary>
    public JsonObject Summary()
    {
        var sorted = new List<float>(_count);
        var hitches = new JsonArray();
        var slow = 0;
        double covered = 0;
        for (var i = 0; i < _count; i++)
        {
            var at = (_next - 1 - i + _ms.Length) % _ms.Length;
            var ago = _now - _at[at];
            if (ago >= Seconds) break;
            sorted.Add(_ms[at]);
            covered += _ms[at] / 1000.0;
            if (_ms[at] <= HitchMs) continue;
            slow++;
            if (hitches.Count < MostHitches) hitches.Add(new JsonObject { ["secondsAgo"] = Math.Round(ago, 1), ["ms"] = Math.Round(_ms[at]) });
        }
        sorted.Sort();
        double At(double q) => sorted.Count == 0 ? 0 : Math.Round(sorted[(int)Math.Min(sorted.Count - 1, q * sorted.Count)], 1);
        return new JsonObject
        {
            ["seconds"] = Math.Round(covered, 1), ["frames"] = sorted.Count,
            ["medianMs"] = At(0.5), ["p95Ms"] = At(0.95), ["p99Ms"] = At(0.99), ["maxMs"] = At(1),
            ["slowFrames"] = slow, ["hitches"] = hitches,
        };
    }
}

/// <summary>Takes out of a report what says who somebody is: paths of this computer, names and network addresses.</summary>
public sealed partial class Scrubber
{
    public const string Nobody = "speler";

    // the folders of a full path, up to and with the last separator; the file name stays
    [GeneratedRegex(@"(?<![A-Za-z])[A-Za-z]:[\\/]+(?:[^\\/:*?""<>|\r\n]+[\\/]+)*|\\\\[^\\/\s""']+[\\/](?:[^\\/:*?""<>|\r\n]+[\\/]+)*|(?<![\w.:/])/(?:Users|home|root|var|tmp|private|opt|usr|mnt|media|storage|sdcard|data|Applications|Volumes)/(?:[^/\r\n""':]+/)*")]
    private static partial Regex Folders();

    [GeneratedRegex(@"\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b|(?<![\w:])(?:[0-9A-Fa-f]{1,4}:){4,7}[0-9A-Fa-f]{1,4}(?![\w:])|(?<![\w:])(?:[0-9A-Fa-f]{1,4}:){1,6}:(?:[0-9A-Fa-f]{1,4}(?::[0-9A-Fa-f]{1,4}){0,5})?(?![\w:])")]
    private static partial Regex Address();

    private readonly HashSet<string> _names;
    private readonly Regex? _inText;

    /// <param name="names">Player names, the name of the user and of the computer.</param>
    public Scrubber(IEnumerable<string?> names)
    {
        _names = names.Where(n => n is { Length: > 1 } && !n.Equals(Nobody, StringComparison.OrdinalIgnoreCase))
            .Select(n => n!).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var whole = _names.Where(n => n.Length > 2).OrderByDescending(n => n.Length).Select(Regex.Escape).ToList();
        if (whole.Count > 0) _inText = new Regex($@"(?<!\w)(?:{string.Join('|', whole)})(?!\w)", RegexOptions.IgnoreCase);
    }

    public string Text(string text)
    {
        if (_names.Contains(text)) return Nobody;
        var clean = Address().Replace(Folders().Replace(text, "…/"), "x.x.x.x");
        return _inText?.Replace(clean, Nobody) ?? clean;
    }

    /// <summary>Every text in a tree, in place.</summary>
    public void Clean(JsonNode? node)
    {
        switch (node)
        {
            case JsonObject map:
                foreach (var (key, value) in map.ToList())
                    if (value is JsonValue v && v.TryGetValue(out string? text)) map[key] = Text(text);
                    else Clean(value);
                break;
            case JsonArray list:
                for (var i = 0; i < list.Count; i++)
                    if (list[i] is JsonValue v && v.TryGetValue(out string? text)) list[i] = Text(text);
                    else Clean(list[i]);
                break;
        }
    }

    /// <summary>A saved state without anybody's name: every player in it is called "speler".</summary>
    public static JsonObject Save(JsonObject state, IEnumerable<string?> alsoNames)
    {
        var copy = state.DeepClone().AsObject();
        var players = (copy["players"] as JsonArray)?.OfType<JsonObject>().ToList() ?? [];
        var scrubber = new Scrubber([.. alsoNames, .. players.Select(p => p["name"]?.ToString())]);
        foreach (var player in players) player["name"] = Nobody;
        scrubber.Clean(copy);
        return copy;
    }
}

/// <summary>
/// One "Meld dit" report: a folder with the picture, what the game was doing and a copy of the save. It stays on this
/// computer; nothing is sent. Engine free.
/// </summary>
public static class ProblemReport
{
    public const int NoteLength = 280;
    public const string Data = "melding.json", Picture = "screenshot.png", SaveFile = "save.json";

    public static readonly string[] Categories = ["werkt_niet", "raar", "hapert", "onduidelijk", "leuk", "idee"];

    private static readonly JsonSerializerOptions Readable = new()
    {
        WriteIndented = true, Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    /// <summary>The last lines of the error file, cleaned.</summary>
    public static JsonArray Errors(IReadOnlyList<string> lines, string userName, Scrubber scrubber) =>
        new([.. ErrorReport.Clean(lines, userName).Select(l => (JsonNode)scrubber.Text(l))]);

    /// <summary>
    /// Writes a new folder under <paramref name="root"/> and returns its name (a time stamp). The folder gets its name
    /// only when everything is in it. Throws what the file system throws.
    /// </summary>
    public static string Write(string root, DateTime now, string category, string categoryLabel, string note, JsonObject context,
        byte[]? picture, byte[]? save, Scrubber scrubber)
    {
        var stamp = now.ToString("yyyy-MM-dd_HH-mm-ss", CultureInfo.InvariantCulture);
        var name = stamp;
        for (var i = 2; Directory.Exists(Path.Combine(root, name)); i++) name = $"{stamp}-{i}";
        note = note.Trim();
        if (note.Length > NoteLength) note = note[..NoteLength];
        var report = new JsonObject
        {
            ["category"] = category, ["categoryLabel"] = categoryLabel, ["note"] = note,
            ["reportedAt"] = now.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
        };
        foreach (var (key, value) in context) report[key] = value?.DeepClone();
        scrubber.Clean(report);

        var making = Path.Combine(root, name + ".tmp");
        Directory.CreateDirectory(making);
        if (picture is not null) File.WriteAllBytes(Path.Combine(making, Picture), picture);
        if (save is not null) File.WriteAllBytes(Path.Combine(making, SaveFile), save);
        File.WriteAllText(Path.Combine(making, Data), report.ToJsonString(Readable), new UTF8Encoding(false));
        Directory.Move(making, Path.Combine(root, name));
        return name;
    }
}
