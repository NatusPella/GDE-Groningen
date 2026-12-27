using System.Text.Json.Nodes;
using Gde.Challenge;
using Gde.Combat;
using Gde.Core;
using Gde.Net;

namespace Gde.Game.Menu;

/// <summary>Choosing another level drops the player's own changes (difficulty.js: a level is a preset).</summary>
public sealed record SetDifficultyCommand(PlayerId Player, Difficulty Difficulty) : ICommand;

/// <summary>One option of <see cref="DifficultyOptions.All"/>, with one of its steps.</summary>
public sealed record SetDifficultyOptionCommand(PlayerId Player, string Option, string Value) : ICommand;

/// <summary>Back to the level: every own change goes.</summary>
public sealed record ResetDifficultyCommand(PlayerId Player) : ICommand;

public sealed record ChooseStartHomeCommand(PlayerId Player, string Home) : ICommand;

/// <summary>
/// The choices a player made for this save: how hard it is and which flat Tammo and Tessa rent
/// (startwoning.js). Damage, time and money are each player's own. Police and traffic are of the world: who plays alone
/// sets them by choosing, a group votes on them (ADR 0069).
/// </summary>
public sealed class ProfileSystem : ISystem
{
    public const string DefaultHome = "toren";

    /// <summary>The flats at the start. The first one is what every older save has.</summary>
    public static readonly string[] Homes = ["toren", "galerij", "hoek", "dak"];

    private sealed class Picked
    {
        public Difficulty? Level;
        public string? Home;
        public SortedDictionary<string, string> Custom = new(StringComparer.Ordinal);
        public DifficultyOptions? Resolved;
    }

    private readonly SortedDictionary<int, Picked> _players = [];
    private readonly Picked _world = new();
    private bool _applied;

    public string Key => "profile";

    private const string VotePrefix = "difficulty:", OptionPrefix = "difficulty-option:";

    /// <summary>What to put to a group vote when the world should follow a choice.</summary>
    public static string Topic(Difficulty level) => VotePrefix + (int)level;
    public static string Topic(string option, string value) => $"{OptionPrefix}{option}:{value}";

    public static Difficulty? LevelOf(string topic) =>
        topic.StartsWith(VotePrefix, StringComparison.Ordinal) && int.TryParse(topic.AsSpan(VotePrefix.Length), out var n)
            && Enum.IsDefined((Difficulty)n) ? (Difficulty)n : null;

    public static (string Option, string Value)? OptionOf(string topic)
    {
        if (!topic.StartsWith(OptionPrefix, StringComparison.Ordinal)) return null;
        var parts = topic[OptionPrefix.Length..].Split(':');
        return parts.Length == 2 && DifficultyOptions.Find(parts[0]) is { World: true } && DifficultyOptions.Valid(parts[0], parts[1])
            ? (parts[0], parts[1]) : null;
    }

    /// <summary>Puts police and traffic on the settings of the world.</summary>
    public Action<Difficulty, DifficultyOptions>? World { get; set; }

    public Difficulty? Chosen(PlayerId player) => _players.GetValueOrDefault(player.Value)?.Level;
    public Difficulty LevelFor(PlayerId player) => Chosen(player) ?? Difficulty.Standaard;
    public string HomeOf(PlayerId player) => _players.GetValueOrDefault(player.Value)?.Home ?? DefaultHome;

    /// <summary>A player's own options; cached, so it is free to ask every tick.</summary>
    public DifficultyOptions Options(PlayerId player) =>
        _players.TryGetValue(player.Value, out var c)
            ? c.Resolved ??= DifficultyOptions.Resolve((int)(c.Level ?? Difficulty.Standaard), c.Custom)
            : DifficultyOptions.Normal;

    public DifficultyOptions WorldOptions => _world.Resolved ??= DifficultyOptions.Resolve((int)(_world.Level ?? Difficulty.Standaard), _world.Custom);

    public IReadOnlyDictionary<string, string> CustomOf(PlayerId player) =>
        _players.GetValueOrDefault(player.Value)?.Custom ?? (IReadOnlyDictionary<string, string>)System.Collections.ObjectModel.ReadOnlyDictionary<string, string>.Empty;

