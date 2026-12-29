using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;

namespace Gde.Game.Living;

/// <summary>The board with homes to rent and to buy around the player, and the homes that are theirs (woningbord.js).</summary>
public sealed class HousingPages(GameSession session, Func<TextKey, string> texts) : Pages(texts)
{
    private const int PerBoard = 12;
    private readonly List<long> _near = [];
    private readonly List<HomeOffer> _offers = [];

    public override string Title => T("living.board.title");
    public override IReadOnlyList<string> Tabs => [T("living.board.rent"), T("living.board.buy"), T("living.board.mine")];

    // the buildings around the player are looked at once, when the board opens
    public override void Opened()
    {
        _offers.Clear();
        if (session.Simulation.Find(Me) is not { } who) return;
        session.InteriorSurroundings.Buildings.Near(who.Position.X, who.Position.Y, _near, load: false);
        double Distance(HomeOffer o) => who.Position.DistanceTo(new WorldPos(o.X, o.Y, who.Position.Height));
        _offers.AddRange(_near.Select(id => session.Housing.Offer(id.ToString(System.Globalization.CultureInfo.InvariantCulture)))
            .OfType<HomeOffer>().Where(o => Distance(o) <= HousingSystem.BoardReach).OrderBy(Distance).ThenBy(o => o.Key, StringComparer.Ordinal));
    }

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        var money = session.Economy.Wallet.Balance(Me);
        var mine = session.Housing.Of(Me);
        if (tab == 2)
        {
            foreach (var (key, c) in mine.OrderBy(h => h.Key, StringComparer.Ordinal))
            {
                var main = session.Housing.MainHome(Me) == key;
                sheet.Line(F(c.Rented ? "living.board.myRent" : "living.board.myHome", Name(key), c.Amount),
                    new Choice(T(main ? "living.board.isMain" : "living.board.move"), new MoveIntoCommand(Me, key), !main),
                    c.Rented ? new Choice(T("living.board.cancel"), new CancelRentCommand(Me, key))
                        : new Choice(F("living.board.sell", HousingSystem.SaleValue(c)), new SellListedHomeCommand(Me, key)));
            }
            if (mine.Count == 0) sheet.Line(T("living.board.none"));
            return sheet;
        }
        var rent = tab == 0;
        if (rent)
            foreach (var home in session.HomeData.StartHomes)
                Offer(sheet, session.Housing.Offer(HomeOffers.StartPrefix + home.Id)!, money, mine);
        foreach (var offer in _offers.Where(o => o.ForRent == rent).Take(PerBoard)) Offer(sheet, offer, money, mine);
        if (!rent && !_offers.Any(o => !o.ForRent)) sheet.Line(T("living.board.empty"));
        return sheet;
    }

    private void Offer(Sheet sheet, HomeOffer offer, long money, IReadOnlyDictionary<string, HomeContract> mine)
    {
        var price = offer.ForRent ? offer.RentPerDay : offer.Price;
        var has = mine.ContainsKey(offer.Key);
        ICommand command = offer.ForRent ? new RentHomeCommand(Me, offer.Key) : new BuyListedHomeCommand(Me, offer.Key);
        sheet.Line(F(offer.ForRent ? "living.board.forRent" : "living.board.forSale", Name(offer.Key), offer.M2, offer.Rooms, price),
            new Choice(T(has ? "living.board.yours" : offer.ForRent ? "living.board.takeRent" : "living.board.takeBuy"), command, !has && money >= price));
    }

    private string Name(string key)
    {
        if (key.StartsWith(HomeOffers.StartPrefix, StringComparison.Ordinal)) return T($"ui.home.{key[HomeOffers.StartPrefix.Length..]}");
        if (Tower.Parse(key) is { } flat) return F("living.tower.name", flat.Number);
        if (session.Housing.Offer(key) is not { } offer) return T("living.board.home");
        var type = T($"living.type.{offer.Type}");
        return offer.District.Length > 0 ? F("living.board.in", type, offer.District) : type;
    }
}
