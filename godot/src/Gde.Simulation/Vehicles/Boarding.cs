using Gde.Core;

namespace Gde.Vehicles;

// Getting in and out (#1533; game/js/instapketen.js and vehicledoors.js): nobody appears in a seat. Who gets in walks
// to the door, the door opens, they climb in and the door shuts; getting out is the same the other way round.
// Pure. Points are local to the vehicle: Along towards the nose, Right to the right (as SeatPosition has it).

/// <summary>How somebody gets into this kind of vehicle.</summary>
public enum BoardKind { None, Door, Slide, Climb, Step, Edge, Cabin, Stairs }

/// <summary>
/// Leap and Land are leaving something that moves: out of the seat and through the air, then back on the feet. Grab is
/// taking somebody else out of the seat first.
/// </summary>
public enum BoardPhase { Approach, DoorOpen, GetIn, DoorShut, GetOut, Leap, Land, Grab, Away }

/// <summary>The door of one seat. Side -1 is left, +1 right. Sill is the bottom of the leaf, above the ground.</summary>
public readonly record struct DoorSpec(BoardKind Kind, int Side, double Along, double Width, double Sill, double Height, double Half)
{
    public bool HasLeaf => Kind is BoardKind.Door or BoardKind.Slide or BoardKind.Climb or BoardKind.Cabin or BoardKind.Stairs;
    /// <summary>A floor well above the street: up the step first, then in.</summary>
    public bool Tall => Kind is BoardKind.Slide or BoardKind.Climb;
    public (double Along, double Right) Approach => (Along, Side * (Half + (Kind == BoardKind.Stairs ? Boarding.StairRun : Boarding.Outside)));
    public (double Along, double Right) Threshold => (Along, Side * (Half + (HasLeaf ? Boarding.DoorStep : 0.35)));
}

public static class Boarding
{
    public const double Outside = 0.6, DoorStep = 0.42;
    /// <summary>How far the stairs of the airliner reach out from its door, and how long they take with the door.</summary>
    public const double StairRun = 2.8, StairSeconds = 3.4;
    /// <summary>Seconds of the parts of a chain: long enough to see the hand on the handle, short enough to stay fun.</summary>
    public const double OpenSeconds = 0.4, PushSeconds = 0.3, SitSeconds = 0.8, StepSeconds = 0.75, ClimbSeconds = 1.3, ShutSeconds = 0.4, GrabSeconds = 0.65;
    /// <summary>How long a door takes without anybody's hand on it.</summary>
    public const double SwingSeconds = 0.22;
    /// <summary>How much faster a chain runs for somebody who is in a hurry.</summary>
    public const double HurryRate = 3;
    public const double SaddleLift = 0.45, SittingHip = 0.46, GrabSpeed = 0.8, WalkSpeed = 2.2, FarthestWalk = 6;
    /// <summary>The longest a player is left walking to a door: the whole way round a bus.</summary>
    public const double LongestWalk = 9;
    /// <summary>How near the handle of a rear door one stands to mean that door and not the wheel.</summary>
    public const double RearDoorReach = 1.0;
    /// <summary>Out of the seat and back on the feet around a leap; higher above the ground than this is a fall.</summary>
    public const double LeapOutSeconds = 0.2, LeapSeconds = 0.42, LandSeconds = 0.4, FallHeight = 1.5;
    /// <summary>In a bus: up through the door, down into the chair, and how long the one behind waits at the door.</summary>
    public const double AboardSeconds = 0.8, SettleSeconds = 0.5, QueueSeconds = 1.0, QueueBack = 0.7;

    /// <summary>
    /// The way of somebody in a bus from just inside the door to their chair, or to the spot they stood on: over the
    /// doorway to the aisle and along it. The first point is just inside the door, the last the aisle beside the chair.
    /// </summary>
    public static IReadOnlyList<WorldPos> AisleWay(BoardVehicle vehicle, DoorSpec door, int seat, (double Along, double Right)? stood = null)
    {
        var bus = Gde.Transit.BusInterior.Of(vehicle.Spec.Id);
        WorldPos Floor((double Along, double Right) p) => vehicle.ToWorld(p) with { Height = vehicle.Position.Height + Gde.Transit.BusInterior.FloorY };
        var (x, _) = stood is { } at ? at : Gde.Transit.BusInterior.Beside(bus, Math.Clamp(seat, 0, bus.Chairs.Count - 1));
        List<WorldPos> way = [Floor((door.Along, door.Half - 0.35)), Floor((door.Along, 0)), Floor((x, 0))];
        if (stood is { } spot) way.Add(Floor(spot));
        return way;
    }

    /// <summary>
    /// Where one stands to get in: the vehicle itself, but for the airliner the foot of its front door, which lies far
    /// from the middle of the machine (#1988).
    /// </summary>
    public static (double X, double Y) Entry(VehicleSpec spec, double x, double y, double heading)
    {
        if (!spec.Heavy) return (x, y);
        var door = Door(spec, 0);
        double c = Math.Cos(heading), s = Math.Sin(heading);
        return (x + c * door.Along - s * door.Approach.Right, y + s * door.Along + c * door.Approach.Right);
    }

    /// <summary>Metres ahead of the main wheels of the front door of the airliner.</summary>
    public const double AirlinerDoorAlong = 8.45;

