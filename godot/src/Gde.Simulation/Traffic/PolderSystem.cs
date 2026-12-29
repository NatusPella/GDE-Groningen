using Gde.Core;
using Gde.Countryside;
using Gde.Environment;
using Gde.Vehicles;

namespace Gde.Traffic;

/// <summary>
/// Near any player the quiet traffic of the Ommeland (<see cref="PolderRoad"/>) is a real vehicle (game/js/countrylife.js
/// syncVehicle): it can be run into and taken, and it waits for who stands in front of it. Once touched it is an ordinary
/// vehicle and that road user is gone until everybody has left. Not saved: the clock brings them back.
/// </summary>
public sealed class PolderSystem(VehicleSystem vehicles, IClock clock) : ISystem
{
    public const double Real = 70, Release = 110, Ahead = 8;
    private const double Forget = 160, Moved = 0.6, Room = 6, LaneReach = 2;

    private sealed class Shown(PolderRoad road, Vehicle vehicle)
    {
        public readonly PolderRoad Road = road;
        public readonly Vehicle Vehicle = vehicle;
        public double Lag, X = vehicle.X, Y = vehicle.Y;
    }

    private IReadOnlyList<PolderRoad> _roads = [];
    private readonly Dictionary<long, Shown> _shown = [];
    private readonly Dictionary<long, (double X, double Y)> _gone = [];
    private readonly List<long> _drop = [];

    public string Key => "traffic.polder";

    /// <summary>The country roads of the tiles around the players.</summary>
    public void Use(IReadOnlyList<PolderRoad> roads) => _roads = roads;

    /// <summary>This road user is a vehicle of the simulation, or was taken out of the traffic: do not draw it from the clock.</summary>
    public bool Handled(long id) => _shown.ContainsKey(id) || _gone.ContainsKey(id);

    private double Seconds => clock.Day * DayClock.DaySeconds + clock.DaySeconds;

    private static double Nearest(SimContext context, double x, double y)
    {
        var best = double.MaxValue;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected)
                best = Math.Min(best, Math.Max(Math.Abs(players[i].Position.X - x), Math.Abs(players[i].Position.Y - y)));
        return best;
    }

    public void Tick(SimContext context)
    {
        _drop.Clear();
        foreach (var (id, shown) in _shown) Follow(id, shown, context);
        foreach (var id in _drop) _shown.Remove(id);
        if (context.Tick % 20 != 0) return;
        _drop.Clear();
        foreach (var (id, at) in _gone)
            if (Nearest(context, at.X, at.Y) > Forget) _drop.Add(id);
        foreach (var id in _drop) _gone.Remove(id);
        Appear(context);
    }

    private void Follow(long id, Shown shown, SimContext context)
    {
        var v = shown.Vehicle;
        // a loaded save or a reset took it away
        if (vehicles.Find(v.Id) != v)
        {
            _drop.Add(id);
            return;
        }
        var taken = v.Driver is not null || v.Wrecked || v.Health < 100 || Math.Abs(v.X - shown.X) > Moved || Math.Abs(v.Y - shown.Y) > Moved;
        if (taken)
        {
            if (v is { Manned: true, Driver: { } thief }) context.Publish(new FarmMachineTaken(-id, thief, shown.X, shown.Y));
            v.Passing = v.Manned = false;
            _gone[id] = (v.X, v.Y);
            _drop.Add(id);
            return;
        }
        if (Nearest(context, v.X, v.Y) > Release || shown.Road.At(Seconds - shown.Lag) is not { } at)
        {
            vehicles.Remove(v.Id);
            _drop.Add(id);
            return;
        }
        // somebody in front: the clock of this one road user stands still
        if (Blocked(v, context))
        {
            shown.Lag += context.Delta;
            (v.Speed, v.Steer) = (0, 0);
            return;
        }
        v.Steer = Vehicle.SteerOfPath(Math.IEEERemainder(at.Heading - v.Heading, Math.Tau), at.Speed * context.Delta, v.Spec.Length);
        (v.X, v.Y, v.Heading, v.Speed, v.DriftX, v.DriftY, v.Spin) = (at.X, at.Y, at.Heading, at.Speed, 0, 0, 0);
        (shown.X, shown.Y) = (at.X, at.Y);
    }

    private bool Blocked(Vehicle own, SimContext context)
    {
        double fx = Math.Cos(own.Heading), fy = Math.Sin(own.Heading), nose = own.Spec.Length / 2;
        bool InWay(double x, double y, double half)
        {
            double along = (x - own.X) * fx + (y - own.Y) * fy - nose - half;
            return along > -half && along < Ahead && Math.Abs((y - own.Y) * fx - (x - own.X) * fy) < LaneReach;
        }
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected && vehicles.VehicleOf(players[i].Id) is null && InWay(players[i].Position.X, players[i].Position.Y, 0.4)) return true;
        var list = vehicles.Vehicles;
        for (var i = 0; i < list.Count; i++)
            if (list[i] != own && !list[i].Passing && InWay(list[i].X, list[i].Y, list[i].Spec.Length / 2)) return true;
        return false;
    }

    private void Appear(SimContext context)
    {
        var seconds = Seconds;
        for (var r = 0; r < _roads.Count; r++)
        {
            var road = _roads[r];
            var players = context.Players;
            var close = false;
            for (var i = 0; i < players.Count && !close; i++)
                close = players[i].Connected && road.Passes(players[i].Position.X, players[i].Position.Y, Real);
            if (!close || road.At(seconds) is not { } at || Handled(at.Id) || Nearest(context, at.X, at.Y) > Real || Taken(at)) continue;
            var farm = FarmRigs.OnRoad(at.Variant, seconds);
            var (spec, paint) = at.Kind switch
            {
                PolderKind.Tractor => (farm.Spec, 0),
                PolderKind.Quad => ("quad", 0),
                _ => TrafficLooks.Of(at.Kind == PolderKind.Cyclist, at.Variant) is var look ? (look.Model, look.Paint) : default,
            };
            var v = vehicles.Spawn(spec, at.X, at.Y, at.Heading, foreign: true);
            (v.Paint, v.Speed, v.Passing) = (paint, at.Speed, true);
            if (at.Kind == PolderKind.Tractor) (v.Work, v.Load, v.Manned) = (farm.Work, farm.Load, true);
            _shown[at.Id] = new Shown(road, v);
        }
    }

    // not on top of a vehicle that is there already
    private bool Taken(in PolderVehicle at)
    {
        var list = vehicles.Vehicles;
        for (var i = 0; i < list.Count; i++)
            if (Math.Abs(list[i].X - at.X) < Room && Math.Abs(list[i].Y - at.Y) < Room) return true;
        return false;
    }
}
