using Gde.Core;
using Gde.Economy;
using Gde.Game.Ui.Shops;

namespace Gde.Game.Living;

/// <summary>
/// What a shop sells besides goods over the counter (shops.js): games, paper, bargains, tackle, boats, hire,
/// furniture. The shelf of <see cref="ShopScreen"/> shows it, a picture per thing.
/// </summary>
public sealed class CounterPages(GameSession session)
{
    private static readonly HashSet<string> Served = ["tabak", "pand", "boot", "super", "auto", "eikea"];

    public static bool Serves(string shop) => Served.Contains(shop);

    /// <summary>Whose counter it is.</summary>
    public PlayerId Me { get; set; }

    /// <summary>The kind of shop the player stands at.</summary>
    public string Shop { get; set; } = "tabak";

    /// <summary>The pet counter of the supermarket, which has its own screen.</summary>
    public Action? Pets { get; init; }

    public string Icon => Shop switch
    {
        "tabak" => "newspaper", "pand" => "hand-coins", "boot" => "boat", "super" => "basket", "auto" => "tractor", _ => "armchair",
    };

    private long Money => session.Economy.Wallet.Balance(Me);

    /// <summary>The answer of the counter to an event of this player, or null.</summary>
    public Line? Hear(IEvent happened) => happened switch
    {
        Gambled g when g.Player == Me => g.Prize > 0 ? Line.Of("living.gamble.won", g.Prize) : Line.Of("living.gamble.lost"),
        ReadingBought r when r.Player == Me => r.Item == ReadItem.Paper
            ? Line.Of("living.read.headline", new TextKey($"living.headline.{r.Variant}"))
            : Line.Of($"living.read.done.{r.Item.ToString().ToLowerInvariant()}"),
        StampsRedeemed s when s.Player == Me => Line.Of("living.stamps.paid", s.Amount),
        BoatHired b when b.Player == Me => Line.Of("living.boat.ready"),
        TractorHired t when t.Player == Me => Line.Of("living.tractor.ready", (int)Math.Ceiling(t.SecondsLeft / 60)),
        CounterTackleBought t when t.Player == Me => Line.Of("living.tackle.done"),
        Refused r when r.Player == Me => new Line(r.Why.Id),
        _ => null,
    };

