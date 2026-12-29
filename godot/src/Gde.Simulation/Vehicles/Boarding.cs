using Gde.Core;

namespace Gde.Vehicles;

// Getting in and out (#1533; game/js/instapketen.js and vehicledoors.js): nobody appears in a seat. Who gets in walks
// to the door, the door opens, they climb in and the door shuts; getting out is the same the other way round.
// Pure. Points are local to the vehicle: Along towards the nose, Right to the right (as SeatPosition has it).

/// <summary>How somebody gets into this kind of vehicle.</summary>
public enum BoardKind { None, Door, Slide, Climb, Step, Edge, Cabin }

public enum BoardPhase { Approach, DoorOpen, GetIn, DoorShut, GetOut }

/// <summary>The door of one seat. Side -1 is left, +1 right. Sill is the bottom of the leaf, above the ground.</summary>
public readonly record struct DoorSpec(BoardKind Kind, int Side, double Along, double Width, double Sill, double Height, double Half)
{
    public bool HasLeaf => Kind is BoardKind.Door or BoardKind.Slide or BoardKind.Climb;
    public (double Along, double Right) Approach => (Along, Side * (Half + Boarding.Outside));
    public (double Along, double Right) Threshold => (Along, Side * (Half + (HasLeaf ? Boarding.DoorStep : 0.35)));
}

public static class Boarding
{
    public const double Outside = 0.6, DoorStep = 0.42, OpenSeconds = 0.1, SitSeconds = 0.42, ShutSeconds = 0.14, SwingSeconds = 0.22;
    public const double SaddleLift = 0.3, CabinLift = 0.7, GrabSpeed = 0.8, WalkSpeed = 2.2, MostWalk = 1.2, FarthestWalk = 6;

    public static BoardKind KindOf(VehicleSpec spec) => spec.Family switch
    {
        VehicleFamily.Trailer => BoardKind.None,
        VehicleFamily.Boat => BoardKind.Edge,
        VehicleFamily.Plane or VehicleFamily.Helicopter => BoardKind.Cabin,
        VehicleFamily.Bus => BoardKind.Slide,
        VehicleFamily.Bicycle or VehicleFamily.Motorcycle or VehicleFamily.Scooter => BoardKind.Step,
        VehicleFamily.Truck or VehicleFamily.Tractor => BoardKind.Climb,
        _ => spec.Id == "quad" ? BoardKind.Step : BoardKind.Door,
    };

    public static DoorSpec Door(VehicleSpec spec, int seat)
    {
        var kind = KindOf(spec);
        // the driver on the left, the others by the side of their seat; a bus boards on the right
        var side = kind == BoardKind.Slide ? 1 : seat % 2 == 0 ? -1 : 1;
        double half = spec.Width / 2, len = spec.Length;
        return kind switch
        {
            BoardKind.Slide => new(kind, side, len * (seat == 0 ? 0.406 : -0.04), 1.2, 0.35, 2.1, half),
            BoardKind.Climb when spec.Family == VehicleFamily.Tractor => new(kind, side, len * -0.17, 0.9, 1.0, 1.65, half),
            BoardKind.Climb => new(kind, side, len * 0.376, 1.1, 1.15, 1.5, half),
            BoardKind.Door when spec.Seats > 2 => new(kind, side, len * (seat < 2 ? 0.15 : -0.14), 0.8, 0.32, 0.62, half),
            BoardKind.Door => new(kind, side, len * 0.08, 1.0, 0.32, 0.62, half),
            _ => new(kind, side, spec.Family == VehicleFamily.Plane ? 0.15 : 0, 0, 0, 0, spec.Family == VehicleFamily.Plane ? 0.65 : half),
        };
    }

