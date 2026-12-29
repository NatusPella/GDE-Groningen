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

    // who is called first says what is going on (game/js/bellenreactie.js): police before the hour, the hour before the name
    private string? Reaction(PlayerId player, string contact)
    {
        var who = contact is "tammo" or "tessa" ? "buddy" : contact;
        if (who is not ("mam" or "buddy" or "berend" or "garage" or "jelle")) return null;
        var score = session.Business.Reputation.Score(player);
        var mood = session.Economy.Wallet.Stars(player) > 0 ? "heat" : session.Clock.Hour < 5 ? "night" : score < 20 ? "notorious" : score >= 80 ? "loved" : null;
        return mood is null ? null : T($"phone.react.{mood}.{who}");
    }

    public (string? Line, List<(string Label, ICommand Command)> Actions) Answer(string contact)
    {
        var (line, actions) = Offer(contact);
        return Reaction(me(), contact) is { } first ? (line is null ? first : $"{first}\n{line}", actions) : (line, actions);
    }

    private (string? Line, List<(string Label, ICommand Command)> Actions) Offer(string contact)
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
                // the nearest side job that is still open (wijkklussen.js)
                var side = session.StoryContent.Steps.Where(s => s.Side && s.Start is not null && !session.Story.IsDone(id, s.Id))
                    .MinBy(s => Math.Pow(s.Start!.X - player.Position.X, 2) + Math.Pow(s.Start.Y - player.Position.Y, 2));
                if (side?.Start is { } near) actions.Add((T("phone.berend.side", texts[new TextKey(side.Title)]), new SetWaypoint(id, near.X, near.Y)));
                if (session.Story.CurrentStep(id) is not { } step) return (null, actions);
                if (step.Start is { } start) actions.Add((T("phone.berend.mark"), new SetWaypoint(id, start.X, start.Y)));
                return (step.Lead is { } lead ? T(lead) : T(step.Title), actions);
            case "jelle":
                // after the story he wants a rematch
                return session.Story.IsDone(id, "F5") ? (T($"phone.call.jelle.after.{1 + (int)(session.Simulation.TickCount % 3)}"), actions) : (null, actions);
            case "app.bank":
                var lines = session.Phone.Messages(id).Reverse().Where(m => m.App == PhoneApp.Bank).Take(12)
                    .Select(m => Phone.PhoneScreen.Body(texts, m));
                return (string.Join("\n", lines.Prepend(T("phone.bank.balance", Gde.Ui.UiFormat.Money(session.Economy.Wallet.Balance(id))))), actions);
            case "app.klus":
                if (session.Story.CurrentStep(id) is not { } next) return (T("phone.klus.empty"), actions);
                if (next.Start is { } there) actions.Add((T("phone.berend.mark"), new SetWaypoint(id, there.X, there.Y)));
                return (next.Lead is { } why ? $"{T(next.Title)}\n{T(why)}" : T(next.Title), actions);
            case "app.samen":
                foreach (var other in session.Simulation.Players)
                    if (other.Connected && other.Id != id)
                        actions.Add((T("phone.samen.mark", other.Name), new SetWaypoint(id, other.Position.X, other.Position.Y)));
                return (T(actions.Count > 0 ? "phone.samen.offer" : "phone.samen.alone"), actions);
            default:
                return (null, actions);
        }
    }
}
