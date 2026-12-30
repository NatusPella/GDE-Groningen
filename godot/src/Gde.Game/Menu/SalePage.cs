using Gde.Atlas;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Map;
using Gde.Game.Ui;
using Gde.Game.Ui.Shops;
using Godot;

namespace Gde.Game;

/// <summary>Te koop: the real map with what is for sale as pins, chips per kind and the chosen one on the right.</summary>
public partial class Main
{
    private const int PinsShown = 14;
    private const long ConfirmFrom = 1000;
    private SaleKind? _saleKind;
    private string? _saleChosen, _saleArmed;

    private List<SaleItem> ForSaleNow()
    {
        var (x, y) = (Focus.X, Focus.Y);
        SaleItem? building = null;
        if (_session.PremisesAt(x, y) is { } id && _session.Business.Premises.Find(Me, id) is null && _session.Business.Premises.PriceFor(Me, id) is var price and > 0)
            building = new SaleItem(SaleKind.Building, id.ToString(), null, null, x, y, price, 0, 0, 0);
        var items = ForSale.Of(Me, _session.Economy.Property, _session.PlaceCatalog, _session.Economy.Catalog.Rules.Parcels.LeaseRate, x, y, building);
        items.AddRange(_session.HoldingsForSale(Me, x, y).Where(i => i.Id != building?.Id));
        return items;
    }

    private static string SaleIcon(SaleKind kind) => kind switch { SaleKind.Land => "plant", SaleKind.House => "house-simple", _ => "storefront" };

    private string SaleName(SaleItem item)
    {
        var name = item.Name is { } n ? Word(n.Id) : Word("eco.sale.here");
        if (item.Place is not { } place) return name;
        var where = Word(place.Id);
        // "Safehouse Centrum" already says where it is
        return name.EndsWith(where, StringComparison.OrdinalIgnoreCase) ? name : Said("eco.sale.in", name, where);
    }

    private Control SaleView(Action redraw)
    {
        var all = ForSaleNow();
        // "this building" holds only while you stand at one that is for sale
        if (_saleKind == SaleKind.Building && all.All(i => i.Kind != SaleKind.Building)) _saleKind = null;
        var page = UiTheme.Column(21);
        var chips = new List<(string, string, bool, bool, Action)>();
        foreach (var (kind, icon, key) in new (SaleKind?, string, string)[] { (null, "squares-four", "all"), (SaleKind.House, "house-simple", "house"),
                     (SaleKind.Building, "storefront", "building"), (SaleKind.Land, "plant", "land") })
        {
            var count = all.Count(i => kind is null || i.Kind == kind);
            if (count == 0 && kind == SaleKind.Building) continue;
            chips.Add((icon, $"{Word($"eco.sale.tab.{key}")} {count}", _saleKind == kind, false,
                () => { (_saleKind, _saleChosen, _saleArmed) = (kind, null, null); redraw(); }));
        }
        page.AddChild(Menu.Kit.Head(chips));
        // the nearest ones: the map stays readable
        var shown = ForSale.Arrange(all, _saleKind, SaleSort.Distance).Take(PinsShown).ToList();
        if (shown.Count == 0)
        {
            page.AddChild(Empty("signpost", Word("eco.sale.none")));
            return page;
        }
        var chosen = shown.FirstOrDefault(i => i.Kind + i.Id == _saleChosen) ?? shown.FirstOrDefault(i => i.Kind != SaleKind.Building) ?? shown[0];
        var map = SaleMap(shown, chosen, redraw);

        var money = _session.Economy.Wallet.Balance(Me);
        var title = Menu.Kit.Words(SaleName(chosen), UiTheme.ButtonSize, true);
        var parts = new List<Control> { title, Menu.Kit.Fact("navigation-arrow", Far(chosen.Distance)),
            Menu.Kit.Fact("coins", Said("ui.i.money", chosen.Price), UiTheme.ButtonSize) };
        if (chosen.PerDay > 0) parts.Add(Menu.Kit.Fact("calendar-blank", Said("ui.i.per_day", chosen.PerDay)));
        var key2 = chosen.Kind + chosen.Id;
        ICommand buy = chosen.Kind switch
        {
            SaleKind.Land => new BuyParcelCommand(Me, chosen.Id),
            SaleKind.House => new BuyHouseCommand(Me, chosen.Id),
            _ => new Gde.Business.BuyBuildingCommand(Me, long.Parse(chosen.Id)),
        };
        // dear things ask twice
        var ask = chosen.Price >= ConfirmFrom && _saleArmed != key2;
        parts.Add(Menu.Kit.Main("handshake", Word(ask ? "ui.i.sale.buy" : "ui.i.sale.sure"), () =>
        {
            if (ask) _saleArmed = key2;
            else
            {
                _saleArmed = null;
                Choose(buy);
            }
            redraw();
        }, money >= chosen.Price));
        if (money < chosen.Price) parts.Add(Menu.Kit.Fact("warning", Said("ui.i.sale.short", chosen.Price - money), UiTheme.HelpSize));
        parts.Add(UiKit.Knob("path", Word("ui.spelen.route"), () => Mark(chosen.X, chosen.Y)));
        var row = UiKit.Columns(map, Menu.Kit.Detail([.. parts]), Menu.Kit.DetailWidth);
        row.SizeFlagsVertical = Control.SizeFlags.ExpandFill;
        page.AddChild(row);
        return page;
    }

