using System.Globalization;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Business;
using Gde.Game.Livelihood;
using Gde.Trucking;
using Godot;

namespace Gde.Game.Trucking;

/// <summary>The truck career: the freight exchange, the ride card with the tachograph, the convoy, the own firm and the duty card.</summary>
public sealed class TruckPages(GameSession session, Func<(double X, double Y)> at, Func<TextKey, string> texts) : Pages(texts), IPictured
{
    private static readonly CultureInfo Dutch = CultureInfo.GetCultureInfo("nl-NL");

    private readonly FreightSystem _freight = session.Freight;
    // the driver and the truck picked for a hired run
    private string? _driver;
    private int _truck;

    public override string Icon => "truck";
    public override string Title => T("eco.freight.title");
    public override IReadOnlyList<string> Tabs => [T("eco.freight.tab.market"), T("eco.freight.tab.ride"), T("trucking.tab.fleet"), T("trucking.tab.card")];

    public override void Opened() => (_driver, _truck) = (null, 0);

    public override Sheet Build(int tab) => tab switch { 0 => Board(), 1 => Ride(), 2 => FleetTab(), _ => Card() };

    private string Offer(FreightOffer o)
    {
        var line = F("trucking.offer", T(o.To.Name), T(o.CargoName), o.Tons.ToString("0.#", Dutch), o.Km.ToString("0.0", Dutch),
            (int)Math.Ceiling(o.Deadline / 60.0), o.Pay);
        if (o.Type != "normal") line += " " + F("trucking.offer.kind", T(o.TypeName));
        return o.Urgency == 0 ? line : T("trucking.urgency." + o.Urgency) + ": " + line;
    }

    private Sheet Board()
    {
        var sheet = new Sheet();
        sheet.Line(F("eco.freight.rank", _freight.Rank(Me), _freight.Delivered(Me)));
        var busy = _freight.Run(Me) is not null;
        if (busy) sheet.Line(T("eco.freight.busy"));
        var board = _freight.Board(Me);
        var fleet = _freight.Career(Me).Fleet;
        var truck = fleet.Truck(_truck);
        var hired = _driver is not null && truck is not null;
        for (var i = 0; i < board.Count; i++)
        {
            var choices = new List<Choice> { new(T("eco.freight.take"), new AcceptFreightCommand(Me, i), !busy) };
            if (hired) choices.Add(new Choice(T("trucking.fleet.send"), new DispatchDriverCommand(Me, _driver!, _truck, i)));
            sheet.Line(Offer(board[i]), [.. choices]);
        }
        sheet.Line(T("eco.freight.how"), new Choice(T("eco.freight.refresh"), new RefreshFreightCommand(Me), !busy));
        return sheet;
    }

    private Sheet Ride()
    {
        var sheet = new Sheet();
        var tacho = _freight.Career(Me).Tacho;
        if (_freight.Run(Me) is { } run)
        {
            var offer = run.Offer;
            sheet.Heading(F("eco.freight.heading", T(offer.CargoName), T(offer.To.Name)));
            sheet.Line(run.Phase switch
            {
                FreightPhase.Loading => F("eco.freight.loading", (int)Math.Ceiling(run.Left)),
                FreightPhase.Unloading => F("eco.freight.unloading", (int)Math.Ceiling(run.Left)),
                _ => F("eco.freight.driving", Distance(run)),
            });
            var left = (int)Math.Ceiling((offer.Deadline - run.Elapsed) / 60);
            sheet.Line(left > 0 ? F("trucking.ride.time", left) : T("trucking.ride.late"));
            sheet.Line(F("trucking.ride.cargo", (int)(100 - run.Damage), run.PriceLeft), new Choice(T("eco.freight.drop"), new DropFreightCommand(Me)));
        }
        else sheet.Line(T("eco.freight.noRun"));
        sheet.Heading(T("trucking.tacho.title"));
        sheet.Meter(tacho.Fatigue, F("trucking.tacho.drive", (int)(tacho.Drive / 60), (int)(Tachograph.DriveMax / 60)));
        sheet.Line(F("trucking.tacho.day", (int)(tacho.Day / 60), (int)(Tachograph.DayMax / 60)));
        sheet.Line(T(tacho.DayOver ? "trucking.tacho.dayOver" : tacho.Forced ? "trucking.tacho.must" : "trucking.tacho.how"));
        ConvoyRows(sheet);
        return sheet;
    }

