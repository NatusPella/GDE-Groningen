using Gde.Game.Livelihood;
using Gde.Game.Ui;

namespace Gde.Game;

/// <summary>The screens and views of trade, homes, land, freight, farming and the career films.</summary>
public partial class Main
{
    private void SetupEconomy(Hud hud)
    {
        var me = Me;
        var session = _session;
        var home = new HomeDesignPages(session.Economy, Translate) { Me = me };
        var trade = new TradePages(session.Economy, session.FreightChains, session.Simulation, Translate) { Me = me };
        var sale = new ForSalePages(session, () => (Focus.X, Focus.Y), Translate) { Me = me };
        var freight = new Trucking.TruckPages(session, () => (Focus.X, Focus.Y), Translate) { Me = me };
        hud.AddMenu("eco.menu.home", () => Open(home));
        hud.AddMenu("eco.menu.gohome", () => Send(new Gde.Atlas.GoHomeCommand(me)));
        hud.AddMenu("eco.menu.sale", () => Open(sale));
        hud.AddMenu("eco.menu.freight", () => Open(freight));
        hud.AddMenu("eco.menu.trade", () => Open(trade));
        SetupFeedback(hud);
        WatchHarvest(hud);
        AddChild(new FarmFieldView(session, me, () => (_originX, _originY), () => (FocusX, FocusY)) { Words = Translate, Remote = () => Guest ? _lan!.Guest!.Implement(me) : null });
        AddChild(new FieldWorkView(session, me, () => (_originX, _originY), () => (FocusX, FocusY)) { Ploughing = (x, y) => _explore?.Plough(x, y) });
        AddChild(new Countryside.HerdView(session, () => (_originX, _originY), () => (FocusX, FocusY)));
        AddChild(_momentFilms = new CareerFilms(session, me, Send, _hud!, Translate, () => (_originX, _originY), () => (Focus.X, Focus.Y, _heading),
            () => _ready && !_driving && !(_hud?.MenuOpen ?? false) && !(_director?.Playing ?? false) && !(_sheet?.Visible ?? false),
            _camera, () => _audio));
    }

    private int _namedDay = -1;
    private string? _dayName;

    // asked every frame: the list of special days is only walked when the day changes
    private string? DayName()
    {
        if (_namedDay == _session.Clock.Day) return _dayName;
        _namedDay = _session.Clock.Day;
        return _dayName = Gde.Environment.Calendar.SpecialsOn(_namedDay).FirstOrDefault() is { } special ? Translate(special.Name) : null;
    }

    // a ripe field says so once; a few seconds late does not matter, crops never rot
    private void WatchHarvest(Hud hud)
    {
        var watch = new Gde.Game.Feedback.HarvestWatch(_session.Economy.Farm, _session.Economy.Property, _session.Economy.Catalog.Farm.StartField.Id, Me);
        var timer = new Godot.Timer { WaitTime = 3, Autostart = true };
        timer.Timeout += () =>
        {
            if (!_ready) return;
            var ripe = watch.Look(_session.Simulation.TickCount);
            if (ripe.Count == 1)
                hud.SayText(string.Format(Translate(new("economy.farm.ripe.one")), Translate(new(_session.Economy.Catalog.Farm.Crops.First(c => c.Id == ripe[0]).Name))));
            else if (ripe.Count > 1) hud.SayText(string.Format(Translate(new("economy.farm.ripe.many")), ripe.Count));
        };
        AddChild(timer);
    }
}
