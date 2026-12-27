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
        var trade = new TradePages(session.Economy, session.Simulation, Translate) { Me = me };
        var sale = new ForSalePages(session, () => (Focus.X, Focus.Y), Translate) { Me = me };
        var freight = new Trucking.TruckPages(session, () => (Focus.X, Focus.Y), Translate) { Me = me };
        hud.AddMenu("eco.menu.home", () => Open(home));
        hud.AddMenu("eco.menu.gohome", () => Send(new Gde.Atlas.GoHomeCommand(me)));
        hud.AddMenu("eco.menu.sale", () => Open(sale));
        hud.AddMenu("eco.menu.freight", () => Open(freight));
        hud.AddMenu("eco.menu.trade", () => Open(trade));
        SetupFeedback(hud);
        AddChild(new FarmFieldView(session, me, () => (_originX, _originY), () => (FocusX, FocusY)) { Words = Translate });
        AddChild(new CareerFilms(session, me, Send, _hud!, Translate, () => (_originX, _originY), () => (Focus.X, Focus.Y, _heading),
            () => _ready && !_driving && !(_hud?.MenuOpen ?? false) && !(_director?.Playing ?? false) && !(_sheet?.Visible ?? false),
            _camera));
    }
}
