using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Environment;

namespace Gde.Transit;

/// <summary>
/// A train that is in the world now. The picture places its cars along <see cref="Leg"/>'s path, from
/// Along + HalfLength (the front) back to Along - HalfLength.
/// </summary>
public readonly record struct TrainView(TrainId Id, TrainLeg Leg, double Along, WorldPos Position, double Heading, double Speed, int Station, bool AtStation, bool Ridden)
{
    /// <summary>Standing at a platform: the doors are open and one can get on or off.</summary>
    public bool Boardable => AtStation && Station >= 0;

    /// <summary>One of the trains outside the timetable.</summary>
    public bool Free => Id.Leg < 0;
}

/// <summary>A level crossing: warning lights and bell, and the booms from 0 (up) to 1 (down).</summary>
public readonly record struct CrossingView(CrossingSite Site, bool Warning, double Boom)
{
    public bool StopTraffic => Warning || Boom > 0;
}

public sealed record RiderView(PlayerId Player, TrainId Train, int Destination, bool GettingOff, bool WantsSkip);

/// <summary>
/// Trains over the real track. Without passengers a train is a pure function of the clock and is in the world only around
/// its halts (the game clock runs far faster than a train can drive, as in game/js/trainservice.js). Once someone gets on,
/// that train drives the whole way at a real speed and calls at every station of its run.
/// </summary>
public sealed partial class TrainSystem : ISystem, Gde.Traffic.ILevelCrossings
{
    public const double RideSpeed = 35, RideDwell = 15, BoardReach = 8;
    public const double TopSpeed = 39, CabReach = 6, StopWindow = 25, ExitSpeed = 2;
    private const double Power = 0.9, Brake = 1.4, Drag = 0.05;
    public const double WarnAhead = 14, WarnClear = 8, BoomDelay = 3, BoomDown = 5, BoomUp = 4;
    private const int Capacity = 256;
    private const double SkipLeaves = 12; // seconds of the drive left after a skip

    private sealed class Passenger(PlayerId player, int destination)
    {
        public readonly PlayerId Player = player;
        public int Destination = destination;
        public bool GettingOff, WantsSkip;
    }

    private sealed class Ride
    {
        public required TrainLeg Leg;
        public required TrainId Id;
        public int Day;
        public int Boarded;  // the call where the first passenger got on
        public int Call;     // standing here, or on the way from here
        public bool Moving;
        public double Time;  // moving: since departure; standing: until departure
        public PlayerId? Driver;
        public int Lever;
        public double Along, Speed;  // only used with a driver
        public readonly List<Passenger> Aboard = [];
    }

    private struct Barrier
    {
        public bool Threat, Warning;
        public double For, Boom;
    }

    private readonly TrainPlan _plan;
    private readonly IClock _clock;
    private readonly IWallet? _wallet;
    private readonly List<Ride> _rides = [];
    private readonly TrainView[] _trains = new TrainView[Capacity];
    private readonly double[] _dwellLeft = new double[Capacity];
    private readonly Barrier[] _barriers;
    private int _count;

    public TrainSystem(TrainPlan plan, IClock clock, IWallet? wallet = null)
    {
        (_plan, _clock, _wallet) = (plan, clock, wallet);
        _barriers = new Barrier[plan.Crossings.Count];
    }

    public string Key => "transit.trains";
    public TrainPlan Plan => _plan;

    /// <summary>Every train in the world as of the last tick.</summary>
    public ReadOnlySpan<TrainView> Trains => _trains.AsSpan(0, _count);

    public int CrossingCount => _barriers.Length;
    public CrossingView Crossing(int index) => new(_plan.Crossings[index], _barriers[index].Warning, _barriers[index].Boom);

    private Gde.Traffic.CrossingRoadArea[]? _roadAreas;
    public IReadOnlyList<Gde.Traffic.CrossingRoadArea> Roads => _roadAreas ??= _plan.Crossings
        .SelectMany((site, i) => site.Roads.Select(r => new Gde.Traffic.CrossingRoadArea(i, r.X, r.Y, r.Angle, r.From, r.To, r.Width))).ToArray();
    public bool Closed(int crossing) => _barriers[crossing].Warning || _barriers[crossing].Boom > 0;