    public static BoardKind KindOf(VehicleSpec spec) => spec.Heavy ? BoardKind.Stairs : spec.Family switch
    {
        VehicleFamily.Trailer => BoardKind.None,
        VehicleFamily.Boat => BoardKind.Edge,
        VehicleFamily.Plane or VehicleFamily.Helicopter => BoardKind.Cabin,
        VehicleFamily.Bus => BoardKind.Slide,
        VehicleFamily.Bicycle or VehicleFamily.Motorcycle or VehicleFamily.Scooter => BoardKind.Step,
        VehicleFamily.Truck or VehicleFamily.Tractor => BoardKind.Climb,
        _ => spec.Id == "quad" ? BoardKind.Step : BoardKind.Door,
    };

    /// <summary>A kick scooter or a paddle board is stood on, at this height, not sat on.</summary>
    public const double BoardHeight = 0.18;
    public static bool Stands(VehicleSpec spec) => spec.Id is "brommer" or "deelstep" or "boot-sup" or "boot-supWit";

    public static DoorSpec Door(VehicleSpec spec, int seat)
    {
        var kind = KindOf(spec);
        // one door for everybody, ahead of the left wing, up its airstair (game: Register/Airliner.cs)
        if (spec.Heavy) return new(BoardKind.Stairs, -1, AirlinerDoorAlong, 1.1, 1.9, 1.85, 1.45);
        double half = spec.Width / 2, len = spec.Length;
        // the door belongs to the seat: its middle a little ahead of the hip
        var places = Gde.Traffic.Occupants.Places(spec);
        // the driver on the left, the others by the side their seat is on; a bus boards on the right
        // a bus: in by the door nearest its chair, and down the aisle from there
        if (kind == BoardKind.Slide)
        {
            var bus = Gde.Transit.BusInterior.Of(spec.Id);
            return new(kind, 1, bus.DoorFor(Math.Clamp(seat, 0, bus.Chairs.Count - 1)).Middle, 1.2, 0.35, 2.1, half);
        }
        var side = kind == BoardKind.Slide ? 1 : seat < places.Length && Math.Abs(places[seat].Right) > 0.1 ? Math.Sign(places[seat].Right) : seat % 2 == 0 ? -1 : 1;
        double? hip = seat < places.Length ? places[seat].Along : null;
        return kind switch
        {
            BoardKind.Climb when spec.Family == VehicleFamily.Tractor => new(kind, side, (hip - 0.05) ?? len * -0.17, 0.9, 1.0, 1.65, half),
            BoardKind.Climb => new(kind, side, (hip + 0.15) ?? len * 0.376, 1.1, 1.15, 1.5, half),
            BoardKind.Door when spec.Seats > 2 => new(kind, side, (hip + 0.22) ?? len * (seat < 2 ? 0.15 : -0.14), 0.8, 0.32, 0.62, half),
            BoardKind.Door => new(kind, side, len * 0.08, 1.0, 0.32, 0.62, half),
            // the side of the cockpit of the plane under its canopy, the glazed door of the helicopter
            BoardKind.Cabin => spec.Family == VehicleFamily.Plane ? new(kind, side, 0, 0.8, 1.05, 0.94, 0.65) : new(kind, side, 0.55, 0.9, 1.05, 0.95, half),
            _ => new(kind, side, 0, 0, 0, 0, half),
        };
    }

    /// <summary>
    /// Where the body is when seated, on the ground plane and above it: the place the vehicle draws them in, so that
    /// nobody jumps when the chain is over. Two wheelers have their saddle in the middle.
    /// </summary>
    public static WorldPos Seat(BoardVehicle vehicle, int seat)
    {
        var places = Gde.Traffic.Occupants.Places(vehicle.Spec);
        if (seat < places.Length && !places[seat].Standing)
        {
            var place = places[seat];
            var at = vehicle.ToWorld((place.Along, place.Right));
            // a saddle is straddled, a chair is sat on
            return at with { Height = at.Height + place.Hip - (place.Astride ? 0.78 : SittingHip) };
        }
        var middle = vehicle.ToWorld((seat < places.Length ? places[seat].Along : 0, 0));
        if (Stands(vehicle.Spec)) return middle with { Height = middle.Height + BoardHeight };
        return middle with { Height = middle.Height + (KindOf(vehicle.Spec) == BoardKind.Step ? SaddleLift : 0) };
    }

    /// <summary>The seconds from the doorstep of a bus to this chair (or back from where one stood).</summary>
    public static double AboardTime(BoardVehicle vehicle, DoorSpec door, int seat, (double Along, double Right)? stood = null) =>
        AboardSeconds + Length(AisleWay(vehicle, door, seat, stood)) / Gde.Transit.BusInterior.WalkSpeed + SettleSeconds;

