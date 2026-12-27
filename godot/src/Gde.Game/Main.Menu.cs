using Gde.Core;
using Gde.Game.Business;
using Gde.Game.Menu;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game;

/// <summary>The pages of the menu that draw inside it, and what the player owns there.</summary>
public partial class Main
{
    private void MenuPages(UiSystems ui)
    {
        void Marked() => _hud!.Say("menu.marked");
        var economy = _session.Economy;
        Sheets(ui, "alles", new Progress.TodoPages(_session, Translate, Marked));
        Sheets(ui, "werk", new WorkPages(economy.Catalog, economy.Career, _session.SideJobs, Translate, Marked, economy.Choices));
        Sheets(ui, "vervoer", new TransportPages(economy.Catalog, economy.Garage, economy.Wallet, _session.CraftData, _session.Simulation.Find, Translate, Marked));
        Sheets(ui, "bij_je", new BagPages(economy.Catalog, economy.Shop, economy.Garage, economy.Wallet, _session.Wardrobe, Translate));
        Sheets(ui, "cheats", new CheatPages(_session.Cheating, economy.Catalog, economy.Garage, Translate));
    }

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
