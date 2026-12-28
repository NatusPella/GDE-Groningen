using Gde.Core;
using Gde.Game.Business;
using Gde.Transit;

namespace Gde.Game.Folk;

/// <summary>The screen of a ticket machine on a platform.</summary>
public sealed class TicketPages(GameSession session, Func<TextKey, string> texts) : Pages(texts)
{
    /// <summary>The station whose machine it is.</summary>
    public int Station { get; set; }

    public override string Icon => "train";
    public override string Title => F("folk.ticket.title", session.Trains!.Plan.Stations[Station].Name);
    public override IReadOnlyList<string> Tabs => [T("folk.ticket.quick"), T("folk.ticket.ride")];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        sheet.Line(T("folk.ticket.tagline"));
        sheet.Line(F("menu.bag.money", session.Economy.Wallet.Balance(Me)));
        var trains = session.Trains!;
        var money = session.Economy.Wallet.Balance(Me);
        // the train that stands at this platform now and calls at the destination later
        var at = session.Simulation.Find(Me)?.Position ?? default;
        var standing = tab == 1 ? trains.BoardableNear(at) : null;
        foreach (var offer in session.Tickets!.Offers(Station))
        {
            var name = F("folk.ticket.row", trains.Plan.Stations[offer.Station].Name, offer.Minutes);
            if (tab == 0)
                sheet.Line(name, new Choice(F("folk.ticket.buy", offer.Fare), new BuyTripCommand(Me, Station, offer.Station), money >= offer.Fare));
            else if (standing is { } train && Calls(train, offer.Station))
                sheet.Line(name, new Choice(F("folk.ticket.board", offer.Fare), new BoardTrainCommand(Me, train, offer.Station), money >= offer.Fare));
        }
        if (tab == 1)
        {
            if (standing is null) sheet.Line(T("folk.ticket.none"));
            sheet.Line(T("folk.ticket.drive"));
        }
        return sheet;
    }

    private bool Calls(TrainId train, int station)
    {
        foreach (var view in session.Trains!.Trains)
            if (view.Id == train)
                for (var k = view.Id.Call + 1; k < view.Leg.Calls.Length; k++)
                    if (view.Leg.Calls[k].Station == station) return true;
        return false;
    }
}
