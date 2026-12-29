using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;

namespace Gde.Transit;

/// <summary>Take over the run of a scheduled bus that stands at its stop (game/js/lijnbussen.js).</summary>
public sealed record StartLineShift(PlayerId Player, BusId Bus) : ICommand;
public sealed record StopLineShift(PlayerId Player) : ICommand;
/// <summary>Start a service at a stop where no bus waits: a bus is put there (game/js/ovmissie.js).</summary>
public sealed record StartHaltShift(PlayerId Player, int Line, int Stop, int Direction) : ICommand;

/// <summary>The run is this player's now: the scheduled bus is gone and a bus stands there to get into.</summary>
public sealed record LineShiftStarted(PlayerId Player, BusId Bus, EntityId Vehicle, int Stops, WorldPos First) : IEvent;
/// <summary>Next is where the run goes now; after the last stop it is that stop.</summary>
public sealed record LineShiftStop(PlayerId Player, int Done, int Of, bool OnTime, WorldPos Next) : IEvent;
public sealed record LineShiftEnded(PlayerId Player, BusId Bus, EntityId Vehicle, int Done, int OnTime, long Pay, bool Completed) : IEvent;

/// <summary>
/// A real line service in the traffic: the player drives one run of the timetable while every other bus of the line
/// keeps driving. Every player drives their own shift (per player); travellers ride along as car passengers.
/// </summary>
/// <param name="spawn">Puts the bus on the road and returns it.</param>
/// <param name="remove">Takes it away again; false while somebody still sits in it.</param>
/// <param name="drives">Whether this player sits at the wheel of that bus.</param>
/// <param name="pay">Pays the wage of the trade "bus".</param>
public sealed class LineShiftSystem(BusSystem buses, Func<WorldPos, double, EntityId> spawn, Func<EntityId, bool> remove,
    Func<PlayerId, EntityId, bool> drives,
    Action<PlayerId, long, SimContext> pay) : ISystem
{
    public const double StopRadius = 14, StopSpeed = 1, DoorSeconds = 2, Lateness = 60, LeftBehind = 400, IdleLimit = 240;
    public const long PerStop = 6, PunctualBonus = 4;

    private sealed class Shift
    {
        public BusId Bus;
        public EntityId Vehicle;
        public readonly List<int> Stops = [];
        public int Next, OnTime;
        public double Clock, Due, Door, Idle;
        public WorldPos Was;
    }

    private readonly Dictionary<PlayerId, Shift> _shifts = [];
    private readonly List<(PlayerId Player, bool Completed)> _ending = [];
    // buses of finished runs that somebody still sat in
    private readonly List<EntityId> _leftovers = [];

    public string Key => "transit.line_shift";

    /// <summary>The next stop of this player's run and the seconds left on the timetable (negative is late).</summary>
    public (WorldPos Stop, int Done, int Of, double Left)? Status(PlayerId player) =>
        _shifts.TryGetValue(player, out var s)
            ? (buses.Lines[s.Bus.Line].Route.At(buses.Lines[s.Bus.Line].Stops[s.Stops[s.Next]]).Position, s.Next, s.Stops.Count, s.Due - s.Clock)
            : null;

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case StopLineShift stop: End(stop.Player, false, context); break;
            case StartHaltShift halt when !_shifts.ContainsKey(halt.Player) && context.Find(halt.Player) is { } player:
                if (buses.Riding(halt.Player) is not null || halt.Line < 0 || halt.Line >= buses.Lines.Count) return;
                var route = buses.Lines[halt.Line];
                if (halt.Stop < 0 || halt.Stop >= route.Stops.Count || StopAt(route, halt.Stop).DistanceTo(player.Position) > BusSystem.BoardReach) return;
                var own = new Shift { Bus = new BusId(halt.Line, -1, halt.Direction < 0 ? -1 : 1), Was = player.Position };
                for (var k = halt.Stop + own.Bus.Direction; k >= 0 && k < route.Stops.Count; k += own.Bus.Direction) own.Stops.Add(k);
                if (own.Stops.Count == 0) return;
                var (ahead, pole) = (StopAt(route, own.Stops[0]), StopAt(route, halt.Stop));
                own.Vehicle = spawn(pole, Math.Atan2(ahead.Y - pole.Y, ahead.X - pole.X));
                own.Due = Leg(route, halt.Stop, own.Stops[0]);
                _shifts[halt.Player] = own;
                context.Publish(new LineShiftStarted(halt.Player, own.Bus, own.Vehicle, own.Stops.Count, ahead));
                break;
            case StartLineShift start when !_shifts.ContainsKey(start.Player) && context.Find(start.Player) is { } player:
                if (buses.Riding(start.Player) is not null) return;
                if (buses.Find(start.Bus) is not { AtStop: true } bus || bus.Position.DistanceTo(player.Position) > BusSystem.BoardReach)
                {
                    context.Publish(new TransitRefused(start.Player, new TextKey("transit.bus.gone")));
                    return;
                }
                var shift = new Shift { Bus = start.Bus, Was = player.Position };
                var direction = start.Bus.Direction < 0 ? -1 : 1;
                for (var k = bus.Stop + direction; k >= 0 && k < bus.Line.Stops.Count; k += direction) shift.Stops.Add(k);
                if (shift.Stops.Count == 0)
                {
                    context.Publish(new TransitRefused(start.Player, new TextKey("transit.shift.end_of_line")));
                    return;
                }
                buses.Hide(start.Bus);
                shift.Vehicle = spawn(bus.Position, bus.Heading);
                shift.Due = Leg(bus.Line, bus.Stop, shift.Stops[0]);
                _shifts[start.Player] = shift;
                context.Publish(new LineShiftStarted(start.Player, start.Bus, shift.Vehicle, shift.Stops.Count, StopAt(bus.Line, shift.Stops[0])));
                break;
        }
    }

    private static WorldPos StopAt(ServiceLine line, int stop) => line.Route.At(line.Stops[stop]).Position;

    private static double Leg(ServiceLine line, int from, int to) => Math.Abs(line.Stops[to] - line.Stops[from]) / line.Speed + line.Dwell;

    public void Tick(SimContext context)
    {
        for (var i = _leftovers.Count - 1; i >= 0; i--)
            if (remove(_leftovers[i])) _leftovers.RemoveAt(i);
        if (_shifts.Count == 0) return;
        _ending.Clear();
        foreach (var (id, shift) in _shifts)
        {
            if (context.Find(id) is not { Connected: true } player) continue;
            var line = buses.Lines[shift.Bus.Line];
            var at = line.Route.At(line.Stops[shift.Stops[shift.Next]]).Position;
            var speed = player.Position.DistanceTo(shift.Was) / context.Delta;
            shift.Was = player.Position;
            shift.Clock += context.Delta;
            shift.Idle = speed < StopSpeed ? shift.Idle + context.Delta : 0;
            // parked somewhere, or far off the line: the run is over
            if (shift.Idle > IdleLimit || line.Route.Project(player.Position.X, player.Position.Y).Off > LeftBehind)
            {
                _ending.Add((id, false));
                continue;
            }
            if (!drives(id, shift.Vehicle) || player.Position.DistanceTo(at) > StopRadius || speed > StopSpeed)
            {
                shift.Door = 0;
                continue;
            }
            if ((shift.Door += context.Delta) < DoorSeconds) continue;
            var onTime = shift.Clock <= shift.Due + Lateness;
            if (onTime) shift.OnTime++;
            shift.Door = 0;
            shift.Next++;
            context.Publish(new LineShiftStop(id, shift.Next, shift.Stops.Count, onTime,
                StopAt(line, shift.Stops[Math.Min(shift.Next, shift.Stops.Count - 1)])));
            if (shift.Next == shift.Stops.Count) _ending.Add((id, true));
            else shift.Due = shift.Clock + Leg(line, shift.Stops[shift.Next - 1], shift.Stops[shift.Next]);
        }
        foreach (var (id, completed) in _ending) End(id, completed, context);
    }

    private void End(PlayerId player, bool completed, SimContext context)
    {
        if (!_shifts.Remove(player, out var shift)) return;
        var done = shift.Next;
        var wage = done * PerStop + shift.OnTime * PunctualBonus;
        if (wage > 0) pay(player, wage, context);
        buses.Show(shift.Bus);
        if (!remove(shift.Vehicle)) _leftovers.Add(shift.Vehicle);
        context.Publish(new LineShiftEnded(player, shift.Bus, shift.Vehicle, done, shift.OnTime, wage, completed));
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left) End(left.Player, false, context);
    }

    public void Reset()
    {
        foreach (var shift in _shifts.Values) buses.Show(shift.Bus);
        _shifts.Clear();
    }

    // in the shared state: a guest knows its own run, and whoever takes over hosting carries every run on
    public JsonNode? Save()
    {
        if (_shifts.Count == 0 && _leftovers.Count == 0) return null;
        var shifts = new JsonArray();
        foreach (var (player, s) in _shifts.OrderBy(p => p.Key.Value))
            shifts.Add(new JsonObject
            {
                ["player"] = player.Value, ["line"] = buses.Lines[s.Bus.Line].Id, ["run"] = s.Bus.Run, ["direction"] = s.Bus.Direction,
                ["vehicle"] = s.Vehicle.Value, ["stops"] = new JsonArray([.. s.Stops.Select(k => (JsonNode)k)]), ["next"] = s.Next,
                ["onTime"] = s.OnTime, ["clock"] = s.Clock, ["due"] = s.Due, ["idle"] = s.Idle, ["x"] = s.Was.X, ["y"] = s.Was.Y, ["z"] = s.Was.Height,
            });
        return new JsonObject { ["shifts"] = shifts, ["leftovers"] = new JsonArray([.. _leftovers.Select(v => (JsonNode)v.Value)]) };
    }

    public void Load(JsonNode data)
    {
        Reset();
        _leftovers.Clear();
        foreach (var n in data["leftovers"].Items()) _leftovers.Add(new EntityId(n.Long()));
        foreach (var n in data["shifts"].Items())
        {
            var id = n["line"].Text();
            for (var l = 0; l < buses.Lines.Count; l++)
            {
                if (buses.Lines[l].Id != id) continue;
                var shift = new Shift
                {
                    Bus = new BusId(l, n["run"].Int(), n["direction"].Int()), Vehicle = new EntityId(n["vehicle"].Long()), Next = n["next"].Int(),
                    OnTime = n["onTime"].Int(), Clock = n["clock"].Num(), Due = n["due"].Num(), Idle = n["idle"].Num(),
                    Was = new WorldPos(n["x"].Num(), n["y"].Num(), n["z"].Num()),
                };
                foreach (var k in n["stops"].Items()) shift.Stops.Add(k.Int());
                if (shift.Next < 0 || shift.Next >= shift.Stops.Count) break;
                _shifts[new PlayerId(n["player"].Int())] = shift;
                buses.Hide(shift.Bus);
                break;
            }
        }
    }
}