    /// <summary>The way on foot between a spot and the door: the shortest that goes round the body, never through it.</summary>
    public static IReadOnlyList<WorldPos> Way(BoardVehicle vehicle, DoorSpec door, WorldPos foot)
    {
        var approach = vehicle.ToWorld(door.Approach);
        // astride and over a gunwale nothing is in the way
        if (!door.HasLeaf) return [foot, approach];
        var from = Local(vehicle, foot);
        var to = door.Approach;
        double length = vehicle.Spec.Length / 2, half = door.Half;
        bool Clear((double Along, double Right) a, (double Along, double Right) b) => !Crosses(a, b, length - 0.02, half - 0.02);
        if (Clear(from, to)) return [foot, approach];
        double end = length + 0.55, wide = half + Outside;
        ReadOnlySpan<(double Along, double Right)> corners = [(end, -wide), (end, wide), (-end, -wide), (-end, wide)];
        static double Far((double Along, double Right) a, (double Along, double Right) b) => Math.Sqrt((a.Along - b.Along) * (a.Along - b.Along) + (a.Right - b.Right) * (a.Right - b.Right));
        var best = double.MaxValue;
        (int First, int Second) via = (-1, -1);
        for (var i = 0; i < corners.Length; i++)
        {
            if (!Clear(from, corners[i])) continue;
            if (Clear(corners[i], to) && Far(from, corners[i]) + Far(corners[i], to) is var one && one < best) (best, via) = (one, (i, -1));
            for (var j = 0; j < corners.Length; j++)
                if (i != j && Clear(corners[i], corners[j]) && Clear(corners[j], to)
                    && Far(from, corners[i]) + Far(corners[i], corners[j]) + Far(corners[j], to) is var two && two < best) (best, via) = (two, (i, j));
        }
        // standing inside the body already: straight out
        if (via.First < 0) return [foot, approach];
        return via.Second < 0 ? [foot, vehicle.ToWorld(corners[via.First]), approach]
            : [foot, vehicle.ToWorld(corners[via.First]), vehicle.ToWorld(corners[via.Second]), approach];
    }

    internal static (double Along, double Right) Local(BoardVehicle vehicle, WorldPos p)
    {
        double c = Math.Cos(vehicle.Heading), s = Math.Sin(vehicle.Heading), dx = p.X - vehicle.Position.X, dy = p.Y - vehicle.Position.Y;
        return (c * dx + s * dy, -s * dx + c * dy);
    }

    // whether the straight line between two spots passes through the box of the body
    private static bool Crosses((double Along, double Right) a, (double Along, double Right) b, double length, double half)
    {
        double enter = 0, leave = 1;
        bool Slab(double from, double to, double size)
        {
            if (Math.Abs(to - from) < 1e-9) return Math.Abs(from) < size;
            double one = (-size - from) / (to - from), other = (size - from) / (to - from);
            (enter, leave) = (Math.Max(enter, Math.Min(one, other)), Math.Min(leave, Math.Max(one, other)));
            return leave > enter;
        }
        return Slab(a.Along, b.Along, length) && Slab(a.Right, b.Right, half);
    }

    /// <summary>
    /// The seats of a vehicle that somebody can take. A road vehicle has as many as there are places to be seen in it:
    /// nobody rides unseen behind the bench of a van. A boat or an aircraft takes along all it has room for.
    /// </summary>
    public static int SeatsOf(VehicleSpec spec) =>
        spec.Family is VehicleFamily.Car or VehicleFamily.Truck or VehicleFamily.Bus && Gde.Traffic.Occupants.Places(spec).Length is > 0 and var seen
            ? Math.Min(seen, spec.Seats) : spec.Seats;

    /// <summary>
    /// The seat somebody takes who did not name one, from where they stand in the frame of the vehicle, or -1 when it is
    /// full. The wheel when nobody sits there, unless they stand at a rear door; else the free seat with the nearest door.
    /// </summary>
    public static int SeatFor(BoardVehicle vehicle, WorldPos foot, Func<int, bool> free)
    {
        var spec = vehicle.Spec;
        var places = Gde.Traffic.Occupants.Places(spec);
        double Walk(int seat) => Length(Way(vehicle, Door(spec, seat), foot));
        var seats = SeatsOf(spec);
        if (seats > 0 && free(0))
        {
            if (KindOf(spec) != BoardKind.Door || places.Length < 3) return 0;
            var (_, right) = Local(vehicle, foot);
            var nearest = (Seat: 0, Far: vehicle.ToWorld(Door(spec, 0).Approach).DistanceTo(foot) - 0.2);
            for (var seat = 1; seat < places.Length; seat++)
            {
                var door = Door(spec, seat);
                var far = vehicle.ToWorld(door.Approach).DistanceTo(foot);
                // a rear door, from beside the body on its side
                if (free(seat) && places[seat].Along < places[0].Along - 0.3 && Math.Abs(places[seat].Right) > 0.1 && right * door.Side > door.Half - 0.1
                    && far <= RearDoorReach && far < nearest.Far && far < vehicle.ToWorld(Door(spec, Across(spec, 0)).Approach).DistanceTo(foot) - 0.2) nearest = (seat, far);
            }
            return nearest.Seat;
        }
        var (best, walk) = (-1, double.MaxValue);
        for (var seat = 1; seat < seats; seat++)
        {
            if (!free(seat)) continue;
            // the middle of a bench is the last to fill
            var far = Walk(seat) + (seat < places.Length && Math.Abs(places[seat].Right) < 0.1 && places.Length > 3 ? 20 : 0);
            if (far < walk) (best, walk) = (seat, far);
        }
        return best;
    }

    /// <summary>The seat beside this one, by the door on the other side; the seat itself when there is none.</summary>
    public static int Across(VehicleSpec spec, int seat)
    {
        var places = Gde.Traffic.Occupants.Places(spec);
        for (var other = 0; seat < places.Length && other < places.Length; other++)
            if (other != seat && Math.Abs(places[other].Along - places[seat].Along) < 0.1 && places[other].Right * places[seat].Right < -0.01) return other;
        return seat;
    }

    /// <summary>The metres of a way.</summary>
    public static double Length(IReadOnlyList<WorldPos> way)
    {
        var sum = 0.0;
        for (var i = 1; i < way.Count; i++) sum += Flat(way[i - 1], way[i]);
        return sum;
    }

