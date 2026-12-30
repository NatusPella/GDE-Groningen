using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;
using Godot;

namespace Gde.Game.Livelihood;

/// <summary>For sale: land, houses and the building at hand, on a map, with what each brings. Dear things ask twice.</summary>
public sealed class ForSalePages(GameSession session, Func<(double X, double Y)> at, Func<TextKey, string> texts) : Pages(texts), IPictured
{
    private const int Shown = 25;
    private const long ConfirmFrom = 1000;
    private static readonly SaleKind?[] Kinds = [null, SaleKind.Land, SaleKind.House, SaleKind.Building];

    private SaleSort _sort = SaleSort.Payback;
    private string? _armed;
    private List<SaleItem> _shown = [];

    public override string Icon => "receipt";
    public override string Title => T("eco.sale.title");
    public override IReadOnlyList<string> Tabs => [.. new[] { "all", "land", "house", "building" }.Select(k => T($"eco.sale.tab.{k}"))];

    public override void Opened() => _armed = null;

    private List<SaleItem> Items()
    {
        var (x, y) = at();
        SaleItem? building = null;
        if (session.PremisesAt(x, y) is { } id && session.Business.Premises.Find(Me, id) is null && session.Business.Premises.PriceFor(Me, id) is var price and > 0)
            building = new SaleItem(SaleKind.Building, id.ToString(), null, null, x, y, price, 0, 0, 0);
        var items = ForSale.Of(Me, session.Economy.Property, session.PlaceCatalog, session.Economy.Catalog.Rules.Parcels.LeaseRate, x, y, building);
        items.AddRange(session.HoldingsForSale(Me, x, y).Where(i => i.Id != building?.Id));
        return items;
    }

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        var money = session.Economy.Wallet.Balance(Me);
        sheet.Line(F("eco.sale.money", money), [.. Enum.GetValues<SaleSort>().Select(s =>
            new Choice(T($"eco.sale.sort.{s.ToString().ToLowerInvariant()}"), Enabled: s != _sort, Local: () => _sort = s))]);
        _shown = [.. ForSale.Arrange(Items(), Kinds[tab], _sort).Take(Shown)];
        if (_shown.Count == 0) sheet.Line(T("eco.sale.none"));
        foreach (var item in _shown)
        {
            var key = item.Kind + ":" + item.Id;
            var name = item.Name is { } n ? T(n) : T("eco.sale.here");
            if (item.Place is { } place && !name.EndsWith(T(place), StringComparison.OrdinalIgnoreCase)) name = F("eco.sale.in", name, T(place));
            var line = F("eco.sale.row", name, item.Price, (int)Math.Round(item.Distance));
            if (item.Ha > 0) line = F("eco.sale.land", line, item.Ha.ToString("0.#", Gde.Core.DutchCulture.Culture), item.PerDay, item.Payback);
            ICommand buy = item.Kind switch
            {
                SaleKind.Land => new BuyParcelCommand(Me, item.Id),
                SaleKind.House => new BuyHouseCommand(Me, item.Id),
                _ => new Gde.Business.BuyBuildingCommand(Me, long.Parse(item.Id)),
            };
            var confirm = item.Price >= ConfirmFrom && _armed != key;
            sheet.Line(line, confirm
                ? new Choice(F("businessui.buy", item.Price), Enabled: money >= item.Price, Local: () => _armed = key)
                : new Choice(F(item.Price >= ConfirmFrom ? "eco.sale.confirm" : "businessui.buy", item.Price), buy, money >= item.Price, () => _armed = null));
        }
        return sheet;
    }

    public Control? Picture(int tab)
    {
        var pins = _shown.Select(i => (i.X, i.Y, i.Kind switch
        {
            SaleKind.Land => new Color(0.95f, 0.75f, 0.1f), SaleKind.House => new Color(0.85f, 0.25f, 0.2f), _ => new Color(0.2f, 0.45f, 0.8f),
        }, (string?)null)).ToList();
        return new PinMap(pins, at());
    }
}
