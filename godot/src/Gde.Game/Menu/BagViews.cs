using Gde.Combat;
using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Game.Ui;
using Gde.Game.Ui.Shops;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>Spullen (Bij je and Garage) and the cheats: tiles with a picture, one chosen on the right (spullen.js).</summary>
public partial class Main
{
    private const double Evening = 20.5, Night = 0.5;
    private string _bagKind = "all";
    private string? _bagChosen, _garageChosen;

    private static string ItemIcon(string id, string kind, bool melee) => id switch
    {
        _ when id.Contains("koffie") => "coffee", _ when id.Contains("pizza") => "pizza", _ when id.Contains("eierbal") || id.Contains("ei") => "egg",
        _ when id.Contains("bier") => "beer-stein", _ when id.Contains("burger") || id.Contains("friet") => "hamburger",
        _ => kind == "food" ? "fork-knife" : melee ? "hammer" : "crosshair",
    };

    private Control BagView(Action redraw)
    {
        var (catalog, shop) = (_session.Economy.Catalog, _session.Economy.Shop);
        var items = catalog.Items.Values.Where(i => i.Kind == "weapon" && shop.HasWeapon(Me, i.Id) || i.Kind == "food" && shop.Food(Me, i.Id) > 0)
            .Where(i => _bagKind == "all" || i.Kind == _bagKind).ToList();
        var page = UiTheme.Column(21);
        page.HeadOfBag(_bagKind, Word, kind => { (_bagKind, _bagChosen) = (kind, null); redraw(); });
        if (items.Count == 0)
        {
            var empty = (VBoxContainer)Empty("backpack", Word("menu.bag.empty"));
            var go = Menu.Kit.Main("map-trifold", Word("menu.bag.shops"), () => _hud!.OpenMenu("kaart"));
            go.SizeFlagsHorizontal = Control.SizeFlags.ShrinkCenter;
            empty.AddChild(go);
            page.AddChild(empty);
            return page;
        }
        var chosen = items.FirstOrDefault(i => i.Id == _bagChosen) ?? items[0];
        var grid = Menu.Kit.Grid(4, items.Select(item =>
        {
            var button = UiKit.Tile(ItemIcon(item.Id, item.Kind, item.Melee), Word(item.Name), () => { _bagChosen = item.Id; redraw(); },
                item == chosen ? TileState.Current : TileState.Normal,
                item.Kind == "food" ? Said("ui.i.count", shop.Food(Me, item.Id)) : item.Melee ? "" : Said("ui.i.count", shop.Ammo(Me, item.Id)), textSize: UiTheme.TextSize);
            button.CustomMinimumSize = new Vector2(0, 213);
            return (Control)button;
        }));
        var parts = new List<Control>
        {
            chosen.Kind == "weapon" ? ShopArt.Product("weapon:" + chosen.Id, new Vector2(0, 200)) : ResourceLoader.Exists($"{ShopArt.Folder}{chosen.Id}.webp") ? ShopArt.Product("item:" + chosen.Id, new Vector2(0, 200)) : UiKit.Picture(ItemIcon(chosen.Id, chosen.Kind, chosen.Melee), 144, UiTheme.Ink),
            Menu.Kit.Words(Word(chosen.Name), UiTheme.ButtonSize, true),
        };
        parts.Add(chosen.Kind == "food"
            ? Menu.Kit.Main("fork-knife", Word("menu.bag.eat"), () => Choose(new EatCommand(Me, chosen.Id)))
            : Menu.Kit.Main("hand-grabbing", Word("menu.bag.hold"), () => Choose(new SelectWeaponCommand(Me, chosen.Id))));
        var row = UiKit.Columns(grid, Menu.Kit.Detail([.. parts]), Menu.Kit.DetailWidth);
        row.SizeFlagsVertical = Control.SizeFlags.ExpandFill;
        page.AddChild(row);
        return page;
    }

