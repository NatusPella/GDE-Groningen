using Gde.Atlas;
using Gde.Core;
using Gde.Kade;
using Gde.Vehicles;

namespace Gde.Game.Kade;

/// <summary>The keys and lines of the Kadedienst for the local player: G in a tour boat at a marina, Backspace stops.</summary>
public sealed class KadeController(KadeSystem kade, PlayerId me, Action<ICommand> send, Action<TextKey, long?> say)
{
    public const string StartAction = "craft_gear", StopAction = "minigame_quit";
    private bool _told;

    /// <summary>Call once per frame.</summary>
    public void Update()
    {
        var can = kade.CanStart(me);
        if (can && !_told) say(new TextKey("kade.prompt"), null);
        _told = can;
    }

    /// <summary>True when the press was meant for the duty.</summary>
    public bool Press(Func<string, bool> pressed)
    {
        if (kade.Busy(me) && pressed(StopAction))
        {
            send(new StopKadeDuty(me));
            return true;
        }
        if (!pressed(StartAction) || !kade.CanStart(me)) return false;
        send(new StartKadeDuty(me));
        return true;
    }

    public void Handle(IEvent happened)
    {
        switch (happened)
        {
            case KadeSaid s when s.Player == me: say(s.Text, null); break;
            // the route on the map and the compass leads to the next quay
            case KadeLeg leg when leg.Player == me: send(new SetWaypoint(me, leg.X, leg.Y)); break;
            case KadeEnded e when e.Player == me:
                if (e.Earned > 0) say(new TextKey("kade.earned"), e.Earned);
                else say(new TextKey(!e.Sailed ? "kade.stopped" : e.Medal > 0 ? $"kade.medal.{e.Medal}" : "kade.noMedal"), null);
                break;
        }
    }
}
