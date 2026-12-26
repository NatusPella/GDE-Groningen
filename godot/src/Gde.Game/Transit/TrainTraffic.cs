using Gde.Core;
using Gde.Environment;
using Gde.Transit;

namespace Gde.Game.Transit;

/// <summary>A train that is in the world: the middle of it at distance S on its line, travelling in Direction (+1 or -1).</summary>
public readonly record struct TrainPose(long Id, int Line, double S, int Direction, double Speed, bool AtStop, TrainCall? Call);

/// <summary>
/// Where the trains are, as a pure function of the clock, so every player sees the same without network traffic.
/// Timetable trains arrive at and leave stations at real speed (game/js/trainservice.js); in between, a shuttle per
/// line keeps the open track alive (game/js/ambienttrains.js).
/// </summary>
public sealed class TrainTraffic
{
    private const double Cruise = 22, Acceleration = 0.8, ClockScale = 60, Window = 1200, Early = 120, Staying = 60;
    private const double AmbientCruise = 26, AmbientStop = 45, Clearance = 150, SameSpot = 60;
    private const int Day = 86400;

    private sealed record Leg(long Id, int Line, int Direction, TrainCall[] Calls, double[] At, bool Begins, bool Ends);

    private readonly TransitData _data;
    private readonly List<Leg>[] _legs = new List<Leg>[3];
    // per line: the ambient shuttle's cycle of (start time, from, to); from == to is a stop
    private readonly (double Start, double From, double To)[][] _cycles;
    private readonly List<(double X, double Y)> _placed = [];

    public TrainTraffic(TransitData data)
    {
        _data = data;
        for (var type = 0; type < 3; type++) _legs[type] = BuildLegs((DayType)type);
        _cycles = [.. data.Lines.Select(Cycle)];
    }

    private List<Leg> BuildLegs(DayType type)
    {
        var legs = new List<Leg>();
        foreach (var run in _data.Timetable.Runs(type))
        {
            var calls = run.Calls;
            var hub = -1;
            for (var i = 1; i < calls.Count - 1; i++)
                if (Name(calls[i]) == TransitData.CentralStation) { hub = i; break; }
            if (hub < 0) Add(legs, calls, begins: true, ends: calls[^1].Terminates);
            else
            {
                Add(legs, [.. calls.Take(hub + 1)], begins: true, ends: true);
                Add(legs, [.. calls.Skip(hub)], begins: true, ends: calls[^1].Terminates);
            }
        }
        return legs;
    }

    private string Name(TrainCall call)
    {
        var name = _data.Timetable.Stations[call.Station].Name;
        return name == "Groningen" ? TransitData.CentralStation : name;
    }

    private void Add(List<Leg> legs, IReadOnlyList<TrainCall> calls, bool begins, bool ends)
    {
        (int Score, int Line, List<TrainCall> Calls, List<double> At, int Direction)? best = null;
        for (var line = 0; line < _data.Lines.Count; line++)
        {
            var covered = new List<TrainCall>();
            var at = new List<double>();
            foreach (var call in calls)
                if (_data.Lines[line].Stops.FirstOrDefault(s => s.Name == Name(call)) is { } stop) { covered.Add(call); at.Add(stop.S); }
            if (covered.Count < 2) continue;
            var up = at.Zip(at.Skip(1)).All(p => p.Second > p.First);
            if (!up && !at.Zip(at.Skip(1)).All(p => p.Second < p.First)) continue;
            var score = covered.Count * 10 + covered.Count(c => c.Line == _data.Lines[line].Name);
            if (best is null || score > best.Value.Score) best = (score, line, covered, at, up ? 1 : -1);
        }
        if (best is { } b) legs.Add(new Leg(legs.Count + 1, b.Line, b.Direction, [.. b.Calls], [.. b.At], begins, ends));
    }

    private static double Covered(double seconds) => seconds < Cruise / Acceleration
        ? 0.5 * Acceleration * seconds * seconds
        : 0.5 * Cruise * Cruise / Acceleration + Cruise * (seconds - Cruise / Acceleration);

    private static double SpeedAfter(double seconds) => Math.Min(Cruise, Acceleration * seconds);