    private const int Slots = 8;

    // the closet in the page: the figure, the main slots as tiles (pressing changes it) and the rest behind the chips
    private Control ClosetView(Action redraw)
    {
        var pages = _closetPages;
        pages.Me = Me;
        var page = UiTheme.Column(21);
        page.AddChild(Menu.Kit.Head([.. pages.Tabs.Select((name, i) => ("", name, i == 0, false, (Action)(() => { Open(pages); _sheet?.Open(i); })))]));
        var cards = pages.Build(0).Rows.Where(r => !r.Heading && r.Choices.Count > 0).Take(Slots).Select(row =>
        {
            var parts = row.Text.Split(": ", 2);
            var choice = row.Choices[0];
            var button = UiKit.Tile(SlotIcon(parts[0]), parts[0], () =>
            {
                choice.Local?.Invoke();
                if (choice.Command is { } command) Choose(command);
                redraw();
            }, small: parts.Length > 1 ? parts[1].Split(" (")[0] : "", iconSize: 48, textSize: UiTheme.TextSize);
            button.CustomMinimumSize = new Vector2(0, 210);
            return (Control)button;
        });
        var row = UiTheme.Row(33);
        row.SizeFlagsVertical = Control.SizeFlags.ExpandFill;
        row.AddChild(Wardrobe.FigurePreview.Inline(pages));
        row.AddChild(Menu.Kit.Grid(4, cards));
        page.AddChild(row);
        return page;
    }

    // every place on the body has its own sign
    private string SlotIcon(string name) => _session.Wardrobe.Catalog.Data.Slots.FirstOrDefault(s => Word($"wardrobe.slot.{s}.name") == name) switch
    {
        "hat" => "crown-simple", "face" => "user", "glasses" => "sunglasses", "shoes" => "sneaker", "back" => "backpack", "hands" => "hand",
        "bottom" or "legs" => "person-simple-walk", "outer" => "cloud-rain", "neck" => "medal", "jewel" => "star", "wrist" => "clock",
        "guard" => "shield", "prop" => "shopping-bag", _ => "t-shirt",
    };

    private static string VehicleIcon(string kind) => kind switch
    {
        "bike" => "bicycle", "scooter" => "moped", "motor" => "motorcycle", "boat" => "boat", "heli" => "airplane", "truck" => "truck",
        "tractor" => "tractor", "bus" => "bus", _ => "car",
    };

