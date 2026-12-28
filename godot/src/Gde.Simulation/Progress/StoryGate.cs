using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Progress;

public sealed record GateWorld(string Id, string Step);

/// <summary>data-src/progress/unlock.json, taken over from game/js/unlockgate.js and unlockrule.js.</summary>
public sealed record UnlockData(GateWorld[] Worlds, Dictionary<string, string> Activities, Dictionary<string, string> Jobs,
    Dictionary<string, string> Vehicles)
{
    private static readonly JsonSerializerOptions Options = new() { PropertyNameCaseInsensitive = true };

    public static UnlockData Parse(string json) =>
        JsonSerializer.Deserialize<UnlockData>(json, Options) ?? throw new InvalidDataException("unlock.json: empty");
}

/// <summary>
/// The one rule for what is playable (#1537): a world (a trade, the farm, property, football) opens when the own story
/// reaches its step, and everything that belongs to it opens with it. Nothing is stored but the imported old games, which
/// keep everything: a world already played in stays open and the rest follows from the progress. Multiplayer: every
/// player by their own story; the host decides nothing and a guest is refused only by their own progress.
/// </summary>
public sealed class StoryGate(UnlockData data, Func<string, int> orderOf) : ISystem
{
    private readonly HashSet<int> _everything = [];
    private readonly Dictionary<string, int> _steps = data.Worlds.ToDictionary(w => w.Id, w => orderOf(w.Step), StringComparer.Ordinal);

    public string Key => "progress.unlock";
    public UnlockData Data => data;

    /// <summary>The place in the story the player got to: the order of the furthest step passed or in hand.</summary>
    public Func<PlayerId, int> Reached { get; set; } = static _ => 0;

    /// <summary>Whether the player already played something of this world; that never closes again.</summary>
    public Func<PlayerId, string, bool>? Begun { get; set; }

    /// <summary>A job the step in hand asks for is open for that step, whatever its world says (story.js proeverijOpen).</summary>
    public Func<PlayerId, string, bool>? Trial { get; set; }

    /// <summary>The cheat that opens everything.</summary>
    public Func<bool>? AllOpen { get; set; }

    /// <summary>An old game without the gate keeps everything it could do.</summary>
    public void OpenEverything(PlayerId player) => _everything.Add(player.Value);

    public bool Open(PlayerId player, string world) =>
        !_steps.TryGetValue(world, out var step) || AllOpen?.Invoke() == true || _everything.Contains(player.Value)
        || Reached(player) >= step || Begun?.Invoke(player, world) == true;

    /// <summary>The line of whoever introduces the world, or null when it is open.</summary>
    public TextKey? Locked(PlayerId player, string world) => Open(player, world) ? null : new TextKey("unlock." + world);

    public TextKey? Activity(PlayerId player, string activity) =>
        data.Activities.TryGetValue(activity, out var world) ? Locked(player, world) : null;

    public TextKey? Job(PlayerId player, string job) =>
        data.Jobs.TryGetValue(job, out var world) && Trial?.Invoke(player, job) != true ? Locked(player, world) : null;

    public void Tick(SimContext context) { }

    // by player id, so that a guest brings their own along
    public JsonNode Save() => new JsonObject(_everything.Order().Select(p => KeyValuePair.Create(p.ToString(), (JsonNode?)true)));

    public void Load(JsonNode node)
    {
        _everything.Clear();
        if (node is JsonObject all)
            foreach (var (player, _) in all)
                if (int.TryParse(player, out var id)) _everything.Add(id);
    }
}
