using System.Text.Json;

namespace Gde.Game.Audio;

/// <summary>One spoken line of a talk break; Clip is a file under game/audio that has no voice bank entry.</summary>
public sealed record TalkLine(string Speaker, string Line, string? Clip = null);

/// <summary>The DJ's talk between records when no news or advert is due (radio.js segment). Speaker and Line are text keys.</summary>
public sealed class RadioTalk(Dictionary<string, TalkLine[]> pools, Func<double> random)
{
    private const int Remember = 60, Fresh = 3;
    private readonly List<string> _recent = [];
    private readonly Dictionary<string, int> _turn = [];

    public static RadioTalk Parse(string json, Func<double> random) =>
        new(JsonSerializer.Deserialize<Dictionary<string, TalkLine[]>>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!, random);

    /// <summary>The kinds rotate per programme.</summary>
    public string NextKind(ProgrammeDef programme)
    {
        var turn = _turn.GetValueOrDefault(programme.Id);
        _turn[programme.Id] = turn + 1;
        return programme.Talk.Length == 0 ? "ident" : programme.Talk[turn % programme.Talk.Length];
    }

    private TalkLine Pick(string pool)
    {
        var lines = pools[pool];
        var avoid = _recent.Where(r => lines.Any(l => l.Line == r)).TakeLast(Math.Min(Fresh, lines.Length - 1)).ToHashSet();
        var candidates = lines.Where(l => !avoid.Contains(l.Line)).ToList();
        var line = candidates[(int)(random() * candidates.Count) % candidates.Count];
        _recent.Remove(line.Line);
        _recent.Add(line.Line);
        if (_recent.Count > Remember) _recent.RemoveAt(0);
        return line;
    }

    private TalkLine Headline()
    {
        var line = Pick("headlines");
        return line with { Clip = $"nieuws/{line.Clip}_v{(random() < 0.5 ? 0 : 1)}.ogg" };
    }

    /// <summary>The lines of one break. A channel with its own DJ lines ("dj", "ad" via the spots) is handled by the caller.</summary>
    public List<TalkLine> Segment(string kind, double rain, bool night) => kind switch
    {
        "news" => [Pick("news"), Headline()],
        "clip" => [Headline()],
        "ad" or "reclame" => [Pick("ads")],
        "traffic" => [Pick("traffic"), Pick("faults")],
        "weather" => [Pick(rain > 0.15 ? "weatherRain" : "weatherSun")],
        "cows" => [Pick("cows"), Pick("cowSays")],
        // at night Rikus presents himself; by day he is passed on
        "rikus" => night ? [Pick("night")] : [Pick("rikus"), Pick("night")],
        _ => [Pick("ident")],
    };

    public IReadOnlyList<string> Recent => _recent;
    public IReadOnlyDictionary<string, int> Turns => _turn;

    public void Load(IEnumerable<string> recent, IEnumerable<KeyValuePair<string, int>> turns)
    {
        _recent.Clear();
        _recent.AddRange(recent.TakeLast(Remember));
        _turn.Clear();
        foreach (var (programme, turn) in turns) _turn[programme] = Math.Max(0, turn);
    }
}
