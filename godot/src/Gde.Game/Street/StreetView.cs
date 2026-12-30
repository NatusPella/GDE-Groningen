using Gde.Core;
using Gde.Game.Characters;
using Gde.Game.VehicleModels;
using Gde.Traffic;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Street;

/// <summary>What the street shows besides the vehicles: the driver who minds losing the car, (wreck smoke is in Effects/VehicleFx).</summary>
public sealed partial class StreetView(GameSession session) : Node3D
{
    private const long Leavers = 1L << 43;
    private const double Protest = 1.6, Gone = 9, Walk = 1.5;

    private readonly List<(WorldPos At, double Heading, int Seed, long Since, long Id, BoardChain Out, BoardVehicle Car, int Rider, Color Paint)> _leaving = [];
    private long _next;
    private readonly List<Victim> _victims = [];
    private VehicleDoorView _doors = null!;

    /// <summary>Where the picture's origin lies in the world.</summary>
    public Func<double> OriginX { get; set; } = () => 0;
    public Func<double> OriginY { get; set; } = () => 0;

    public override void _Ready() => AddChild(_doors = new VehicleDoorView());

    // carjackvictim.js: shake a fist, run after the car, knock when it stands still, then phone and walk off
    private const double Fist = 1.8, ChaseMax = 5, ChaseGiveUp = 28, ChaseSpeed = 4.6, KnockReach = 2.6, Knock = 1.5, Phoning = 3.5, Leaving = 4;

    private sealed class Victim
    {
        public double X, Y, Height, Heading;
        public int Seed;
        public long Since, Last, Id;
        public PlayerId Thief;
        public CharacterAction Act;
        public double Moving, ChaseEnded = -1, Knocked = -1;
        // getting out of the car that is taken, before the fist
        public BoardChain Out;
        public BoardVehicle Car;
        public Color Paint;
    }

    /// <summary>The steps of the world: a guest follows those of the host.</summary>
    public Func<long> Time { get; set; } = () => session.Simulation.TickCount;

    /// <summary>A car in the traffic the player stands close enough to and slow enough to take, or null.</summary>
    public (long Id, bool Bike)? CarToTake(WorldPos at)
    {
        foreach (var car in session.Traffic.Vehicles)
        {
            double dx = car.Position.X - at.X, dy = car.Position.Y - at.Y;
            if (TrafficSystem.Slow(car.Kind, car.Speed) && dx * dx + dy * dy <= TrafficSystem.TakeReach * TrafficSystem.TakeReach)
                return (car.Id, car.Kind == VehicleKind.Bike);
        }
        return null;
    }

    public void Handle(IEvent happened)
    {
        if (happened is not TrafficCarTaken taken) return;
        // out on the driver's side, on the left of the car
        double side = taken.Heading - Math.PI / 2;
        var at = new WorldPos(taken.Where.X + Math.Cos(side) * 1.8, taken.Where.Y + Math.Sin(side) * 1.8, taken.Where.Height);
        var look = TrafficLooks.Of(taken.Bike, taken.Variant);
        var spec = session.VehicleCatalog[taken.Bike ? look.Model : TrafficRigs.Of(taken.Variant).Model];
        var paint = look.Paint;
        var car = new BoardVehicle(0, spec, new WorldPos(taken.Where.X, taken.Where.Y, session.World.Terrain!.GroundHeight(taken.Where.X, taken.Where.Y, taken.Where.Height)), taken.Heading, 0);
        var door = Boarding.Door(spec, 0);
        var walk = Math.Min(Boarding.MostWalk, car.ToWorld(door.Approach).DistanceTo(at) / Boarding.WalkSpeed);
        _victims.Add(new Victim { X = at.X, Y = at.Y, Height = at.Height, Heading = side + Math.PI, Seed = taken.Variant, Since = Time(), Last = Time(), Id = Leavers + _next++, Thief = taken.Player,
            Out = new BoardChain(true, walk, door.HasLeaf), Car = car, Paint = paint > 0 ? Models.PaintColor(paint) : Models.DefaultPaint(spec) });
        // whoever sat next to the driver gets out on the other side
        var key = (long)(taken.Where.X * 10) * 7919 + (long)(taken.Where.Y * 10) * 104729;
        var riders = taken.Bike ? 0 : Occupants.Passengers(key, spec.Id);
        for (var i = 0; i < riders; i++)
        {
            var right = taken.Heading + Math.PI / 2;
            var seat = new WorldPos(taken.Where.X + Math.Cos(right) * 1.8 - Math.Cos(taken.Heading) * 1.4 * i,
                taken.Where.Y + Math.Sin(right) * 1.8 - Math.Sin(taken.Heading) * 1.4 * i, taken.Where.Height);
            var out1 = new BoardChain(true, Math.Min(Boarding.MostWalk, car.ToWorld(Boarding.Door(spec, i + 1).Approach).DistanceTo(seat) / Boarding.WalkSpeed), Boarding.Door(spec, i + 1).HasLeaf);
            var ground = new WorldPos(seat.X, seat.Y, car.Position.Height);
            _leaving.Add((ground, right, taken.Variant * 31 + i + 1, Time(), Leavers + _next++, out1, car, i + 1, _victims[^1].Paint));
        }
    }

