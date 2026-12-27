using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;

namespace Gde.Game.Living;

/// <summary>At the lobby door of home: the lift, the garage with its bays, and the fridge.</summary>
public sealed class HomeExtraPages(GameSession session, Func<TextKey, string> texts) : Pages(texts)
{
    /// <summary>Takes the lift up to the flat.</summary>
    public Action? Up { get; init; }

    public override string Title => T("living.home.title");
    public override IReadOnlyList<string> Tabs => [T("living.home.lift"), T("living.home.garage")];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        if (tab == 0)
        {
            var floor = session.HomeData.Start(session.Profile.HomeOf(Me)).Floor;
            sheet.Line(F("living.home.floor", floor), new Choice(T("living.home.ride"), Local: Up));
            sheet.Line(T("living.home.fridge"), new Choice(T("living.home.eat"), new EatEierbalCommand(Me)));
            return sheet;
        }
        var garage = session.HomeLife.Garage(Me);
        if (garage.Count == 0) sheet.Line(T("living.home.emptyGarage"));
        foreach (var at in garage)
        {
            var name = T(session.Economy.Catalog.Vehicles[at.Vehicle].Name);
            var where = F($"living.bay.{at.Place.ToString().ToLowerInvariant()}", at.Number);
            var choices = at.Place == BayPlace.Lift || at.Place == BayPlace.Bay
                ? new[] { new Choice(T("living.home.forward"), new BringForwardCommand(Me, at.Vehicle), at.Number != 1) } : [];
            sheet.Line(F("living.home.stands", name, where), choices);
        }
        return sheet;
    }
}
