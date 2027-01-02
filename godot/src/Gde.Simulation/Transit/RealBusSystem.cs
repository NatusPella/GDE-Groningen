using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;
using Gde.Vehicles;

namespace Gde.Transit;

/// <summary>Somebody got behind the wheel of a scheduled bus that stood in the world; Next is the stop it was heading for.</summary>
public sealed record RealBusHijacked(PlayerId Player, BusId Bus, EntityId Vehicle, int Next) : IEvent;

/// <summary>Something that is in the way of a bus.</summary>
public readonly record struct Hindrance(double X, double Y, double Radius);

/// <summary>
/// Near any player a scheduled or live bus is a vehicle of the world (ADR 0136): it follows the route of its run,
/// stops at the stops with its doors open, brakes for what is in the way, can be bumped and can be taken. The
/// timetable or live position is where it wants to be; it drives there and never jumps. Taken, wrecked or stolen,
/// the run stays gone, so that no run is ever there twice. Only the simulating side ticks this; a guest mirrors it.
/// </summary>
/// <param name="surface">Height of the road: place, heading, height a moment ago.</param>
public sealed class RealBusSystem(BusSystem buses, VehicleSystem vehicles, Func<double, double, double, double?, double?>? surface = null)
    : ISystem, IRealBuses
{
    public const string Model = "streekbus";
    /// <summary>A bus becomes a vehicle this near a player, and stops being one only this far from all of them.</summary>
    public const double Promote = 150, Demote = 220, Forget = 300;
    /// <summary>Right of the middle of the road, as the timetable buses are drawn.</summary>
    public const double Lane = 1.8;
    /// <summary>Live while this near (along the route) to where the real bus is; lost beyond the second figure.</summary>
    public const double LiveNear = 60, LiveLost = 90, LiveOffRoad = 5, LiveHeld = 5;
    private const int Most = 24;
    private const double Accel = 1.5, Brake = 3.5, CatchUp = 13.9, Fastest = 22, DwellSeconds = 6, Nudge = 12, Lost = 15, SameRun = 600;

    private sealed class Run
    {
        public BusId Id;
        /// <summary>0 for a run that is only gone: taken by a player or wrecked.</summary>
        public EntityId Vehicle;
        public bool Taken, Live, AtStop, Stolen;
        public int Next;
        public double S, Speed, Offset, Dwell, Held, Bumped, Missing;
        public double DataS, DataSpeed;
        public bool HasData, DataLive;
        public double X, Y;
    }

    private readonly List<Run> _runs = [];
    private readonly List<BusId> _shown = [];
    private readonly ServiceVehicle[] _data = new ServiceVehicle[64];
    private readonly List<Hindrance> _around = [];

    /// <summary>People, traffic and barriers near a spot; players and vehicles are known already.</summary>
    public Action<WorldPos, List<Hindrance>>? Around { get; set; }

    public string Key => "transit.real_buses";

    public IReadOnlyList<BusId> Shown => _shown;

    private Run? Of(BusId id)
    {
        foreach (var run in _runs)
            if (run.Id == id) return run;
        return null;
    }

    public bool Replaces(BusId id) => _mirror is { } seen ? seen.ContainsKey(id) : Of(id) is not null;

    private static int Way(BusId id) => id.Direction < 0 ? -1 : 1;

    public bool View(BusId id, ServiceLine line, out BusView view)
    {
        view = default;
        if (_mirror is { } seen)
        {
            if (!seen.TryGetValue(id, out var m) || m.Vehicle == 0) return false;
            view = new BusView(id, line, Middle(m.At, m.Heading), m.Heading, m.AtStop, m.Stop, m.Live, m.Vehicle);
            return true;
        }
        if (Of(id) is not { Taken: false } run || vehicles.Find(run.Vehicle) is not { } v) return false;
        view = new BusView(id, line, Middle(v.Position, v.Heading), v.Heading, run.AtStop, run.Next, run.Live, v.Id.Value);
        return true;
    }

    private static WorldPos Middle(WorldPos at, double heading) =>
        new(at.X + Math.Sin(heading) * Lane, at.Y - Math.Cos(heading) * Lane, at.Height);

    /// <summary>Every run that is replaced, as it is told to guests: the vehicle is 0 for one that is only gone.</summary>
    public IEnumerable<(BusId Id, long Vehicle, WorldPos At, double Heading, bool AtStop, int Stop, bool Live)> States()
    {
        foreach (var run in _runs)
        {
            var v = run.Taken ? null : vehicles.Find(run.Vehicle);
            yield return v is null ? (run.Id, 0, default, 0, false, 0, false) : (run.Id, v.Id.Value, v.Position, v.Heading, run.AtStop, run.Next, run.Live);
        }
    }

    private Dictionary<BusId, (long Vehicle, WorldPos At, double Heading, bool AtStop, int Stop, bool Live)>? _mirror;

    /// <summary>A guest takes over what the simulating side shows; null goes back to its own.</summary>
    public void Mirror(IEnumerable<(BusId Id, long Vehicle, WorldPos At, double Heading, bool AtStop, int Stop, bool Live)>? states)
    {
        _shown.Clear();
        if (states is null) { _mirror = null; Index(); return; }
        _mirror = [];
        foreach (var s in states)
        {
            _mirror[s.Id] = (s.Vehicle, s.At, s.Heading, s.AtStop, s.Stop, s.Live);
            if (s.Vehicle != 0) _shown.Add(s.Id);
        }
    }

    private void Index()
    {
        _shown.Clear();
        foreach (var run in _runs)
            if (!run.Taken) _shown.Add(run.Id);
    }

    public EntityId? Claim(BusId id)
    {
        if (Of(id) is not { Taken: false } run || vehicles.Find(run.Vehicle) is not { } v) return null;
        (v.Passing, v.Manned, v.DoorsOpen, v.Foreign, v.Street, v.Lent, v.Rolling, v.Steer) = (false, false, false, false, false, true, 0, 0);
        run.Taken = true;
        Index();
        return v.Id;
    }

    public void Tick(SimContext context)
    {
        _mirror = null;
        ReadData();
        for (var i = _runs.Count - 1; i >= 0; i--)
            if (!Step(_runs[i], context)) _runs.RemoveAt(i);
        if (context.Tick % 10 == 0) Appear(context);
        Index();
    }

    // where every run wants to be now; one whose number changed (live switched on or off, a feed that renamed a
    // bus) is found again by its line, its way and its place, so that it is not there a second time
    private void ReadData()
    {
        foreach (var run in _runs) run.HasData = false;
        for (var i = 0; i < _runs.Count; i++)
        {
            var run = _runs[i];
            var n = buses.Data(run.Id.Line, _data);
            var best = -1;
            var near = SameRun;
            for (var k = 0; k < n; k++)
            {
                if (_data[k].Direction != run.Id.Direction) continue;
                if (_data[k].Run == run.Id.Run) { best = k; break; }
                var d = Math.Abs(_data[k].Along - run.S);
                if (d < near && Of(new BusId(run.Id.Line, _data[k].Run, _data[k].Direction)) is null) (near, best) = (d, k);
            }
            if (best < 0) continue;
            var found = _data[best];
            run.Id = new BusId(run.Id.Line, found.Run, found.Direction);
            var moved = (found.Along - run.DataS) * Way(run.Id);
            if (run.DataSpeed < 0 || moved < -50 || moved > 50) run.DataSpeed = found.AtStop ? 0 : buses.Lines[run.Id.Line].Speed;
            else run.DataSpeed += (Math.Clamp(moved / Gde.Core.Simulation.TickSeconds, 0, Fastest) - run.DataSpeed) * 0.05;
            (run.HasData, run.DataS, run.DataLive) = (true, found.Along, found.Live);
        }
    }

    private static double Nearest(SimContext context, WorldPos at)
    {
        var best = double.MaxValue;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected)
                best = Math.Min(best, players[i].Position.DistanceTo(at));
        return best;
    }

    private static bool Occupied(Vehicle v)
    {
        foreach (var seat in v.Occupants)
            if (seat is not null) return true;
        return false;
    }

    private void Appear(SimContext context)
    {
        var active = 0;
        foreach (var run in _runs)
            if (!run.Taken) active++;
        var players = context.Players;
        for (var l = 0; l < buses.Lines.Count && active < Most; l++)
        {
            var near = false;
            for (var p = 0; p < players.Count && !near; p++)
                near = players[p].Connected && buses.Passes(l, players[p].Position, Promote);
            if (!near) continue;
            var n = buses.Data(l, _data);
            for (var k = 0; k < n && active < Most; k++)
            {
                var d = _data[k];
                var id = new BusId(l, d.Run, d.Direction);
                if (Nearest(context, d.Position) > Promote || Of(id) is not null || Twin(l, d)) continue;
                var run = new Run { Id = id, S = Free(buses.Lines[l], Way(id), d.Along), DataS = d.Along, DataSpeed = -1, Speed = d.AtStop ? 0 : buses.Lines[l].Speed };
                run.Next = Ahead(buses.Lines[l], run.S, Way(id));
                Build(run);
                _runs.Add(run);
                active++;
            }
        }
    }

    // a run of another numbering on the same spot is the same bus
    private bool Twin(int line, in ServiceVehicle d)
    {
        foreach (var run in _runs)
            if (run.Id.Line == line && run.Id.Direction == d.Direction && run.Id.Run < 0 != d.Run < 0 && Math.Abs(run.S - d.Along) < SameRun) return true;
        return false;
    }

    // not on top of a vehicle: where one stands on its spot, the bus appears behind it and drives up
    private double Free(ServiceLine line, int way, double s)
    {
        var list = vehicles.Vehicles;
        for (var back = 0.0; back < 120; back += 4)
        {
            var at = OnLane(line, way, s - back * way, 0).At;
            var free = true;
            for (var i = 0; i < list.Count && free; i++)
            {
                var v = list[i];
                if (v.Driver is null && v.Foreign && !v.Manned) continue;
                // its length, the length of the bus and a little room between them
                var reach = (v.Spec.Length + 12) / 2 + 2;
                free = Math.Abs(v.X - at.X) >= reach || Math.Abs(v.Y - at.Y) >= reach;
            }
            if (free) return Math.Clamp(s - back * way, 0, line.Route.Length);
        }
        return s;
    }

    // the stop at or after this spot, going this way
    private static int Ahead(ServiceLine line, double s, int way)
    {
        var stops = line.Stops;
        for (var k = way > 0 ? 0 : stops.Count - 1; k >= 0 && k < stops.Count; k += way)
            if ((stops[k] - s) * way >= -1) return k;
        return way > 0 ? stops.Count - 1 : 0;
    }

    private (WorldPos At, double Heading) OnLane(ServiceLine line, int way, double s, double offset)
    {
        var (p, h) = line.Route.At(s, 9);
        if (way < 0) h += Math.PI;
        var side = Lane + offset;
        return (new WorldPos(p.X - Math.Sin(h) * side, p.Y + Math.Cos(h) * side, p.Height), h);
    }

    private void Build(Run run)
    {
        var line = buses.Lines[run.Id.Line];
        var (at, heading) = OnLane(line, Way(run.Id), run.S, run.Offset);
        // foreign: getting behind its wheel is theft; passing: not saved as a vehicle, this system builds it again
        // a run that comes out of a save keeps the number of its bus
        var v = vehicles.Respawn(run.Vehicle, Model, at.X, at.Y, heading, foreign: true);
        (v.Passing, v.Manned, v.Street) = (true, true, false);
        v.Z = surface?.Invoke(at.X, at.Y, heading, null) ?? v.Z;
        (run.Vehicle, run.X, run.Y) = (v.Id, v.X, v.Y);
    }

    private bool Step(Run run, SimContext context)
    {
        var dt = context.Delta;
        var line = buses.Lines[run.Id.Line];
        run.Missing = run.HasData ? 0 : run.Missing + dt;
        var v = run.Vehicle == default ? null : vehicles.Find(run.Vehicle);
        if (run.Taken)
        {
            // a stolen bus that stands empty far from everybody is cleared away
            if (v is not null && run.Stolen && !Occupied(v) && Nearest(context, v.Position) > Forget) vehicles.Remove(v.Id);
            // forgotten once its run is over and nothing of it is left
            return run.Missing < 60 || v is not null && (run.Stolen || Occupied(v));
        }
        // a loaded save or a reset took it away
        if (v is null) return false;

        if (v.Driver is { } thief)
        {
            View(run.Id, line, out var seen);
            (v.Passing, v.Manned, v.DoorsOpen, v.Rolling) = (false, false, false, 0);
            run.Taken = run.Stolen = true;
            buses.PutOff(seen, context);
            // standing at a stop, the run goes on to the one after it
            context.Publish(new RealBusHijacked(thief, run.Id, v.Id, run.AtStop ? run.Next + Way(run.Id) : run.Next));
            return true;
        }
        if (v.Wrecked || v.Disabled || v.Sink != SinkPhase.None)
        {
            (v.Passing, v.Manned, v.DoorsOpen, v.Rolling) = (false, false, false, 0);
            run.Taken = run.Stolen = true;
            return true;
        }

        var occupied = Occupied(v) || buses.Carries(run.Id);
        // far from everybody it is a timetable bus again, unless that would make it show up before somebody
        if (!occupied && Nearest(context, v.Position) > Demote)
        {
            var unseen = !run.HasData || Nearest(context, line.Route.At(run.DataS).Position) > Demote - 30;
            if (unseen)
            {
                vehicles.Remove(v.Id);
                return false;
            }
        }

        // bumped: the physics of the vehicles has it until it stands again
        if (run.Bumped > 0 || v.Speed != 0 || v.DriftX != 0 || v.DriftY != 0 || v.Spin != 0 || Math.Abs(v.X - run.X) > 0.05 || Math.Abs(v.Y - run.Y) > 0.05)
        {
            run.Bumped += dt;
            (run.X, run.Y) = (v.X, v.Y);
            v.Rolling = 0;
            run.Speed = 0;
            run.Live = false;
            if (run.Bumped < 3 && (v.Speed != 0 || v.DriftX != 0 || v.DriftY != 0 || v.Spin != 0)) return true;
            v.Speed = v.DriftX = v.DriftY = v.Spin = 0;
            var (along, _) = line.Route.Project(v.X, v.Y);
            if (Math.Abs(along - run.S) < 40) run.S = along;
            var (centre, ch) = OnLane(line, Way(run.Id), run.S, 0);
            run.Offset = (v.X - centre.X) * -Math.Sin(ch) + (v.Y - centre.Y) * Math.Cos(ch);
            run.Bumped = 0;
            return true;
        }

        // shoved far off its line: the driver stays where it is
        if (Math.Abs(run.Offset) > Lost)
        {
            (run.Live, run.Speed, v.Rolling) = (false, 0, 0);
            return true;
        }

        Drive(run, line, v, context);
        return true;
    }

    private void Drive(Run run, ServiceLine line, Vehicle v, SimContext context)
    {
        var dt = context.Delta;
        var way = Way(run.Id);
        var end = way > 0 ? line.Stops[^1] : line.Stops[0];
        var behind = run.HasData ? (run.DataS - run.S) * way : 0;
        // as fast as the run asks; ahead of it the bus waits, behind it it hurries a little
        var target = !run.HasData ? line.Speed
            : Math.Clamp(run.DataSpeed + behind * 0.5, 0, behind > 20 ? Math.Max(CatchUp, run.DataSpeed) : Math.Max(line.Speed, run.DataSpeed));

        var stopS = line.Stops[run.Next];
        var toStop = (stopS - run.S) * way;
        var last = (end - run.S) * way;
        run.AtStop = false;
        if (toStop <= 0.5 && run.Speed < 0.6)
        {
            run.Dwell += dt;
            run.AtStop = true;
            target = 0;
            // behind: a shorter halt; on time: as long as the timetable bus stands
            var wait = behind > 20 ? DwellSeconds * 0.6 : DwellSeconds;
            var final = last <= 0.5;
            if (run.Dwell >= wait && !final && (!run.HasData || behind > 5))
            {
                run.Dwell = 0;
                run.Next = Math.Clamp(run.Next + way, 0, line.Stops.Count - 1);
                run.AtStop = false;
            }
        }
        else target = Math.Min(target, Math.Sqrt(2 * Brake * 0.5 * Math.Max(0, toStop)) + (toStop > 0.5 ? 0.6 : 0));

        var room = Room(run, line, v, context);
        var blocked = room < 2.5;
        run.Held = blocked ? run.Held + dt : 0;
        if (room < double.MaxValue) target = Math.Min(target, Math.Sqrt(2 * Brake * Math.Max(0, room - 2)));

        run.Speed = target > run.Speed ? Math.Min(target, run.Speed + Accel * dt) : Math.Max(target, run.Speed - Brake * 2 * dt);
        var roll = Math.Min(run.Speed * dt, Math.Max(0, Math.Min(toStop, last)));
        if (roll < run.Speed * dt - 1e-9) run.Speed = 0;
        run.S += roll * way;
        run.Offset -= Math.Clamp(run.Offset, -dt, dt);

        var (at, heading) = OnLane(line, way, run.S, run.Offset);
        var turned = Math.IEEERemainder(heading - v.Heading, Math.Tau);
        // round a corner of the route it swings, it does not snap
        heading = v.Heading + Math.Clamp(turned, -1.6 * dt, 1.6 * dt);
        v.Steer = Vehicle.SteerOfPath(turned, roll, v.Spec.Length);
        (v.X, v.Y, v.Heading, v.Rolling) = (at.X, at.Y, heading, roll / dt);
        v.Z = surface?.Invoke(at.X, at.Y, heading, v.Z) ?? v.Z;
        (run.X, run.Y) = (v.X, v.Y);
        v.DoorsOpen = run.AtStop;

        var margin = run.Live ? LiveLost : LiveNear;
        run.Live = run.HasData && run.DataLive && Math.Abs(run.DataS - run.S) <= margin && Math.Abs(run.Offset) <= LiveOffRoad && run.Held < LiveHeld;
    }

    /// <summary>Metres of free road before the nose, or the largest value.</summary>
    private double Room(Run run, ServiceLine line, Vehicle v, SimContext context)
    {
        var way = Way(run.Id);
        double nose = v.Spec.Length / 2, half = v.Spec.Width / 2;
        var reach = nose + run.Speed * run.Speed / (2 * Brake) + 14;
        _around.Clear();
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected && vehicles.VehicleOf(players[i].Id) is null && buses.Riding(players[i].Id) is null
                && Math.Abs(players[i].Position.Height - v.Z) < 3)
                _around.Add(new Hindrance(players[i].Position.X, players[i].Position.Y, 0.4));
        var list = vehicles.Vehicles;
        for (var i = 0; i < list.Count; i++)
        {
            var other = list[i];
            // parked cars of the street stand at the kerb and are not in the way
            if (other == v || Math.Abs(other.Z - v.Z) > 2.5 || other.Driver is null && other.Foreign && !other.Wrecked && !other.Manned) continue;
            if (Math.Abs(other.X - v.X) > reach + 12 || Math.Abs(other.Y - v.Y) > reach + 12) continue;
            double r = other.Spec.Width / 2, l = Math.Max(0, other.Spec.Length / 2 - r), c = Math.Cos(other.Heading) * l, s = Math.Sin(other.Heading) * l;
            _around.Add(new Hindrance(other.X, other.Y, r));
            _around.Add(new Hindrance(other.X + c, other.Y + s, r));
            _around.Add(new Hindrance(other.X - c, other.Y - s, r));
        }
        Around?.Invoke(v.Position, _around);
        if (_around.Count == 0) return double.MaxValue;
        for (var d = nose - 1; d <= reach; d += 1.5)
        {
            var (at, _) = OnLane(line, way, run.S + d * way, run.Offset);
            foreach (var h in _around)
            {
                var wide = half + h.Radius;
                if (Math.Abs(h.X - at.X) > wide || Math.Abs(h.Y - at.Y) > wide) continue;
                if ((h.X - at.X) * (h.X - at.X) + (h.Y - at.Y) * (h.Y - at.Y) < wide * wide) return Math.Max(0, d - nose);
            }
        }
        return double.MaxValue;
    }

    // whoever takes over hosting builds the same buses on the same spots; in a saved game too
    public JsonNode? Save()
    {
        if (_runs.Count == 0) return null;
        var rows = new JsonArray();
        foreach (var r in _runs)
            rows.Add(new JsonObject
            {
                ["line"] = buses.Lines[r.Id.Line].Id, ["run"] = r.Id.Run, ["direction"] = r.Id.Direction, ["taken"] = r.Taken, ["stolen"] = r.Stolen,
                ["vehicle"] = r.Vehicle.Value, ["s"] = r.S, ["speed"] = r.Speed, ["next"] = r.Next, ["offset"] = r.Offset,
            });
        return new JsonObject { ["runs"] = rows };
    }

    public void Load(JsonNode data)
    {
        // the vehicles of runs still shown are not in a save
        foreach (var run in _runs)
            if (!run.Taken) vehicles.Remove(run.Vehicle);
        _runs.Clear();
        _mirror = null;
        foreach (var n in data["runs"].Items())
        {
            var id = n["line"].Text();
            for (var l = 0; l < buses.Lines.Count; l++)
            {
                if (buses.Lines[l].Id != id) continue;
                var run = new Run
                {
                    Id = new BusId(l, n["run"].Int(), n["direction"].Int()), Taken = n["taken"].Flag(), Stolen = n["stolen"].Flag(),
                    Vehicle = new EntityId(n["vehicle"].Long()), S = n["s"].Num(), Speed = n["speed"].Num(), Offset = n["offset"].Num(), DataSpeed = -1,
                };
                run.Next = Math.Clamp(n["next"].Int(), 0, buses.Lines[l].Stops.Count - 1);
                run.DataS = run.S;
                if (!run.Taken && (vehicles.Find(run.Vehicle) is not { } v || v.Spec.Id != Model)) Build(run);
                _runs.Add(run);
                break;
            }
        }
        Index();
    }
}
