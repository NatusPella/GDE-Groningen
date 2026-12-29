using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Saving;

/// <summary>A player brings the export of their game in the JavaScript version along.</summary>
public sealed record ImportGameCommand(PlayerId Player, string Text) : ICommand;

public sealed record GameImported(PlayerId Player) : IEvent;

public sealed record GameImportFailed(PlayerId Player, TextKey Reason) : IEvent;

/// <summary>
/// Holds each player's imported game until the systems that own money, progress and property take it
/// over. The export is kept word for word, so nothing is lost that has no system yet.
/// </summary>
public sealed class ImportedGames : ISystem
{
    /// <summary>Raise this when a later build takes over more of an old game: every save then does it once more.</summary>
    public const int Level = 7;

    private readonly Dictionary<PlayerId, (string Text, ImportedGame? Game)> _games = [];
    private readonly Dictionary<PlayerId, int> _taken = [];

    /// <summary>
    /// Hands an old game to the systems that own its parts; runs once per player, which the save remembers.
    /// Without it (the menu's own throwaway simulation) the import waits for the game that has it.
    /// The number is the level this player's game was taken over at before (0: never), so that a later build only
    /// does what is new and does not hand back what was spent or sold since.
    /// </summary>
    public Action<PlayerId, ImportedGame, int, SimContext>? Takeover { get; set; }

    public string Key => "imported";

    public ImportedGame? Get(PlayerId player) => _games.TryGetValue(player, out var entry) ? entry.Game : null;

    public void Tick(SimContext context)
    {
        if (Takeover is null || _games.Count == 0) return;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var id = players[i].Id;
            if (!players[i].Connected || !_games.TryGetValue(id, out var entry) || entry.Game is null || _taken.GetValueOrDefault(id) >= Level) continue;
            Takeover(id, entry.Game, _taken.GetValueOrDefault(id), context);
            _taken[id] = Level;
            context.Publish(new GameImported(id));
        }
    }

    public void Reset()
    {
        _games.Clear();
        _taken.Clear();
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not ImportGameCommand import) return;
        var (error, game) = JsImporter.Parse(import.Text);
        if (game is null)
        {
            context.Publish(new GameImportFailed(import.Player, JsImporter.Message(error)));
            return;
        }
        _games[import.Player] = (import.Text, game);
        _taken.Remove(import.Player);
        if (game.Position is { } position && context.Find(import.Player) is { } player) player.Position = position;
        if (Takeover is null) context.Publish(new GameImported(import.Player));
    }

    public JsonNode? Save()
    {
        if (_games.Count == 0) return null;
        var players = new JsonObject();
        foreach (var (id, entry) in _games.OrderBy(g => g.Key.Value)) players[id.Value.ToString()] = entry.Text;
        var taken = new JsonObject();
        foreach (var (id, level) in _taken.OrderBy(t => t.Key.Value)) taken[id.Value.ToString()] = level;
        return new JsonObject { ["players"] = players, ["taken"] = taken };
    }

    public void Load(JsonNode data)
    {
        Reset();
        foreach (var (id, text) in data["players"] as JsonObject ?? [])
        {
            if (!int.TryParse(id, out var number) || text is not JsonValue value || !value.TryGetValue(out string? source)) continue;
            // the text is kept also when this build cannot read it, so the next save does not drop it
            _games[new PlayerId(number)] = (source, JsImporter.Parse(source).Game);
        }
        foreach (var (id, level) in data["taken"] as JsonObject ?? [])
            if (int.TryParse(id, out var number) && level is JsonValue value && int.TryParse(value.ToJsonString(), out var n))
                _taken[new PlayerId(number)] = n;
    }
}
