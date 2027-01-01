using Gde.Core;
using Gde.Vehicles;

namespace Gde.Cutscenes;

/// <summary>
/// Nobody in a film appears in or vanishes from a car either (#1533): where the staging hides or shows somebody beside a
/// road vehicle with a door, they walk to it, open it, get in and shut it (or the other way round). All in the film's own
/// frame (f, s), from the staging alone, so every player sees the same.
/// </summary>
public sealed class FilmBoarding
{
    /// <summary>One actor at one door. The chain runs from From; Other is where they stood before (in) or end up (out).</summary>
    public readonly record struct Ride(int Actor, int Prop, int Seat, double From, BoardChain Chain, BoardVehicle Vehicle, WorldPos Other);

    private const double Reach = 4.5, Step = 0.1;
    private readonly List<Ride> _rides = [];
    private readonly List<double> _last = [];

    public IReadOnlyList<Ride> Rides => _rides;

    public FilmBoarding(CutsceneDef def, Choreography staging, VehicleCatalog catalog)
    {
        var cars = new List<(int Prop, VehicleSpec Spec)>();
        for (var i = 0; i < def.Props.Length; i++)
            if (FilmVehicles.Id(def.Props[i].Kind) is { } id && Boarding.Door(catalog[id], 0).HasLeaf) cars.Add((i, catalog[id]));
        if (cars.Count == 0) return;
        for (var a = 0; a < def.Actors.Length; a++)
        {
            var was = staging.Actor(a, 0).Visible;
            for (var t = Step; t <= def.Duration; t += Step)
            {
                var seen = staging.Actor(a, t).Visible;
                if (seen == was) continue;
                was = seen;
                Add(staging, cars, a, t, exit: seen);
            }
        }
    }

    private void Add(Choreography staging, List<(int Prop, VehicleSpec Spec)> cars, int actor, double change, bool exit)
    {
        // where they stand on the screen next to the change
        var foot = staging.Actor(actor, exit ? change : change - Step).At;
        foreach (var (index, spec) in cars)
        {
            var prop = staging.Prop(index, change);
            if (!prop.Visible) continue;
            var vehicle = new BoardVehicle(index, spec, new WorldPos(prop.At.F, prop.At.S, prop.At.H), prop.Facing, 0);
            // the door on their own side, and the next one when somebody is using it
            var right = -(foot.F - prop.At.F) * Math.Sin(prop.Facing) + (foot.S - prop.At.S) * Math.Cos(prop.Facing) > 0;
            var seat = right && Boarding.KindOf(spec) != BoardKind.Slide ? 1 : 0;
            var door = vehicle.ToWorld(Boarding.Door(spec, seat).Approach);
            var far = Math.Sqrt((door.X - foot.F) * (door.X - foot.F) + (door.Y - foot.S) * (door.Y - foot.S));
            if (far > Reach) continue;
            var way = Boarding.Way(vehicle, Boarding.Door(spec, seat), new WorldPos(foot.F, foot.S, prop.At.H));
            var walk = Math.Clamp(Boarding.Length(way) / Boarding.WalkSpeed, 0.3, Boarding.LongestWalk);
            var chain = new BoardChain(exit, walk, true, Boarding.Door(spec, seat).Tall) { Stairs = Boarding.Door(spec, seat).Kind == BoardKind.Stairs };
            var from = exit ? change : change - chain.Duration;
            // too close to the start, or the car is on the move: the staging stays as it is
            if (from < 0 || Moved(staging, index, from, from + chain.Duration - Step)) continue;
            var there = staging.Actor(actor, exit ? from + chain.Duration : from).At;
            _rides.Add(new Ride(actor, index, seat, from, chain, vehicle, new WorldPos(there.F, there.S, prop.At.H)));
            return;
        }
    }

    private static bool Moved(Choreography staging, int prop, double from, double to)
    {
        var a = staging.Prop(prop, from);
        var b = staging.Prop(prop, to);
        return Math.Abs(a.At.F - b.At.F) + Math.Abs(a.At.S - b.At.S) > 0.3;
    }

    /// <summary>The actor at t, when they are at a door then; in the film's frame.</summary>
    public bool TryPose(int actor, double t, out BoardPose pose)
    {
        foreach (var r in _rides)
            if (r.Actor == actor && t >= r.From && Boarding.Pose(r.Chain, t - r.From, r.Vehicle, r.Seat, r.Other, out pose)) return true;
        pose = default;
        return false;
    }
}
