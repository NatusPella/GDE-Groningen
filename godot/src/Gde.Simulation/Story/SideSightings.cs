using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;

namespace Gde.Story;

/// <summary>
/// Which side stories a player has come close to (issue 1621): until then the list shows an empty numbered place and the
/// map nothing. The follow-up of a finished one is known at once. Per player; a guest's screen also sees for itself.
/// </summary>
public sealed class SideSightings(SideStories sides, StoryContent content) : ISystem
{
    public const double Near = 150;
    private const int Every = 30;
    private readonly Dictionary<int, HashSet<string>> _seen = [];

    public string Key => "story.sightings";

    public void Tick(SimContext context)
    {
        if (context.Tick % Every != 0) return;
        for (var i = 0; i < context.Players.Count; i++)
            if (context.Players[i] is { Connected: true } player) Look(player.Id, player.Position);
    }

    public void Look(PlayerId player, WorldPos at)
    {
        foreach (var side in sides.All)
        {
            if (content.IndexOf(side.Id) is var i && i < 0 || content.Steps[i].Start is not { } start) continue;
            double dx = start.X - at.X, dy = start.Y - at.Y;
            if (dx * dx + dy * dy > Near * Near) continue;
            if (!_seen.TryGetValue(player.Value, out var set)) _seen[player.Value] = set = new(StringComparer.Ordinal);
            set.Add(side.Id);
        }
    }

    public bool Seen(PlayerId player, string side) => _seen.TryGetValue(player.Value, out var set) && set.Contains(side);

    /// <summary>Whether the story has a name in the list and a pin on the map.</summary>
    public bool Known(PlayerId player, string side, Func<string, bool> done)
    {
        if (done(side)) return true;
        if (content.IndexOf(side) is var i && i < 0) return false;
        var step = content.Steps[i];
        if (step.Requires.Length == 0) return Seen(player, side);
        return done(step.Requires[0]["done:".Length..]);
    }

    public JsonNode? Save()
    {
        if (_seen.Count == 0) return null;
        var all = new JsonObject();
        foreach (var (player, set) in _seen)
            all[player.ToString()] = new JsonObject { ["seen"] = new JsonArray([.. set.Order(StringComparer.Ordinal).Select(s => (JsonNode)s)]) };
        return all;
    }

    public void Load(JsonNode data)
    {
        _seen.Clear();
        foreach (var (player, node) in data as JsonObject ?? [])
            if (int.TryParse(player, out var id))
                _seen[id] = new HashSet<string>(node?["seen"].Items().Select(s => s.Text()) ?? [], StringComparer.Ordinal);
    }

    public void Reset() => _seen.Clear();
}
