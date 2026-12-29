using Gde.Core;

namespace Gde.Economy;

// Barter between players (game/js/loopbaanhandel.js). The simulation is authoritative, so an accepted offer moves
// goods and money in one tick and nothing is reserved in between. Multiplayer: every player offers from and buys into
// their own stock; open offers are not saved and go when either side leaves. No host rights.

/// <summary>Good is "crop" (the harvest in the shed, kg) or "food:id" (snacks carried).</summary>
public sealed record OfferTradeCommand(PlayerId Player, PlayerId To, string Good, int Amount, long Price) : ICommand;
public sealed record AcceptTradeCommand(PlayerId Player, int Offer) : ICommand;
/// <summary>The seller withdraws, or the buyer says no.</summary>
public sealed record CancelTradeCommand(PlayerId Player, int Offer) : ICommand;

public sealed record TradeOffer(int Id, PlayerId From, PlayerId To, string Good, int Amount, long Price, string? Crop = null);

public sealed record TradeOffered(PlayerId Player, int Offer) : IEvent;
public sealed record TradeDone(PlayerId From, PlayerId To, int Offer, long Price) : IEvent;

public sealed class TradeSystem(EconomyCatalog catalog, WalletSystem wallet, ShopSystem shop, FarmSystem farm) : ISystem
{
    public const int MaxAmount = 9999, MaxOpen = 4;
    public const long MaxPrice = 100000;
    public const string CropGood = "crop", FoodPrefix = "food:";

    private readonly List<TradeOffer> _offers = [];
    private int _next;

    public string Key => "economy.trade";
    public IReadOnlyList<TradeOffer> Offers => _offers;

    /// <summary>A guest of a session shows the open offers from and to this player.</summary>
    public void Mirror(PlayerId player, IEnumerable<TradeOffer> offers)
    {
        Drop(player);
        _offers.AddRange(offers);
    }

    public int Stock(PlayerId player, string good) =>
        good == CropGood ? (int)Math.Min(MaxAmount, farm.ShedKg(player))
        : good.StartsWith(FoodPrefix, StringComparison.Ordinal) ? shop.Food(player, good[FoodPrefix.Length..]) : 0;

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case OfferTradeCommand c: Offer(c, context); break;
            case AcceptTradeCommand c: Accept(c, context); break;
            case CancelTradeCommand c: Cancel(c); break;
        }
    }

    // lambdas in Handle or On would cost an allocation for every command and event
    private void Cancel(CancelTradeCommand c) => _offers.RemoveAll(o => o.Id == c.Offer && (o.From == c.Player || o.To == c.Player));

    private void Drop(PlayerId player) => _offers.RemoveAll(o => o.From == player || o.To == player);

    private void Offer(OfferTradeCommand c, SimContext context)
    {
        if (c.To == c.Player || context.Find(c.To) is not { Connected: true }) context.Publish(new Refused(c.Player, Texts.Unknown));
        else if (c.Amount < 1 || c.Amount > MaxAmount || c.Price < 0 || c.Price > MaxPrice || Stock(c.Player, c.Good) < c.Amount)
            context.Publish(new Refused(c.Player, Texts.NotOwned));
        else if (_offers.Count(o => o.From == c.Player) >= MaxOpen) context.Publish(new Refused(c.Player, Texts.Busy));
        else
        {
            _offers.Add(new TradeOffer(++_next, c.Player, c.To, c.Good, c.Amount, c.Price, c.Good == CropGood ? farm.ShedCrop(c.Player) : null));
            context.Publish(new TradeOffered(c.To, _next));
        }
    }

    private void Accept(AcceptTradeCommand c, SimContext context)
    {
        var at = _offers.FindIndex(o => o.Id == c.Offer && o.To == c.Player);
        if (at < 0) { context.Publish(new Refused(c.Player, Texts.Unknown)); return; }
        var offer = _offers[at];
        var crop = offer.Good == CropGood;
        var food = crop ? null : offer.Good[FoodPrefix.Length..];
        if (context.Find(offer.From) is not { Connected: true } || Stock(offer.From, offer.Good) < offer.Amount
            || crop && farm.ShedCrop(offer.From) != offer.Crop)
        {
            _offers.RemoveAt(at);
            context.Publish(new Refused(c.Player, Texts.NotOwned));
        }
        else if (crop && !farm.CanStore(c.Player, offer.Crop!)) context.Publish(new Refused(c.Player, Texts.ShedFull));
        else if (!crop && shop.Food(c.Player, food!) + offer.Amount > catalog.Rules.FoodStashMax) context.Publish(new Refused(c.Player, Texts.Full));
        else if (!wallet.TrySpend(c.Player, offer.Price, Texts.Purchase, context)) context.Publish(new Refused(c.Player, Texts.NoMoney));
        else
        {
            _offers.RemoveAt(at);
            wallet.Earn(offer.From, offer.Price, Texts.Sale, context);
            if (crop) farm.MoveCrop(offer.From, c.Player, offer.Amount);
            else shop.MoveFood(offer.From, c.Player, food!, offer.Amount);
            context.Publish(new TradeDone(offer.From, c.Player, offer.Id, offer.Price));
        }
    }

    public void Tick(SimContext context) { }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left) Drop(left.Player);
    }

    public void Reset() => _offers.Clear();
}
