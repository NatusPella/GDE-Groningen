using Gde.Core;
using Gde.Parking;

namespace Gde.Vehicles;

/// <summary>
/// What parked cars are seen to do: turn out of their place and drive off, drive up and park, and now and then a van
/// that stands double parked with its hazard lights on. The cars are vehicles of the world, so every player sees the
/// same. Drawn by moving the vehicle along a path: a car that is taken or hit drops out and is an ordinary car again.
/// </summary>
public sealed partial class StreetSystem
{
    private const int AtOnce = 3;
    private const double Pause = 6, TurnSpeed = 1.8, DriveSpeed = 5.5, TooClose = 8, ArriveFrom = 15, Unseen = 60, Gone = 400, Stuck = 40, Sample = 0.5;
    private const double DoubleShare = 0.004;

    private readonly record struct Step(double X, double Y, double Heading, bool Turning);

    private sealed class Maneuver
    {
        public required long Key;
        public required EntityId Vehicle;
        public required List<Step> Path;
        public required bool Leaving;
        public required int Side;
        public double Along, Waited, X, Y;
    }

    private readonly List<Maneuver> _moving = [];
    private readonly HashSet<long> _double = [];
    private readonly List<(double X, double Y)> _standing = [];
    private readonly List<Vehicle> _others = [];
    // places whose way in or out was blocked: asked again when the hour turns, not every sweep
    private readonly Dictionary<long, int> _refused = [];
    private double _next;

    /// <summary>Where a car of the street stands or crawls in the lane, for the traffic to stop behind.</summary>
    public IReadOnlyList<(double X, double Y)> Standing => _standing;

    /// <summary>Whether the car of this place is turning in or out.</summary>
    private bool Maneuvering(long key)
    {
        foreach (var m in _moving)
            if (m.Key == key) return true;
        return false;
    }

    private bool MayStart(SimContext context) => _moving.Count < AtOnce && context.Tick * context.Delta >= _next;

    private bool Refused(long key) => _refused.TryGetValue(key, out var hour) && hour == Hour;

    private bool Refuse(long key)
    {
        _refused[key] = Hour;
        return false;
    }

    // a cubic curve from the place to the lane: points p0 to p3
    private static List<Step>? Turn(Bay bay, double x, double y, double heading, out int side)
    {
        side = 0;
        if (bay.Lane is not { } lane) return null;
        double hx = Math.Cos(heading), hy = Math.Sin(heading), tx = lane.Tx, ty = lane.Ty;
        double toX = lane.X - x, toY = lane.Y - y;
        var ahead = hx * tx + hy * ty;
        var away = (hx * toX + hy * toY) / Math.Max(0.1, Math.Sqrt(toX * toX + toY * toY));
        // backing out of a place across the road, or pulling away along it
        var back = away < -0.5;
        if (!back && away < 0.5 && ahead < 0.5) return null;
        double p1x, p1y, p2x, p2y, p3x, p3y;
        if (back)
        {
            (p3x, p3y) = (lane.X - tx * 3, lane.Y - ty * 3);
            (p1x, p1y) = (x - hx * 4, y - hy * 4);
            (p2x, p2y) = (p3x + tx * 3, p3y + ty * 3);
        }
        else
        {
            (p3x, p3y) = (lane.X + tx * 8, lane.Y + ty * 8);
            (p1x, p1y) = (x + hx * 3, y + hy * 3);
            (p2x, p2y) = (p3x - tx * 4, p3y - ty * 4);
        }
        // the road is to the left or the right of the way the car will go
        side = -toX * ty + toY * tx > 0 ? 1 : -1;
        var steps = new List<Step> { new(x, y, heading, true) };
        const int pieces = 24;
        for (var i = 1; i <= pieces; i++)
        {
            double t = (double)i / pieces, u = 1 - t;
            double a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
            double px = a * x + b * p1x + c * p2x + d * p3x, py = a * y + b * p1y + c * p2y + d * p3y;
            var dx = 3 * u * u * (p1x - x) + 6 * u * t * (p2x - p1x) + 3 * t * t * (p3x - p2x);
            var dy = 3 * u * u * (p1y - y) + 6 * u * t * (p2y - p1y) + 3 * t * t * (p3y - p2y);
            var angle = Math.Atan2(dy, dx) + (back ? Math.PI : 0);
            steps.Add(new Step(px, py, angle, true));
        }
        return steps;
    }

    // the road beyond or before a point, as steps in the direction of travel
    private List<Step> Road(List<(double X, double Y)> line)
    {
        var steps = new List<Step>();
        for (var i = 0; i + 1 < line.Count; i++)
        {
            double dx = line[i + 1].X - line[i].X, dy = line[i + 1].Y - line[i].Y, length = Math.Sqrt(dx * dx + dy * dy);
            if (length < 0.05) continue;
            var heading = Math.Atan2(dy, dx);
            var pieces = (int)Math.Ceiling(length / Sample);
            for (var k = 1; k <= pieces; k++) steps.Add(new Step(line[i].X + dx * k / pieces, line[i].Y + dy * k / pieces, heading, false));
        }
        return steps;
    }

