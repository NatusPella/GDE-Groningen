using Gde.Atlas;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Phone;
using Texts = Gde.Game.Ui.Texts;

namespace Gde.Game.Transit;

/// <summary>What the contacts answer and offer (game/js/phone.js), for the local player.</summary>
public sealed class PhoneDesk(GameSession session, Texts texts, Func<PlayerId> me)
{
    private string T(string key, params object[] args) => string.Format(texts[new TextKey(key)], args);

    public (string? Line, List<(string Label, ICommand Command)> Actions) Answer(string contact)
    {
        var id = me();
        var actions = new List<(string, ICommand)>();
        if (session.Simulation.Find(id) is not { } player) return (null, actions);
        var services = session.PhoneServices;
        switch (contact)
        {
            case "taxi":
                if (services.TaxiIn(id) is { } left) return (T("phone.taxi.waiting", (int)Math.Ceiling(left)), actions);
                var metres = services.Metres(player.Position);
                var fare = PhoneServices.Fare(metres);
                actions.Add((T("phone.taxi.button", fare), new CallTaxi(id)));
                return (T("phone.taxi.offer", (int)PhoneServices.Wait(metres), fare), actions);
            case "wacht":
                if (services.RoundAt(id) is { } at)
                {
                    actions.Add((T("phone.watch.stop"), new WatchRound(id, false)));
                    return (T("phone.watch.running", at + 1), actions);
                }
                actions.Add((T("phone.watch.start"), new WatchRound(id, true)));
                return (T("phone.watch.offer"), actions);
            case "garage":
                foreach (var (vehicle, def) in session.Economy.Catalog.Vehicles)
                {
                    if (session.Economy.Garage.Find(id, vehicle) is not { } owned) continue;
                    var name = texts[new TextKey(def.Name)];
                    actions.Add((T("phone.garage.bring", name, session.Economy.Garage.DeliveryFee(player, vehicle)), new DeliverVehicleCommand(id, vehicle)));
                    if (owned.Parked is { } spot) actions.Add((T("phone.garage.mark", name), new SetWaypoint(id, spot.X, spot.Y)));
                    if (actions.Count >= 6) break;
                }
                return (T(actions.Count > 0 ? "phone.garage.offer" : "phone.garage.none"), actions);
            case "berend":
                if (session.Story.CurrentStep(id) is not { } step) return (null, actions);
                if (step.Start is { } start) actions.Add((T("phone.berend.mark"), new SetWaypoint(id, start.X, start.Y)));
                return (step.Lead is { } lead ? T(lead) : T(step.Title), actions);
            default:
                return (null, actions);
        }
    }
}
