using System.Text.Json.Nodes;
using Gde.Combat;
using Gde.Core;
using Gde.Saving;
using Gde.Vehicles;

namespace Gde.Police;

/// <summary>A money bag lies or was taken; for the card, the map and the sound.</summary>
public sealed record CashBagDropped(WorldPos Where) : IEvent;

public sealed record CashBagTaken(PlayerId Player, long Amount, WorldPos Where) : IEvent;

/// <summary>
/// The Poen Express (game/js/cashvan.js): a van that is wrecked drops a money bag. The crime belongs to the player who
/// shot it or drove it into the ground, nobody's when the traffic did it. The bag is for whoever reaches it first, at
/// most <see cref="PerDay"/> bags per player per day. Nobody is shown hurt. Bags are not saved.
/// </summary>
public sealed class CashVanSystem(VehicleSystem vehicles, IWallet wallet, PoliceSystem police) : ISystem
{
    public const string Van = "poen";
    public const double Reach = 4, Life = 150, SeenAt = 120;
    public const int PerDay = 3;
    private const long Base = 150, PerStar = 100;

    private readonly Dictionary<long, PlayerId> _shooter = [];
    private readonly List<(WorldPos At, double Until)> _bags = [];
    private readonly List<(PlayerId Player, WorldPos At, long Due)> _pay = [];
    private readonly Dictionary<PlayerId, (int Day, int Count)> _taken = [];
    private readonly Dictionary<PlayerId, int> _full = [];
    private readonly HashSet<long> _done = [];

    /// <summary>A van a mission lends is nobody's loot.</summary>
    public Func<EntityId, bool>? Exempt { get; set; }

    public string Key => "police.cashvan";

    public int Bags => _bags.Count;

    public WorldPos Bag(int index) => _bags[index].At;

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            // the shot that wrecks it has already done so here: VehicleWrecked only follows after
            case VehicleStruck struck when vehicles.Find(struck.Vehicle) is { Spec.Id: Van }:
                _shooter[struck.Vehicle.Value] = struck.Attacker;
                break;
            case VehicleWrecked wrecked when vehicles.Find(wrecked.Vehicle) is { Spec.Id: Van } v:
                if (Exempt?.Invoke(v.Id) == true || !_done.Add(v.Id.Value)) return;
                PlayerId? culprit = _shooter.TryGetValue(v.Id.Value, out var by) ? by : v.Driver;
                _bags.Add((v.Position, context.Tick * context.Delta + Life));
                context.Publish(new CashBagDropped(v.Position));
                if (culprit is { } c) context.Publish(new PoliceOffence(c, Offence.CashVanBlown, v.Position));
                var players = context.Players;
                for (var i = 0; i < players.Count; i++)
                    if (players[i].Connected && (players[i].Id == culprit || players[i].Position.DistanceTo(v.Position) < SeenAt))
                        context.Publish(new PoliceNotice(players[i].Id, PoliceText.CashVanOpen));
                break;
        }
    }

    public void Tick(SimContext context)
    {
        // paid a step later, so that the star of taking it counts
        for (var i = _pay.Count - 1; i >= 0; i--)
        {
            var (player, at, due) = _pay[i];
            if (context.Tick < due) continue;
            _pay.RemoveAt(i);
            var amount = Base + PerStar * Math.Clamp(police.Status(player).Stars, 0, 5);
            wallet.Earn(player, amount, PoliceText.CashVanLootReason, context);
            context.Publish(new CashBagTaken(player, amount, at));
            context.Publish(new PoliceNotice(player, PoliceText.CashVanTaken));
        }
        var now = context.Tick * context.Delta;
        for (var i = _bags.Count - 1; i >= 0; i--)
        {
            var bag = _bags[i];
            if (now > bag.Until)
            {
                _bags.RemoveAt(i);
                continue;
            }
            var players = context.Players;
            for (var j = 0; j < players.Count; j++)
            {
                var player = players[j];
                if (!player.Connected || player.Position.DistanceTo(bag.At) > Reach) continue;
                var had = _taken.TryGetValue(player.Id, out var q) && q.Day == Gde.Economy.EconomyMath.PlayedDay(context.Tick) ? q.Count : 0;
                if (had >= PerDay)
                {
                    // said once per bag that stays
                    if (_full.TryGetValue(player.Id, out var said) && said == _done.Count) continue;
                    _full[player.Id] = _done.Count;
                    context.Publish(new PoliceNotice(player.Id, PoliceText.CashVanFull));
                    continue;
                }
                _taken[player.Id] = (Gde.Economy.EconomyMath.PlayedDay(context.Tick), had + 1);
                _bags.RemoveAt(i);
                _pay.Add((player.Id, bag.At, context.Tick + 2));
                context.Publish(new PoliceOffence(player.Id, Offence.CashVanLoot, bag.At));
                break;
            }
        }
    }

    public JsonNode Save() => new JsonArray([.. _taken.Select(p => (JsonNode)new JsonArray(p.Key.Value, p.Value.Day, p.Value.Count))]);

    public void Load(JsonNode data)
    {
        _taken.Clear();
        _bags.Clear();
        _pay.Clear();
        _shooter.Clear();
        _done.Clear();
        _full.Clear();
        foreach (var e in data.Items()) _taken[new PlayerId(e[0].Int())] = (e[1].Int(), e[2].Int());
    }
}