    public RiderView? Rider(PlayerId player)
    {
        foreach (var ride in _rides)
            foreach (var p in ride.Aboard)
                if (p.Player == player) return new RiderView(player, ride.Id, p.Destination, p.GettingOff, p.WantsSkip);
        return null;
    }

    /// <summary>A standing train whose cab end is within reach, to take over; null when there is none.</summary>
    public TrainId? CabNear(WorldPos at)
    {
        for (var i = 0; i < _count; i++)
        {
            ref readonly var t = ref _trains[i];
            if (t.Boardable && !t.Ridden && AtCab(t, at)) return t.Id;
        }
        return null;
    }

    private static bool AtCab(in TrainView t, WorldPos at) =>
        t.Leg.Path.At(t.Along + t.Leg.HalfLength).Position.DistanceTo(at) <= BoardReach + CabReach
        || t.Leg.Path.At(t.Along - t.Leg.HalfLength).Position.DistanceTo(at) <= BoardReach + CabReach;

    /// <summary>Holds the power of a driver off, for the doors of a service.</summary>
    public Func<PlayerId, bool>? PowerBlocked { get; set; }

    /// <summary>Holds the brake of a driver on, for the dead man's switch.</summary>
    public Func<PlayerId, bool>? EmergencyBrake { get; set; }

    /// <summary>The run, place and speed of the train this player drives.</summary>
    public bool TryCab(PlayerId player, out TrainLeg leg, out double along, out double speed)
    {
        foreach (var r in _rides)
            if (r.Driver == player)
            {
                (leg, along, speed) = (r.Leg, r.Along, r.Speed);
                return true;
            }
        (leg, along, speed) = (null!, 0, 0);
        return false;
    }

    /// <summary>The speed of the train this player drives, or null.</summary>
    public double? Driving(PlayerId player)
    {
        foreach (var r in _rides)
            if (r.Driver == player) return r.Speed;
        return null;
    }

    /// <summary>The fare over a distance (game/js/stationtravel.js).</summary>
    public static long Fare(double metres) => (long)Math.Clamp(Math.Round(3 + metres / 900, MidpointRounding.AwayFromZero), 4, 8);

    /// <summary>The nearest standing train within reach of a position, for the "get on" prompt.</summary>
    public TrainId? BoardableNear(WorldPos at)
    {
        for (var i = 0; i < _count; i++)
            if (_trains[i] is { Boardable: true, Free: false } && Reaches(_trains[i], at)) return _trains[i].Id;
        return null;
    }

