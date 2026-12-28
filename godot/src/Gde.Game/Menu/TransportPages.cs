using Gde.Atlas;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;
using Gde.Game.Craft;

namespace Gde.Game.Menu;

/// <summary>Spelen, Vervoer: the own vehicles (bring one here, or find it) and the places to get on something else.</summary>
public sealed class TransportPages(EconomyCatalog catalog, GarageSystem garage, IWallet wallet, CraftData craft, Func<PlayerId, Player?> player,
    Func<TextKey, string> texts, Action marked) : Pages(texts)
{
    public override string Icon => "car";
    public override string Title => T("ui.part.vervoer");

    public override IReadOnlyList<string> Tabs => [];

    // by name or with the worst off first (menumodels.js)
    private bool _byState;

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        sheet.Heading(T("menu.transport.mine"));
        sheet.Line(T(_byState ? "menu.transport.sorted.state" : "menu.transport.sorted.name"),
            new Choice(T("menu.transport.sort"), Local: () => _byState = !_byState));
        var any = false;
        foreach (var def in catalog.Vehicles.Values.OrderBy(d => _byState ? garage.Find(Me, d.Id)?.Health ?? 0 : 0).ThenBy(d => T(d.Name), StringComparer.CurrentCultureIgnoreCase))
        {
            if (garage.Find(Me, def.Id) is not { } owned) continue;
            any = true;
            var fee = player(Me) is { } me ? garage.DeliveryFee(me, def.Id) : 0;
            var choices = new List<Choice> { new(F("menu.transport.deliver", fee), new DeliverVehicleCommand(Me, def.Id), !owned.Lost && wallet.Balance(Me) >= fee) };
            if (owned.Parked is { } at) choices.Add(new Choice(T("menu.mark"), new SetWaypoint(Me, at.X, at.Y), Local: marked));
            sheet.Meter(owned.Health / 100.0, F("menu.transport.vehicle", T(def.Name), T(owned.Lost ? "menu.transport.lost" : owned.Parked is null ? "menu.transport.home" : "menu.transport.outside")),
                [.. choices]);
        }
        if (!any) sheet.Line(T("menu.transport.none"));

        sheet.Heading(T("menu.transport.else"));
        sheet.Line(T("menu.transport.public"));
        sheet.Line(T("menu.transport.school"), new Choice(T("menu.mark"), new SetWaypoint(Me, craft.Desk.X, craft.Desk.Y), Local: marked));
        sheet.Line(T("menu.transport.airfield"), new Choice(T("menu.mark"), new SetWaypoint(Me, craft.Eelde.X, craft.Eelde.Y), Local: marked));
        return sheet;
    }
}
