using Gde.Core;
using Gde.Game.Business;
using Gde.Game.Livelihood;
using Gde.Game.Menu;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game;

/// <summary>The pages of the menu that draw inside it, and what the player owns there.</summary>
public partial class Main
{
    private void MenuPages(UiSystems ui)
    {
        var economy = _session.Economy;
        DesignScreens();
        Sheets(ui, "bij_je", new BagPages(economy.Catalog, economy.Shop, economy.Garage, economy.Wallet, _session.Wardrobe, Translate));
        Sheets(ui, "cheats", new CheatPages(_session.Cheating, economy.Catalog, economy.Garage, Translate)
        {
            Players = () => _session.Simulation.Players.Count(p => p.Connected),
        });
        ui.Pages["verhaal"] = StoryPage;
        DifficultyPage(ui);
        PicturePages(ui);
        SpelenPages(ui);
    }

    /// <summary>The map and the screens of the other systems show at once, without a button to open them.</summary>
    private void PicturePages(UiSystems ui)
    {
        ui.Pages["kaart"] = () =>
        {
            var map = _nav!.EmbeddedMap();
            map.AddToGroup(PauseMenu.Primary);
            return map;
        };
        var album = new Progress.CollectionPages(_session, Translate, () => _hud!.Say("menu.marked"), () => { });
        var sale = new ForSalePages(_session, () => (Focus.X, Focus.Y), Translate);
        Inside(ui, "album", () => album);
        Inside(ui, "club", () => _careerPages);
        Inside(ui, "tekoop", () => sale);
        var perks = new PerkPages(_session.Perks, Translate);
        Inside(ui, "voordelen", () => perks);
        Inside(ui, "boerderij", () => _farmPages);
        Inside(ui, "overzicht", () => Premises(null), 0, 3);
        Inside(ui, "horeca", () => Premises(null), 2, 1);
        Inside(ui, "winkels", () => Premises(true), 0);
        Inside(ui, "woningen", () => Premises(false), 0);
        ui.Pages["kleding"] = () => new DesignView(_closetPages, ClosetView);
        ui.Pages["garage"] = () => new DesignView(_garagePages, GarageView);
    }

    private Pages Premises(bool? shops)
    {
        _businessPages.Shops = shops;
        return _businessPages;
    }

    private void Inside(UiSystems ui, string part, Func<Pages> of, params int[] tabs) => ui.Pages[part] = () =>
    {
        var pages = of();
        pages.Me = Me;
        WhereYouStand();
        var page = new SheetPage(pages, tabs.Length > 0 ? tabs : null);
        page.Command += Choose;
        return page;
    };

    private BagPages _garagePages = null!;
    private readonly PausedChoices _choices = new();

    /// <summary>A command chosen in a menu: it takes effect at once, also while the menu holds the game still.</summary>
    private void Choose(ICommand command)
    {
        Send(command);
        _choices.Made();
    }

    private void StepBehindMenu()
    {
        var before = _session.Simulation.TickCount;
        if (_lan is null) _session.Step();
        else _lan.Tick();
        if (_session.Simulation.TickCount != before) AfterTick();
    }

    // the screens of the design, for the sheets whose pages stay engine free; also for those that open over the game
    private void DesignScreens()
    {
        var economy = _session.Economy;
        _garagePages = new BagPages(economy.Catalog, economy.Shop, economy.Garage, economy.Wallet, _session.Wardrobe, Translate);
        Designs.Add<BagPages>((pages, _, redraw) => { _garagePages.Me = pages.Me; return BagView(redraw); });
        Designs.Add<CheatPages>((_, _, _) => CheatView());
        Designs.Add<Progress.CareerPages>((_, _, redraw) => FootballView(redraw));
        Designs.Add<FarmPages>((_, _, redraw) => FarmView(redraw));
        Designs.Add<BusinessPages>((_, only, redraw) => BusinessView(only, redraw));
        Designs.Add<ForSalePages>((_, _, redraw) => SaleView(redraw));
        Designs.Add<PerkPages>((_, _, _) => PerkView());
        Designs.Add<Progress.CollectionPages>((_, _, redraw) => AlbumView(redraw));
        Designs.Add<Progress.AchievementPages>((_, _, redraw) => Achievements(redraw));
        Designs.Add<Story.JournalPages>((_, _, redraw) => JournalView(redraw));
        Designs.Add<Story.FailPages>((pages, _, _) => FailView(pages));
        Designs.Add<Feedback.LedgerPages>((_, _, redraw) => LedgerView(redraw));
        Designs.Add<Feedback.SupplyPages>((_, _, redraw) => SupplyView(redraw));
        Designs.Add<Progress.TodoPages>((_, _, _) => TodoView());
    }

    private void Sheets(UiSystems ui, string part, Pages pages) => ui.Pages[part] = () =>
    {
        pages.Me = Me;
        pages.Opened();
        return Designs.For(pages)!;
    };

    /// <summary>Which of the parts that need something are there (menutabs.js "own").</summary>
    private IEnumerable<string> Owned()
    {
        var (economy, business) = (_session.Economy, _session.Business);
        var catalog = _session.PlaceCatalog;
        foreach (var parcel in catalog.Parcels)
            if (economy.Property.OwnsParcel(Me, parcel.Id))
            {
                yield return "boerderij";
                break;
            }
        if (business.Chain.Owned(Me).Count > 0) yield return "snack";
        var premises = business.Premises.Owned(Me);
        if (premises.Any(p => p.Class == Gde.Business.PremisesClass.Shop)) yield return "winkels";
        if (premises.Any(p => p.Class != Gde.Business.PremisesClass.Shop) || catalog.HouseAreas().Any(a => economy.Property.OwnsHouse(Me, a.Area))) yield return "woningen";
        if (_session.Football.Career(Me)?.Owned is not null) yield return "club";
        if (_session.Cheating.Open(Me)) yield return "cheats";
    }
}
