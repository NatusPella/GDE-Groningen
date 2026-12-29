using Gde.Core;
using Gde.Vehicles;

namespace Gde.Racing;

/// <summary>A line of the car meet for one player's screen.</summary>
public sealed record CarMeetSaid(PlayerId Player, TextKey Text) : IEvent;

/// <summary>
/// The talk of a car meet (game/js/tuningmeet.js tickMeet): one notice on the way there, a visitor now and then and an
/// owner who speaks up when you stand by his car. Per player, without reward or progress; nothing is saved.
/// </summary>
public sealed class CarMeetSystem(VehicleSystem vehicles, Func<int> day, Func<double> hour) : ISystem
{
    private const int Every = 60, Visitors = 8, OwnerPlain = 4;
    private const double Around = 70, VisitorReach = 25, TalkReach = 3.2, TalkPause = 25, NoticePause = 600, VisitorPause = 45, AfterNotice = 8;

    private sealed class State
    {
        public double Told = -1e9, Said = -1e9;
        public readonly Dictionary<long, (double At, int Turn)> Owners = [];
    }

    private readonly Dictionary<int, State> _players = [];

    public string Key => "racing.meet";

    /// <summary>A parked car of the street just appeared.</summary>
    public void Dress(Vehicle v)
    {
        if (v.Spec.Family != VehicleFamily.Car || CarMeet.Parked(v.X, v.Y, day()) is not { } look) return;
        v.Tuning = look.Parts;
        v.Paint = look.Paint;
    }

    public void Tick(SimContext context)
    {
        if (context.Tick % Every != 0) return;
        var (today, now) = (day(), hour());
        var weekly = CarMeet.Weekly(today, now);
        var site = CarMeet.SiteNow(today, now) is not null;
        if (!weekly && !site) return;
        var evening = now < 1 ? today - 1 : today;
        var time = context.Tick * context.Delta;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected || vehicles.VehicleOf(player.Id) is not null) continue;
            Vehicle? closest = null;
            var nearest = double.MaxValue;
            var count = 0;
            var list = vehicles.Vehicles;
            for (var k = 0; k < list.Count; k++)
            {
                var v = list[k];
                if (!v.Street || v.Driver is not null || v.Tuning == TuningParts.None) continue;
                var d = new WorldPos(v.X, v.Y).DistanceTo(new WorldPos(player.Position.X, player.Position.Y));
                if (d >= Around || !(weekly && CarMeet.AtLot(v.X, v.Y) || site && (CarMeet.AtSite(v.X, v.Y, evening) || CarMeet.AtSite(v.X, v.Y, today)))) continue;
                count++;
                if (d < nearest) (closest, nearest) = (v, d);
            }
            if (count < 3 || closest is null) continue;
            if (!_players.TryGetValue(player.Id.Value, out var state)) _players[player.Id.Value] = state = new State();
            Talk(player.Id, state, closest, nearest, time, context);
        }
    }

    private void Talk(PlayerId player, State state, Vehicle closest, double nearest, double time, SimContext context)
    {
        if (time - state.Told > NoticePause)
        {
            state.Told = time;
            context.Publish(new CarMeetSaid(player, new TextKey("racing.meet.notice")));
            return;
        }
        var id = closest.Id.Value;
        if (nearest < TalkReach + closest.Spec.Length / 2 && (!state.Owners.TryGetValue(id, out var last) || time - last.At >= TalkPause))
        {
            var turn = state.Owners.ContainsKey(id) ? last.Turn + 1 : 0;
            if (state.Owners.Count > 64) state.Owners.Clear();
            state.Owners[id] = (time, turn);
            // the first line is about what really is on the car
            var lines = OwnerPlain + 1;
            var line = (int)((CarMeet.Seed("eigenaarzin", id) + (uint)turn) % (uint)lines);
            context.Publish(new CarMeetSaid(player, new TextKey("racing.meet.owner." + line)));
        }
        else if (nearest < VisitorReach && time - state.Said > VisitorPause && time - state.Told > AfterNotice)
        {
            state.Said = time;
            var line = (int)(CarMeet.Seed("zin", (long)Math.Floor(time / VisitorPause)) % Visitors);
            context.Publish(new CarMeetSaid(player, new TextKey("racing.meet.visitor." + line)));
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left) _players.Remove(left.Player.Value);
    }
}