    /// <summary>
    /// Where somebody is at t seconds of a chain. <paramref name="other"/> is where they stood before (in) or end up
    /// (out). False when the chain is over.
    /// </summary>
    public static bool Pose(BoardChain chain, double t, BoardVehicle vehicle, int seat, WorldPos other, out BoardPose pose)
    {
        pose = default;
        if (!chain.At(t, out var phase, out var k)) return false;
        var door = Door(vehicle.Spec, seat);
        // astride a bike in its middle and up on the saddle; up into a cabin
        var astride = door.Kind == BoardKind.Step;
        var sits = vehicle.ToWorld((vehicle.Spec.Seats > 1 && !astride ? door.Along : 0, astride ? 0 : door.Side * vehicle.Spec.Radius / 2));
        sits = sits with { Height = sits.Height + (astride ? SaddleLift : door.Kind == BoardKind.Cabin ? CabinLift : 0) };
        WorldPos approach = vehicle.ToWorld(door.Approach), threshold = vehicle.ToWorld(door.Threshold);
        WorldPos a, b;
        var f = k;
        switch (phase)
        {
            case BoardPhase.Approach: (a, b) = (other, approach); break;
            case BoardPhase.DoorOpen when !chain.Exit: (a, b, f) = (approach, threshold, k / 2); break;
            case BoardPhase.DoorOpen: (a, b, f) = (sits, sits, 0); break;
            case BoardPhase.GetIn: (a, b) = (threshold, sits); break;
            case BoardPhase.GetOut:
                // first out of the seat, then away to where the simulation put them
                var out1 = SitSeconds / (SitSeconds + chain.Walk);
                if (k < out1) (a, b, f) = (sits, threshold, k / out1);
                else (a, b, f) = (threshold, other, (k - out1) / (1 - out1));
                break;
            default: (a, b, f) = chain.Exit ? (other, other, 0) : (sits, sits, 0); break;
        }
        var at = new WorldPos(a.X + (b.X - a.X) * f, a.Y + (b.Y - a.Y) * f, a.Height + (b.Height - a.Height) * f);
        // walking: look where you go; at the door: look at the vehicle
        var walking = phase is BoardPhase.Approach or BoardPhase.GetOut && (a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y) > 0.0025;
        var heading = walking ? Math.Atan2(b.Y - a.Y, b.X - a.X)
            : phase is BoardPhase.GetIn or BoardPhase.DoorShut ? vehicle.Heading
            : vehicle.Heading - door.Side * Math.PI / 2;
        pose = new BoardPose(at, heading, phase, k, vehicle, door, chain.Swing(t)) { Seated = chain.Exit && phase == BoardPhase.DoorOpen };
        return true;
    }
}

/// <summary>One getting in or out, as phases in time. Walk is the time to the door (in) or away from it (out).</summary>
public readonly record struct BoardChain(bool Exit, double Walk, bool Leaf)
{
    private double Open => Leaf ? Boarding.OpenSeconds : 0;
    private double Shut => Leaf ? Boarding.ShutSeconds : 0;
    public double Duration => Exit ? Open + Boarding.SitSeconds + Walk + Shut : Walk + Open + Boarding.SitSeconds + Shut;

    /// <summary>The phase at t seconds and how far it is (0 to 1). False when the chain is over.</summary>
    public bool At(double t, out BoardPhase phase, out double progress)
    {
        (phase, progress) = (BoardPhase.GetOut, 1);
        if (t < 0 || t >= Duration) return false;
        var from = 0.0;
        bool In(double length, BoardPhase what, ref BoardPhase found, ref double p)
        {
            if (length > 0 && t < from + length)
            {
                (found, p) = (what, (t - from) / length);
                return true;
            }
            from += length;
            return false;
        }
        if (Exit) return In(Open, BoardPhase.DoorOpen, ref phase, ref progress) || In(Boarding.SitSeconds + Walk, BoardPhase.GetOut, ref phase, ref progress)
            || In(Shut, BoardPhase.DoorShut, ref phase, ref progress);
        return In(Walk, BoardPhase.Approach, ref phase, ref progress) || In(Open, BoardPhase.DoorOpen, ref phase, ref progress)
            || In(Boarding.SitSeconds, BoardPhase.GetIn, ref phase, ref progress) || In(Shut, BoardPhase.DoorShut, ref phase, ref progress);
    }

    /// <summary>How far the door is open at t seconds, 0 to 1; it swings in <see cref="Boarding.SwingSeconds"/>.</summary>
    public double Swing(double t)
    {
        if (!Leaf) return 0;
        var opens = Exit ? 0 : Math.Max(0, Walk - 0.12);
        var shuts = Duration - Boarding.ShutSeconds / 2;
        return Math.Clamp(Math.Min((t - opens) / Boarding.SwingSeconds, 1 - (t - shuts) / Boarding.SwingSeconds), 0, 1);
    }
}