    private static bool Reaches(in TrainView train, WorldPos at)
    {
        var half = train.Leg.HalfLength;
        for (var s = -half; ; s += 6)
        {
            if (train.Leg.Path.At(train.Along + Math.Min(s, half)).Position.DistanceTo(at) <= BoardReach) return true;
            if (s >= half) return false;
        }
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case BoardTrainCommand c: Board(c, context); break;
            case DriveTrainCommand c: Take(c, context); break;
            case ThrottleCommand c:
                foreach (var r in _rides)
                    if (r.Driver == c.Player) r.Lever = Math.Clamp(c.Lever, -3, 4);
                break;
            case LeaveTrainCommand c:
                if (!TryFind(c.Player, out var ride, out var passenger)) return;
                if (ride.Driver == c.Player)
                {
                    if (ride.Speed <= ExitSpeed) StepOut(ride, passenger, context);
                    else context.Publish(new TransitRefused(c.Player, new TextKey("transit.train.stop_first")));
                }
                else if (!ride.Moving && ride.Leg.Calls[ride.Call].Station >= 0) Alight(ride, passenger, context);
                else passenger.GettingOff = true;
                break;
            case SkipRideCommand c:
                if (!TryFind(c.Player, out _, out var asking)) return;
                asking.WantsSkip = true;
                break;
        }
    }

    private bool TryFind(PlayerId player, out Ride ride, out Passenger passenger)
    {
        foreach (var r in _rides)
            foreach (var p in r.Aboard)
                if (p.Player == player)
                {
                    (ride, passenger) = (r, p);
                    return true;
                }
        (ride, passenger) = (null!, null!);
        return false;
    }

    private void Board(BoardTrainCommand command, SimContext context)
    {
        if (TryFind(command.Player, out _, out _) || context.Find(command.Player) is not { } player) return;
        TrainView? found = null;
        for (var i = 0; i < _count; i++)
            if (_trains[i].Id == command.Train) found = _trains[i];
        if (found is { } theirs && RideOf(command.Train) is { Driver: not null } driven)
        {
            BoardDriven(driven, theirs, player, context);
            return;
        }
        if (found is not { Boardable: true, Free: false } train || !Reaches(train, player.Position))
        {
            context.Publish(new TransitRefused(command.Player, new TextKey("transit.train.gone")));
            return;
        }

        var leg = train.Leg;
        var ride = RideOf(train.Id);
        var from = ride?.Call ?? train.Id.Call; // a train under way keeps the id of where it was first boarded
        var target = -1;
        for (var k = from + 1; k < leg.Calls.Length; k++)
        {
            if (leg.Calls[k].Station < 0) continue;
            target = k;
            if (leg.Calls[k].Station == command.Destination) break;
        }
        if (target < 0 || command.Destination >= 0 && leg.Calls[target].Station != command.Destination)
        {
            context.Publish(new TransitRefused(command.Player, new TextKey("transit.train.not_that_way")));
            return;
        }
        var fare = Fare(leg.Calls[target].Along - leg.Calls[from].Along);
        if (_wallet is not null && !_wallet.TrySpend(command.Player, fare, new TextKey("transit.train.ticket"), context))
        {
            context.Publish(new TransitRefused(command.Player, new TextKey("transit.train.no_money")));
            return;
        }

        if (ride is null)
        {
            _rides.Add(ride = new Ride
            {
                Leg = leg, Id = train.Id, Day = _clock.Day, Boarded = from, Call = from,
                Time = Math.Max(RideDwell, _dwellLeft[IndexOf(train.Id)]),
            });
        }
        ride.Aboard.Add(new Passenger(command.Player, command.Destination));
        context.Publish(new TrainBoarded(command.Player, ride.Id));
        Carry(ride, context);
    }

    // along on the train another player drives (the train roles of game/js): no ticket; the first one aboard is the conductor
    private void BoardDriven(Ride ride, TrainView train, Player player, SimContext context)
    {
        if (train.Speed > ExitSpeed || !Reaches(train, player.Position))
        {
            context.Publish(new TransitRefused(player.Id, new TextKey("transit.train.gone")));
            return;
        }
        ride.Aboard.Add(new Passenger(player.Id, -1));
        context.Publish(new TrainBoarded(player.Id, ride.Id));
        context.Publish(new TrainRole(player.Id, player.Id == ConductorOf(ride)));
        Carry(ride, context);
    }

    private static PlayerId? ConductorOf(Ride ride)
    {
        if (ride.Driver is null) return null;
        foreach (var p in ride.Aboard)
            if (p.Player != ride.Driver) return p.Player;
        return null;
    }

    /// <summary>Who holds the lever of this train, if a player does.</summary>
    public PlayerId? DriverOf(TrainId train) => RideOf(train)?.Driver;

    private void Take(DriveTrainCommand command, SimContext context)
    {
        if (TryFind(command.Player, out _, out _) || context.Find(command.Player) is not { } player) return;
        TrainView? found = null;
        for (var i = 0; i < _count; i++)
            if (_trains[i].Id == command.Train) found = _trains[i];
        if (found is not { Boardable: true, Ridden: false } train || !AtCab(train, player.Position))
        {
            context.Publish(new TransitRefused(command.Player, new TextKey("transit.train.gone")));
            return;
        }
        var call = train.Free ? _callAt[IndexOf(train.Id)] : train.Id.Call;
        var ride = new Ride
        {
            Leg = train.Leg, Id = train.Id, Day = _clock.Day, Boarded = call, Call = call,
            Driver = command.Player, Along = train.Along,
        };
        ride.Aboard.Add(new Passenger(command.Player, -1));
        _rides.Add(ride);
        context.Publish(new TrainTaken(command.Player, ride.Id));
        // taking a train is theft
        context.Publish(new Gde.Story.StoryWanted(command.Player, 2));
        Carry(ride, context);
    }

    private void StepOut(Ride ride, Passenger passenger, SimContext context)
    {
        ride.Aboard.Remove(passenger);
        ride.Driver = null;
        if (context.Find(passenger.Player) is { } player)
        {
            var (at, heading) = ride.Leg.Path.At(ride.Along);
            player.Position = new WorldPos(at.X - Math.Sin(heading) * 4, at.Y + Math.Cos(heading) * 4);
        }
        context.Publish(new TrainAlighted(passenger.Player, ride.Moving ? -1 : ride.Leg.Calls[ride.Call].Station));
    }

    // the lever, not the timetable; a stop beside a platform counts as a call there
    private void DriveByHand(Ride ride, SimContext context)
    {
        var dt = context.Delta;
        // four notches of power, three of braking
        var push = ride.Lever > 0 && PowerBlocked?.Invoke(ride.Driver!.Value) != true ? Power * ride.Lever / 4 : ride.Lever < 0 ? Brake * ride.Lever / 3 : -Drag;
        if (EmergencyBrake?.Invoke(ride.Driver!.Value) == true) push = -Brake;
        ride.Speed = Math.Clamp(ride.Speed + push * dt, 0, TopSpeed);
        Signal(ride, context);
        ride.Along = Math.Min(ride.Along + ride.Speed * dt, ride.Leg.Path.Length);
        if (ride.Along >= ride.Leg.Path.Length) ride.Speed = 0;
        while (NextStation(ride.Leg, ride.Call) is var next and >= 0 && ride.Along > ride.Leg.Calls[next].Along + StopWindow) ride.Call = next;
        var station = -1;
        var call = NextStation(ride.Leg, ride.Call);
        if (call >= 0 && Math.Abs(ride.Leg.Calls[call].Along - ride.Along) <= StopWindow) station = call;
        var here = Math.Abs(ride.Leg.Calls[ride.Call].Along - ride.Along) <= StopWindow;
        if (station >= 0 && ride.Speed < 0.3)
        {
            ride.Call = station;
            here = true;
            context.Publish(new TrainArrived(ride.Id, ride.Leg.Calls[station].Station));
        }
        ride.Moving = ride.Speed >= 0.3 || !here;
        if (ride.Moving || ride.Leg.Calls[ride.Call].Station < 0) return;
        for (var i = ride.Aboard.Count - 1; i >= 0; i--)
            if (ride.Aboard[i].GettingOff) Alight(ride, ride.Aboard[i], context);
    }

    /// <summary>Block signals (game/js/blokseinen.js): at the stops, and every 900 m on a long stretch.</summary>
    public const double BlockLength = 900, BlockMargin = 30;

    /// <summary>Whether another train is on the track between <paramref name="from"/> and <paramref name="to"/>.</summary>
    public static bool BlockTaken(Route path, double from, double to, TrainId self, ReadOnlySpan<TrainView> trains)
    {
        const double step = 10;
        for (var along = from; along <= to + step;)
        {
            var (at, _) = path.At(Math.Min(along, path.Length));
            var nearest = double.MaxValue;
            foreach (var other in trains)
                if (other.Id != self) nearest = Math.Min(nearest, other.Position.DistanceTo(at));
            if (nearest <= BlockMargin) return true;
            // A block can be kilometres long and this is asked every frame. The track is never shorter than the straight
            // line, so while the nearest train is far off, the samples that cannot be within the margin are left out.
            if (nearest == double.MaxValue) return false;
            along += step * Math.Max(1, Math.Floor((nearest - BlockMargin) / step));
        }
        return false;
    }

    /// <summary>The first signal ahead of a train at this spot: the next stop, or the next whole step between two stops.</summary>
    public static double NextSignal(IReadOnlyList<PlannedCall> calls, double length, double along)
    {
        double from = 0, to = length;
        foreach (var call in calls)
        {
            if (call.Along <= along + 1) from = Math.Max(from, call.Along);
            else to = Math.Min(to, call.Along);
        }
        var parts = (int)((to - from) / BlockLength) + 1;
        for (var i = 1; i < parts; i++)
            if (from + (to - from) * i / parts > along + 1) return from + (to - from) * i / parts;
        return to;
    }

    // another train in the block behind the next signal holds this one in front of it
    private void Signal(Ride ride, SimContext context)
    {
        var signal = NextSignal(ride.Leg.Calls, ride.Leg.Path.Length, ride.Along);
        var gap = signal - ride.Along;
        if (signal >= ride.Leg.Path.Length || gap > ride.Speed * ride.Speed / (2 * Brake) + 60) return;
        var next = NextSignal(ride.Leg.Calls, ride.Leg.Path.Length, signal);
        if (!BlockTaken(ride, signal, next)) return;
        var allowed = Math.Sqrt(2 * Brake * Math.Max(0, gap - 2));
        if (ride.Speed <= allowed) return;
        ride.Speed = allowed;
        if (context.Tick % 90 == 0 && ride.Driver is { } driver) context.Publish(new SignalHeld(driver));
    }

    private bool BlockTaken(Ride ride, double from, double to)
    {
        for (var along = from; along <= to + 10; along += 10)
        {
            var (at, _) = ride.Leg.Path.At(Math.Min(along, ride.Leg.Path.Length));
            for (var i = 0; i < _count; i++)
                if (_trains[i].Id != ride.Id && _trains[i].Position.DistanceTo(at) <= BlockMargin) return true;
        }
        return false;
    }

    private int IndexOf(TrainId id)
    {
        for (var i = 0; i < _count; i++)
            if (_trains[i].Id == id) return i;
        return 0;
    }

    private Ride? RideOf(TrainId id)
    {
        foreach (var ride in _rides)
            if (ride.Id == id) return ride;
        return null;
    }

    private void Alight(Ride ride, Passenger passenger, SimContext context)
    {
        ride.Aboard.Remove(passenger);
        var call = ride.Leg.Calls[ride.Call];
        if (context.Find(passenger.Player) is { } player)
        {
            var (at, heading) = ride.Leg.Path.At(call.Along);
            // onto the platform, to the right of the train (y runs south)
            player.Position = new WorldPos(at.X - Math.Sin(heading) * 4, at.Y + Math.Cos(heading) * 4);
        }
        context.Publish(new TrainAlighted(passenger.Player, call.Station));
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not PlayerLeft left || !TryFind(left.Player, out var ride, out var passenger)) return;
        // whoever drops out is put down at the station the train is at or came from
        var call = ride.Call;
        while (call > 0 && ride.Leg.Calls[call].Station < 0) call--;
        var (at, _) = ride.Leg.Path.At(ride.Driver == left.Player ? ride.Along : ride.Leg.Calls[call].Along);
        if (context.Find(left.Player) is { } player) player.Position = at;
        if (ride.Driver == left.Player) ride.Driver = null;
        ride.Aboard.Remove(passenger);
    }

    private static int NextStation(TrainLeg leg, int call)
    {
        for (var k = call + 1; k < leg.Calls.Length; k++)
            if (leg.Calls[k].Station >= 0) return k;
        return -1;
    }

    private void Drive(Ride ride, SimContext context)
    {
        var next = NextStation(ride.Leg, ride.Call);
        if (!ride.Moving)
        {
            // the end of the line, inside the world
            if (next < 0)
            {
                while (ride.Aboard.Count > 0) Alight(ride, ride.Aboard[0], context);
                return;
            }
            ride.Time -= context.Delta;
            if (ride.Time > 0) return;
            context.Publish(new TrainDeparted(ride.Id, ride.Leg.Calls[ride.Call].Station));
            (ride.Moving, ride.Time) = (true, 0);
        }
        var distance = ride.Leg.Calls[next].Along - ride.Leg.Calls[ride.Call].Along;
        var duration = TrainMotion.Duration(distance, RideSpeed);
        ride.Time += context.Delta;
        var skip = true;
        foreach (var p in ride.Aboard) skip &= p.WantsSkip;
        if (skip)
        {
            ride.Time = Math.Max(ride.Time, duration - SkipLeaves);
            foreach (var p in ride.Aboard) p.WantsSkip = false;
        }
        if (ride.Time < duration) return;

        (ride.Moving, ride.Call, ride.Time) = (false, next, RideDwell);
        var station = ride.Leg.Calls[next].Station;
        context.Publish(new TrainArrived(ride.Id, station));
        for (var i = ride.Aboard.Count - 1; i >= 0; i--)
        {
            var p = ride.Aboard[i];
            if (p.GettingOff || p.Destination == station || NextStation(ride.Leg, next) < 0) Alight(ride, p, context);
        }
    }

    private (double Along, double Speed) Where(Ride ride)
    {
        if (ride.Driver is not null) return (ride.Along, ride.Speed);
        var from = ride.Leg.Calls[ride.Call].Along;
        if (!ride.Moving) return (from, 0);
        var (distance, speed) = TrainMotion.Between(ride.Time, ride.Leg.Calls[NextStation(ride.Leg, ride.Call)].Along - from, RideSpeed);
        return (from + distance, speed);
    }

    private void Show(TrainId id, TrainLeg leg, double along, double speed, int station, bool standing, double dwellLeft, bool ridden)
    {
        if (_count == Capacity) return;
        var (position, heading) = leg.Path.At(along);
        _dwellLeft[_count] = dwellLeft;
        _trains[_count++] = new TrainView(id, leg, along, position, heading, speed, station, standing, ridden);
    }

    private void Carry(Ride ride, SimContext context)
    {
        var (position, heading) = ride.Leg.Path.At(Where(ride).Along);
        foreach (var p in ride.Aboard)
            if (context.Find(p.Player) is { } player) (player.Position, player.Heading) = (position, heading);
    }

    private bool Ridden(DayType type, int leg, int call)
    {
        foreach (var ride in _rides)
            if (ride.Id.Type == type && ride.Id.Leg == leg && ride.Day == _clock.Day && call >= ride.Boarded) return true;
        return false;
    }

    /// <summary>The scheduled trains around their halts at this moment.</summary>
    private void Scheduled()
    {
        var type = TrainTimetable.TypeOfDay(_clock.Day);
        var legs = _plan.Legs(type);
        for (var i = 0; i < legs.Count; i++)
        {
            var leg = legs[i];
            var calls = leg.Calls;
            var now = _clock.DaySeconds;
            double start = calls[0].Arrive - TrainPlan.Window, end = calls[^1].Depart + TrainPlan.Window;
            if (now < start) now += DayClock.DaySeconds;      // past midnight, or the entry before it
            else if (now > end) now -= DayClock.DaySeconds;
            if (now < start || now > end) continue;
            for (var k = 0; k < calls.Length; k++)
            {
                var call = calls[k];
                double along = call.Along, speed = 0, left = 0;
                if (now < call.Arrive)
                {
                    var wait = call.Arrive - now;
                    if (k == 0 || wait > TrainPlan.Window) continue;
                    var (distance, v) = TrainMotion.PullAway(wait, TrainPlan.VisitSpeed);
                    (along, speed) = (call.Along - Math.Min(distance, call.Along - calls[k - 1].Along), v);
                }
                else if (now <= call.Depart) left = call.Depart - now;
                else
                {
                    var since = now - call.Depart;
                    if (k == calls.Length - 1 || since > TrainPlan.Window) continue;
                    var (distance, v) = TrainMotion.PullAway(since, TrainPlan.VisitSpeed);
                    (along, speed) = (call.Along + Math.Min(distance, calls[k + 1].Along - call.Along), v);
                }
                if (Ridden(type, i, k)) continue;
                Show(new TrainId(type, i, k), leg, along, speed, call.Station, speed == 0 && now >= call.Arrive && now <= call.Depart, left, false);
            }
        }
    }

    public void Tick(SimContext context)
    {
        for (var i = _rides.Count - 1; i >= 0; i--)
        {
            if (_rides[i].Driver is null) Drive(_rides[i], context);
            else DriveByHand(_rides[i], context);
            if (_rides[i].Aboard.Count == 0) _rides.RemoveAt(i);
        }
        _count = 0;
        foreach (var ride in _rides)
        {
            var (along, speed) = Where(ride);
            // the id a passenger boarded stays the id of the ride
            Show(ride.Id, ride.Leg, along, speed, ride.Moving ? -1 : ride.Leg.Calls[ride.Call].Station, !ride.Moving, ride.Moving ? 0 : ride.Time, true);
            Carry(ride, context);
        }
        Scheduled();
        Roaming(context);
        Guard(context);
    }

    // arms that were driven off, as crossing * Arms + post; they stay off (railway.js snapBoom)
    private const int Arms = 64;
    private const double BoomSolid = 0.6, BoomReach = 30;
    private readonly HashSet<int> _snapped = [];
    private CrossingPost[]?[] _posts = [];

    /// <summary>The arms that are off, for the screen and for guests.</summary>
    public IReadOnlyCollection<int> Snapped => _snapped;
    public bool IsSnapped(int crossing, int post) => _snapped.Contains(crossing * Arms + post);
    public void SnapBoom(int arm) => _snapped.Add(arm);

    /// <summary>A guest takes over which arms are off from the host.</summary>
    public void MirrorSnapped(ReadOnlySpan<int> arms)
    {
        _snapped.Clear();
        foreach (var arm in arms) _snapped.Add(arm);
    }

    /// <summary>The lowered arms within reach of a spot, with their numbers.</summary>
    public int Booms(double x, double y, double radius, Span<Gde.Vehicles.Obstacle> found, Span<int> arms)
    {
        var count = 0;
        if (_posts.Length != _barriers.Length) _posts = new CrossingPost[]?[_barriers.Length];
        for (var c = 0; c < _barriers.Length; c++)
        {
            if (_barriers[c].Boom < BoomSolid) continue;
            var site = _plan.Crossings[c];
            if (Math.Abs(site.X - x) > radius + BoomReach || Math.Abs(site.Y - y) > radius + BoomReach) continue;
            var posts = _posts[c] ??= [.. CrossingLayout.Posts(site)];
            for (var p = 0; p < posts.Length && p < Arms && count < found.Length; p++)
            {
                var post = posts[p];
                if (!post.Boom || IsSnapped(c, p)) continue;
                double cos = Math.Cos(post.BoomAngle), sin = Math.Sin(post.BoomAngle);
                // the pivot stands beside the foot of the post, as the arm is drawn
                double px = post.X - 0.3 * sin, py = post.Y + 0.3 * cos, end = post.BoomLength + 0.1;
                found[count] = new Gde.Vehicles.Obstacle(px + 0.1 * cos, py + 0.1 * sin, px + end * cos, py + end * sin, 0.05);
                arms[count++] = c * Arms + p;
            }
        }
        return count;
    }

    /// <summary>Keeps every crossing closed, to look at one without waiting for a train.</summary>
    public bool HoldClosed { get; set; }

    private void Guard(SimContext context)
    {
        for (var i = 0; i < _barriers.Length; i++) _barriers[i].Threat = HoldClosed;
        for (var i = 0; i < _count; i++)
        {
            ref readonly var train = ref _trains[i];
            var half = train.Leg.HalfLength;
            foreach (var (crossing, at) in train.Leg.Crossings)
            {
                var ahead = at - train.Along;
                if (Math.Abs(ahead) < half + WarnClear)
                {
                    _barriers[crossing].Threat = true;
                    continue;
                }
                if (ahead < 0 || ahead > 600) continue;
                var run = ahead - half;
                var eta = train.AtStation ? _dwellLeft[i] + Math.Sqrt(2 * run / TrainPlan.Acceleration) : run / Math.Max(train.Speed, 2);
                if (eta < WarnAhead) _barriers[crossing].Threat = true;
            }
        }
        for (var i = 0; i < _barriers.Length; i++)
        {
            ref var b = ref _barriers[i];
            if (b.Threat != b.Warning)
            {
                (b.Warning, b.For) = (b.Threat, 0);
                context.Publish(new CrossingChanged(i, b.Warning));
            }
            if (b.Warning)
            {
                b.For += context.Delta;
                if (b.For > BoomDelay) b.Boom = Math.Min(1, b.Boom + context.Delta / BoomDown);
            }
            else b.Boom = Math.Max(0, b.Boom - context.Delta / BoomUp);
        }
    }

    public JsonNode Save()
    {
        var rides = new JsonArray();
        foreach (var r in _rides)
        {
            var aboard = new JsonArray();
            foreach (var p in r.Aboard) aboard.Add(new JsonArray(p.Player.Value, p.Destination, p.GettingOff, p.WantsSkip));
            rides.Add(new JsonObject
            {
                ["type"] = (int)r.Id.Type, ["leg"] = r.Leg.Id, ["from"] = r.Id.Call, ["day"] = r.Day,
                ["call"] = r.Call, ["moving"] = r.Moving, ["time"] = r.Time, ["aboard"] = aboard,
                ["driver"] = r.Driver?.Value ?? -1, ["along"] = r.Along, ["speed"] = r.Speed, ["line"] = r.Id.Leg < 0 ? -1 - r.Id.Leg : -1,
            });
        }
        return new JsonObject { ["rides"] = rides };
    }

    public void Load(JsonNode data)
    {
        _rides.Clear();
        _count = 0;
        Array.Clear(_barriers);
        _snapped.Clear();
        foreach (var n in data["rides"].Items())
        {
            var type = (DayType)n["type"].Int();
            var id = n["leg"].Text();
            var (from, call) = (n["from"].Int(), n["call"].Int());
            var (line, index) = (n["line"].Int(-1), 0);
            TrainLeg? leg = null;
            if (line >= 0)
            {
                if (line < _free.Count) leg = _free[line].Up.Id == id ? _free[line].Up : _free[line].Down.Id == id ? _free[line].Down : null;
                index = -1 - line;
            }
            else
            {
                var legs = _plan.Legs(type);
                while (index < legs.Count && legs[index].Id != id) index++;
                if (index < legs.Count) leg = legs[index];
            }
            if (leg is null || call >= leg.Calls.Length) continue; // another timetable: the ride is lost
            var ride = new Ride
            {
                Leg = leg, Id = new TrainId(type, index, from), Day = n["day"].Int(), Boarded = line >= 0 ? call : from, Call = call,
                Moving = n["moving"].Flag(), Time = n["time"].Num(),
            };
            if (n["driver"].Int(-1) is var driver and >= 0)
                (ride.Driver, ride.Along, ride.Speed) = (new PlayerId(driver), n["along"].Num(), n["speed"].Num());
            foreach (var p in n["aboard"].Items())
                ride.Aboard.Add(new Passenger(new PlayerId(p[0].Int()), p[1].Int())
                {
                    GettingOff = p[2].Flag(), WantsSkip = p[3].Flag(),
                });
            _rides.Add(ride);
        }
    }
}
