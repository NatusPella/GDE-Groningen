using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Saving;

namespace Gde.Folk;

/// <summary>A stop of the flight over a conquered area.</summary>
public readonly record struct ParadeStop(double X, double Y, double Height);

/// <summary>The entry into an area the player conquered: its stops and the lines that go with it.</summary>
public sealed record ParadeStarted(PlayerId Player, string Area, TextKey Name, TextKey Title, TextKey[] Lines, TextKey[] Speakers, ParadeStop[] Stops) : IEvent;

public readonly record struct ParadeArea(string Id, TextKey Name, string Plain, double X, double Y);

/// <summary>
/// The entry after a conquest (game/js/wijkintocht.js and intochten.js): it waits until the player is at ease, plays
/// once per player and area, and only for that player. Four districts have their own scene.
/// </summary>
public sealed class ParadeSystem(Func<string, ParadeArea?> areas, Action<ParadeArea, List<ParadeStop>> sights, Func<PlayerId, bool> busy) : ISystem
{
    public const double Calm = 3, Between = 40;

    private sealed record Scene(string Id, ParadeStop[] Anchors, string[] Speakers);

    private static readonly Dictionary<string, Scene> Scenes = new()
    {
        ["Centrum"] = new("centrum", [new(214, 10, 1.6), new(17, 256, 1.5), new(357, 58, 46)], ["tessa", "tammo", "tessa"]),
        ["Oud-Zuid"] = new("oudzuid", [new(-45, 956, 1.5), new(83, 803, 4), new(330, 830, 2.2)], ["tessa", "tammo", "tessa"]),
        ["Oud-Oost"] = new("oudoost", [new(1308, -805, 1.6), new(594, 635, 2.2), new(1256, 228, 24)], ["rikus", "tammo", "rikus"]),
        ["Nieuw-Noord"] = new("nieuwnoord", [new(-1844, -1844, 12), new(-2270, -1855, 1.5), new(-1285, -1083, 18)], ["tessa", "tammo", "tessa"]),
    };

    private sealed class State
    {
        public readonly List<string> Waiting = [];
        public readonly HashSet<string> Seen = [];
        public double Quiet, Since = Between;
    }

    private readonly Dictionary<PlayerId, State> _players = [];
    private readonly List<ParadeStop> _found = [];

    private bool _asked;

    public string Key => "folk.parades";

    public IReadOnlyList<string> Waiting(PlayerId player) => _players.TryGetValue(player, out var s) ? s.Waiting : [];
    public bool Seen(PlayerId player, string area) => _players.TryGetValue(player, out var s) && s.Seen.Contains(area);

    private State Of(PlayerId player)
    {
        if (!_players.TryGetValue(player, out var s)) _players[player] = s = new State();
        return s;
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not AreaConquered c || areas(c.Area) is null) return;
        var state = Of(c.Player);
        if (!state.Seen.Contains(c.Area) && !state.Waiting.Contains(c.Area)) state.Waiting.Add(c.Area);
    }

    public void Tick(SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var id = players[i].Id;
            if (!players[i].Connected || !_players.TryGetValue(id, out var state)) continue;
            state.Since += context.Delta;
            if (state.Waiting.Count == 0 || busy(id))
            {
                state.Quiet = 0;
                continue;
            }
            state.Quiet += context.Delta;
            if (state.Quiet < Calm || state.Since < Between) continue;
            var area = state.Waiting[0];
            state.Waiting.RemoveAt(0);
            if (areas(area) is not { } place || !state.Seen.Add(area)) continue;
            (state.Quiet, state.Since) = (0, 0);
            context.Publish(Build(id, place));
        }
    }

    public ParadeStarted Build(PlayerId player, ParadeArea area)
    {
        _found.Clear();
        var scene = Scenes.GetValueOrDefault(area.Plain);
        if (scene is not null) _found.AddRange(scene.Anchors);
        else
        {
            sights(area, _found);
            if (_found.Count > 4) _found.RemoveRange(4, _found.Count - 4);
            // at least three stops: round the middle of the area
            for (var i = 0; _found.Count < 3; i++) _found.Add(new ParadeStop(area.X + 60 * Math.Cos(i * 2.1), area.Y + 60 * Math.Sin(i * 2.1), 6));
        }
        var id = scene?.Id ?? "other";
        TextKey[] lines = [new($"folk.parade.{id}.0"), new($"folk.parade.{id}.1"), new($"folk.parade.{id}.2")];
        TextKey[] speakers = [.. (scene?.Speakers ?? ["tessa", "tammo", "tessa"]).Select(s => new TextKey($"folk.speaker.{s}"))];
        return new ParadeStarted(player, area.Id, area.Name, new TextKey($"folk.parade.{id}.title"), lines, speakers, [.. _found]);
    }

    // a map by player, so that what a guest saw comes home (GuestEarnings)
    // The state goes to guests every second, so nothing to say is no section at all. Only the first call, at
    // registration, gives the empty one: that is what Simulation.Load resets to when the section is missing.
    public JsonNode? Save()
    {
        if (_players.Count == 0 && _asked) return null;
        _asked = true;
        var all = new JsonObject();
        foreach (var (player, s) in _players.OrderBy(p => p.Key.Value))
            all[player.Value.ToString(CultureInfo.InvariantCulture)] = new JsonObject
            {
                ["waiting"] = new JsonArray([.. s.Waiting.Select(a => (JsonNode)a!)]),
                ["seen"] = new JsonArray([.. s.Seen.Order(StringComparer.Ordinal).Select(a => (JsonNode)a!)]),
            };
        return new JsonObject { ["players"] = all };
    }

    public void Load(JsonNode data)
    {
        _players.Clear();
        foreach (var (player, n) in data["players"] as JsonObject ?? [])
        {
            var state = Of(new PlayerId(int.Parse(player, CultureInfo.InvariantCulture)));
            foreach (var a in n!["waiting"].Items()) state.Waiting.Add(a.Text());
            foreach (var a in n["seen"].Items()) state.Seen.Add(a.Text());
        }
    }

    public void Reset() => _players.Clear();
}
