using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;

namespace Gde.Game.Livelihood;

/// <summary>Offering your harvest and snacks to another player, and taking their offers.</summary>
public sealed class TradePages(EconomyModule economy, FreightChainSystem chains, Gde.Core.Simulation simulation, Func<TextKey, string> texts) : Pages(texts)
{
    private const int Batch = 10;

    public override string Icon => "handshake";
    public override string Title => T("eco.trade.title");
    public override IReadOnlyList<string> Tabs => [T("eco.trade.tab.offers"), T("eco.trade.tab.offer"), T("eco.chain.tab"), T("eco.share.tab")];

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

    private List<(string Good, int Amount)> Goods()
    {
        var goods = new List<(string Good, int Amount)>();
        if (economy.Trade.Stock(Me, TradeSystem.CropGood) is var kg and > 0) goods.Add((TradeSystem.CropGood, Math.Min(kg, Batch * 10)));
        foreach (var item in economy.Catalog.Items.Values.Where(i => i.Kind == "food"))
            if (economy.Trade.Stock(Me, TradeSystem.FoodPrefix + item.Id) > 0) goods.Add((TradeSystem.FoodPrefix + item.Id, 1));
        return goods;
    }

    // the chains this player is part of, then what can be sent: per load and receiver, one button per carrier
    private Sheet Freight(Sheet sheet, List<Player> others)
    {
        sheet.Line(T("eco.chain.help"));
        foreach (var c in chains.Chains.Where(c => FreightChainSystem.Part(c, Me)))
        {
            var line = F("eco.chain.line", Name(c.Shipper), c.Amount, Good(c.Good, c.Crop), Name(c.To), Name(c.Carrier), c.Fee)
                + " " + T($"eco.chain.phase.{(c.Phase == ChainPhase.Loaded && c.Aboard ? "aboard" : c.Phase.ToString().ToLowerInvariant())}");
            var choices = new List<Choice>();
            var no = new Choice(T("eco.trade.refuse"), new RefuseFreightCommand(Me, c.Id));
            if (c.Phase == ChainPhase.Offered && c.Carrier == Me) choices.AddRange([new(F("eco.chain.take", c.Value), new TakeFreightCommand(Me, c.Id), economy.Wallet.Balance(Me) >= c.Value), no]);
            else if (c.Phase == ChainPhase.Offered && c.Shipper == Me) choices.Add(new(T("eco.trade.withdraw"), new RefuseFreightCommand(Me, c.Id)));
            else if (c.Phase == ChainPhase.Sent && c.To == Me) choices.AddRange([new(F("eco.chain.receive", c.To == c.Carrier ? 0 : c.Value), new ReceiveFreightCommand(Me, c.Id)), no]);
            else if (c.Phase == ChainPhase.Stranded && c.Carrier == Me)
                choices.AddRange(others.Select(p => new Choice(F("eco.trade.to", p.Name), new RerouteFreightCommand(Me, c.Id, p.Id))));
            sheet.Line(line, [.. choices]);
        }
        if (others.Count == 0)
        {
            sheet.Line(T("eco.trade.alone"));
            return sheet;
        }
        var goods = Goods();
        if (goods.Count == 0) sheet.Line(T("eco.trade.nothing"));
        foreach (var (good, amount) in goods)
            foreach (var to in others)
            {
                var choices = new List<Choice>();
                foreach (var carrier in others)
                {
                    choices.Add(new(F("eco.chain.water", carrier.Name), new OfferFreightCommand(Me, carrier.Id, to.Id, good, amount, true)));
                    if (carrier.Id != to.Id) choices.Add(new(F("eco.chain.truck", carrier.Name), new OfferFreightCommand(Me, carrier.Id, to.Id, good, amount, false)));
                }
                sheet.Line(F("eco.chain.send", amount, Good(good, null), to.Name, FreightChainSystem.ValueOf(good, amount)), [.. choices]);
            }
        return sheet;
    }

    // the machines of this player, to lend or give, and what others offer or lend
    private Sheet Machines(Sheet sheet, List<Player> others)
    {
        string Word(string id) => economy.Catalog.Farm.Machines.FirstOrDefault(m => m.Id == id) is { } m ? T(m.Name) : id;
        foreach (var s in economy.Farm.Shares.Where(s => s.User == Me))
            sheet.Line(F(s.Accepted ? "eco.share.borrowed" : s.Give ? "eco.share.gift" : "eco.share.offer", Name(s.Owner), Word(s.Machine)),
                s.Accepted ? [] : [new Choice(T("eco.share.yes"), new AnswerMachineCommand(Me, s.Owner, s.Machine, true)),
                    new Choice(T("eco.trade.refuse"), new AnswerMachineCommand(Me, s.Owner, s.Machine, false))]);
        foreach (var s in economy.Farm.Shares.Where(s => s.Owner == Me))
            sheet.Line(F(s.Accepted ? "eco.share.lent" : "eco.share.waiting", Name(s.User), Word(s.Machine)),
                new Choice(T("eco.share.back"), new TakeBackMachineCommand(Me, s.Machine)));
        var mine = economy.Catalog.Farm.Machines.Where(m => economy.Farm.OwnsMachine(Me, m.Id) && !economy.Farm.Shares.Any(s => s.Machine == m.Id && (s.Owner == Me || s.User == Me))).ToList();
        if (others.Count == 0) sheet.Line(T("eco.trade.alone"));
        else if (mine.Count == 0) sheet.Line(T("eco.share.none"));
        else
            foreach (var machine in mine)
                sheet.Line(T(machine.Name), [.. others.SelectMany(p => new[]
                {
                    new Choice(F("eco.share.lend", p.Name), new OfferMachineCommand(Me, p.Id, machine.Id, false)),
                    new Choice(F("eco.share.give", p.Name), new OfferMachineCommand(Me, p.Id, machine.Id, true)),
                })]);
        return sheet;
    }

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        var others = simulation.Players.Where(p => p.Connected && p.Id != Me).ToList();
        if (tab == 2) return Freight(sheet, others);
        if (tab == 3) return Machines(sheet, others);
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
        var goods = Goods();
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