    public Screen Build()
    {
        var money = Money;
        var sections = new List<Section>();
        switch (Shop)
        {
            case "tabak":
                Add("living.gamble.title", Enum.GetValues<GambleGame>().Select(game =>
                {
                    var id = game.ToString().ToLowerInvariant();
                    return Good(id, Line.Of("shops.ui.name." + id), game == GambleGame.Scratch ? "item:kraskaart" : game == GambleGame.Lottery ? "item:lot" : "bird",
                        (long)LeisureSystem.Price(game), new GambleCommand(Me, game)) with { Description = Line.Of("living.gamble." + id) };
                }));
                var stamps = session.Leisure.Stamps(Me);
                Add("living.read.title", Enum.GetValues<ReadItem>().Select(item =>
                {
                    var id = item.ToString().ToLowerInvariant();
                    return Good(id, Line.Of("shops.ui.name." + id), item switch
                    {
                        ReadItem.Paper => "item:krant", ReadItem.AreaMap => "map-trifold", ReadItem.Comic => "item:strip", _ => "envelope-simple",
                    }, LeisureSystem.Price(item), new BuyReadingCommand(Me, item)) with { Description = Line.Of("living.read." + id) };
                }).Append(new Entry("stamps", Line.Of("shops.ui.name.stamps"), Line.Of("living.stamps.card", stamps, LeisureSystem.StampCard),
                    EntryStatus.Available, null,
                    [new EntryAction("redeem", Line.Of("living.stamps.redeem", LeisureSystem.StampPrize), new RedeemStampsCommand(Me),
                        Why: stamps >= LeisureSystem.StampCard ? null : Line.Of("living.stamps.card", stamps, LeisureSystem.StampCard))],
                    [], Picture: "stamp", Count: stamps)));
                break;
            case "pand":
                Add("living.counter.pand", [
                    Good("vest", Line.Of("shops.ui.name.vest"), "item:vest", LeisureSystem.VestPrice, new BuyBargainCommand(Me, Bargain.Vest))
                        with { Description = Line.Of("living.bargain.vest") },
                    Good("pistol", Line.Of("shops.ui.name.pistol"), "item:w_pistol", LeisureSystem.PistolPrice, new BuyBargainCommand(Me, Bargain.Pistol))
                        with { Description = Line.Of("living.bargain.pistol") },
                ]);
                break;
            case "boot":
                Add("living.boat.title", LeisureSystem.Boats.Select(boat =>
                    Good(boat.Id, Line.Of("living.boat." + boat.Id), "vehicle:" + boat.Spec, boat.Price, new RentBoatCommand(Me, boat.Id), verb: "rent")));
                Tackle(sections);
                break;
            case "super":
                if (Pets is { } pets)
                    Add("living.counter.pets", [new Entry("pets", Line.Of("living.counter.pets"), null, EntryStatus.Available, null,
                        [new EntryAction("open", Line.Of("street.home.open"), null, Local: pets)], [], Picture: "bird")]);
                Tackle(sections);
                break;
            case "auto":
                var left = session.Leisure.TractorSecondsLeft(Me, session.Simulation.TickCount);
                var hire = Good("tractor", Line.Of("shops.ui.name.tractor"), "vehicle:trekker", LeisureSystem.HireDayPrice, new HireTractorCommand(Me)) with
                {
                    Description = left > 0 ? Line.Of("living.tractor.left", (int)Math.Ceiling(left / 60)) : Line.Of("living.tractor.offer"),
                };
                if (left > 0)
                    hire = hire with { Actions = [.. hire.Actions, new EntryAction("return", Line.Of("living.tractor.return"), new ReturnTractorCommand(Me))] };
                Add("living.counter.auto", [hire]);
                break;
            case "eikea":
                Add("living.eikea.furniture", HomeSystem.Furniture.Select(piece =>
                {
                    var has = session.Economy.Home.SpotOf(Me, piece.Id) is not null;
                    return Good(piece.Id, new Line(piece.Name.Id), "item:" + piece.Id, piece.Price, new BuyFurnitureCommand(Me, piece.Id),
                        has ? Line.Of("living.board.yours") : null);
                }));
                break;
        }
        return new Screen(Line.Of($"economy.shop.{Shop}.name"), null, money, sections);

        void Add(string title, IEnumerable<Entry> entries)
        {
            var list = entries.ToList();
            if (list.Count > 0) sections.Add(new Section(Line.Of(title), list));
        }
    }

    // a thing with a price; <paramref name="owned"/> says it is already the player's
    private Entry Good(string id, Line title, string picture, long price, ICommand command, Line? owned = null, bool allowed = true, string verb = "buy")
    {
        var money = Money;
        var why = owned ?? (!allowed ? Line.Of("shops.why.owned") : price > money ? Line.Of("shops.why.broke", Ui.Shops.Money.Euro(price - money)) : null);
        var status = owned is not null || !allowed ? EntryStatus.Owned : price > money ? EntryStatus.TooExpensive : EntryStatus.Available;
        return new Entry(id, title, null, status, owned, [new EntryAction(verb, Line.Of("shops.ui." + verb), command, price, Why: why)], [], Picture: picture);
    }

    private void Tackle(List<Section> sections)
    {
        var mine = session.Leisure.TackleOf(Me);
        var rank = LeisureSystem.Rods.First(r => r.Id == mine.Rod).Rank;
        var entries = LeisureSystem.Rods.Where(r => r.Rank > 0)
            .Select(rod => Good("rod:" + rod.Id, new Line($"living.rod.{rod.Id}"), "fish", rod.Price, new BuyTackleCommand(Me, TackleKind.Rod, rod.Id),
                allowed: rod.Rank > rank))
            .Concat(LeisureSystem.Baits.Select(bait => Good("bait:" + bait.Key, new Line($"living.bait.{bait.Key}"), "fish-simple", bait.Value,
                new BuyTackleCommand(Me, TackleKind.Bait, bait.Key)) with { Count = mine.Bait == bait.Key ? mine.Bites : 0 }))
            .ToList();
        if (mine.Upgrades < LeisureSystem.LineUpgrades)
            entries.Add(Good("line", Line.Of("shops.ui.name.line"), "path", LeisureSystem.LinePrices[mine.Upgrades], new BuyTackleCommand(Me, TackleKind.Line, "")));
        sections.Add(new Section(Line.Of("living.tackle.title"), entries));
    }
}
