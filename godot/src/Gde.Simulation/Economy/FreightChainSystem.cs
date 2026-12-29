using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Vehicles;

namespace Gde.Economy;

public enum ChainPhase { Offered, Loaded, Sent, Stranded }

/// <summary>A shipper asks a carrier to bring a load to somebody.</summary>
public sealed record OfferFreightCommand(PlayerId Player, PlayerId Carrier, PlayerId To, string Good, int Amount, bool Water) : ICommand;
/// <summary>The carrier takes the load into the hold and pays the shipper its value.</summary>
public sealed record TakeFreightCommand(PlayerId Player, int Chain) : ICommand;
/// <summary>The one it is for takes it in and pays the carrier.</summary>
public sealed record ReceiveFreightCommand(PlayerId Player, int Chain) : ICommand;
/// <summary>No to an offer or a delivery; the shipper may also withdraw an offer.</summary>
public sealed record RefuseFreightCommand(PlayerId Player, int Chain) : ICommand;
/// <summary>The carrier sends a load that nobody took to somebody else, also back to the shipper.</summary>
public sealed record RerouteFreightCommand(PlayerId Player, int Chain, PlayerId To) : ICommand;

public sealed record FreightChain(int Id, PlayerId Shipper, PlayerId Carrier, PlayerId To, string Good, string? Crop, int Amount, long Value, long Fee,
    bool Water, ChainPhase Phase, bool Aboard = false);

public sealed record FreightChainNotice(PlayerId Player, TextKey Text) : IEvent;

