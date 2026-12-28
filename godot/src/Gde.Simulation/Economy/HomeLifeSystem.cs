using System.Text.Json.Nodes;
using Gde.Combat;
using Gde.Core;
using Gde.Environment;

namespace Gde.Economy;

// Living in the home (game/js/homebase.js, homevoordeel.js, eierbal_rules.js, the garage of home.js). Multiplayer:
// each player has their own home, fridge and garage; nothing here gives a right over another's.

public sealed record EatEierbalCommand(PlayerId Player) : ICommand;
/// <summary>Picked at the panel of the parking lift: this one gets a bay first.</summary>
public sealed record BringForwardCommand(PlayerId Player, string Vehicle) : ICommand;

public sealed record EierbalEaten(PlayerId Player, int Health) : IEvent;
/// <summary>Waking up gave armour from the home.</summary>
public sealed record HomeBonusGiven(PlayerId Player, string Home, int Armor) : IEvent;

public enum BayPlace { Bay, Rack, Kerb, Mooring, Pad, Lift }

/// <summary>Where an owned vehicle that is at home stands. Number counts from 1; Spot is null in the lift and along the lines.</summary>
public sealed record BayAssignment(string Vehicle, BayPlace Place, int Number, HomeSpot? Spot);

public sealed class HomeLifeSystem(HomeCatalog catalog, HomeSystem home, GarageSystem garage, EconomyCatalog economy) : ISystem
{
    private const double ShortCar = 5.8;
    public const int FridgeSeconds = 45, FrontMax = 40;

    private sealed class State
    {
        public readonly List<string> Front = [];
        public long FridgeAt = -1;
    }

    private readonly Dictionary<PlayerId, State> _players = [];

    public string Key => "economy.homelife";

    public Func<PlayerId, double> Health { get; set; } = static _ => 100;
    public Func<PlayerId, double> Armor { get; set; } = static _ => 0;
    /// <summary>Length in metres with its trailer; set by the game from the vehicle catalogue.</summary>
    public Func<string, double> Length { get; set; } = static _ => 4;

    private State Get(PlayerId player)
    {
        if (!_players.TryGetValue(player, out var s)) _players[player] = s = new State();
        return s;
    }

    /// <summary>The home the story has reached for this player: where Tammo and Tessa live now.</summary>
    public StoryHomeDef StoryHome(PlayerId player)
    {
        var at = catalog.StoryHomes[0];
        foreach (var h in catalog.StoryHomes)
            if (h.FromStep is { } step && home.StepDone(player, step)) at = h;
        return at;
    }

    /// <summary>The floor plan of the home this player walks into. startHome is the flat rented at the start.</summary>
    public string PlanId(PlayerId player, string startHome) => home.Active(player) switch
    {
        HomeSystem.Farm => "hoeve",
        HomeSystem.Museum => "museum",
        _ => FlatPlanId(player, startHome),
    };

    /// <summary>The plan behind the front door of the flat, whatever home the player calls home.</summary>
    public string FlatPlanId(PlayerId player, string startHome) =>
        StoryHome(player).Plan ?? (catalog.Plans.ContainsKey(startHome) ? startHome : "toren");

    public IReadOnlyList<string> Front(PlayerId player) => _players.TryGetValue(player, out var s) ? s.Front : [];

    /// <summary>The order of the cars of an old game, only while this player picked none here.</summary>
    public void ImportFront(PlayerId player, IEnumerable<string> vehicles)
    {
        var front = Get(player).Front;
        if (front.Count > 0) return;
        foreach (var v in vehicles)
            if (front.Count < FrontMax && !front.Contains(v)) front.Add(v);
    }

    /// <summary>Which vehicles of the player stand where at home, in the order of the catalogue of the shop.</summary>
    public List<BayAssignment> Garage(PlayerId player)
    {
        var result = new List<BayAssignment>();
        var front = _players.TryGetValue(player, out var s) ? s.Front : null;
        var mine = economy.Vehicles.Values
            .Where(v => garage.Find(player, v.Id) is { Lost: false, Parked: null })
            .OrderBy(v => front?.IndexOf(v.Id) is { } i && i >= 0 ? i : int.MaxValue).ThenBy(v => v.Id, StringComparer.Ordinal);
        int bays = 0, rack = 0, kerb = 0, mooring = 0, pad = 0;
        foreach (var v in mine)
        {
            var at = v.Kind switch
            {
                "boat" => new BayAssignment(v.Id, BayPlace.Mooring, ++mooring, null),
                "heli" => pad++ == 0 ? new BayAssignment(v.Id, BayPlace.Pad, 1, catalog.Garage.Pad) : new BayAssignment(v.Id, BayPlace.Lift, pad, null),
                "car" when Length(v.Id) > ShortCar => new BayAssignment(v.Id, BayPlace.Kerb, ++kerb, null),
                "car" => bays < catalog.Garage.Bays.Length
                    ? new BayAssignment(v.Id, BayPlace.Bay, bays + 1, catalog.Garage.Bays[bays++])
                    : new BayAssignment(v.Id, BayPlace.Lift, 0, null),
                _ => rack < catalog.Garage.Rack.Length
                    ? new BayAssignment(v.Id, BayPlace.Rack, rack + 1, catalog.Garage.Rack[rack++])
                    : new BayAssignment(v.Id, BayPlace.Lift, 0, null),
            };
            result.Add(at);
        }
        return result;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case EatEierbalCommand c: Eat(c.Player, context); break;
            case BringForwardCommand c:
                if (garage.Find(c.Player, c.Vehicle) is null) context.Publish(new Refused(c.Player, Texts.NotOwned));
                else
                {
                    var front = Get(c.Player).Front;
                    front.Remove(c.Vehicle);
                    front.Insert(0, c.Vehicle);
                    if (front.Count > FrontMax) front.RemoveAt(FrontMax);
                }
                break;
        }
    }

    private void Eat(PlayerId player, SimContext context)
    {
        var state = Get(player);
        var health = Health(player);
        if (state.FridgeAt >= 0 && context.Tick - state.FridgeAt < FridgeSeconds / Simulation.TickSeconds)
            context.Publish(new Refused(player, new TextKey("living.no.full")));
        else if (health >= 100) context.Publish(new Refused(player, new TextKey("living.no.healthy")));
        else
        {
            state.FridgeAt = context.Tick;
            var heal = (int)Math.Round(100 - health);
            context.Publish(new HealPlayer(player, heal));
            context.Publish(new EierbalEaten(player, heal));
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not TimeSkipped { Kind: SkipKind.Sleep }) return;
        foreach (var player in context.Players)
        {
            if (!player.Connected) continue;
            var at = home.Active(player.Id) == HomeSystem.Flat ? StoryHome(player.Id) : catalog.StoryHomes[0];
            // never down: only what is missing up to the bonus of this home
            var gain = (int)Math.Round(at.Armor - Armor(player.Id));
            if (gain <= 0) continue;
            context.Publish(new ArmorBought(player.Id, gain));
            context.Publish(new HomeBonusGiven(player.Id, at.Id, gain));
        }
    }

    public void Tick(SimContext context) { }

    public JsonNode Save() => SaveJson.Players(_players, s => new JsonObject { ["front"] = new JsonArray([.. s.Front.Select(v => (JsonNode)JsonValue.Create(v)!)]) });

    public void Load(JsonNode data) => SaveJson.Players(SaveJson.Reparse(data), _players, o =>
    {
        var s = new State();
        foreach (var node in o["front"] as JsonArray ?? [])
            if (SaveJson.String(node) is { } v && s.Front.Count < FrontMax) s.Front.Add(v);
        return s;
    });
}
