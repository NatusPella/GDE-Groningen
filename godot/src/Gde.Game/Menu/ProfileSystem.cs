using System.Text.Json.Nodes;
using Gde.Combat;
using Gde.Core;
using Gde.Net;
using Gde.Police;

namespace Gde.Game.Menu;

public sealed record SetDifficultyCommand(PlayerId Player, Difficulty Difficulty) : ICommand;

public sealed record ChooseStartHomeCommand(PlayerId Player, string Home) : ICommand;

/// <summary>The factors of one difficulty level (difficulty.js, the presets per level).</summary>
public sealed record DifficultyFactors(PoliceSettings Police, double Traffic, double VehicleDamage, double Income)
{
    public static DifficultyFactors Of(Difficulty level) => level switch
    {
        Difficulty.Ontspannen => new(PoliceSettings.Relaxed, 0.75, 0.75, 1.15),
        Difficulty.Uitdagend => new(PoliceSettings.Hard, 1.25, 1.25, 0.9),
        _ => new(PoliceSettings.Normal, 1, 1, 1),
    };
}

/// <summary>
/// The choices a player made for this save: how hard it is and which flat Tammo and Tessa rent
/// (startwoning.js). Damage and income are each player's own. Police and traffic are of the world: who plays alone sets
/// them by choosing, a group votes on them (ADR 0069).
/// </summary>
public sealed class ProfileSystem : ISystem
{
    public const string DefaultHome = "toren";

    /// <summary>The flats at the start. The first one is what every older save has.</summary>
    public static readonly string[] Homes = ["toren", "galerij", "hoek", "dak"];

    private readonly SortedDictionary<int, (Difficulty? Level, string? Home)> _players = [];
    private Difficulty? _world, _applied;

    public string Key => "profile";

    private const string VotePrefix = "difficulty:";

    /// <summary>What to put to a group vote when the world should follow a choice.</summary>
    public static string Topic(Difficulty level) => VotePrefix + (int)level;

    public static Difficulty? LevelOf(string topic) =>
        topic.StartsWith(VotePrefix, StringComparison.Ordinal) && int.TryParse(topic.AsSpan(VotePrefix.Length), out var n)
            && Enum.IsDefined((Difficulty)n) ? (Difficulty)n : null;

    /// <summary>Puts police and traffic on the level of the world.</summary>
    public Action<DifficultyFactors>? World { get; set; }

    public Difficulty? Chosen(PlayerId player) => _players.GetValueOrDefault(player.Value).Level;
    public DifficultyFactors Factors(PlayerId player) => DifficultyFactors.Of(Chosen(player) ?? Difficulty.Standaard);
    public string HomeOf(PlayerId player) => _players.GetValueOrDefault(player.Value).Home ?? DefaultHome;

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case SetDifficultyCommand c when Enum.IsDefined(c.Difficulty):
                _players[c.Player.Value] = (c.Difficulty, _players.GetValueOrDefault(c.Player.Value).Home);
                if (Alone(c.Player, context)) _world = c.Difficulty;
                break;
            // the flat is chosen once, at the start
            case ChooseStartHomeCommand c when Homes.Contains(c.Home) && _players.GetValueOrDefault(c.Player.Value).Home is null:
                _players[c.Player.Value] = (Chosen(c.Player), c.Home);
                break;
        }
    }

    private static bool Alone(PlayerId player, SimContext context)
    {
        foreach (var other in context.Players)
            if (other.Connected && other.Id != player) return false;
        return true;
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is VoteResolved { Kind: VoteKind.Group, Outcome: VoteOutcome.Yes } vote && LevelOf(vote.Topic) is { } level) _world = level;
    }

    public void Tick(SimContext context)
    {
        var level = _world ?? Difficulty.Standaard;
        if (level == _applied) return;
        _applied = level;
        World?.Invoke(DifficultyFactors.Of(level));
    }

    public void Reset()
    {
        _players.Clear();
        _world = _applied = null;
    }

    public JsonNode Save()
    {
        var players = new JsonObject();
        foreach (var (id, (level, home)) in _players)
        {
            var entry = new JsonObject();
            if (level is { } l) entry["difficulty"] = (int)l;
            if (home is not null) entry["home"] = home;
            players[id.ToString()] = entry;
        }
        var save = new JsonObject { ["players"] = players };
        if (_world is { } world) save["world"] = (int)world;
        return save;
    }

    public void Load(JsonNode data)
    {
        Reset();
        if (data["world"] is JsonValue w && w.TryGetValue<int>(out var chosen) && Enum.IsDefined((Difficulty)chosen)) _world = (Difficulty)chosen;
        if (data["players"] is not JsonObject players) return;
        foreach (var (key, value) in players)
        {
            if (!int.TryParse(key, out var id) || value is not JsonObject entry) continue;
            var level = entry["difficulty"] is JsonValue d && d.TryGetValue<int>(out var n) && Enum.IsDefined((Difficulty)n) ? (Difficulty?)n : null;
            // a flat of a newer version is kept as it is
            _players[id] = (level, (string?)entry["home"]);
        }
    }
}
