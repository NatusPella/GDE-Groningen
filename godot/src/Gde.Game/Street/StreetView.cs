using Gde.Core;
using Gde.Game.Characters;
using Gde.Traffic;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Street;

/// <summary>What the street shows besides the vehicles: the driver walking off after a car is taken, (wreck smoke is in Effects/VehicleFx).</summary>
public sealed partial class StreetView(GameSession session) : Node3D
{
    private const long Leavers = 1L << 43;
    private const double Protest = 1.6, Gone = 9, Walk = 1.5;

    private readonly List<(WorldPos At, double Heading, int Seed, long Since, long Id)> _leaving = [];
    private long _next;

    /// <summary>The steps of the world: a guest follows those of the host.</summary>
    public Func<long> Time { get; set; } = () => session.Simulation.TickCount;

    /// <summary>A car in the traffic the player stands close enough to and slow enough to take, or null.</summary>
    public long? CarToTake(WorldPos at)
    {
        foreach (var car in session.Traffic.Vehicles)
        {
            double dx = car.Position.X - at.X, dy = car.Position.Y - at.Y;
            if (car.Kind == VehicleKind.Car && car.Speed <= TrafficSystem.TakeSpeed && dx * dx + dy * dy <= TrafficSystem.TakeReach * TrafficSystem.TakeReach)
                return car.Id;
        }
        return null;
    }

    public void Handle(IEvent happened)
    {
        if (happened is not TrafficCarTaken taken) return;
        // out on the driver's side, on the left of the car
        double side = taken.Heading - Math.PI / 2;
        var at = new WorldPos(taken.Where.X + Math.Cos(side) * 1.8, taken.Where.Y + Math.Sin(side) * 1.8, taken.Where.Height);
        _leaving.Add((at, side, taken.Variant, Time(), Leavers + _next++));
        // whoever sat next to the driver gets out on the other side
        var key = (long)(taken.Where.X * 10) * 7919 + (long)(taken.Where.Y * 10) * 104729;
        var riders = Occupants.Passengers(key, Vehicles.TrafficRigs.Of(taken.Variant).Model);
        for (var i = 0; i < riders; i++)
        {
            var right = taken.Heading + Math.PI / 2;
            var seat = new WorldPos(taken.Where.X + Math.Cos(right) * 1.8 - Math.Cos(taken.Heading) * 1.4 * i,
                taken.Where.Y + Math.Sin(right) * 1.8 - Math.Sin(taken.Heading) * 1.4 * i, taken.Where.Height);
            _leaving.Add((seat, right, taken.Variant * 31 + i + 1, Time(), Leavers + _next++));
        }
    }

    /// <summary>The drivers on their way, for this tick: first they shake a fist at the car, then they walk off.</summary>
    public void FillActors(CharacterRenderer people)
    {
        for (var i = _leaving.Count - 1; i >= 0; i--)
        {
            var (at, heading, seed, since, id) = _leaving[i];
            var age = (Time() - since) * Simulation.TickSeconds;
            if (age is > Gone or < 0) { _leaving.RemoveAt(i); continue; }
            var gone = Math.Max(0, age - Protest) * Walk;
            var x = at.X + Math.Cos(heading) * gone;
            var y = at.Y + Math.Sin(heading) * gone;
            var height = at.Height != 0 ? at.Height : session.World.Terrain!.TerrainHeight(x, y);
            var walking = age > Protest;
            people.Set(id, new WorldPos(x, y, height), walking ? heading : heading + Math.PI, walking ? Walk : 0, seed,
                action: walking ? CharacterAction.Move : CharacterAction.Wave);
        }
    }
}