    private static double Flat(WorldPos a, WorldPos b) => Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y));

    private static WorldPos Lerp(WorldPos a, WorldPos b, double f) =>
        new(a.X + (b.X - a.X) * f, a.Y + (b.Y - a.Y) * f, a.Height + (b.Height - a.Height) * f);

    // a part f of the way, and which way one walks there
    private static (WorldPos At, double? Heading) Along(IReadOnlyList<WorldPos> way, double f)
    {
        var left = Length(way) * Math.Clamp(f, 0, 1);
        for (var i = 1; i < way.Count; i++)
        {
            var leg = Flat(way[i - 1], way[i]);
            if (left <= leg || i == way.Count - 1)
            {
                var at = Lerp(way[i - 1], way[i], leg > 1e-6 ? Math.Min(1, left / leg) : 1);
                return (at, leg > 0.05 ? Math.Atan2(way[i].Y - way[i - 1].Y, way[i].X - way[i - 1].X) : null);
            }
            left -= leg;
        }
        return (way[^1], null);
    }

    private static double Turn(double from, double to, double f) => from + Math.IEEERemainder(to - from, Math.Tau) * Math.Clamp(f, 0, 1);

    /// <summary>
    /// Where somebody is at t seconds of a chain. <paramref name="other"/> is where they stood before (in) or end up
    /// (out). <paramref name="by"/> is the seat whose door is used, when that is not their own. False when the chain is over.
    /// </summary>
    public static bool Pose(BoardChain chain, double t, BoardVehicle vehicle, int seat, WorldPos other, out BoardPose pose, int by = -1,
        (double Along, double Right)? stood = null)
    {
        pose = default;
        if (!chain.At(t, out var phase, out var k)) return false;
        var door = Door(vehicle.Spec, by < 0 ? seat : by);
        var sits = Seat(vehicle, seat);
        WorldPos approach = vehicle.ToWorld(door.Approach), threshold = vehicle.ToWorld(door.Threshold);
        // half in: beside the seat, ducked under the roof or up on the step
        var half = Lerp(threshold, sits, 0.55);
        // ducked under a roof or up on the step of a cab; a saddle is swung onto from the ground beside it
        // under a canopy and a wing one stays low
        half = door.Kind == BoardKind.Step ? threshold : half with { Height = sits.Height + (door.Kind == BoardKind.Climb ? 0.1 : door.Kind == BoardKind.Cabin && vehicle.Spec.Family == VehicleFamily.Plane ? -0.3 : 0) };
        // getting out by hand: in the seat while the door opens, standing at it while it shuts
        BoardPose Rigged(BoardPose plain) => BoardRig.Body(chain, plain.Phase, plain.Progress, vehicle, seat, door, plain.Swing) is { } rig
            ? plain with { Body = rig.Body, At = rig.At, Heading = rig.Heading } : plain;
        // facing into the door, and the way the vehicle faces
        var facing = vehicle.Heading - door.Side * Math.PI / 2;
        // a tall cab: the step is just outside the body, and its floor is where the seat puts the feet
        var foot = vehicle.ToWorld((door.Along, door.Side * (door.Half + 0.2)));
        var floor = foot with { Height = sits.Height };
        WorldPos at;
        var heading = facing;
        var astride = false;
        // a saddle: over it first, then down on it (nobody sits in the air beside a bike); over is 0 beside and 1 on it
        WorldPos Mount(WorldPos over, double part)
        {
            astride = part >= 0.6 && !Stands(vehicle.Spec);
            var flat = Lerp(threshold, sits, part);
            return flat with { Height = threshold.Height + (over.Height - threshold.Height) * Math.Clamp((part - 0.6) / 0.4, 0, 1) };
        }
        // over a rim or a gunwale the body goes up before it comes down
        var rim = door.Kind switch { BoardKind.Edge => 0.45, BoardKind.Cabin => 0.1, _ => 0.0 };
        switch (phase)
        {
            case BoardPhase.Leap:
            {
                var outward = vehicle.Heading + door.Side * Math.PI / 2;
                var lip = Lerp(sits, threshold, 0.7) with { Height = sits.Height + rim };
                var climb = Boarding.LeapOutSeconds / (chain.Duration - Boarding.LandSeconds);
                if (k < climb)
                {
                    var f = k / climb;
                    at = Lerp(sits, lip, f);
                    heading = Turn(vehicle.Heading, outward, f);
                    astride = door.Kind == BoardKind.Step && f < 0.4 && !Stands(vehicle.Spec);
                }
                else
                {
                    var f = (k - climb) / (1 - climb);
                    // what one leaves carries one along; from a saddle one slides off backwards
                    var carry = Math.Min(1.6, Math.Abs(vehicle.Speed) * 0.25) * Math.Sign(vehicle.Speed) * (door.Kind == BoardKind.Step ? -1 : 1);
                    var bend = vehicle.ToWorld((door.Along + carry, door.Side * (door.Half + 0.9)));
                    at = Lerp(Lerp(lip, bend, f), Lerp(bend, other, f), f) with
                    {
                        Height = lip.Height + (other.Height - lip.Height) * f * f + (chain.Fall > 0 ? 0 : 0.35 * Math.Sin(Math.PI * f)),
                    };
                    heading = Turn(outward, vehicle.Heading, f);
                }
                break;
            }
            case BoardPhase.Land: (at, heading) = (other, vehicle.Heading); break;
            case BoardPhase.Approach:
                var way0 = new List<WorldPos>(Way(vehicle, door, other));
                if (chain.Wait > 0)
                {
                    // behind the one at the door, and up to it as soon as there is room
                    var queue = vehicle.ToWorld((door.Approach.Along, door.Approach.Right + door.Side * QueueBack));
                    var spent = k * (chain.Walk + chain.Wait);
                    var step = Math.Clamp(spent - (chain.Walk + chain.Wait - 0.5), 0, 0.5) / 0.5;
                    way0[^1] = queue;
                    (at, var queued) = Along(way0, chain.Walk > 0 ? Math.Min(1, spent / chain.Walk) : 1);
                    if (step > 0) at = Lerp(queue, approach, step);
                    heading = spent < chain.Walk && queued is { } going0 ? going0 : facing;
                    break;
                }
                if (door.Kind == BoardKind.Door)
                {
                    var stand = BoardRig.AtHandle(vehicle.Spec, by < 0 ? seat : by, door);
                    way0[^1] = vehicle.ToWorld(stand);
                }
                (at, var going) = Along(way0, k);
                // the last step turns towards the door
                heading = k < 0.85 && going is { } walk ? walk : Turn(going ?? facing, facing, (k - 0.85) / 0.15);
                break;
            case BoardPhase.DoorOpen when !chain.Exit: at = Lerp(approach, threshold, k / 2); break;
            case BoardPhase.DoorOpen: (at, heading) = (sits, vehicle.Heading); break;
            case BoardPhase.GetIn when chain.Aboard > 0:
            case BoardPhase.GetOut when chain.Aboard > 0:
            {
                var way = AisleWay(vehicle, door, seat, chain.Exit ? stood : null);
                var seated = chain.Exit && stood is not null ? way[^1] : sits;
                // out is in, backwards
                var spent = (chain.Exit ? 1 - k : k) * chain.Aboard;
                var walked = chain.Aboard - AboardSeconds - SettleSeconds;
                double? bearing = null;
                if (spent < AboardSeconds) at = Lerp(threshold, way[0], spent / AboardSeconds);
                else if (spent < AboardSeconds + walked) (at, bearing) = Along(way, (spent - AboardSeconds) / walked);
                else at = Lerp(way[^1], seated, (spent - AboardSeconds - walked) / SettleSeconds);
                heading = bearing is { } walk0 ? chain.Exit ? walk0 + Math.PI : walk0
                    : spent < AboardSeconds ? chain.Exit ? facing + Math.PI : facing : vehicle.Heading;
                break;
            }
            case BoardPhase.GetIn when door.Kind == BoardKind.Stairs:
            {
                var top = vehicle.ToWorld((door.Along, door.Side * (door.Half + 0.3))) with { Height = vehicle.Position.Height + door.Sill };
                var inside = vehicle.ToWorld((door.Along, door.Side * 0.6)) with { Height = top.Height };
                // up the stairs, a moment at the door and in through it; the seat is out of sight from there
                at = k < 0.5 ? Lerp(approach, top, k / 0.5) : k < 0.72 ? top : k < 0.93 ? Lerp(top, inside, (k - 0.72) / 0.21) : sits;
                heading = k < 0.93 ? facing : vehicle.Heading;
                break;
            }
            case BoardPhase.GetOut when door.Kind == BoardKind.Stairs:
            {
                var top = vehicle.ToWorld((door.Along, door.Side * (door.Half + 0.3))) with { Height = vehicle.Position.Height + door.Sill };
                var inside = vehicle.ToWorld((door.Along, door.Side * 0.6)) with { Height = top.Height };
                at = k < 0.18 ? sits : k < 0.45 ? Lerp(inside, top, (k - 0.18) / 0.27) : Lerp(top, approach, (k - 0.45) / 0.55);
                heading = k < 0.18 ? vehicle.Heading : vehicle.Heading + door.Side * Math.PI / 2;
                break;
            }
            case BoardPhase.GetIn when door.Tall:
                // up two steps beside the body, and only then inside
                at = k < 0.65 ? Climb(Lerp(approach, threshold, 0.5), floor, k / 0.65) : Lerp(floor, sits, (k - 0.65) / 0.35);
                heading = Turn(facing, vehicle.Heading, (k - 0.7) / 0.3);
                break;
            case BoardPhase.GetIn when door.Kind == BoardKind.Step:
                at = k < 0.55 ? Lerp(Lerp(approach, threshold, 0.5), threshold, k / 0.55) : Mount(sits, (k - 0.55) / 0.45);
                heading = Turn(facing, vehicle.Heading, (k - 0.3) / 0.5);
                break;
            case BoardPhase.GetIn:
                at = k < 0.55 ? Lerp(Lerp(approach, threshold, 0.5), half, k / 0.55) : Lerp(half, sits, (k - 0.55) / 0.45);
                at = at with { Height = at.Height + rim * Math.Sin(Math.PI * k) };
                heading = Turn(facing, vehicle.Heading, (k - 0.3) / 0.5);
                break;
            case BoardPhase.GetOut:
                // out of the seat
                {
                    var f = k;
                    at = door.Kind == BoardKind.Step ? Mount(sits, 1 - Math.Min(1, f / 0.45))
                        : !door.Tall ? f < 0.45 ? Lerp(sits, half, f / 0.45) : Lerp(half, threshold, (f - 0.45) / 0.55)
                        : f < 0.35 ? Lerp(sits, floor, f / 0.35) : Climb(threshold, floor, 1 - (f - 0.35) / 0.65);
                    at = at with { Height = at.Height + rim * Math.Sin(Math.PI * Math.Min(1, f / 0.9)) };
                    // down a step facing the cab, as one climbs
                    heading = door.Tall ? Turn(vehicle.Heading, facing, f / 0.35) : Turn(vehicle.Heading, vehicle.Heading + door.Side * Math.PI / 2, (f - 0.2) / 0.5);
                }
                break;
            case BoardPhase.Grab: (at, heading) = (threshold, facing); break;
            case BoardPhase.Away:
                var way1 = new List<WorldPos>(Way(vehicle, door, other));
                way1.Reverse();
                way1[0] = door.Kind == BoardKind.Door ? vehicle.ToWorld(BoardRig.AtHandle(vehicle.Spec, by < 0 ? seat : by, door))
                    : door.Kind == BoardKind.Stairs ? approach : threshold;
                (at, var away) = Along(way1, k);
                heading = away ?? vehicle.Heading + door.Side * Math.PI / 2;
                break;
            default: (at, heading) = chain.Exit ? (other, facing) : (sits, vehicle.Heading); break;
        }
        pose = Rigged(new BoardPose(at, heading, phase, k, vehicle, door, chain.Swing(t)) { Seated = chain.Exit && phase == BoardPhase.DoorOpen || chain.Stairs && !chain.Exit && phase == BoardPhase.DoorShut, Astride = astride });
        return true;
    }

    // from the street to the cab floor in two steps: over to the step first, then up
    private static WorldPos Climb(WorldPos ground, WorldPos floor, double f)
    {
        var over = Lerp(ground, floor, Math.Min(1, f * 3));
        var up = Math.Clamp((f - 0.15) / 0.85, 0, 1) * 2;
        var steps = (Math.Floor(up) + Math.Min(1, (up - Math.Floor(up)) * 1.6)) / 2;
        return over with { Height = ground.Height + (floor.Height - ground.Height) * Math.Min(1, steps) };
    }
}

