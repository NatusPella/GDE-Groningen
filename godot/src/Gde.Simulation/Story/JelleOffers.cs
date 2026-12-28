using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Story;

/// <summary>
/// Jelle as the last boss of every act (game/js/jellebaas.js): when somebody's own story reaches a new act, his
/// offer arrives on their phone. Paper, never violence.
/// </summary>
public sealed class JelleOffers(StorySystem story) : ISystem
{
    public const int FirstAct = 2, LastAct = 6;
    private static readonly TextKey Jelle = new("speaker.jelle-terpstra");

    private readonly Dictionary<PlayerId, int> _told = [];

    public string Key => "story.jelle";

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not StepCompleted done || story.CurrentStep(done.Player) is not { Act: >= FirstAct and <= LastAct } step
            || step.Act <= _told.GetValueOrDefault(done.Player)) return;
        _told[done.Player] = step.Act;
        context.Publish(new StoryMessage(done.Player, Jelle, new TextKey("story.jelle.offer." + step.Act)));
    }

    public JsonNode Save() => new JsonObject
    {
        ["players"] = new JsonObject(_told.Select(t => KeyValuePair.Create(t.Key.Value.ToString(CultureInfo.InvariantCulture), (JsonNode?)new JsonObject { ["act"] = t.Value }))),
    };

    public void Load(JsonNode data)
    {
        _told.Clear();
        foreach (var (id, share) in data["players"] as JsonObject ?? [])
            if (int.TryParse(id, CultureInfo.InvariantCulture, out var player)) _told[new PlayerId(player)] = share!["act"]!.GetValue<int>();
    }

    public void Reset() => _told.Clear();
}