    private void FillVictims(CharacterRenderer people)
    {
        for (var i = _victims.Count - 1; i >= 0; i--)
        {
            var v = _victims[i];
            var age = (Time() - v.Since) * Simulation.TickSeconds;
            var step = (Time() - v.Last) * Simulation.TickSeconds;
            v.Last = Time();
            if (Boarding.Pose(v.Out, age, v.Car, 0, new WorldPos(v.X, v.Y, v.Car.Position.Height), out var pose))
            {
                var (act, pace) = VehicleDoorView.ActionOf(pose);
                people.Set(v.Id, pose.At, pose.Heading, pace, v.Seed, action: act);
                _doors.Draw(v.Id, pose, v.Paint, OriginX(), OriginY());
                continue;
            }
            _doors.Drop(v.Id);
            age -= v.Out.Duration;
            if (age < 0 || v.ChaseEnded >= 0 && age > v.ChaseEnded + Phoning + Leaving) { _victims.RemoveAt(i); continue; }
            var car = session.Vehicles.VehicleOf(v.Thief);
            var (dx, dy) = car is null ? (0.0, 0.0) : (car.Position.X - v.X, car.Position.Y - v.Y);
            var distance = Math.Sqrt(dx * dx + dy * dy);
            (v.Act, v.Moving) = (CharacterAction.Wave, 0);
            if (age > Fist && v.ChaseEnded < 0)
            {
                if (car is null || age > Fist + ChaseMax || distance > ChaseGiveUp) v.ChaseEnded = age;
                else if (distance > KnockReach)
                {
                    var move = Math.Min(ChaseSpeed * step, distance - KnockReach);
                    (v.X, v.Y, v.Act, v.Moving) = (v.X + dx / distance * move, v.Y + dy / distance * move, CharacterAction.Move, ChaseSpeed);
                    v.Heading = Math.Atan2(dy, dx);
                }
                else
                {
                    if (v.Knocked < 0) v.Knocked = age;
                    (v.Act, v.Heading) = (CharacterAction.Interact, Math.Atan2(dy, dx));
                    if (age - v.Knocked > Knock) v.ChaseEnded = age;
                }
            }
            else if (v.ChaseEnded >= 0 && age <= v.ChaseEnded + Phoning) v.Act = CharacterAction.Phone;
            else if (v.ChaseEnded >= 0)
            {
                // home on foot, away from where the car went
                if (distance > 0.1) v.Heading = Math.Atan2(-dy, -dx);
                (v.X, v.Y, v.Act, v.Moving) = (v.X + Math.Cos(v.Heading) * Walk * step, v.Y + Math.Sin(v.Heading) * Walk * step, CharacterAction.Move, Walk);
            }
            var height = session.World.Terrain!.GroundHeight(v.X, v.Y, v.Height);
            people.Set(v.Id, new WorldPos(v.X, v.Y, height), v.Heading, v.Moving, v.Seed, action: v.Act);
        }
    }

    /// <summary>The drivers on their way, for this tick: first they shake a fist at the car, then they walk off.</summary>
    public void FillActors(CharacterRenderer people)
    {
        FillVictims(people);
        for (var i = _leaving.Count - 1; i >= 0; i--)
        {
            var (at, heading, seed, since, id, chain, car, rider, paint) = _leaving[i];
            var age = (Time() - since) * Simulation.TickSeconds;
            if (Boarding.Pose(chain, age, car, rider, at, out var pose))
            {
                var (act, pace) = VehicleDoorView.ActionOf(pose);
                people.Set(id, pose.At, pose.Heading, pace, seed, action: act);
                _doors.Draw(id, pose, paint, OriginX(), OriginY());
                continue;
            }
            _doors.Drop(id);
            age -= chain.Duration;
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