    private Control GarageView(Action redraw)
    {
        var (catalog, garage) = (_session.Economy.Catalog, _session.Economy.Garage);
        var mine = catalog.Vehicles.Values.Where(d => garage.Find(Me, d.Id) is not null).ToList();
        if (mine.Count == 0)
        {
            var empty = (VBoxContainer)Empty("garage", Word("menu.transport.none"));
            var go = Menu.Kit.Main("garage", Word("ui.i.garage.open"), () => { _hud!.SetMenu(false); OpenCounter(null); });
            go.SizeFlagsHorizontal = Control.SizeFlags.ShrinkCenter;
            empty.AddChild(go);
            return empty;
        }
        var chosen = mine.FirstOrDefault(d => d.Id == _garageChosen) ?? mine[0];
        string State(string id) => garage.Find(Me, id) is { } v ? Word(v.Lost ? "menu.transport.lost" : v.Parked is null ? "menu.transport.home" : "menu.transport.outside") : "";
        var grid = Menu.Kit.Grid(3, mine.Select(def =>
        {
            var button = UiKit.Tile(VehicleIcon(def.Kind), Word(def.Name), () => { _garageChosen = def.Id; redraw(); },
                def == chosen ? TileState.Current : TileState.Normal, State(def.Id), textSize: UiTheme.TextSize);
            button.CustomMinimumSize = new Vector2(0, 240);
            return (Control)button;
        }));
        var owned = garage.Find(Me, chosen.Id)!;
        var parts = new List<Control>();
        if (_session.VehicleCatalog.All.FirstOrDefault(s => s.Id == chosen.Id) is { } spec) parts.Add(new VehiclePreviewView(spec, TuningParts.None));
        else parts.Add(UiKit.Picture(VehicleIcon(chosen.Kind), 144, UiTheme.Ink));
        parts.Add(Menu.Kit.Words(Word(chosen.Name), UiTheme.ButtonSize, true));
        var health = UiTheme.Row(15);
        health.AddChild(UiKit.Picture("shield", 39, UiTheme.Ink));
        health.AddChild(new Blocks((int)Math.Ceiling(owned.Health / 20.0), 5));
        parts.Add(health);
        var fee = _session.Simulation.Find(Me) is { } me ? garage.DeliveryFee(me, chosen.Id) : 0;
        parts.Add(Menu.Kit.Main("car", Said("ui.i.garage.bring", fee), () => Choose(new DeliverVehicleCommand(Me, chosen.Id)),
            !owned.Lost && _session.Economy.Wallet.Balance(Me) >= fee));
        if (owned.Parked is { } at) parts.Add(UiKit.Knob("map-pin", Word("menu.mark"), () => Mark(at.X, at.Y)));
        parts.Add(UiKit.Knob("wrench", Word("ui.i.garage.tune"), () => { _hud!.SetMenu(false); OpenCounter(null); }));
        return UiKit.Columns(grid, Menu.Kit.Detail([.. parts]), Menu.Kit.DetailWidth);
    }

    private Control CheatView()
    {
        var cheats = _session.Cheating;
        var tiles = new List<Control>();
        void Card(string icon, string name, string explain, ICommand command, bool on = false)
        {
            var button = UiKit.Tile(icon, name, () => Choose(command), on ? TileState.Current : TileState.Normal, on ? Word("ui.on") : "", textSize: UiTheme.TextSize);
            button.CustomMinimumSize = new Vector2(0, 270);
            button.TooltipText = explain;
            tiles.Add(button);
        }
        foreach (var (cheat, icon) in new[] { (Cheats.NoPolice, "police-car"), (Cheats.Unbreakable, "shield") })
            Card(icon, Word($"cheats.{cheat}.name"), Word($"cheats.{cheat}.desc"), new CheatCommand(Me, cheat), cheats.IsOn(Me, cheat));
        Card("map-pin", Word("cheats.teleport.name"), Word("cheats.teleport.desc"), new CheatCommand(Me, Cheats.Teleport));
        Card("sun", Word("cheats.time.evening"), Word("cheats.time.desc"), new ProposeTimeSkipCommand(Me, SkipKind.Wait, Evening));
        Card("moon", Word("cheats.time.night"), Word("cheats.time.desc"), new ProposeTimeSkipCommand(Me, SkipKind.Wait, Night));
        // the own vehicles, and the Mug for who has none
        foreach (var def in _session.Economy.Catalog.Vehicles.Values)
            if (_session.Economy.Garage.Find(Me, def.Id) is not null || def.Id == "mug")
                Card(VehicleIcon(def.Kind), Word(def.Name), Word("cheats.vehicle.desc"), new CheatCommand(Me, Cheats.Vehicle, def.Id));
        return Menu.Kit.Grid(5, tiles);
    }
}

internal static class BagHead
{
    /// <summary>The kinds along the top of "Bij je".</summary>
    public static void HeadOfBag(this VBoxContainer page, string chosen, Func<string, string> word, Action<string> pick) =>
        page.AddChild(Menu.Kit.Head([.. new[] { ("all", "squares-four", "ui.i.bag.all"), ("weapon", "crosshair", "menu.bag.weapons"), ("food", "fork-knife", "ui.i.bag.food") }
            .Select(k => (k.Item2, word(k.Item3), k.Item1 == chosen, false, (Action)(() => pick(k.Item1))))]));
}
