using System.Text.Json.Nodes;
using Gde.Activities;
using Gde.Core;
using Gde.Saving;

namespace Gde.Game.Menu;

/// <summary>The last things each player played (game/js/recentplay.js), newest first and saved.</summary>
public sealed class RecentPlay : ISystem
{
    public const int Keep = 5;

    private readonly Dictionary<PlayerId, List<string>> _recent = [];

    public string Key => "menu.recent";

    /// <summary>Activity ids, newest first; each once.</summary>
    public IReadOnlyList<string> Of(PlayerId player) => _recent.TryGetValue(player, out var list) ? list : [];

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not ActivityFinished done) return;
        if (!_recent.TryGetValue(done.Player, out var list)) _recent[done.Player] = list = [];
        list.Remove(done.Activity);
        list.Insert(0, done.Activity);
        if (list.Count > Keep) list.RemoveAt(Keep);
    }

    public JsonNode Save()
    {
        var data = new JsonObject();
        foreach (var (player, list) in _recent) data[player.Value.ToString()] = new JsonArray(list.Select(a => (JsonNode)a).ToArray());
        return data;
    }

    public void Load(JsonNode data)
    {
        _recent.Clear();
        foreach (var (player, list) in data.AsObject()) _recent[new PlayerId(int.Parse(player))] = list.Items().Select(a => a.Text()).ToList();
    }
}