    // the province picture and the roads of the map, north up, around what is for sale; own places in green
    private Control SaleMap(List<SaleItem> shown, SaleItem chosen, Action redraw)
    {
        var frame = new PanelContainer { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill, CustomMinimumSize = new Vector2(0, 480) };
        var box = UiTheme.Sheet(MapStyle.Meadow, 0);
        box.SetContentMarginAll(UiTheme.Edge);
        UiTheme.Panel(frame, box);
        var view = new Control { ClipContents = true };
        frame.AddChild(view);
        var own = OwnPlaces().ToList();
        var points = shown.Select(i => (i.X, i.Y)).Concat(own).ToList();
        double minX = points.Min(p => p.X), maxX = points.Max(p => p.X), minY = points.Min(p => p.Y), maxY = points.Max(p => p.Y);
        MapView View() => new((minX + maxX) / 2, (minY + maxY) / 2, view.Size / 2,
            (float)Math.Clamp(Math.Min((view.Size.X - 120) / Math.Max(1, maxX - minX), (view.Size.Y - 120) / Math.Max(1, maxY - minY)), 0.006, 0.6), 0);

        // map tiles come in over a few frames: draw again until they are all there
        var complete = false;
        var canvas = new MapCanvas(c =>
        {
            if (_nav?.Overlay is not { Map: { } map } state) return;
            var at = View();
            var reach = c.Size.Length() / 2;
            var whole = state.Images?.Base(c, at, reach) ?? true;
            if (at.Scale >= MapPainter.TileScale) whole &= MapPainter.Land(c, map, at, reach, false, false);
            MapPainter.Arrow(c, at.ToScreen(Focus.X, Focus.Y), Gde.Game.Map.MapHeading.OfModel(_driving ? _heading : _walker.Rotation.Y), 0, MapStyle.Player, 1.5f);
            complete = whole;
        });
        view.AddChild(canvas);
        var again = new Godot.Timer { WaitTime = 0.2, Autostart = true };
        again.Timeout += () => { if (!complete) canvas.QueueRedraw(); };
        view.AddChild(again);

        var pins = new List<(Button Pin, double X, double Y)>();
        var forSale = new List<(Button Pin, SaleItem Item)>();
        // who stands for the pins that would lie on top of it, by the pin of each item
        var groups = new Dictionary<Button, List<SaleItem>>();
        foreach (var (x, y) in own)
        {
            var mine = Pin("house-line", UiTheme.Green, UiTheme.Paper, 57);
            mine.AccessibilityName = Word("ui.a11y.own_place");
            pins.Add((mine, x, y));
        }
        foreach (var item in shown)
        {
            var on = item == chosen;
            var pin = Pin(SaleIcon(item.Kind), on ? UiTheme.Yellow : UiTheme.Paper, UiTheme.Ink, on ? 90 : 66);
            pin.AccessibilityName = SaleName(item);
            if (on) pin.AccessibilityDescription = Word("ui.a11y.chosen");
            // a pin that stands for several goes through them, one press each
            pin.Pressed += () =>
            {
                var next = item;
                if (groups.TryGetValue(pin, out var members) && members.Count > 1) next = members[(members.IndexOf(chosen) + 1) % members.Count];
                (_saleChosen, _saleArmed) = (next.Kind + next.Id, null);
                redraw();
            };
            forSale.Add((pin, item));
            pins.Add((pin, item.X, item.Y));
        }
        foreach (var (pin, _, _) in pins) view.AddChild(pin);
        view.Resized += () =>
        {
            var at = View();
            foreach (var (pin, x, y) in pins) pin.Position = at.ToScreen(x, y) - pin.CustomMinimumSize / 2;
            Gather(forSale, groups, chosen);
            canvas.QueueRedraw();
        };
        return frame;
    }

