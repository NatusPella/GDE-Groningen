using Gde.Atlas;
using Gde.Core;
using Gde.Kade;
using Gde.Vehicles;

namespace Gde.Game.Kade;

/// <summary>The keys and lines of the Kadedienst for the local player: G in a tour boat at a marina, Backspace stops.</summary>
public sealed class KadeController(KadeSystem kade, SailingJobSystem sailing, PlayerId me, Action<ICommand> send, Action<TextKey, long?> say,
    Action<string> tell, Func<TextKey, string> words)
{
    public const string StartAction = "craft_gear", StopAction = "minigame_quit";
    private static readonly string[] Picks = ["minigame_pick_1", "minigame_pick_2", "minigame_pick_3"];
    private bool _told;
    private SailingPlace? _offered;
    // from the events: a guest does not have the job itself, only the word of it
    private bool _busy;

    /// <summary>Call once per frame.</summary>
    public void Update()
    {
        var can = kade.CanStart(me);
        if (can && !_told) say(new TextKey("kade.prompt"), null);
        _told = can;
        var place = _busy ? null : sailing.PlaceFor(me);
        if (place != _offered && place is not null)
        {
            if (place.Port) tell(string.Format(words(new TextKey("sailing.pilot.offer")), words(place.Name)));
            else
            {
                var offers = sailing.ContractsAt(place, _day);
                tell(words(new TextKey("sailing.freight.head")) + "\n" + string.Join("\n", offers.Select((c, i) =>
                    string.Format(words(new TextKey("sailing.freight.offer")), i + 1, c.Amount, words(c.GoodName), words(c.To.Name), c.Wage))));
            }
        }
        _offered = place;
    }

    private int _day;
    /// <summary>The calendar day, for the contract that waits today.</summary>
    public int Day { set => _day = value; }

    /// <summary>True when the press was meant for the duty.</summary>
    public bool Press(Func<string, bool> pressed)
    {
        if (kade.Busy(me) && pressed(StopAction))
        {
            send(new StopKadeDuty(me));
            return true;
        }
        if (_busy && pressed(StopAction))
        {
            send(new StopSailingJob(me));
            return true;
        }
        if (!_busy && sailing.PlaceFor(me) is { Port: false })
            for (var i = 0; i < Picks.Length; i++)
                if (pressed(Picks[i]))
                {
                    send(new StartSailingJob(me, i));
                    return true;
                }
        if (pressed(StartAction))
        {
            if (sailing.PlaceFor(me) is not null)
            {
                send(new StartSailingJob(me));
                return true;
            }
            // without a boat of one's own the key lends a hand to the skipper near by
            if (!kade.CanStart(me)) send(new HelpSailingJob(me));
        }
        if (!pressed(StartAction) || !kade.CanStart(me)) return false;
        send(new StartKadeDuty(me));
        return true;
    }

    public void Handle(IEvent happened)
    {
        switch (happened)
        {
            case SailingSaid s when s.Player == me: say(s.Text, null); break;
            case SailingLeg leg when leg.Player == me:
                _busy = true;
                send(new SetWaypoint(me, leg.X, leg.Y));
                break;
            case SailingEnded e when e.Player == me:
                _busy = false;
                if (e.Done) say(new TextKey("sailing.done"), e.Earned);
                break;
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
