using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Progress;
using Gde.Wardrobe;

namespace Gde.Activities;

/// <summary>Kind: kleding (piece), sticker (field:value), lak (paint id) or souvenir.</summary>
public sealed record CollectionReward(string Id, string Source, string? Key, int At, string Kind, string Value)
{
    public TextKey Label => new("activities.reward." + Id);
    public TextKey Hint => new($"activities.reward.{Id}.hint");
}

public sealed record RewardEarned(PlayerId Player, string Id, string Kind, string Value) : IEvent;

/// <summary>
/// Collecting yields something tangible (game/js/collectrewards.js). Counts finds of activities and UniqueFound of
/// other systems under the source's name; clothing goes to the wardrobe. Everything per player.
/// </summary>
public sealed class CollectionRewardSystem(IReadOnlyList<CollectionReward> rewards) : ISystem
{
    private readonly SortedDictionary<int, SortedDictionary<string, SortedSet<string>>> _have = [];
    private readonly SortedDictionary<int, SortedSet<string>> _earned = [];

    public string Key => "rewards";
    public IReadOnlyList<CollectionReward> Rewards => rewards;

    public static CollectionReward[] Load(string activitiesDirectory) =>
        JsonSerializer.Deserialize<CollectionReward[]>(File.ReadAllText(Path.Combine(activitiesDirectory, "rewards.json")),
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;

    public bool Has(PlayerId player, string reward) => _earned.TryGetValue(player.Value, out var set) && set.Contains(reward);

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case ItemDiscovered e: Add(e.Player, e.Set, e.Item, context); break;
            case UniqueFound e: Add(e.Player, e.Set, e.Value, context); break;
        }
    }

    private void Add(PlayerId player, string source, string item, SimContext context)
    {
        if (!_have.TryGetValue(player.Value, out var sources)) _have[player.Value] = sources = new(StringComparer.Ordinal);
        if (!sources.TryGetValue(source, out var items)) sources[source] = items = new(StringComparer.Ordinal);
        if (!items.Add(item)) return;
        foreach (var r in rewards)
        {
            if (r.Source != source || (r.Key is { } key ? key != item : items.Count < r.At)) continue;
            if (!_earned.TryGetValue(player.Value, out var earned)) _earned[player.Value] = earned = new(StringComparer.Ordinal);
            if (!earned.Add(r.Id)) continue;
            context.Publish(new RewardEarned(player, r.Id, r.Kind, r.Value));
            if (r.Kind == "kleding") context.Publish(new PieceGranted(player, r.Value));
        }
    }

    public JsonNode Save()
    {
        var all = new JsonArray();
        foreach (var (player, sources) in _have)
        foreach (var (source, items) in sources)
            all.Add(new JsonObject { ["player"] = player, ["source"] = source, ["items"] = new JsonArray(items.Select(i => (JsonNode)i!).ToArray()) });
        var earned = new JsonArray();
        foreach (var (player, set) in _earned)
            earned.Add(new JsonObject { ["player"] = player, ["rewards"] = new JsonArray(set.Select(i => (JsonNode)i!).ToArray()) });
        return new JsonObject { ["have"] = all, ["earned"] = earned };
    }

    public void Load(JsonNode node)
    {
        Reset();
        foreach (var n in node["have"]!.AsArray())
        {
            var player = n!["player"]!.GetValue<int>();
            if (!_have.TryGetValue(player, out var sources)) _have[player] = sources = new(StringComparer.Ordinal);
            sources[n["source"]!.GetValue<string>()] = new(n["items"]!.AsArray().Select(i => i!.GetValue<string>()), StringComparer.Ordinal);
        }
        foreach (var n in node["earned"]!.AsArray())
            _earned[n!["player"]!.GetValue<int>()] = new(n["rewards"]!.AsArray().Select(i => i!.GetValue<string>()), StringComparer.Ordinal);
    }

    public void Reset()
    {
        _have.Clear();
        _earned.Clear();
    }
}
