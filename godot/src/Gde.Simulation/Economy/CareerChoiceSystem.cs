using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Story;

namespace Gde.Economy;

/// <summary>A moment in the story where a career opens up: the introduction of a trade, or a rank reached by then.</summary>
public sealed record CareerChoice(string Trade, string Step, int Rank = 0)
{
    /// <summary>The key the JavaScript game saves it by.</summary>
    public string Id => Rank > 0 ? $"{Step}-{Trade}-rang-rang{Rank}" : $"{Step}-{Trade}-intro";
}

/// <summary>Start this career now, or later: the card stays in the work menu.</summary>
public sealed record ChooseCareerCommand(PlayerId Player, string Choice, bool Now) : ICommand;

public sealed record CareerChoiceOffered(PlayerId Player, string Choice, string Trade) : IEvent;

/// <summary>
/// The career choices of the story (game/js/career_choice_data.js), per player. The story never waits for them.
/// </summary>
public sealed class CareerChoiceSystem(CareerSystem career) : ISystem
{
    public static readonly CareerChoice[] Moments =
    [
        new("klus", "M02"), new("taxi", "M06"), new("trein", "T1"), new("bus", "T2"), new("hengelen", "T2"),
        new("landbouw", "M10"), new("landbouw", "A1", 2), new("water", "M11"), new("lucht", "M12"), new("vracht", "M07"),
        new("horeca", "M09"),
    ];

    private sealed class Choices
    {
        public readonly List<string> Open = [];
        /// <summary>Seen moments; true when the player started the career there.</summary>
        public readonly Dictionary<string, bool> Seen = new(StringComparer.Ordinal);
    }

    private readonly Dictionary<PlayerId, Choices> _players = [];

    public string Key => "economy.choices";

    private Choices Get(PlayerId player)
    {
        if (!_players.TryGetValue(player, out var c)) _players[player] = c = new Choices();
        return c;
    }

    /// <summary>The cards that wait for an answer or were put off, oldest first.</summary>
    public IReadOnlyList<CareerChoice> Open(PlayerId player) => _players.TryGetValue(player, out var c)
        ? [.. c.Open.Select(id => Moments.First(m => m.Id == id))]
        : [];

    public bool Started(PlayerId player, string trade) =>
        _players.TryGetValue(player, out var c) && Moments.Any(m => m.Trade == trade && c.Seen.GetValueOrDefault(m.Id));

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not StepCompleted done) return;
        foreach (var moment in Moments)
        {
            if (moment.Step != done.Step || (moment.Rank > 0 && career.Level(done.Player, moment.Trade) < moment.Rank)) continue;
            var choices = Get(done.Player);
            if (choices.Seen.ContainsKey(moment.Id) || choices.Open.Contains(moment.Id)) continue;
            choices.Open.Add(moment.Id);
            context.Publish(new CareerChoiceOffered(done.Player, moment.Id, moment.Trade));
        }
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not ChooseCareerCommand c || !_players.TryGetValue(c.Player, out var choices) || !choices.Open.Contains(c.Choice)) return;
        // "later" keeps the card
        if (!c.Now) return;
        choices.Open.Remove(c.Choice);
        choices.Seen[c.Choice] = true;
    }

    public void Tick(SimContext context) { }

    public JsonNode Save() => SaveJson.Players(_players, c =>
    {
        var seen = new JsonObject();
        foreach (var (id, now) in c.Seen.OrderBy(x => x.Key, StringComparer.Ordinal)) seen[id] = now;
        return new JsonObject { ["open"] = new JsonArray(c.Open.Select(o => (JsonNode)JsonValue.Create(o)!).ToArray()), ["seen"] = seen };
    });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _players, o =>
    {
        var choices = new Choices();
        choices.Open.AddRange(SaveJson.Strings(o["open"]).Where(id => Moments.Any(m => m.Id == id)).Distinct());
        foreach (var (id, now) in o["seen"] as JsonObject ?? []) choices.Seen[id] = SaveJson.Bool(now);
        return choices;
    });
}