/// <summary>A vehicle as one screen sees it: the host's own or a guest's snapshot.</summary>
public readonly record struct BoardVehicle(long Id, VehicleSpec Spec, WorldPos Position, double Heading, double Speed)
{
    public WorldPos ToWorld((double Along, double Right) p)
    {
        double c = Math.Cos(Heading), s = Math.Sin(Heading);
        return new WorldPos(Position.X + c * p.Along - s * p.Right, Position.Y + s * p.Along + c * p.Right, Position.Height);
    }
}

/// <summary>Where somebody getting in or out is: on the ground beside the vehicle, Height above that ground.</summary>
public readonly record struct BoardPose(WorldPos At, double Heading, BoardPhase Phase, double Progress, BoardVehicle Vehicle, DoorSpec Door, double Swing)
{
    /// <summary>Still in the seat while the door opens to get out: standing there would poke through the roof.</summary>
    public bool Seated { get; init; }
}

/// <summary>
/// Sees who sits where, and plays the chain when that changes. Every screen runs its own from what it knows of the
/// seats, so a guest sees everybody get in and out without a message of its own. Ids are players; a passenger of a job
/// has a number below zero.
/// </summary>
public sealed class BoardingWatch
{
    private sealed class Person
    {
        public BoardVehicle? In;
        public int Seat;
        public WorldPos Last;
        public bool Known;
        public BoardChain? Chain;
        public BoardVehicle Vehicle;
        public WorldPos Other;
        public double Since;
    }

    private readonly Dictionary<long, Person> _people = [];

    public void Forget(long id) => _people.Remove(id);

    /// <param name="vehicle">What they sit in, or null on foot.</param>
    /// <param name="at">Where they are on foot; ignored while seated.</param>
    public void Observe(long id, BoardVehicle? vehicle, int seat, WorldPos at, double now)
    {
        if (!_people.TryGetValue(id, out var p)) _people[id] = p = new Person();
        if (p.Known && p.In is null && vehicle is { } into) Start(p, false, into, seat, p.Last, now);
        else if (p.Known && p.In is { } from && vehicle is null) Start(p, true, from, p.Seat, at, now);
        else if (vehicle is { } still && p.Chain is { Exit: false } && p.Vehicle.Id == still.Id) p.Vehicle = still;
        (p.In, p.Seat, p.Known) = (vehicle, vehicle is null ? p.Seat : seat, true);
        if (vehicle is null) p.Last = at;
        if (p.Chain is { } chain && (now - p.Since >= chain.Duration
            // a vehicle that drives off with somebody half in: they grab hold and sit
            || !chain.Exit && Math.Abs(p.Vehicle.Speed) > Boarding.GrabSpeed)) p.Chain = null;
    }

    private static void Start(Person p, bool exit, BoardVehicle vehicle, int seat, WorldPos foot, double now)
    {
        p.Chain = null;
        if (Boarding.KindOf(vehicle.Spec) == BoardKind.None) return;
        var door = Boarding.Door(vehicle.Spec, seat);
        var outside = vehicle.ToWorld(door.Approach);
        var far = Distance(outside, foot);
        // put somewhere else (hospital, journey, load): no walk
        if (far > Boarding.FarthestWalk) return;
        var walk = Math.Min(Boarding.MostWalk, far / Boarding.WalkSpeed);
        // out of a moving vehicle is a jump: no door to stand still by
        var leaf = door.HasLeaf && Math.Abs(vehicle.Speed) <= Boarding.GrabSpeed;
        (p.Chain, p.Vehicle, p.Seat, p.Other, p.Since) = (new BoardChain(exit, walk, leaf), vehicle, seat, foot, now);
    }

    /// <summary>
    /// Somebody is still getting in by a door of this vehicle: the driver does not pull away. A matter of the driver's
    /// own screen, so host and guest drive alike and prediction is not upset.
    /// </summary>
    public bool Holds(long vehicle, double now)
    {
        foreach (var p in _people.Values)
            if (p.Chain is { Exit: false, Leaf: true } chain && p.Vehicle.Id == vehicle && now - p.Since < chain.Duration) return true;
        return false;
    }

    public bool TryPose(long id, double now, out BoardPose pose)
    {
        pose = default;
        if (!_people.TryGetValue(id, out var p) || p.Chain is not { } chain) return false;
        return Boarding.Pose(chain, now - p.Since, p.Vehicle, p.Seat, p.Other, out pose);
    }

    private static double Distance(WorldPos a, WorldPos b) => Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y));
}