    private bool StartLeaving(SimContext context, long key, Bay bay, Vehicle v)
    {
        if (Refused(key) || Turn(bay, v.X, v.Y, v.Heading, out var side) is not { } path) return false;
        var end = path[^1];
        path.AddRange(Road(_bays.Drive((end.X, end.Y), bay.Lane!.Value, 90, back: false)));
        // something in the way of the turn: the car stays and goes when nobody looks
        if (!PathClear(path, v.Spec, v)) return Refuse(key);
        _moving.Add(new Maneuver { Key = key, Vehicle = v.Id, Path = path, Leaving = true, Side = side, X = v.X, Y = v.Y });
        _next = context.Tick * context.Delta + Pause;
        return true;
    }

    // the same way as leaving, driven the other way round, after the road that leads to it
    private bool StartArriving(SimContext context, Bay bay)
    {
        if (Refused(bay.Key) || Plan(bay) is not var (model, paint, x, y, heading) || !vehicles.Catalog.TryGet(model, out var size) || !Room(x, y, heading, size)) return false;
        if (Turn(bay, x, y, heading, out var side) is not { } turn) return false;
        turn.Reverse();
        var line = _bays.Drive((turn[0].X, turn[0].Y), bay.Lane!.Value, 80, back: true);
        if (line.Count < 2 || AnyWithin(context, line[0].X, line[0].Y, 45)) return false;
        var path = Road(line);
        if (path.Count == 0) return false;
        path.AddRange(turn);
        // checked from the place outwards, so what already stands close beside the place does not count
        path.Reverse();
        var clear = PathClear(path, size, null);
        path.Reverse();
        if (!clear) return Refuse(bay.Key);
        var v = Spawn(model, paint, path[0].X, path[0].Y, path[0].Heading);
        _held[bay.Key] = new Held(v.Id.Value, x, y);
        _placed[bay.Key] = bay;
        _moving.Add(new Maneuver { Key = bay.Key, Vehicle = v.Id, Path = path, Leaving = false, Side = -side, X = v.X, Y = v.Y });
        _next = context.Tick * context.Delta + Pause;
        return true;
    }

    private void Move(SimContext context)
    {
        for (var i = _moving.Count - 1; i >= 0; i--)
        {
            var m = _moving[i];
            var v = vehicles.Find(m.Vehicle);
            // taken, hit or gone: from here it is a car like any other
            if (v is null || Occupied(v, context) || Square(v.X - m.X, v.Y - m.Y) > 0.25 || v.Health < 100)
            {
                if (v is not null) (v.Indicator, v.Rolling) = (0, 0);
                _moving.RemoveAt(i);
                continue;
            }
            // far from everybody (somebody travelled on): gone at once, driving there would read ground that is not loaded
            var nobody = !AnyWithin(context, v.X, v.Y, Gone);
            var unseen = !AnyWithin(context, v.X, v.Y, Unseen);
            var index = (int)m.Along;
            var done = index >= m.Path.Count - 1;
            if (nobody || m.Leaving && (done || m.Waited > Stuck) && unseen)
            {
                v.Indicator = 0;
                _moving.RemoveAt(i);
                _held.Remove(m.Key);
                _placed.Remove(m.Key);
                vehicles.Retire(v.Id);
                continue;
            }
            if (!m.Leaving && done)
            {
                (v.Indicator, v.Rolling, v.Steer) = (0, 0, 0);
                v.Hazards = false;
                _moving.RemoveAt(i);
                continue;
            }
            // at the end of the road with somebody looking, or with somebody in the way, it waits with its lights on
            if (done || InTheWay(context, v, m.Path[Math.Min(index + 4, m.Path.Count - 1)]))
            {
                m.Waited += context.Delta;
                v.Rolling = 0;
                v.Hazards = done || m.Waited > 3;
                continue;
            }
            v.Hazards = false;
            m.Waited = 0;
            var here = m.Path[index];
            var next = m.Path[index + 1];
            var length = Math.Max(0.05, Math.Sqrt(Square(next.X - here.X, next.Y - here.Y)));
            var speed = here.Turning ? TurnSpeed : DriveSpeed;
            m.Along = Math.Min(m.Path.Count - 1, m.Along + speed * context.Delta / length);
            var at = (int)m.Along;
            var (from, to) = (m.Path[at], m.Path[Math.Min(at + 1, m.Path.Count - 1)]);
            var f = m.Along - at;
            (v.X, v.Y) = (from.X + (to.X - from.X) * f, from.Y + (to.Y - from.Y) * f);
            v.Heading = from.Heading + Math.IEEERemainder(to.Heading - from.Heading, 2 * Math.PI) * f;
            v.Z = world.GroundHeight(v.X, v.Y, v.Z);
            v.Indicator = here.Turning ? m.Side : 0;
            (v.Rolling, v.Steer) = Wheels(m.Path, at, v.Spec, speed);
            (m.X, m.Y) = (v.X, v.Y);
        }
    }

