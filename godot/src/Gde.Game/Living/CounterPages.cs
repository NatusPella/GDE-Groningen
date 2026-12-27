using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;

namespace Gde.Game.Living;

/// <summary>What a shop sells besides goods over the counter (shops.js): games, paper, bargains, tackle, boats, hire, furniture.</summary>
public sealed class CounterPages(GameSession session, Func<TextKey, string> texts) : Pages(texts)
{
    private static readonly HashSet<string> Served = ["tabak", "pand", "boot", "super", "auto", "eikea"];

    public static bool Serves(string shop) => Served.Contains(shop);

    /// <summary>The kind of shop the player stands at.</summary>
    public string Shop { get; set; } = "tabak";

    /// <summary>The pet counter of the supermarket, which has its own screen.</summary>
    public Action? Pets { get; init; }

    private string _message = "";

    public override string Title => T($"economy.shop.{Shop}.name");
    public override IReadOnlyList<string> Tabs => [T($"living.counter.{Shop}")];

    public override void Opened() => _message = "";

    /// <summary>The answer of the counter, shown on the open screen.</summary>
    public void Handle(IEvent happened)
    {
        switch (happened)
        {
            case Gambled g when g.Player == Me: _message = g.Prize > 0 ? F("living.gamble.won", g.Prize) : T("living.gamble.lost"); break;
            case ReadingBought r when r.Player == Me:
                _message = r.Item == ReadItem.Paper ? F("living.read.headline", T($"living.headline.{r.Variant}")) : T($"living.read.done.{r.Item.ToString().ToLowerInvariant()}");
                break;
            case StampsRedeemed s when s.Player == Me: _message = F("living.stamps.paid", s.Amount); break;
            case BoatHired b when b.Player == Me: _message = T("living.boat.ready"); break;
            case TractorHired t when t.Player == Me: _message = F("living.tractor.ready", (int)Math.Ceiling(t.SecondsLeft / 60)); break;
            case CounterTackleBought t when t.Player == Me: _message = T("living.tackle.done"); break;
            case Refused r when r.Player == Me: _message = T(r.Why); break;
        }
    }

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        var money = session.Economy.Wallet.Balance(Me);
        if (_message.Length > 0) sheet.Line(_message);
        Choice Buy(long price, ICommand command, bool allowed = true) => new(F("businessui.buy", price), command, allowed && money >= price);
        switch (Shop)
        {
            case "tabak":
                sheet.Heading(T("living.gamble.title"));
                foreach (var game in Enum.GetValues<GambleGame>())
                    sheet.Line(T($"living.gamble.{game.ToString().ToLowerInvariant()}"), Buy((long)LeisureSystem.Price(game), new GambleCommand(Me, game)));
                sheet.Heading(T("living.read.title"));
                foreach (var item in Enum.GetValues<ReadItem>())
                    sheet.Line(T($"living.read.{item.ToString().ToLowerInvariant()}"), Buy(LeisureSystem.Price(item), new BuyReadingCommand(Me, item)));
                sheet.Line(F("living.stamps.card", session.Leisure.Stamps(Me), LeisureSystem.StampCard),
                    new Choice(F("living.stamps.redeem", LeisureSystem.StampPrize), new RedeemStampsCommand(Me), session.Leisure.Stamps(Me) >= LeisureSystem.StampCard));
                break;
            case "pand":
                sheet.Line(T("living.bargain.vest"), Buy(LeisureSystem.VestPrice, new BuyBargainCommand(Me, Bargain.Vest)));
                sheet.Line(T("living.bargain.pistol"), Buy(LeisureSystem.PistolPrice, new BuyBargainCommand(Me, Bargain.Pistol)));
                break;
            case "boot":
                sheet.Heading(T("living.boat.title"));
                foreach (var boat in LeisureSystem.Boats)
                    sheet.Line(T($"living.boat.{boat.Id}"), Buy(boat.Price, new RentBoatCommand(Me, boat.Id)));
                Tackle(sheet, Buy);
                break;
            case "super":
                if (Pets is { } pets) sheet.Line(T("living.counter.pets"), new Choice(T("street.home.open"), Local: pets));
                Tackle(sheet, Buy);
                break;
            case "auto":
                var left = session.Leisure.TractorSecondsLeft(Me, session.Simulation.TickCount);
                sheet.Line(left > 0 ? F("living.tractor.left", (int)Math.Ceiling(left / 60)) : T("living.tractor.offer"), Buy(LeisureSystem.HireDayPrice, new HireTractorCommand(Me)));
                if (left > 0) sheet.Line(T("living.tractor.back"), new Choice(T("living.tractor.return"), new ReturnTractorCommand(Me)));
                break;
            case "eikea":
                sheet.Heading(T("living.eikea.furniture"));
                foreach (var piece in HomeSystem.Furniture)
                {
                    var has = session.Economy.Home.SpotOf(Me, piece.Id) is not null;
                    sheet.Line(F("eco.home.piece", T(piece.Name), piece.Price),
                        new Choice(has ? T("living.board.yours") : F("businessui.buy", piece.Price), new BuyFurnitureCommand(Me, piece.Id), !has && money >= piece.Price));
                }
                break;
        }
        return sheet;
    }

    private void Tackle(Sheet sheet, Func<long, ICommand, bool, Choice> buy)
    {
        var mine = session.Leisure.TackleOf(Me);
        var rank = LeisureSystem.Rods.First(r => r.Id == mine.Rod).Rank;
        sheet.Heading(T("living.tackle.title"));
        foreach (var rod in LeisureSystem.Rods.Where(r => r.Rank > 0))
            sheet.Line(F("living.tackle.rod", T($"living.rod.{rod.Id}"), rod.Price), buy(rod.Price, new BuyTackleCommand(Me, TackleKind.Rod, rod.Id), rod.Rank > rank));
        foreach (var (bait, price) in LeisureSystem.Baits)
            sheet.Line(F("living.tackle.bait", T($"living.bait.{bait}"), mine.Bait == bait ? mine.Bites : 0), buy(price, new BuyTackleCommand(Me, TackleKind.Bait, bait), true));
        if (mine.Upgrades < LeisureSystem.LineUpgrades)
            sheet.Line(T("living.tackle.line"), buy(LeisureSystem.LinePrices[mine.Upgrades], new BuyTackleCommand(Me, TackleKind.Line, ""), true));
    }
}