    private static TrainPose? State(Leg leg, double now)
    {
        var calls = leg.Calls;
        var last = calls.Length - 1;
        var direction = leg.Direction;
        TrainPose Make(double s, double speed, bool atStop, int call) => new(leg.Id, leg.Line, s, direction, speed, atStop, calls[call]);
        if (now < calls[0].Arrival || (leg.Begins && now < calls[0].Departure))
        {
            if (leg.Begins) return now >= calls[0].Departure - Early ? Make(leg.At[0], 0, true, 0) : null;
            var wait = calls[0].Arrival - now;
            if (wait > Window) return null;
            return Make(leg.At[0] - direction * Covered(wait / ClockScale), SpeedAfter(wait / ClockScale), false, 0);
        }
        for (var j = 0; j <= last; j++)
        {
            if (now >= calls[j].Arrival && now <= calls[j].Departure) return Make(leg.At[j], 0, true, j);
            if (j == last || now <= calls[j].Departure || now >= calls[j + 1].Arrival) continue;
            var reach = Math.Min(Window, (calls[j + 1].Arrival - calls[j].Departure) * 0.4);
            double since = now - calls[j].Departure, until = calls[j + 1].Arrival - now, half = Math.Abs(leg.At[j + 1] - leg.At[j]) / 2;
            if (since <= reach) return Make(leg.At[j] + direction * Math.Min(half, Covered(since / ClockScale)), SpeedAfter(since / ClockScale), false, j + 1);
            if (until <= reach) return Make(leg.At[j + 1] - direction * Math.Min(half, Covered(until / ClockScale)), SpeedAfter(until / ClockScale), false, j + 1);
            return null; // out on the line, beyond what a station sees
        }
        if (leg.Ends) return now <= calls[last].Arrival + Staying ? Make(leg.At[last], 0, true, last) : null;
        var gone = now - calls[last].Departure;
        return gone > Window ? null : Make(leg.At[last] + direction * Covered(gone / ClockScale), SpeedAfter(gone / ClockScale), false, last);
    }

    private static (double, double, double)[] Cycle(RailLine line)
    {
        var stops = line.Stops.Where(s => !s.OffMap).Select(s => Math.Min(s.S, line.Route.Length)).ToList();
        if (stops.Count == 0 || stops[0] > 500) stops.Insert(0, 0);
        if (line.Route.Length - stops[^1] > 500) stops.Add(line.Route.Length);
        if (stops.Count < 2) stops.Add(line.Route.Length);
        var round = stops.Concat(Enumerable.Reverse(stops).Skip(1)).ToList();
        var cycle = new List<(double, double, double)>();
        double t = 0;
        for (var i = 0; i + 1 < round.Count; i++)
        {
            cycle.Add((t, round[i], round[i]));
            t += AmbientStop;
            cycle.Add((t, round[i], round[i + 1]));
            t += Duration(Math.Abs(round[i + 1] - round[i]));
        }
        cycle.Add((t, round[^1], round[^1])); // end marker: the length of the cycle
        return [.. cycle];
    }

    // from standstill to standstill over d metres at the shuttle's cruise speed
    private static double Duration(double d) => d >= AmbientCruise * AmbientCruise / Acceleration
        ? d / AmbientCruise + AmbientCruise / Acceleration
        : 2 * Math.Sqrt(d / Acceleration);

    private TrainPose Ambient(int line, double seconds)
    {
        var cycle = _cycles[line];
        // lines start at different moments
        var t = DayClock.Wrap(seconds + line * 137.0, cycle[^1].Start);
        var i = 0;
        while (i + 2 < cycle.Length && cycle[i + 1].Start <= t) i++;
        var (start, from, to) = cycle[i];
        var direction = to > from || (from == to && cycle[i + 1].To > from) ? 1 : -1;
        if (from == to) return new TrainPose(-line - 1, line, from, direction, 0, true, null);
        double d = Math.Abs(to - from), u = t - start, total = cycle[i + 1].Start - start;
        var peak = Math.Min(AmbientCruise, Math.Sqrt(Acceleration * d));
        var ramp = peak / Acceleration;
        var x = u < ramp ? 0.5 * Acceleration * u * u
            : u > total - ramp ? d - 0.5 * Acceleration * (total - u) * (total - u)
            : 0.5 * Acceleration * ramp * ramp + peak * (u - ramp);
        var speed = Math.Min(peak, Acceleration * Math.Min(u, total - u));
        return new TrainPose(-line - 1, line, from + direction * x, direction, speed, false, null);
    }

    /// <summary>Fills <paramref name="trains"/> (cleared first). <paramref name="daySeconds"/> are the clock's real seconds into the day.</summary>
    public void Active(int day, double hour, double daySeconds, List<TrainPose> trains)
    {
        trains.Clear();
        _placed.Clear();
        var legs = _legs[(int)TrainTimetable.TypeOfDay(day)];
        var now = hour * 3600;
        foreach (var leg in legs)
        {
            var state = State(leg, now) ?? State(leg, now + Day);
            if (state is { } pose) Place(pose, SameSpot, trains);
        }
        var seconds = day * DayClock.DaySeconds + daySeconds;
        for (var line = 0; line < _cycles.Length; line++) Place(Ambient(line, seconds), Clearance, trains);
    }

    // lines share track: of two trains in one spot only the first is there
    private void Place(TrainPose pose, double clearance, List<TrainPose> trains)
    {
        var route = _data.Lines[pose.Line].Route;
        if (pose.S < 0 || pose.S > route.Length) return;
        var (at, _) = route.At(pose.S);
        foreach (var (x, y) in _placed)
            if (Math.Abs(x - at.X) < clearance && Math.Abs(y - at.Y) < clearance) return;
        _placed.Add((at.X, at.Y));
        trains.Add(pose);
    }
}
