using Gde.Core;
using Gde.Pedestrians;
using Gde.Vehicles;

namespace Gde.Traffic;

/// <summary>
/// The people of a car of the traffic leave it: after a heavy crash all of them, after a carjacking those who rode
/// along. From then on they are walkers like any other, so running one over or hitting them counts as it always does.
/// The crashed car stays behind as a vehicle without anybody in it.
/// </summary>
public sealed class BailOutSystem(TrafficSystem traffic, VehicleSystem vehicles, PedestrianSystem walkers) : ISystem
{
    /// <summary>Metres a second of closing speed from which everybody gets out.</summary>
    public const double HeavyCrash = 9;
    private const double CrashDelay = 1.2, TakenDelay = 1.4;

    /// <summary>A car whose driver is busy with somebody else (road rage) is left alone.</summary>
    public Func<long, bool>? Busy { get; init; }

    private readonly record struct Due(long At, int Variant, WorldPos Where, double Heading, long Car, WorldPos Threat);

    private readonly List<Due> _due = [];
    private readonly Queue<IEvent> _inbox = new();

    public string Key => "traffic.bailout";

    public void On(IEvent happened, SimContext context)
    {
        if (happened is VehicleImpact { Strength: >= HeavyCrash / 14 } or TrafficCarTaken { Bike: false }) _inbox.Enqueue(happened);
    }

    public void Tick(SimContext context)
    {
        while (_inbox.TryDequeue(out var happened))
        {
            if (happened is TrafficCarTaken taken)
                _due.Add(new Due(context.Tick + Ticks(TakenDelay), taken.Variant, taken.Where, taken.Heading, 0, taken.Where));
            else if (happened is VehicleImpact hit) Crash(hit, context);
        }
        for (var i = _due.Count - 1; i >= 0; i--)
        {
            var due = _due[i];
            if (context.Tick < due.At) continue;
            _due.RemoveAt(i);
            Leave(due, context);
        }
    }

    public void Reset()
    {
        _due.Clear();
        _inbox.Clear();
    }

    private void Crash(VehicleImpact hit, SimContext context)
    {
        if (vehicles.Find(hit.Vehicle) is not { Driver: not null } mine) return;
        // touching it, not merely near: a car of the traffic is about 1.3 m round (VehicleSystem.TrafficRadius)
        var best = (mine.Spec.Radius + 2.8) * (mine.Spec.Radius + 2.8);
        VehicleView found = default;
        foreach (var car in traffic.Vehicles)
        {
            if (car.Kind != VehicleKind.Car) continue;
            double dx = car.Position.X - mine.X, dy = car.Position.Y - mine.Y;
            if (dx * dx + dy * dy < best) (best, found) = (dx * dx + dy * dy, car);
        }
        if (found.Id == 0 || _due.Exists(d => d.Car == found.Id) || !traffic.Hold(found.Id, CrashDelay + 2)) return;
        _due.Add(new Due(context.Tick + Ticks(CrashDelay), found.Variant, found.Position, found.Heading, found.Id, new WorldPos(mine.X, mine.Y)));
    }

    private void Leave(Due due, SimContext context)
    {
        var rig = TrafficRigs.Of(due.Variant);
        var spec = vehicles.Catalog[rig.Model];
        Vehicle? left = null;
        if (due.Car != 0)
        {
            if (Busy?.Invoke(due.Car) == true) return;
            // gone from the traffic in the meantime: nothing to get out of
            if (!traffic.Remove(due.Car)) return;
            left = vehicles.Spawn(rig.Model, due.Where.X, due.Where.Y, due.Heading, foreign: true);
            left.Paint = TrafficLooks.Of(false, due.Variant).Paint;
            if (rig.Trailer is not null) vehicles.Couple(left, vehicles.Spawn(rig.Trailer, left.X, left.Y, left.Heading));
        }
        var places = Occupants.Places(spec);
        var car = new BoardVehicle(left?.Id.Value ?? 0, spec, due.Where, due.Heading, 0);
        // the driver of a car that was taken has an act of their own
        for (var i = due.Car != 0 ? 0 : 1; i <= Occupants.Passengers(due.Variant, spec) && i < places.Length; i++)
        {
            var place = places[i];
            var side = place.Right > 0 ? 1 : -1;
            // two on one side do not land on top of each other
            // beside their own door, else across, else behind the car; a wall or another vehicle is never stood in
            var at = car.ToWorld((place.Along - 0.3 * i, side * (spec.Width / 2 + 0.9)));
            if (vehicles.Blocked(car, at)) at = car.ToWorld((place.Along - 0.3 * i, -side * (spec.Width / 2 + 0.9)));
            if (vehicles.Blocked(car, at)) at = car.ToWorld((-spec.Length / 2 - 0.9 - 0.6 * i, 0));
            if (vehicles.Blocked(car, at)) continue;
            walkers.Bail(at.X, at.Y, due.Heading + side * Math.PI / 2, i == 0 ? due.Variant : Occupants.Seed(due.Variant, i), due.Threat, context);
        }
    }

    private static long Ticks(double seconds) => (long)Math.Round(seconds / Simulation.TickSeconds);
}
