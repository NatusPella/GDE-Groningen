using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;

namespace Gde.Game.Livelihood;

/// <summary>Offering your harvest and snacks to another player, and taking their offers.</summary>
public sealed class TradePages(EconomyModule economy, Gde.Core.Simulation simulation, Func<TextKey, string> texts) : Pages(texts)
{
    private const int Batch = 10;

    public override string Icon => "handshake";
    public override string Title => T("eco.trade.title");
    public override IReadOnlyList<string> Tabs => [T("eco.trade.tab.offers"), T("eco.trade.tab.offer")];

    private string Good(string good, string? crop)
    {
        if (good == TradeSystem.CropGood)
            return economy.Catalog.Farm.Crops.FirstOrDefault(c => c.Id == (crop ?? economy.Farm.ShedCrop(Me))) is { } c ? T(c.Name) : T("eco.trade.crop");
        return economy.Catalog.Items.TryGetValue(good[TradeSystem.FoodPrefix.Length..], out var item) ? T(item.Name) : good;
    }

    private string Name(PlayerId id) => simulation.Find(id)?.Name ?? "";

    /// <summary>A fair price per unit: the market price of a crop, the shop price of a snack.</summary>
    private long Price(string good, int amount)
    {
        if (good == TradeSystem.CropGood)
        {
            var crop = economy.Catalog.Farm.Crops.FirstOrDefault(c => c.Id == economy.Farm.ShedCrop(Me));
            return crop is null ? 0 : Math.Max(1, EconomyMath.Round(crop.PricePerKg * amount));
        }
        return economy.Catalog.Items.TryGetValue(good[TradeSystem.FoodPrefix.Length..], out var item) ? item.Price * (long)amount : 0;
    }

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        var others = simulation.Players.Where(p => p.Connected && p.Id != Me).ToList();
        if (tab == 0)
        {
            var mine = economy.Trade.Offers.Where(o => o.From == Me || o.To == Me).ToList();
            if (mine.Count == 0) sheet.Line(T("eco.trade.none"));
            foreach (var o in mine)
            {
                var line = F(o.From == Me ? "eco.trade.sent" : "eco.trade.received", Name(o.From == Me ? o.To : o.From), o.Amount, Good(o.Good, o.Crop), o.Price);
                var no = new Choice(T(o.From == Me ? "eco.trade.withdraw" : "eco.trade.refuse"), new CancelTradeCommand(Me, o.Id));
                if (o.From == Me) sheet.Line(line, no);
                else sheet.Line(line, new Choice(F("eco.trade.take", o.Price), new AcceptTradeCommand(Me, o.Id), economy.Wallet.Balance(Me) >= o.Price), no);
            }
            return sheet;
        }
        if (others.Count == 0)
        {
            sheet.Line(T("eco.trade.alone"));
            return sheet;
        }
        var goods = new List<(string Good, int Amount)>();
        if (economy.Trade.Stock(Me, TradeSystem.CropGood) is var kg and > 0) goods.Add((TradeSystem.CropGood, Math.Min(kg, Batch * 10)));
        foreach (var item in economy.Catalog.Items.Values.Where(i => i.Kind == "food"))
            if (economy.Trade.Stock(Me, TradeSystem.FoodPrefix + item.Id) > 0) goods.Add((TradeSystem.FoodPrefix + item.Id, 1));
        if (goods.Count == 0) sheet.Line(T("eco.trade.nothing"));
        foreach (var (good, amount) in goods)
        {
            var price = Price(good, amount);
            sheet.Line(F("eco.trade.stock", economy.Trade.Stock(Me, good), Good(good, null), amount, price),
                [.. others.Select(p => new Choice(F("eco.trade.to", p.Name), new OfferTradeCommand(Me, p.Id, good, amount, price)))]);
        }
        return sheet;
    }
}
