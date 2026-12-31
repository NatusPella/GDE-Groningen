using Gde.Core;
using Gde.Economy;
using Gde.Game.Feedback;
using Gde.Game.Ui;

namespace Gde.Game;

/// <summary>Messages for events that had none, and the screens of the cash book and the production chains.</summary>
public partial class Main
{
    private void SetupFeedback(Hud hud)
    {
        var me = Me;
        var session = _session;
        var lines = new FeedbackLines(Translate)
        {
            Me = me,
            MyVehicle = id => Guest ? _lan!.Guest!.TryGetMyVehicle(out var mine) && mine.Id == id : session.Vehicles.VehicleOf(me)?.Id == id,
            Distance = at => at.DistanceTo(Focus),
            Inside = () => session.Interiors.InsideOf(me),
            // a guest knows the others from the session, not from its own world
            Name = id => _lan?.NameOf(id) ?? session.Simulation.Find(id)?.Name,
            InSession = () => _lan is { Online: true },
            Offer = id => session.Economy.Trade.Offers.FirstOrDefault(o => o.Id == id),
            Good = good => good == TradeSystem.CropGood ? new TextKey("eco.trade.crop")
                : session.Economy.Catalog.Items.TryGetValue(good[TradeSystem.FoodPrefix.Length..], out var item) ? new TextKey(item.Name) : null,
            CityEvent = id => session.Services.Catalog.Events.FirstOrDefault(e => e.Id == id)?.Name,
            Footballer = id => session.Football.Market(me).FirstOrDefault(p => p.Id == id)?.Name,
            Recipe = id => session.BusinessCatalog.Wagon.Recipes.TryGetValue(id, out var dish)
                && session.BusinessCatalog.Wagon.Items.FirstOrDefault(i => i.Id == dish) is { } item ? new TextKey(item.Name) : null,
            Piece = id => session.Wardrobe.Catalog.Parse(id)?.Item.Name,
            Outfit = id => session.Wardrobe.Catalog.Data.Sets.FirstOrDefault(s => s.Id == id)?.Name,
            Scene = id =>
            {
                foreach (var scene in session.Services.Scenes.Scenes)
                    if (scene.Scene == id) return (scene.Where, scene.Kind.Name);
                return null;
            },
        };
        if (_notices is not null) _notices.Extra = lines.For;

        var ledger = new LedgerPages(session.Ledger, session.Economy.Wallet, () => session.PlayedDay, () => session.SavingsGoalOf(me), Translate) { Me = me };
        var supply = new SupplyPages(session.Supply, session.Business, Translate) { Me = me };
        hud.AddMenu("ledger.title", () => Open(ledger));
        hud.AddMenu("supply.title", () => Open(supply));
    }
}
