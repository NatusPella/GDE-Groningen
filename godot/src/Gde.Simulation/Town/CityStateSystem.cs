using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Story;

namespace Gde.Town;

/// <summary>
/// The city that reacts, per player (game/js/citystate.js): what you did is announced first (a message) and visible from
/// the next day. It only grows and never takes anything away. Multiplayer: everybody has a city of their own, shown on
/// their own screen; nothing is a host right.
/// </summary>
public sealed class CityStateSystem(TownData data, Func<PlayerId, string, bool> done, Func<PlayerId, string, int> level) : ISystem, IPlayerState
{
    public const int MostAtOnce = 2;
    private const int CheckTicks = 150;

    private sealed class City
    {
        public readonly Dictionary<string, int> Announced = new(StringComparer.Ordinal), Applied = new(StringComparer.Ordinal);
    }

    private readonly Dictionary<PlayerId, City> _cities = [];

    public string Key => "town.city";

    public IReadOnlyList<ChangeDef> Changes => data.Changes;
    public bool Announced(PlayerId player, string id) => _cities.TryGetValue(player, out var c) && c.Announced.ContainsKey(id);
    public bool Visible(PlayerId player, string id) => _cities.TryGetValue(player, out var c) && c.Applied.ContainsKey(id);

    /// <summary>The home of this player, 1 (the bare flat) to 4.</summary>
    public int HomeStage(PlayerId player) => data.Changes.Where(c => c.Home > 0 && Visible(player, c.Id)).Select(c => c.Home).Prepend(1).Max();

    /// <summary>The changes that show a thing in the world for this player.</summary>
    public IEnumerable<ChangeDef> Dressing(PlayerId player) => data.Changes.Where(c => c.Prop is not null && c.Spot is not null && Visible(player, c.Id));

    public void Tick(SimContext context)
    {
        if (context.Tick % CheckTicks != 0) return;
        for (var i = 0; i < context.Players.Count; i++)
            if (context.Players[i].Connected) Check(context.Players[i].Id, context);
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not NightPassed night) return;
        for (var i = 0; i < context.Players.Count; i++)
        {
            var player = context.Players[i];
            if (!player.Connected) continue;
            if (_cities.TryGetValue(player.Id, out var city))
                foreach (var (id, day) in city.Announced)
                    if (night.Night > day) city.Applied.TryAdd(id, night.Night);
            Check(player.Id, context);
        }
    }

    private void Check(PlayerId player, SimContext context)
    {
        var said = 0;
        var today = context.Clock?.Nights ?? 0;
        // made once for all changes: this is asked in the tick
        Func<string, bool> isDone = step => done(player, step);
        Func<string, int> levelOf = job => level(player, job);
        foreach (var change in data.Changes)
        {
            if (said >= MostAtOnce) return;
            if (Announced(player, change.Id) || !change.Trigger.Met(isDone, levelOf)) continue;
            if (!_cities.TryGetValue(player, out var city)) _cities[player] = city = new City();
            city.Announced[change.Id] = today;
            context.Publish(new StoryMessage(player, new TextKey(change.From), new TextKey(change.Announce)));
            said++;
        }
    }

    /// <summary>
    /// The changes in the city of an old game (citystate.js). Its days are of another calendar: what was announced
    /// counts from day 0, so it shows after the next night at the latest. Only adds.
    /// </summary>
    public void Import(PlayerId player, JsonObject old)
    {
        foreach (var (field, applied) in new[] { ("aangekondigd", false), ("doorgevoerd", true) })
            foreach (var (id, _) in old[field] as JsonObject ?? [])
            {
                if (data.Changes.All(c => c.Id != id)) continue;
                if (!_cities.TryGetValue(player, out var city)) _cities[player] = city = new City();
                city.Announced.TryAdd(id, 0);
                if (applied) city.Applied.TryAdd(id, 0);
            }
    }

    public JsonNode Save() => SaveJson.Players(_cities, Write);

    public void Load(JsonNode saved) => SaveJson.Players(SaveJson.Reparse(saved), _cities, Read);

    public void Reset() => _cities.Clear();

    private static JsonObject Write(City c) => new()
    {
        ["announced"] = new JsonObject(c.Announced.Select(p => KeyValuePair.Create(p.Key, (JsonNode?)p.Value))),
        ["applied"] = new JsonObject(c.Applied.Select(p => KeyValuePair.Create(p.Key, (JsonNode?)p.Value))),
    };

    private static City Read(JsonObject o)
    {
        var city = new City();
        foreach (var (id, day) in o["announced"] as JsonObject ?? []) city.Announced[id] = SaveJson.Int(day);
        foreach (var (id, day) in o["applied"] as JsonObject ?? []) city.Applied[id] = SaveJson.Int(day);
        return city;
    }

    public JsonNode? Describe(PlayerId player) => _cities.TryGetValue(player, out var c) ? Write(c) : null;

    public void Mirror(PlayerId player, JsonNode? state)
    {
        if (state is JsonObject o) _cities[player] = Read(o);
        else _cities.Remove(player);
    }
}