/// <summary>One getting in or out, as phases in time. Walk is the time to the door (in) or away from it (out).</summary>
public readonly record struct BoardChain(bool Exit, double Walk, bool Leaf, bool Tall = false)
{
    /// <summary>Out of something that moves or hangs in the air: a leap instead of the door and the walk.</summary>
    public bool Jump { get; init; }
    /// <summary>Metres to fall before the landing, 0 for a hop.</summary>
    public double Fall { get; init; }
    /// <summary>Somebody else is in the seat and is taken out first.</summary>
    public bool Takes { get; init; }
    /// <summary>A step onto a saddle or over a gunwale instead of sitting down behind a door.</summary>
    public bool Astep { get; init; }
    private double InAir => Math.Max(Boarding.LeapSeconds, Math.Sqrt(2 * Fall / 9.81));

    /// <summary>Up a flight of stairs with the door at the top of it (the airliner).</summary>
    public bool Stairs { get; init; }

    /// <summary>A bus: seconds from the doorstep to the chair, down the aisle; 0 for everything else.</summary>
    public double Aboard { get; init; }
    /// <summary>A bus: seconds behind somebody else at the door.</summary>
    public double Wait { get; init; }

    public double Sit => Aboard > 0 ? Aboard : Stairs ? Boarding.StairSeconds : Tall ? Boarding.ClimbSeconds : Astep ? Boarding.StepSeconds : Boarding.SitSeconds;
    private double Open => Leaf && !Stairs ? Exit ? Boarding.PushSeconds : Boarding.OpenSeconds : 0;
    private double Shut => Leaf ? Boarding.ShutSeconds : 0;
    private double Grab => Takes && !Exit ? Boarding.GrabSeconds : 0;
    public double Duration => Jump ? Boarding.LeapOutSeconds + InAir + Boarding.LandSeconds : Walk + Wait + Open + Grab + Sit + Shut;

    /// <summary>Until this many seconds somebody getting in is not yet in: the vehicle waits for them.</summary>
    public double Boarded => Aboard > 0 && !Exit ? Walk + Wait + Open + Boarding.AboardSeconds + Boarding.SettleSeconds : Duration;

    /// <summary>The phase at t seconds and how far it is (0 to 1). False when the chain is over.</summary>
    public bool At(double t, out BoardPhase phase, out double progress)
    {
        (phase, progress) = (BoardPhase.GetOut, 1);
        if (t < 0 || t >= Duration) return false;
        if (Jump)
        {
            var air = Boarding.LeapOutSeconds + InAir;
            (phase, progress) = t < air ? (BoardPhase.Leap, t / air) : (BoardPhase.Land, (t - air) / Boarding.LandSeconds);
            return true;
        }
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
        if (Exit) return In(Open, BoardPhase.DoorOpen, ref phase, ref progress) || In(Sit, BoardPhase.GetOut, ref phase, ref progress)
            || In(Shut, BoardPhase.DoorShut, ref phase, ref progress) || In(Walk, BoardPhase.Away, ref phase, ref progress);
        return In(Walk + Wait, BoardPhase.Approach, ref phase, ref progress) || In(Open, BoardPhase.DoorOpen, ref phase, ref progress)
            || In(Grab, BoardPhase.Grab, ref phase, ref progress) || In(Sit, BoardPhase.GetIn, ref phase, ref progress) || In(Shut, BoardPhase.DoorShut, ref phase, ref progress);
    }

    /// <summary>How far the door is open at t seconds, 0 to 1: it moves with the hand that opens and shuts it.</summary>
    public double Swing(double t)
    {
        if (!Leaf || !At(t, out var phase, out var k)) return 0;
        static double Ease(double from, double to, double k)
        {
            var f = Math.Clamp((k - from) / (to - from), 0, 1);
            return f * f * (3 - 2 * f);
        }
        // at the top of the stairs: open once there, or first of all on the way out
        if (Stairs && phase is BoardPhase.GetIn or BoardPhase.GetOut) return Exit ? Ease(0, 0.18, k) : Ease(0.52, 0.72, k);
        // the door of a bus shuts behind somebody who is in, not only once they sit down
        if (Aboard > 0 && !Exit && phase is BoardPhase.GetIn or BoardPhase.DoorShut)
            return phase == BoardPhase.DoorShut ? 0 : 1 - Ease(Boarding.AboardSeconds + 0.3, Boarding.AboardSeconds + 0.9, k * Aboard);
        return phase switch
        {
            BoardPhase.Approach or BoardPhase.Away => 0,
            BoardPhase.DoorOpen => Exit ? Ease(0.3, 1, k) : Ease(0.4, 1, k),
            BoardPhase.DoorShut => 1 - (Exit ? Ease(0.3, 0.85, k) : Ease(0.3, 0.85, k)),
            _ => 1,
        };
    }
}

