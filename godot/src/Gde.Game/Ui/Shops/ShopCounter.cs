using Gde.Core;
using Gde.Economy;

namespace Gde.Game.Ui.Shops;

/// <summary>
/// The press rules of game/js/shoplist.js: a refused press says why, an expensive purchase or sale asks for
/// a second, deliberate press. Also turns the simulation's events into the status line of one player.
/// </summary>
public sealed class ShopCounter(PlayerId player)
{
    private const long ConfirmFrom = 1000, ConfirmSellFrom = 300, ArmMs = 4000, DoubleClickMs = 350;

    private string? _armed;
    private long _armedAt;

    public PlayerId Player => player;

    public static bool NeedsConfirm(EntryAction a, long money) =>
        a.AlwaysConfirm || a.Price >= ConfirmFrom || a.Income >= ConfirmSellFrom || (a.Price >= 300 && a.Price * 2 > money);

    public bool Armed(string entry, EntryAction action, long now) => _armed == entry + "/" + action.Id && now - _armedAt < ArmMs;

    /// <summary>The command to send, or null with the reason in message.</summary>
    public ICommand? Press(string entry, EntryAction action, long money, long now, out Line? message)
    {
        message = action.Why;
        if (!action.Enabled) return null;
        if (NeedsConfirm(action, money))
        {
            if (!Armed(entry, action, now))
            {
                (_armed, _armedAt) = (entry + "/" + action.Id, now);
                message = action.Income > 0 ? Line.Of("shops.confirm.sell", Money.Euro(action.Income))
                    : Line.Of("shops.confirm.buy", Money.Euro(action.Price));
                return null;
            }
            // a double click or double Enter is one decision, not two
            if (now - _armedAt < DoubleClickMs) return null;
        }
        _armed = null;
        return action.Command;
    }

    /// <summary>True when there was a confirmation to take back (Esc then keeps the screen open).</summary>
    public bool Cancel(long now)
    {
        var was = _armed is not null && now - _armedAt < ArmMs;
        _armed = null;
        return was;
    }

    /// <summary>Whether this event changes what this player's screen shows, and what to say about it.</summary>
    public bool Hear(IEvent happened, out Line? message, out bool good)
    {
        (message, good) = (null, true);
        switch (happened)
        {
            case Refused r when r.Player == player: (message, good) = (new Line(r.Why.Id), false); return true;
            case ItemBought b when b.Player == player: message = Line.Of("shops.done.bought"); return true;
            case VehicleRepaired v when v.Player == player: message = Line.Of("shops.done.repaired"); return true;
            case VehicleResprayed v when v.Player == player: message = Line.Of("shops.done.resprayed"); return true;
            case WorkUndone v when v.Player == player: message = Line.Of("shops.done.undone"); return true;
            case VehicleDeliveryPaid v when v.Player == player: message = Line.Of("shops.done.delivery"); return true;
            case FoodEaten f when f.Player == player: message = Line.Of("shops.done.eaten", f.Health); return true;
            case MoneyChanged m when m.Player == player:
                if (m.Reason == Gde.Economy.Texts.Sale) message = Line.Of("shops.done.sold", Money.Euro(m.Delta));
                return true;
            case ArmorBought a: return a.Player == player;
            case VehicleAcquired a: return a.Player == player;
            case VehicleRemoved v: return v.Player == player;
            case VehicleDamaged d: return d.Player == player;
            case VehicleParked p: return p.Player == player;
            case UnlockEarned u: return u.Player == player;
            default: return false;
        }
    }
}