    private void ConvoyRows(Sheet sheet)
    {
        sheet.Heading(T("trucking.convoy.title"));
        var mine = _freight.ConvoyOf(Me);
        var players = session.Simulation.Players;
        if (mine is null)
        {
            sheet.Line(T("trucking.convoy.how"), new Choice(T("trucking.convoy.start"), new StartConvoyCommand(Me)));
            foreach (var convoy in _freight.Convoys)
                sheet.Line(F("trucking.convoy.of", Name(convoy.Lead), convoy.Members.Count),
                    new Choice(T("trucking.convoy.join"), new JoinConvoyCommand(Me, convoy.Lead), convoy.Members.Count < Convoy.MaxMembers));
        }
        else
        {
            sheet.Line(F("trucking.convoy.members", string.Join(", ", mine.Members.Select(m => Name(m.Player)))),
                new Choice(T("trucking.convoy.leave"), new LeaveConvoyCommand(Me)));
            if (_freight.Run(Me) is { } run) sheet.Line(F("trucking.convoy.together", (int)run.Together));
        }
        if (_freight.Run(Me) is null) return;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected && players[i].Id != Me)
                sheet.Line(F("trucking.handover.to", Name(players[i].Id)), new Choice(T("trucking.handover.do"), new HandOverFreightCommand(Me, players[i].Id)));
    }

    private string Name(PlayerId id) => session.Simulation.Find(id)?.Name is { Length: > 0 } name ? name : F("trucking.player", id.Value);

    private Sheet FleetTab()
    {
        var sheet = new Sheet();
        var fleet = _freight.Career(Me).Fleet;
        var rank = _freight.Rank(Me);
        sheet.Heading(T("trucking.fleet.trucks"));
        foreach (var model in Fleet.Models)
            sheet.Line(F("trucking.fleet.forSale", T($"economy.vehicle.{model}.name"), FreightSystem.TruckPrice(model)),
                rank < Fleet.BuyRank
                    ? new Choice(F("eco.freight.needsRank", Fleet.BuyRank), Enabled: false)
                    : new Choice(T("trucking.fleet.buy"), new BuyFleetTruckCommand(Me, model), fleet.Trucks.Count < Fleet.MaxTrucks));
        foreach (var truck in fleet.Trucks)
        {
            var name = F("trucking.fleet.truck", T($"economy.vehicle.{truck.Model}.name"), truck.Id, (int)Math.Round(truck.Wear));
            var choices = new List<Choice> { new(F("trucking.fleet.service", Fleet.ServiceCost(truck)), new ServiceFleetTruckCommand(Me, truck.Id), truck.Wear >= 1) };
            if (fleet.Drivers.Count > 0)
            {
                var id = truck.Id;
                choices.Add(new Choice(T(_truck == id ? "trucking.fleet.picked" : "trucking.fleet.pick"), Enabled: !fleet.OnTheRoad(id), Local: () => _truck = id));
            }
            sheet.Line(name, [.. choices]);
            foreach (var upgrade in Fleet.Upgrades)
            {
                var tier = truck.Tier(upgrade);
                var text = F("trucking.upgrade." + upgrade, tier);
                if (tier >= 3) sheet.Line(text);
                else if (rank < Fleet.UpgradeRank(tier + 1)) sheet.Line(text, new Choice(F("eco.freight.needsRank", Fleet.UpgradeRank(tier + 1)), Enabled: false));
                else sheet.Line(text, new Choice(F("trucking.upgrade.buy", Fleet.UpgradeCost(upgrade, tier + 1)), new UpgradeFleetTruckCommand(Me, truck.Id, upgrade)));
            }
        }
        sheet.Heading(T("trucking.fleet.drivers"));
        if (rank < Fleet.HireRank)
        {
            sheet.Line(F("trucking.fleet.hireFrom", Fleet.HireRank));
            return sheet;
        }
        foreach (var d in fleet.Drivers)
        {
            var id = d.Id;
            var run = fleet.Runs.Find(r => r.Driver == id);
            var text = F("trucking.fleet.driver", Driver(d), Percent(d.Skill), Percent(d.Cut));
            if (run is not null) sheet.Line(run.Left > 0 ? F("trucking.fleet.away", text, (int)Math.Ceiling(run.Left / 60)) : F("trucking.fleet.back", text));
            else
                sheet.Line(text, new Choice(T(_driver == id ? "trucking.fleet.picked" : "trucking.fleet.pick"), Local: () => _driver = id),
                    new Choice(T("trucking.fleet.fire"), new FireDriverCommand(Me, id)));
        }
        var candidates = _freight.Candidates(Me);
        for (var i = 0; i < candidates.Count; i++)
        {
            var c = candidates[i];
            if (fleet.Drivers.Exists(d => d.Id == c.Id)) continue;
            sheet.Line(F("trucking.fleet.candidate", Driver(c), Percent(c.Skill), Percent(c.Cut)),
                new Choice(T("trucking.fleet.hire"), new HireDriverCommand(Me, i), fleet.Drivers.Count < Fleet.MaxDrivers));
        }
        sheet.Line(T("trucking.fleet.how"), new Choice(T("trucking.fleet.collect"), new CollectDriverRunsCommand(Me), fleet.Runs.Exists(r => r.Left <= 0)));
        return sheet;
    }

    private string Driver(HiredDriver d) => d.Name + " " + T($"trucking.nick.{d.Nick}");

    private static int Percent(double share) => (int)Math.Round(share * 100);

    private Sheet Card()
    {
        var sheet = new Sheet();
        var rank = Math.Clamp(_freight.Rank(Me), 1, 6);
        var track = rank <= 2 ? "short" : rank <= 4 ? "regional" : "national";
        sheet.Heading(F("trucking.card.now", T($"economy.trade.vracht.title{rank}")));
        sheet.Line(T($"trucking.role.{rank}"));
        for (var i = 1; i <= 4; i++) sheet.Line(T($"trucking.loop.{track}.{i}"));
        if (rank < 6)
        {
            sheet.Heading(F("trucking.card.next", T($"economy.trade.vracht.title{rank + 1}")));
            sheet.Line(T($"trucking.role.{rank + 1}"));
        }
        return sheet;
    }

    private string Distance(FreightRunState run)
    {
        var (x, y) = at();
        var (tx, ty) = _freight.Target(run);
        return (Math.Sqrt((tx - x) * (tx - x) + (ty - y) * (ty - y)) / 1000).ToString("0.0", Dutch);
    }

    public Control? Picture(int tab)
    {
        if (tab > 1) return null;
        var pins = new List<(double, double, Color, string?)> { (FreightSystem.DepotX, FreightSystem.DepotY, new Color(0.2f, 0.45f, 0.8f), T("eco.freight.depot")) };
        if (_freight.Run(Me) is { } run) pins.Add((run.Offer.To.X, run.Offer.To.Y, new Color(0.85f, 0.25f, 0.2f), T(run.Offer.To.Name)));
        else
            foreach (var o in _freight.Board(Me)) pins.Add((o.To.X, o.To.Y, new Color(0.95f, 0.75f, 0.1f), T(o.To.Name)));
        return new PinMap(pins, at());
    }
}
