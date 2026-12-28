using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;

namespace Gde.Story;

/// <summary>
/// "I will call you" (issue 1621): a while after a side story its figure phones, and stays on the map until the player
/// drops by. Who was visited may later apply for a job. Per player; both lines travel as story messages, so a guest's
/// screen keeps up through <see cref="Heard"/>.
/// </summary>
public sealed class SideFollowUps(SideStories sides, StoryContent content) : ISystem
{
    /// <summary>Seconds of play before the call.</summary>
    public const double Delay = 600, Near = 10;
    private const int Every = 30;
    private const double Waiting = 0, Visited = -2, Called = -1;
    // per player and side: seconds still to wait, or Called, or Visited
    private readonly Dictionary<int, SortedDictionary<string, double>> _open = [];
    private readonly List<string> _due = [];

    public string Key => "story.followups";

    public static TextKey CallText(string side) => new($"sidefollow.{side}.call");
    public static TextKey VisitText(string side) => new($"sidefollow.{side}.visit");

    public bool IsCalled(PlayerId player, string side) => State(player, side) == Called;
    public bool IsVisited(PlayerId player, string side) => State(player, side) == Visited;

    /// <summary>The figures this player dropped by, by side story and the text key of their name.</summary>
    public IEnumerable<(string Side, string From)> VisitedBy(PlayerId player)
    {
        if (!_open.TryGetValue(player.Value, out var set)) yield break;
        foreach (var (side, state) in set)
            if (state == Visited && sides.Find(side) is { } found) yield return (side, found.From);
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is StepCompleted done && sides.Find(done.Step) is not null) Of(done.Player).TryAdd(done.Step, Delay);
    }

    public void Tick(SimContext context)
    {
        if (context.Tick % Every != 0) return;
        for (var i = 0; i < context.Players.Count; i++)
        {
            if (context.Players[i] is not { Connected: true } player || !_open.TryGetValue(player.Id.Value, out var set)) continue;
            _due.Clear();
            foreach (var (side, state) in set)
                if (state > Visited && (state >= Waiting || Close(side, player.Position))) _due.Add(side);
            foreach (var side in _due)
            {
                if (sides.Find(side) is not { } found) continue;
                var state = set[side];
                if (state == Called)
                {
                    set[side] = Visited;
                    context.Publish(new StoryMessage(player.Id, new TextKey(found.From), VisitText(side)));
                }
                else if (state - Every * context.Delta is var left && left > Waiting) set[side] = left;
                else
                {
                    set[side] = Called;
                    context.Publish(new StoryMessage(player.Id, new TextKey(found.From), CallText(side)));
                }
            }
        }
    }

    /// <summary>A screen that runs no tick of its own learns the state from the messages.</summary>
    public void Heard(StoryMessage message)
    {
        const string prefix = "sidefollow.";
        var id = message.Text.Id;
        if (!id.StartsWith(prefix, StringComparison.Ordinal)) return;
        var dot = id.LastIndexOf('.');
        Of(message.Player)[id[prefix.Length..dot]] = id.EndsWith(".call", StringComparison.Ordinal) ? Called : Visited;
    }

    private bool Close(string side, WorldPos at)
    {
        if (content.IndexOf(side) is var i && i < 0 || content.Steps[i].Start is not { } start) return false;
        double dx = start.X - at.X, dy = start.Y - at.Y;
        return dx * dx + dy * dy <= Near * Near;
    }

    private double State(PlayerId player, string side) =>
        _open.TryGetValue(player.Value, out var set) && set.TryGetValue(side, out var state) ? state : double.NaN;

    private SortedDictionary<string, double> Of(PlayerId player)
    {
        if (!_open.TryGetValue(player.Value, out var set)) _open[player.Value] = set = new(StringComparer.Ordinal);
        return set;
    }

    public JsonNode? Save()
    {
        if (_open.Count == 0) return null;
        var all = new JsonObject();
        foreach (var (player, set) in _open)
        {
            var mine = new JsonObject();
            foreach (var (side, state) in set) mine[side] = state;
            all[player.ToString()] = new JsonObject { ["open"] = mine };
        }
        return all;
    }

    public void Load(JsonNode data)
    {
        _open.Clear();
        foreach (var (player, node) in data as JsonObject ?? [])
            if (int.TryParse(player, out var id))
                foreach (var (side, state) in node?["open"] as JsonObject ?? [])
                    Of(new PlayerId(id))[side] = state is JsonValue v && v.TryGetValue(out double x) && double.IsFinite(x) ? x : Visited;
    }

    public void Reset() => _open.Clear();
}