    // wheel speed (negative in reverse) and steering -1..1 from the next bit of the path
    private static (double Rolling, double Steer) Wheels(List<Step> path, int at, VehicleSpec size, double speed)
    {
        var (from, to) = (path[at], path[Math.Min(at + 2, path.Count - 1)]);
        double dx = to.X - from.X, dy = to.Y - from.Y, length = Math.Sqrt(dx * dx + dy * dy);
        if (length < 0.01) return (0, 0);
        var back = dx * Math.Cos(from.Heading) + dy * Math.Sin(from.Heading) < 0;
        var turned = Math.IEEERemainder(to.Heading - from.Heading, 2 * Math.PI);
        var steer = Math.Atan(size.Length * 0.6 * turned / (back ? -length : length)) / 0.5;
        return (back ? -speed : speed, Math.Clamp(steer, -1, 1));
    }

    private const double PathStep = 0.8, PathChecked = 30, Brush = -0.15;

    /// <summary>
    /// Whether a car can be moved along this path from its start: no wall, water or other vehicle on the way. Only the
    /// first stretch is looked at, further on it is the lane. What already touches it at the start does not count.
    /// </summary>
    private bool PathClear(List<Step> path, VehicleSpec size, Vehicle? self)
    {
        if (path.Count == 0) return false;
        var start = path[0];
        _others.Clear();
        var list = vehicles.Vehicles;
        for (var i = 0; i < list.Count; i++)
        {
            var other = list[i];
            if (other != self && Square(other.X - start.X, other.Y - start.Y) < (PathChecked + 8) * (PathChecked + 8)
                && !Overlap(start.X, start.Y, start.Heading, size, other, Brush)) _others.Add(other);
        }
        double gone = 0, since = 0;
        for (var i = 1; i < path.Count && gone < PathChecked; i++)
        {
            var step = path[i];
            var d = Math.Sqrt(Square(step.X - path[i - 1].X, step.Y - path[i - 1].Y));
            (gone, since) = (gone + d, since + d);
            if (since < PathStep && i != path.Count - 1) continue;
            since = 0;
            if (!Free(step.X, step.Y, step.Heading, size, 0)) return false;
            foreach (var other in _others)
                if (Square(other.X - step.X, other.Y - step.Y) < 64 && Overlap(step.X, step.Y, step.Heading, size, other, Brush)) return false;
        }
        return true;
    }

    private static bool InTheWayOf(double x, double y, Vehicle v, Step to)
    {
        var d = Square(x - to.X, y - to.Y);
        return d < 6 && d < Square(x - v.X, y - v.Y);
    }

    private bool InTheWay(SimContext context, Vehicle v, Step to)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected && InTheWayOf(players[i].Position.X, players[i].Position.Y, v, to)) return true;
        var list = vehicles.Vehicles;
        for (var i = 0; i < list.Count; i++)
        {
            var other = list[i];
            if (other != v && Square(other.X - to.X, other.Y - to.Y) < 64 && Overlap(to.X, to.Y, to.Heading, v.Spec, other, Brush)
                && !Overlap(v.X, v.Y, v.Heading, v.Spec, other, Brush)) return true;
        }
        return false;
    }

    // ---- double parked ----

    private static long DoubleKey(long key) => key ^ (1L << 61);

    private bool DoubleHere(Bay bay, int hour) =>
        bay.Lane is not null && bay.Kind is BayClass.Shop or BayClass.Centre or BayClass.Home
        && ParkingOccupancy.Roll(bay.Key, hour, 77) < DoubleShare;

    // a van in the lane beside the place, for as long as the hour of the roll lasts
    private void DoublePark(Bay bay)
    {
        var key = DoubleKey(bay.Key);
        if (_held.ContainsKey(key) || bay.Lane is not { } lane) return;
        var heading = Math.Atan2(lane.Ty, lane.Tx);
        var model = (bay.Key & 1) == 0 ? "bestel" : "bezorgbus";
        if (!vehicles.Catalog.TryGet(model, out var size) || !Room(lane.X, lane.Y, heading, size)) return;
        var v = Spawn(model, 1 + (int)(ParkingOccupancy.Roll(bay.Key, 0, 9) * TrafficLooks.Standard), lane.X, lane.Y, heading);
        v.Hazards = true;
        _held[key] = new Held(v.Id.Value, v.X, v.Y);
        _placed[key] = bay;
        _double.Add(key);
    }

    private void Stand()
    {
        _standing.Clear();
        foreach (var key in _double)
            if (_held.TryGetValue(key, out var held) && vehicles.Find(new EntityId(held.Id)) is { Driver: null } v) _standing.Add((v.X, v.Y));
        foreach (var m in _moving)
            if (vehicles.Find(m.Vehicle) is { } v) _standing.Add((v.X, v.Y));
    }
}