/// <summary>A vehicle as one screen sees it: the host's own or a guest's snapshot.</summary>
public readonly record struct BoardVehicle(long Id, VehicleSpec Spec, WorldPos Position, double Heading, double Speed)
{
    /// <summary>In the water and going down: the way out is by the window.</summary>
    public bool Sunk { get; init; }

    /// <summary>The code of <see cref="VehiclePanels"/>: a door that is off is not opened or shut.</summary>
    public int Panels { get; init; }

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
    /// <summary>Over the saddle of something one sits astride.</summary>
    public bool Astride { get; init; }
    /// <summary>Where hands, feet and hips are; null while walking or in the air.</summary>
    public BoardBody? Body { get; init; }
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
        public int Door;
        public BoardVehicle Vehicle;
        public WorldPos Other;
        public double Since;
        public bool Left;
        public double Takes = double.MinValue, Seen;
        public (double Along, double Right)? Stood;
    }

    private readonly Dictionary<long, Person> _people = [];

    /// <summary>Whether a spot beside a vehicle is taken by a wall or another vehicle; without it every side is free.</summary>
    public Func<BoardVehicle, WorldPos, bool>? Blocked { get; set; }

    /// <summary>
    /// Where a vehicle is now, by its id. Whoever gets out keeps the door of the spot they left; drives the vehicle off
    /// meanwhile, then no door stays behind in the street.
    /// </summary>
    public Func<long, WorldPos?>? Where { get; set; }

    /// <summary>Where somebody stands in the aisle of their bus, in its frame; null in their chair.</summary>
    public Func<long, (double Along, double Right)?>? Standing { get; set; }

    /// <summary>Further than this from where somebody got out and the vehicle has been driven off.</summary>
    private const double DrivenOff = 0.4, WalkedOff = 0.5;

    public void Forget(long id) => _people.Remove(id);

    /// <summary>Who gets in next takes somebody out of that seat first; said within a moment of the seat changing.</summary>
    public void Takes(long id, double now)
    {
        if (!_people.TryGetValue(id, out var p)) _people[id] = p = new Person();
        p.Takes = now;
        if (p.Chain is { Exit: false } chain && now - p.Since < chain.Walk) p.Chain = chain with { Takes = true };
    }

    /// <summary>
    /// Somebody moves or is in danger: a chain runs faster from now on, call it every frame it holds. Walking away
    /// after getting out just stops.
    /// </summary>
    public void Hurry(long id, double now)
    {
        if (!_people.TryGetValue(id, out var p) || p.Chain is not { } chain || chain.Jump) return;
        if (chain.Exit && now - p.Since >= chain.Duration - chain.Walk - 0.05) { p.Chain = null; return; }
        p.Since -= Math.Clamp(now - p.Seen, 0, 0.1) * (Boarding.HurryRate - 1);
        p.Seen = now;
    }

    /// <param name="vehicle">What they sit in, or null on foot.</param>
    /// <param name="at">Where they are on foot; ignored while seated.</param>
    public void Observe(long id, BoardVehicle? vehicle, int seat, WorldPos at, double now)
    {
        if (!_people.TryGetValue(id, out var p)) _people[id] = p = new Person();
        if (p.Known && p.In is null && vehicle is { } into) Start(p, false, into, seat, p.Last, now);
        else if (p.Known && p.In is { } from && vehicle is null) Start(p, true, from, p.Seat, at, now);
        else if (vehicle is { } still && p.Chain is { Exit: false } && p.Vehicle.Id == still.Id) p.Vehicle = still;
        (p.In, p.Seat, p.Known) = (vehicle, vehicle is null ? p.Seat : seat, true);
        // where they stood is where getting out starts
        if (vehicle is not null) p.Stood = Standing?.Invoke(id);
        if (vehicle is null) p.Last = at;
        // walked off after getting out: where they really are wins over the act
        if (p.Chain is { Exit: true, Jump: false } out_ && vehicle is null && Distance(at, p.Other) > WalkedOff) p.Chain = null;
        if (p.Chain is { } chain && (now - p.Since >= chain.Duration
            // a vehicle that drives off with somebody half in: they grab hold and sit
            || !chain.Exit && Math.Abs(p.Vehicle.Speed) > Boarding.GrabSpeed && (chain.Aboard <= 0 || now - p.Since < chain.Boarded))) p.Chain = null;
    }

    private void Start(Person p, bool exit, BoardVehicle vehicle, int seat, WorldPos foot, double now)
    {
        p.Chain = null;
        if (Boarding.KindOf(vehicle.Spec) == BoardKind.None) return;
        var by = seat;
        // got out on the other side (their own was up against something): by the door on that side
        if (exit && Boarding.Door(vehicle.Spec, seat) is { HasLeaf: true, Kind: not BoardKind.Slide } own
            && (-(foot.X - vehicle.Position.X) * Math.Sin(vehicle.Heading) + (foot.Y - vehicle.Position.Y) * Math.Cos(vehicle.Heading)) * own.Side < -own.Half)
            by = Boarding.Across(vehicle.Spec, seat);
        // their own side is up against something: in by the door across and over to their seat
        if (!exit && Blocked is { } taken && Boarding.Door(vehicle.Spec, seat) is { HasLeaf: true, Kind: not BoardKind.Slide } near
            && taken(vehicle, vehicle.ToWorld(near.Approach)) && !taken(vehicle, vehicle.ToWorld(Boarding.Door(vehicle.Spec, Boarding.Across(vehicle.Spec, seat)).Approach)))
            by = Boarding.Across(vehicle.Spec, seat);
        var door = Boarding.Door(vehicle.Spec, by);
        // put somewhere else (hospital, journey, load): no walk
        // measured from the body: the door of a bus lies far from its tail
        var (along, across) = Boarding.Local(vehicle, foot);
        double beyond = Math.Max(0, Math.Abs(along) - vehicle.Spec.Length / 2), beside = Math.Max(0, Math.Abs(across) - door.Half);
        if (Math.Sqrt(beyond * beyond + beside * beside) > Boarding.FarthestWalk) return;
        // at walking speed all the way: nobody slides to a door
        var walk = Math.Min(Boarding.LongestWalk, Boarding.Length(Boarding.Way(vehicle, door, foot)) / Boarding.WalkSpeed);
        // out of a moving or flying vehicle is a jump: no door to stand still by
        var drop = vehicle.Position.Height - foot.Height;
        var jump = exit && (Math.Abs(vehicle.Speed) > Boarding.GrabSpeed || drop > Boarding.FallHeight);
        var chain = new BoardChain(exit, walk, door.HasLeaf && !VehiclePanels.DoorGone(vehicle.Panels, by, door.Side < 0) && !jump && !vehicle.Sunk && Math.Abs(vehicle.Speed) <= Boarding.GrabSpeed, door.Tall && !vehicle.Sunk)
        {
            Jump = jump, Fall = jump && drop > Boarding.FallHeight ? drop : 0, Astep = door.Kind is BoardKind.Step or BoardKind.Edge,
            Takes = !exit && now - p.Takes < 0.5, Stairs = door.Kind == BoardKind.Stairs && !vehicle.Sunk,
        };
        if (!exit) p.Stood = null;
        if (vehicle.Spec.Family == VehicleFamily.Bus && !jump && !vehicle.Sunk)
        {
            chain = chain with
            {
                Aboard = Boarding.AboardTime(vehicle, door, seat, exit ? p.Stood : null),
                Wait = exit ? 0 : Queue(p, vehicle, door, now + walk),
            };
        }
        p.Seen = now;
        (p.Door, p.Left) = (by, false);
        (p.Chain, p.Vehicle, p.Seat, p.Other, p.Since) = (chain, vehicle, seat, foot, now);
    }

    // one after another through a door: who comes after waits until the one before is inside
    private double Queue(Person self, BoardVehicle vehicle, DoorSpec door, double arrive)
    {
        var free = arrive;
        foreach (var other in _people.Values)
            if (other != self && other.Chain is { Exit: false, Aboard: > 0 } chain && other.Vehicle.Id == vehicle.Id
                && Math.Abs(Boarding.Door(other.Vehicle.Spec, other.Door).Along - door.Along) < 0.1)
                free = Math.Max(free, other.Since + chain.Walk + chain.Wait + Boarding.OpenSeconds + Boarding.QueueSeconds);
        return free - arrive;
    }

    /// <summary>
    /// Somebody is still getting in by a door of this vehicle: the driver does not pull away. A matter of the driver's
    /// own screen, so host and guest drive alike and prediction is not upset.
    /// </summary>
    public bool Holds(long vehicle, double now)
    {
        foreach (var p in _people.Values)
            if (p.Chain is { Exit: false, Leaf: true } chain && p.Vehicle.Id == vehicle && now - p.Since < chain.Boarded) return true;
        return false;
    }

    public bool TryPose(long id, double now, out BoardPose pose)
    {
        pose = default;
        if (!_people.TryGetValue(id, out var p) || p.Chain is not { } chain) return false;
        if (!Boarding.Pose(chain, now - p.Since, p.Vehicle, p.Seat, p.Other, out pose, p.Door, p.Stood)) return false;
        p.Left |= chain.Exit && !chain.Jump && Where?.Invoke(p.Vehicle.Id) is { } driven && Distance(driven, p.Vehicle.Position) > DrivenOff;
        if (!p.Left) return true;
        // still in the seat or half out: that place went with the vehicle, they are where the game has them
        if (pose.Phase is BoardPhase.DoorOpen or BoardPhase.GetOut)
        {
            p.Chain = null;
            pose = default;
            return false;
        }
        // already on foot: walk on, without the door of a vehicle that is gone
        pose = pose with { Swing = 0, Body = null };
        return true;
    }

    private static double Distance(WorldPos a, WorldPos b) => Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y));
}
