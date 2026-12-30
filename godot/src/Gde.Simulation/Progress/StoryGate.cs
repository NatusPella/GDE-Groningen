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

/// <summary>One line of the unlock table: a world, its place in the story and whether this player has it.</summary>
public readonly record struct UnlockRow(string World, int Order, bool Open);

/// <summary>The story opened a world for this player, without anybody saying so (#1597).</summary>
public sealed record WorldOpened(PlayerId Player, string World) : IEvent;

/// <summary>Start farming or football already, from the desk in the city on (career_early.js). Per player.</summary>
public sealed record StartEarlyCommand(PlayerId Player, string Offer) : ICommand;

/// <summary>
/// The one rule for what is playable (#1537): a world (a trade, the farm, property, football) opens when the own story
/// reaches its step, and everything that belongs to it opens with it. Nothing is stored but the imported old games, which
/// keep everything: a world already played in stays open and the rest follows from the progress. Multiplayer: every
/// player by their own story; the host decides nothing and a guest is refused only by their own progress.
/// </summary>
public sealed class StoryGate(UnlockData data, Func<string, int> orderOf) : ISystem
{
    private const int LookTicks = 30;

    private readonly HashSet<int> _everything = [];
    // what each player has been told about; a player without an entry is looked at once in silence
    private readonly Dictionary<int, HashSet<string>> _told = [];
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
        Naturally(player, world) || Early(player, world) || Begun?.Invoke(player, world) == true;

    /// <summary>Open because the own story got there.</summary>
    public bool Naturally(PlayerId player, string world) =>
        !_steps.TryGetValue(world, out var step) || AllOpen?.Invoke() == true || _everything.Contains(player.Value) || Reached(player) >= step;

    /// <summary>The two things that can be taken up early, with the worlds each opens.</summary>
    public static readonly IReadOnlyDictionary<string, string[]> EarlyOffers = new Dictionary<string, string[]>
    {
        ["boer"] = ["landbouw", "farm"],
        ["voetbal"] = ["voetbal"],
    };

    /// <summary>The order of the story step from which an early start is offered.</summary>
    public int EarlyFrom { get; set; } = int.MaxValue;
    private readonly HashSet<(int Player, string Offer)> _early = [];

    public bool CanStartEarly(PlayerId player, string offer) =>
        EarlyOffers.TryGetValue(offer, out var worlds) && Reached(player) >= EarlyFrom && !worlds.All(w => Open(player, w));

    public bool Early(PlayerId player, string world)
    {
        foreach (var (offer, worlds) in EarlyOffers)
            if (worlds.Contains(world) && _early.Contains((player.Value, offer))) return true;
        return false;
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is StartEarlyCommand start && CanStartEarly(start.Player, start.Offer)) _early.Add((start.Player.Value, start.Offer));
    }

    /// <summary>Everything that opens, in the order of the story.</summary>
    public IReadOnlyList<UnlockRow> Table(PlayerId player) =>
        [.. _steps.OrderBy(s => s.Value).ThenBy(s => s.Key, StringComparer.Ordinal).Select(s => new UnlockRow(s.Key, s.Value, Open(player, s.Key)))];

    /// <summary>The line of whoever introduces the world, or null when it is open.</summary>
    public TextKey? Locked(PlayerId player, string world) => Open(player, world) ? null : new TextKey("unlock." + world);

    public TextKey? Activity(PlayerId player, string activity) =>
        data.Activities.TryGetValue(activity, out var world) ? Locked(player, world) : null;

    public TextKey? Job(PlayerId player, string job) =>
        data.Jobs.TryGetValue(job, out var world) && Trial?.Invoke(player, job) != true ? Locked(player, world) : null;

    public void Tick(SimContext context)
    {
        if (context.Tick % LookTicks != 0) return;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected) continue;
            var first = !_told.TryGetValue(player.Id.Value, out var told);
            if (first) _told[player.Id.Value] = told = new HashSet<string>(StringComparer.Ordinal);
            var reached = Reached(player.Id);
            foreach (var (world, step) in _steps)
                if (reached >= step && told!.Add(world) && !first) context.Publish(new WorldOpened(player.Id, world));
        }
    }

    // by player id, so that a guest brings their own along
    public JsonNode Save() => new JsonObject(_everything.Order().Select(p => p.ToString())
        .Concat(_early.Select(e => $"{e.Player}:{e.Offer}").Order(StringComparer.Ordinal))
        .Concat(_told.OrderBy(t => t.Key).SelectMany(t => t.Value.Order(StringComparer.Ordinal).Prepend("").Select(world => $"{t.Key}+{world}")))
        .Select(key => KeyValuePair.Create(key, (JsonNode?)true)));

    public void Load(JsonNode node)
    {
        _everything.Clear();
        _early.Clear();
        _told.Clear();
        if (node is JsonObject all)
            foreach (var (key, _) in all)
                if (int.TryParse(key, out var id)) _everything.Add(id);
                else if (key.Split('+') is [var whom, var world] && int.TryParse(whom, out var toldTo))
                {
                    if (!_told.TryGetValue(toldTo, out var told)) _told[toldTo] = told = new HashSet<string>(StringComparer.Ordinal);
                    if (world.Length > 0) told.Add(world);
                }
                else if (key.Split(':') is [var who, var offer] && int.TryParse(who, out var player)) _early.Add((player, offer));
    }
}