    // pins that would cover each other become one with their number on it; the chosen one is always one that shows
    private static void Gather(List<(Button Pin, SaleItem Item)> pins, Dictionary<Button, List<SaleItem>> groups, SaleItem chosen)
    {
        groups.Clear();
        var kept = new List<Button>();
        foreach (var (pin, item) in pins.OrderByDescending(p => p.Item == chosen))
        {
            var middle = pin.Position + pin.CustomMinimumSize / 2;
            var under = kept.FirstOrDefault(k => (k.Position + k.CustomMinimumSize / 2).DistanceTo(middle) < (k.CustomMinimumSize.X + pin.CustomMinimumSize.X) / 2 + 6);
            pin.Visible = under is null;
            if (under is null)
            {
                kept.Add(pin);
                groups[pin] = [item];
            }
            else groups[under].Add(item);
        }
        foreach (var (pin, members) in groups)
        {
            if (pin.GetNodeOrNull("number") is { } old)
            {
                pin.RemoveChild(old);
                old.QueueFree();
            }
            if (members.Count < 2) continue;
            var plate = ShopArt.Plate(members.Count.ToString(System.Globalization.CultureInfo.InvariantCulture), 24);
            plate.Name = "number";
            pin.AddChild(plate);
            plate.Position = new Vector2(pin.CustomMinimumSize.X - 24, -12);
        }
    }

    private static Button Pin(string icon, Color fill, Color ink, int size)
    {
        var button = new Button { CustomMinimumSize = new Vector2(size, size), Size = new Vector2(size, size) };
        var round = UiTheme.Sheet(fill, 4);
        round.SetCornerRadiusAll(size / 2);
        round.SetContentMarginAll(0);
        foreach (var look in new[] { "normal", "hover", "pressed" }) UiTheme.State(button, look, round);
        var picture = UiKit.Picture(icon, size / 2, ink);
        picture.MouseFilter = Control.MouseFilterEnum.Ignore;
        button.AddChild(picture);
        picture.Position = new Vector2(size / 4f, size / 4f);
        picture.Size = new Vector2(size / 2f, size / 2f);
        return button;
    }

    // what this player already owns that has a place on the map
    private IEnumerable<(double X, double Y)> OwnPlaces()
    {
        foreach (var area in _session.PlaceCatalog.HouseAreas())
            if (_session.Economy.Property.OwnsHouse(Me, area.Area) && _session.PlaceCatalog.Area(area.Area) is { } where)
                yield return (where.X, where.Y);
        foreach (var parcel in _session.PlaceCatalog.Parcels)
            if (_session.Economy.Property.OwnsParcel(Me, parcel.Id)) yield return (parcel.X, parcel.Y);
    }
}