/// <summary>
/// The freight chain between players (game/js/freightchain.js and binnenvaartketen.js): shipper, carrier, receiver.
/// The goods are in the hold from the moment the carrier pays for them; a load over water first has to be sailed from
/// the loading quay to the far one, at the helm of a boat. The receiver pays the value and the carrier gets the fee.
/// Nothing is lost when somebody leaves: an offer lapses, a load stays in the hold. No host rights.
/// </summary>
public sealed class FreightChainSystem(WalletSystem wallet, FarmSystem farm, ShopSystem shop, EconomyCatalog catalog, VehicleSystem vehicles,
    (double X, double Y) loadQuay, (double X, double Y) farQuay) : ISystem
{
    public const int MaxChains = 12, MaxAmount = 400;
    public const long MaxFee = 5000;
    private static readonly TextKey CarrierFar = new("eco.chain.far");
    public const double HandoverReach = 25, QuayReach = 25, MooredSpeed = 1.5, KiloValue = 1.5, PieceValue = 6;

    private readonly List<FreightChain> _chains = [];
    private int _next;

    public string Key => "economy.freightchain";
    public IReadOnlyList<FreightChain> Chains => _chains;
    public (double X, double Y) LoadQuay => loadQuay;
    public (double X, double Y) FarQuay => farQuay;

    public static long ValueOf(string good, int amount) =>
        (long)Math.Round(amount * (good == TradeSystem.CropGood ? KiloValue : PieceValue), MidpointRounding.AwayFromZero);

    public static long FeeFor(long value) => Math.Min(MaxFee, 10 + (long)Math.Round(value * 0.2, MidpointRounding.AwayFromZero));

    /// <summary>A guest of a session shows the chains this player is part of.</summary>
    public void Mirror(PlayerId player, IEnumerable<FreightChain> chains)
    {
        for (var i = _chains.Count - 1; i >= 0; i--)
            if (Part(_chains[i], player)) _chains.RemoveAt(i);
        _chains.AddRange(chains);
    }

    public static bool Part(FreightChain c, PlayerId player) => c.Shipper == player || c.Carrier == player || c.To == player;

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case OfferFreightCommand c: Offer(c, context); break;
            case TakeFreightCommand c: Take(c, context); break;
            case ReceiveFreightCommand c: Receive(c, context); break;
            case RefuseFreightCommand c: Refuse(c, context); break;
            case RerouteFreightCommand c: Reroute(c, context); break;
        }
    }

    private int Find(int id)
    {
        for (var i = 0; i < _chains.Count; i++)
            if (_chains[i].Id == id) return i;
        return -1;
    }

    private bool Here(PlayerId id, SimContext context) => context.Find(id) is { Connected: true };

    private bool Has(PlayerId player, string good, int amount) => good == TradeSystem.CropGood
        ? farm.ShedKg(player) >= amount
        : good.StartsWith(TradeSystem.FoodPrefix, StringComparison.Ordinal) && shop.Food(player, good[TradeSystem.FoodPrefix.Length..]) >= amount;

    private void Offer(OfferFreightCommand c, SimContext context)
    {
        // a truck has nothing to sail, so bringing it to yourself would be money for nothing
        if (c.Carrier == c.Player || c.To == c.Player || c.To == c.Carrier && !c.Water || !Here(c.Carrier, context) || !Here(c.To, context))
            context.Publish(new Refused(c.Player, Texts.Unknown));
        else if (c.Amount < 1 || c.Amount > MaxAmount || !Has(c.Player, c.Good, c.Amount)) context.Publish(new Refused(c.Player, Texts.NotOwned));
        else if (_chains.Count >= MaxChains) context.Publish(new Refused(c.Player, Texts.Busy));
        else
        {
            var value = ValueOf(c.Good, c.Amount);
            _chains.Add(new FreightChain(++_next, c.Player, c.Carrier, c.To, c.Good, c.Good == TradeSystem.CropGood ? farm.ShedCrop(c.Player) : null,
                c.Amount, value, FeeFor(value), c.Water, ChainPhase.Offered));
            context.Publish(new FreightChainNotice(c.Carrier, new TextKey("eco.chain.notice.asked")));
        }
    }

    private void Take(TakeFreightCommand c, SimContext context)
    {
        var at = Find(c.Chain);
        if (at < 0 || _chains[at] is not { Phase: ChainPhase.Offered } chain || chain.Carrier != c.Player) return;
        if (!Has(chain.Shipper, chain.Good, chain.Amount) || chain.Crop is not null && farm.ShedCrop(chain.Shipper) != chain.Crop)
        {
            _chains.RemoveAt(at);
            context.Publish(new Refused(c.Player, Texts.NotOwned));
        }
        else if (!wallet.TrySpend(c.Player, chain.Value, Texts.Purchase, context)) context.Publish(new Refused(c.Player, Texts.NoMoney));
        else
        {
            wallet.Earn(chain.Shipper, chain.Value, Texts.Sale, context);
            if (chain.Crop is not null) farm.TakeCrop(chain.Shipper, chain.Amount);
            else shop.AddFood(chain.Shipper, chain.Good[TradeSystem.FoodPrefix.Length..], -chain.Amount);
            _chains[at] = chain with { Phase = chain.Water ? ChainPhase.Loaded : ChainPhase.Sent };
            context.Publish(new FreightChainNotice(chain.Water ? chain.Carrier : chain.To, new TextKey(chain.Water ? "eco.chain.notice.sail" : "eco.chain.notice.coming")));
        }
    }

    private void Receive(ReceiveFreightCommand c, SimContext context)
    {
        var at = Find(c.Chain);
        if (at < 0 || _chains[at] is not { Phase: ChainPhase.Sent } chain || chain.To != c.Player) return;
        // over land the carrier drives it there: the pay is for the trip
        if (!chain.Water && !Delivered(chain, context)) { context.Publish(new Refused(c.Player, CarrierFar)); return; }
        var food = chain.Crop is null ? chain.Good[TradeSystem.FoodPrefix.Length..] : null;
        if (chain.Crop is not null && !farm.CanStore(c.Player, chain.Crop)) context.Publish(new Refused(c.Player, Texts.ShedFull));
        else if (food is not null && shop.Food(c.Player, food) + chain.Amount > catalog.Rules.FoodStashMax) context.Publish(new Refused(c.Player, Texts.Full));
        else if (chain.To != chain.Carrier && !wallet.TrySpend(c.Player, chain.Value, Texts.Purchase, context)) context.Publish(new Refused(c.Player, Texts.NoMoney));
        else
        {
            _chains.RemoveAt(at);
            if (chain.To != chain.Carrier) wallet.Earn(chain.Carrier, chain.Value, Texts.Sale, context);
            wallet.Earn(chain.Carrier, chain.Fee, Texts.Sale, context);
            if (food is null) farm.AddCrop(c.Player, chain.Crop!, chain.Amount);
            else shop.AddFood(c.Player, food, chain.Amount);
            context.Publish(new FreightChainNotice(chain.Carrier, new TextKey("eco.chain.notice.paid")));
        }
    }

    private bool Delivered(FreightChain chain, SimContext context)
    {
        if (context.Find(chain.Carrier) is not { Connected: true } || context.Find(chain.To) is not { } to || vehicles.VehicleOf(chain.Carrier) is not { } truck) return false;
        var (dx, dy) = (truck.X - to.Position.X, truck.Y - to.Position.Y);
        return dx * dx + dy * dy <= HandoverReach * HandoverReach;
    }

    private void Refuse(RefuseFreightCommand c, SimContext context)
    {
        var at = Find(c.Chain);
        if (at < 0) return;
        var chain = _chains[at];
        if (chain.Phase == ChainPhase.Offered && (chain.Carrier == c.Player || chain.Shipper == c.Player)) _chains.RemoveAt(at);
        else if (chain.Phase == ChainPhase.Sent && chain.To == c.Player) Strand(at, context);
    }

    private void Strand(int at, SimContext context)
    {
        _chains[at] = _chains[at] with { Phase = ChainPhase.Stranded };
        context.Publish(new FreightChainNotice(_chains[at].Carrier, new TextKey("eco.chain.notice.stranded")));
    }

    private void Reroute(RerouteFreightCommand c, SimContext context)
    {
        var at = Find(c.Chain);
        if (at < 0 || _chains[at] is not { Phase: ChainPhase.Stranded } chain || chain.Carrier != c.Player) return;
        if (c.To == c.Player && !chain.Water || !Here(c.To, context)) { context.Publish(new Refused(c.Player, Texts.Unknown)); return; }
        _chains[at] = chain with { To = c.To, Phase = ChainPhase.Sent };
        context.Publish(new FreightChainNotice(c.To, new TextKey("eco.chain.notice.coming")));
    }

    // over water: first alongside the loading quay, then alongside the far one, both slowly
    public void Tick(SimContext context)
    {
        for (var i = 0; i < _chains.Count; i++)
        {
            var chain = _chains[i];
            if (chain is not { Phase: ChainPhase.Loaded } || vehicles.VehicleOf(chain.Carrier) is not { } boat
                || boat.Driver != chain.Carrier || boat.Spec.Family != VehicleFamily.Boat || Math.Abs(boat.Speed) > MooredSpeed) continue;
            var quay = chain.Aboard ? farQuay : loadQuay;
            var (dx, dy) = (boat.X - quay.X, boat.Y - quay.Y);
            if (dx * dx + dy * dy > QuayReach * QuayReach) continue;
            _chains[i] = chain with { Aboard = true, Phase = chain.Aboard ? ChainPhase.Sent : ChainPhase.Loaded };
            if (!chain.Aboard) context.Publish(new FreightChainNotice(chain.Carrier, new TextKey("eco.chain.notice.aboard")));
            else context.Publish(new FreightChainNotice(chain.To, new TextKey("eco.chain.notice.coming")));
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left) Left(left.Player, context);
    }

    // apart from On: nothing may be allocated for other events
    private void Left(PlayerId gone, SimContext context)
    {
        for (var i = _chains.Count - 1; i >= 0; i--)
        {
            var chain = _chains[i];
            if (chain.Phase == ChainPhase.Offered && (chain.Shipper == gone || chain.Carrier == gone)) _chains.RemoveAt(i);
            else if (chain.Phase == ChainPhase.Sent && chain.To == gone) Strand(i, context);
        }
    }

    public JsonNode? Save() => _chains.Count == 0 ? null : new JsonObject
    {
        ["next"] = _next,
        ["chains"] = new JsonArray([.. _chains.Select(c => (JsonNode)new JsonArray(c.Id, c.Shipper.Value, c.Carrier.Value, c.To.Value, c.Good, c.Crop,
            c.Amount, c.Value, c.Fee, c.Water, (int)c.Phase, c.Aboard))]),
    };

    public void Load(JsonNode data)
    {
        Reset();
        _next = data["next"]?.GetValue<int>() ?? 0;
        foreach (var c in data["chains"] as JsonArray ?? [])
            _chains.Add(new FreightChain(c![0]!.GetValue<int>(), new PlayerId(c[1]!.GetValue<int>()), new PlayerId(c[2]!.GetValue<int>()),
                new PlayerId(c[3]!.GetValue<int>()), c[4]!.GetValue<string>(), c[5]?.GetValue<string>(), c[6]!.GetValue<int>(), c[7]!.GetValue<long>(),
                c[8]!.GetValue<long>(), c[9]!.GetValue<bool>(), (ChainPhase)c[10]!.GetValue<int>(), c[11]!.GetValue<bool>()));
    }

    public void Reset()
    {
        _chains.Clear();
        _next = 0;
    }
}
