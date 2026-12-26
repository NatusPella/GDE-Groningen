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
    private readonly Dictionary<PlayerId, (string Text, ImportedGame? Game)> _games = [];

    public string Key => "imported";

    public ImportedGame? Get(PlayerId player) => _games.TryGetValue(player, out var entry) ? entry.Game : null;

    public void Tick(SimContext context) { }

    public void Reset() => _games.Clear();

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
        if (game.Position is { } position && context.Find(import.Player) is { } player) player.Position = position;
        context.Publish(new GameImported(import.Player));
    }

    public JsonNode? Save()
    {
        if (_games.Count == 0) return null;
        var players = new JsonObject();
        foreach (var (id, entry) in _games.OrderBy(g => g.Key.Value)) players[id.Value.ToString()] = entry.Text;
        return new JsonObject { ["players"] = players };
    }

    public void Load(JsonNode data)
    {
        _games.Clear();
        foreach (var (id, text) in data["players"]!.AsObject())
        {
            var source = text!.GetValue<string>();
            // the text is kept also when this build cannot read it, so the next save does not drop it
            _games[new PlayerId(int.Parse(id))] = (source, JsImporter.Parse(source).Game);
        }
    }
}