    private Picked Get(PlayerId player)
    {
        if (!_players.TryGetValue(player.Value, out var choice)) _players[player.Value] = choice = new Picked();
        return choice;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case SetDifficultyCommand c when Enum.IsDefined(c.Difficulty):
            {
                var choice = Get(c.Player);
                if (choice.Level != c.Difficulty) choice.Custom.Clear();
                (choice.Level, choice.Resolved) = (c.Difficulty, null);
                if (Alone(c.Player, context)) SetWorld(c.Difficulty);
                break;
            }
            case SetDifficultyOptionCommand c when DifficultyOptions.Valid(c.Option, c.Value):
            {
                var choice = Get(c.Player);
                var def = DifficultyOptions.Find(c.Option)!;
                Put(choice.Custom, def, (int)(choice.Level ?? Difficulty.Standaard), c.Value);
                choice.Resolved = null;
                if (def.World && Alone(c.Player, context)) SetWorldOption(c.Option, c.Value);
                break;
            }
            case ResetDifficultyCommand c:
            {
                var choice = Get(c.Player);
                choice.Custom.Clear();
                choice.Resolved = null;
                if (Alone(c.Player, context)) SetWorld(choice.Level ?? Difficulty.Standaard);
                break;
            }
            // the flat is chosen once, at the start
            case ChooseStartHomeCommand c when Homes.Contains(c.Home) && _players.GetValueOrDefault(c.Player.Value)?.Home is null:
                Get(c.Player).Home = c.Home;
                break;
        }
    }

    /// <summary>The level, own options and start flat of the old game, where nothing was chosen yet.</summary>
    public void Import(PlayerId player, Difficulty? level, IEnumerable<(string Option, string Value)> custom, string? home, SimContext context)
    {
        var choice = Get(player);
        if (home is not null && choice.Home is null && Homes.Contains(home)) choice.Home = home;
        if (level is not { } chosen || choice.Level is not null || choice.Custom.Count > 0) return;
        (choice.Level, choice.Resolved) = (chosen, null);
        var world = _world.Level is null && Alone(player, context);
        if (world) SetWorld(chosen);
        foreach (var (option, value) in custom)
        {
            if (!DifficultyOptions.Valid(option, value)) continue;
            var def = DifficultyOptions.Find(option)!;
            Put(choice.Custom, def, (int)chosen, value);
            if (world && def.World) SetWorldOption(option, value);
        }
    }

    private static void Put(SortedDictionary<string, string> custom, OptionDef def, int level, string value)
    {
        if (def.Presets[level] == value) custom.Remove(def.Key);
        else custom[def.Key] = value;
    }

    private void SetWorld(Difficulty level)
    {
        _world.Custom.Clear();
        (_world.Level, _world.Resolved, _applied) = (level, null, false);
    }

    private void SetWorldOption(string option, string value)
    {
        Put(_world.Custom, DifficultyOptions.Find(option)!, (int)(_world.Level ?? Difficulty.Standaard), value);
        (_world.Resolved, _applied) = (null, false);
    }

    private static bool Alone(PlayerId player, SimContext context)
    {
        foreach (var other in context.Players)
            if (other.Connected && other.Id != player) return false;
        return true;
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not VoteResolved { Kind: VoteKind.Group, Outcome: VoteOutcome.Yes } vote) return;
        if (LevelOf(vote.Topic) is { } level) SetWorld(level);
        else if (OptionOf(vote.Topic) is { } option) SetWorldOption(option.Option, option.Value);
    }

    public void Tick(SimContext context)
    {
        if (_applied) return;
        _applied = true;
        World?.Invoke(_world.Level ?? Difficulty.Standaard, WorldOptions);
    }

    public void Reset()
    {
        _players.Clear();
        _world.Level = null;
        _world.Custom.Clear();
        (_world.Resolved, _applied) = (null, false);
    }

    private static JsonObject Entry(Picked c)
    {
        var entry = new JsonObject();
        if (c.Level is { } l) entry["difficulty"] = (int)l;
        if (c.Home is not null) entry["home"] = c.Home;
        if (c.Custom.Count > 0) entry["custom"] = new JsonObject(c.Custom.Select(p => KeyValuePair.Create(p.Key, (JsonNode?)p.Value)));
        return entry;
    }

    private static void Read(JsonObject entry, Picked into)
    {
        into.Level = entry["difficulty"] is JsonValue d && d.TryGetValue<int>(out var n) && Enum.IsDefined((Difficulty)n) ? (Difficulty)n : null;
        // a flat of a newer version is kept as it is
        into.Home = (string?)entry["home"];
        if (entry["custom"] is not JsonObject custom) return;
        foreach (var (key, value) in custom)
            if (value is JsonValue v && v.TryGetValue<string>(out var step) && DifficultyOptions.Valid(key, step)) into.Custom[key] = step;
    }

    public JsonNode Save()
    {
        var players = new JsonObject();
        foreach (var (id, choice) in _players) players[id.ToString()] = Entry(choice);
        var save = new JsonObject { ["players"] = players };
        if (_world.Level is { } world) save["world"] = (int)world;
        if (_world.Custom.Count > 0) save["worldCustom"] = Entry(_world)["custom"]!.DeepClone();
        return save;
    }

    public void Load(JsonNode data)
    {
        Reset();
        if (data["world"] is JsonValue w && w.TryGetValue<int>(out var chosen) && Enum.IsDefined((Difficulty)chosen)) _world.Level = (Difficulty)chosen;
        if (data["worldCustom"] is JsonObject worldCustom) Read(new JsonObject { ["custom"] = worldCustom.DeepClone(), ["difficulty"] = (int)(_world.Level ?? Difficulty.Standaard) }, _world);
        if (data["players"] is not JsonObject players) return;
        foreach (var (key, value) in players)
        {
            if (!int.TryParse(key, out var id) || value is not JsonObject entry) continue;
            Read(entry, Get(new PlayerId(id)));
        }
    }
}
