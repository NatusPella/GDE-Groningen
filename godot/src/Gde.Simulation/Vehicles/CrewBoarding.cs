using Gde.Core;

namespace Gde.Vehicles;

/// <summary>
/// The people of the world who belong to a car (officers, angry drivers): they appear beside one that stands and
/// vanish beside it again, and in between a screen plays the chain of <see cref="Boarding"/> (#1533). Every screen
/// works this out from what it draws, so a guest sees the same without a message of its own.
/// </summary>
public sealed class CrewBoarding
{
    /// <summary>How far from the middle of a car somebody appears or vanishes to count as getting out or in.</summary>
    public const double Reach = 2.4;

    private sealed class Person
    {
        public WorldPos Last, Other;
        public long Car;
        public int Seat;
        public BoardChain? Chain;
        public double Since;
        public bool Seen;
    }

    private readonly Dictionary<long, Person> _people = [];
    private readonly Dictionary<long, BoardVehicle> _cars = [];
    private readonly List<long> _gone = [];
    // the sample the speed is measured from, and where the car was last round
    private readonly Dictionary<long, (WorldPos At, double Time, double Speed, WorldPos Last, double LastTime)> _moved = [];
    private bool _running;

    /// <summary>A new round: the cars first, then the people, then <see cref="Leaving"/>.</summary>
    public void Begin()
    {
        _cars.Clear();
        foreach (var p in _people.Values) p.Seen = false;
    }

    /// <summary>A car that stands or drives this round; how fast follows from where it was, as a guest knows no more.</summary>
    public void Car(long id, VehicleSpec spec, WorldPos at, double heading, double now)
    {
        if (Boarding.KindOf(spec) == BoardKind.None) return;
        double speed;
        if (!_moved.TryGetValue(id, out var was)) speed = 0;
        // the same place a moment later stands, however short the moment: officers appear on the very tick their car stops
        else if (now > was.LastTime && at.DistanceTo(was.Last) < 0.001) speed = 0;
        else if (now - was.Time < 0.05)
        {
            _moved[id] = (was.At, was.Time, was.Speed, at, now);
            speed = was.Speed;
            _cars[id] = new BoardVehicle(id, spec, at, heading, speed);
            return;
        }
        else speed = at.DistanceTo(was.At) / (now - was.Time);
        _moved[id] = (at, now, speed, at, now);
        _cars[id] = new BoardVehicle(id, spec, at, heading, speed);
    }

    /// <summary>Somebody on foot this round. True while they are getting out: draw them at the pose.</summary>
    /// <param name="own">The car they belong to, or 0 for whichever stands beside them.</param>
    public bool Seen(long id, long own, WorldPos at, double now, out BoardPose pose)
    {
        pose = default;
        if (!_people.TryGetValue(id, out var p))
        {
            _people[id] = p = new Person();
            // whoever stands there when the screen starts did not just get out
            if (_running && Beside(own, at, out var car)) Start(p, false, car, at, now);
        }
        // seen again after vanishing: the getting in is off
        else if (p.Chain is { Exit: false }) p.Chain = null;
        (p.Last, p.Seen) = (at, true);
        if (p.Chain is not { } chain || !_cars.TryGetValue(p.Car, out var vehicle)) return false;
        if (Boarding.Pose(chain, now - p.Since, vehicle, p.Seat, p.Other, out pose)) return true;
        p.Chain = null;
        return false;
    }

    /// <summary>Those who vanished beside a car and are getting in. Ends the round.</summary>
    public void Leaving(double now, List<(long Id, BoardPose Pose)> into, List<long> done)
    {
        into.Clear();
        done.Clear();
        _gone.Clear();
        foreach (var (id, p) in _people)
        {
            if (p.Seen) continue;
            if (p.Chain is not { Exit: false })
            {
                p.Chain = null;
                if (Beside(0, p.Last, out var car)) Start(p, true, car, p.Last, now);
            }
            if (p.Chain is { } chain && _cars.TryGetValue(p.Car, out var vehicle) && Math.Abs(vehicle.Speed) <= Boarding.GrabSpeed
                && Boarding.Pose(chain, now - p.Since, vehicle, p.Seat, p.Other, out var pose)) into.Add((id, pose));
            else _gone.Add(id);
        }
        foreach (var id in _gone)
        {
            _people.Remove(id);
            done.Add(id);
        }
        foreach (var id in _moved.Keys)
            if (!_cars.ContainsKey(id)) _moved.Remove(id);
        _running = true;
    }

    private bool Beside(long own, WorldPos at, out BoardVehicle car)
    {
        var best = Reach;
        car = default;
        var found = false;
        foreach (var (id, c) in _cars)
        {
            if (own != 0 && id != own || Math.Abs(c.Speed) > Boarding.GrabSpeed) continue;
            var d = c.Position.DistanceTo(at);
            if (d <= best) (best, car, found) = (d, c, true);
        }
        return found;
    }

    private static void Start(Person p, bool getsIn, BoardVehicle car, WorldPos foot, double now)
    {
        var right = -(foot.X - car.Position.X) * Math.Sin(car.Heading) + (foot.Y - car.Position.Y) * Math.Cos(car.Heading);
        var seat = right > 0 ? 1 : 0;
        var door = Boarding.Door(car.Spec, seat);
        var walk = Math.Min(Boarding.LongestWalk, Boarding.Length(Boarding.Way(car, door, foot)) / Boarding.WalkSpeed);
        (p.Car, p.Seat, p.Other, p.Since) = (car.Id, seat, foot, now);
        p.Chain = new BoardChain(!getsIn, walk, door.HasLeaf, door.Tall) { Astep = door.Kind is BoardKind.Step or BoardKind.Edge };
    }
}
