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
        Sheets(ui, "bij_je", new BagPages(economy.Catalog, economy.Shop, economy.Garage, economy.Wallet, _session.Wardrobe, Translate));
        Sheets(ui, "cheats", new CheatPages(_session.Cheating, economy.Catalog, economy.Garage, Translate)
        {
            Players = () => _session.Simulation.Players.Count(p => p.Connected),
        });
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
        // the achievements are a screen of their own, under the menu
        var album = new Progress.CollectionPages(_session, Translate, () => _hud!.Say("menu.marked"), () =>
        {
            _hud!.SetMenu(false);
            Open(_achievementPages);
        });
        var sale = new ForSalePages(_session, () => (Focus.X, Focus.Y), Translate);
        Inside(ui, "album", () => album);
        Inside(ui, "club", () => _careerPages);
        Inside(ui, "tekoop", () => sale);
        Inside(ui, "boerderij", () => _farmPages);
        Inside(ui, "overzicht", () => _businessPages, 0, 4);
        Inside(ui, "horeca", () => _businessPages, 3, 2);
        Inside(ui, "winkels", () => _businessPages, 1);
        Inside(ui, "woningen", () => _businessPages, 1);
        ui.Pages["kleding"] = () =>
        {
            var pages = (Wardrobe.ClosetPages)_closetPages;
            pages.Me = Me;
            var row = UiTheme.Row(16);
            row.AddChild(Wardrobe.FigurePreview.Inline(pages));
            var sheet = new SheetPage(pages) { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
            sheet.Command += Send;
            row.AddChild(sheet);
            return row;
        };
        // the garage is a shop counter of its own: one large tile opens it
        Launch(ui, "garage", "garage", "ui.spelen.open", () => OpenCounter(null));
    }

    private void Inside(UiSystems ui, string part, Func<Pages> of, params int[] tabs) => ui.Pages[part] = () =>
    {
        var pages = of();
        pages.Me = Me;
        WhereYouStand();
        var page = new SheetPage(pages, tabs.Length > 0 ? tabs : null);
        page.Command += Send;
        return page;
    };

    private void Launch(UiSystems ui, string part, string icon, string label, Action open) => ui.Pages[part] = () =>
    {
        var page = UiTheme.Column();
        var tile = UiTheme.Sign(icon, Translate(new TextKey(label)), () => { _hud!.SetMenu(false); open(); }, iconSize: 96, textSize: UiTheme.HeadingSize);
        tile.CustomMinimumSize = new Vector2(360, 240);
        tile.SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
        tile.AddThemeStyleboxOverride("normal", UiTheme.Sheet(UiTheme.Yellow, 4));
        tile.AddToGroup(PauseMenu.Primary);
        page.AddChild(tile);
        return page;
    };

    private void Sheets(UiSystems ui, string part, Pages pages) => ui.Pages[part] = () =>
    {
        pages.Me = Me;
        pages.Opened();
        var list = new SheetList(pages);
        list.Command += Send;
        return list;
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
