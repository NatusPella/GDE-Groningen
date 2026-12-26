using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Traffic;

namespace Gde.Services;

public sealed record CityEventStarted(string Id) : IEvent;

public sealed record CityEventEnded(string Id) : IEvent;

/// <summary>A player is at a running event for the first time.</summary>
public sealed record CityEventVisited(PlayerId Player, string Id, TextKey Name, TextKey Body) : IEvent;

/// <summary>
/// Runs the agenda. The events are the same for everyone; which ones a player has seen is per player.
/// Fully closed events close their roads for the traffic.
/// </summary>
public sealed class AgendaSystem(ServiceCatalog catalog, IServiceSurroundings surroundings) : ISystem
{
    private const int CheckTicks = 45; // 1.5 s
    /// <summary>The traffic factor is 0 up to three quarters of the closure radius.</summary>
    private const double ClosedShare = 0.75;

    private readonly bool[] _active = new bool[catalog.Events.Count];
    private readonly Dictionary<PlayerId, HashSet<string>> _seen = [];

    public string Key => "services.agenda";
    public ServiceCatalog Catalog => catalog;

    public bool IsRunning(int index) => _active[index];
    public bool Seen(PlayerId player, string id) => _seen.TryGetValue(player, out var set) && set.Contains(id);
    public int SeenCount(PlayerId player) => _seen.TryGetValue(player, out var set) ? set.Count : 0;

    public void Tick(SimContext context)
    {
        if (context.Tick % CheckTicks != 0 && context.Tick != 1) return;
        var (day, hour) = (surroundings.Day, surroundings.Hour);
        var events = catalog.Events;
        for (var i = 0; i < events.Count; i++)
        {
            var e = events[i];
            var on = AgendaRules.IsActive(e, day, hour);
            if (on == _active[i]) continue;
            _active[i] = on;
            context.Publish(on ? new CityEventStarted(e.Id) : new CityEventEnded(e.Id));
            if (e.Kind.Traffic <= 0) context.Publish(new RoadClosureChanged(e.Where, e.Kind.Closure * ClosedShare, on));
        }
        var players = context.Players;
        for (var p = 0; p < players.Count; p++)
        {
            var player = players[p];
            if (!player.Connected || AgendaRules.Here(catalog, player.Position, day, hour) is not { } here) continue;
            if (!_seen.TryGetValue(player.Id, out var set)) _seen[player.Id] = set = [];
            if (set.Add(here.Id)) context.Publish(new CityEventVisited(player.Id, here.Id, here.Name, here.Body));
        }
    }

    public JsonNode Save()
    {
        var running = new JsonArray();
        for (var i = 0; i < _active.Length; i++)
            if (_active[i]) running.Add(catalog.Events[i].Id);
        var seen = new JsonObject();
        foreach (var (player, set) in _seen)
            seen[player.Value.ToString()] = new JsonArray([.. set.Order(StringComparer.Ordinal).Select(id => (JsonNode)id)]);
        return new JsonObject { ["running"] = running, ["seen"] = seen };
    }

    public void Load(JsonNode data)
    {
        var running = data["running"]!.AsArray().Select(n => n!.GetValue<string>()).ToHashSet();
        for (var i = 0; i < _active.Length; i++) _active[i] = running.Contains(catalog.Events[i].Id);
        _seen.Clear();
        var known = catalog.Events.Select(e => e.Id).ToHashSet();
        foreach (var (player, ids) in data["seen"]!.AsObject())
            _seen[new PlayerId(int.Parse(player))] = [.. ids!.AsArray().Select(n => n!.GetValue<string>()).Where(known.Contains)];
    }
}
