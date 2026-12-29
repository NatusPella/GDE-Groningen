using Gde.Core;
using Gde.Vehicles;

namespace Gde.Countryside;

/// <summary>Whether the machine of a field is still drawn from the clock, is a vehicle of the simulation, or is gone.</summary>
public enum MachineState : byte { Clock, Real, Gone }

/// <summary>A farmer lost their machine to a player.</summary>
public sealed record FarmMachineTaken(long Key, PlayerId Thief, double X, double Y) : IEvent;

/// <summary>
/// The farm machines of the fields near a player are real vehicles (#1969): the one a farmer works with and the tractor
/// left at the edge of a field. They can be run into and taken (theft, like any vehicle of somebody else) and drive on
/// for whoever took them. Multiplayer: the host runs this, the vehicles and the farmers reach guests in their snapshot.
/// Not saved: the clock brings the machines back.
/// </summary>
public sealed class FarmMachineSystem(CountrysideSystem countryside, VehicleSystem vehicles, ICountrysideEnvironment environment) : ISystem
{
    public const double Real = 90, Release = 130, Forget = 250, ShoutSeconds = 30;
    /// <summary>The budget: no more real field machines than this at once, whatever the number of players and fields.</summary>
    public const int MaxReal = 6;
    private const double Moved = 0.6, Stop = 3.5, Room = 6, HourSeconds = Gde.Environment.DayClock.DaySeconds / 24;
    private static readonly TextKey Shout = new("countryside.farmer.stolen");

    private sealed class Shown
    {
        public required Parcel Parcel;
        public required Vehicle Vehicle;
        public bool Parked;
        public int Day;
        /// <summary>Hours this machine stood still for somebody.</summary>
        public double Lag, X, Y;
        public FarmerView View;
    }

    private readonly record struct Ejected(long Key, double X, double Y, double Heading, double Until);

    private readonly Dictionary<long, Shown> _shown = [];
    private readonly Dictionary<long, (double X, double Y, int Day)> _gone = [];
    private readonly List<Ejected> _ejected = [];
    private readonly List<Parcel> _near = [];
    private readonly List<long> _drop = [];
    private double _seconds;

    /// <summary>Land of a player: no farmer of the countryside works it.</summary>
    public Func<Parcel, bool>? Owned { get; set; }

    public string Key => "countryside.machines";
    public int Count => _shown.Count;

    public MachineState StateOf(long parcel) =>
        _shown.ContainsKey(parcel) ? MachineState.Real : _gone.ContainsKey(parcel) ? MachineState.Gone : MachineState.Clock;

    /// <summary>The farmer's machine as others see it; a parked one counts as gone for who draws the clock.</summary>
    public FarmerView ViewOf(long parcel) => _shown[parcel].View;

    /// <summary>The farmers who stand looking after their machine.</summary>
    public int CopyEjected(double x, double y, double reach, Span<FarmerView> buffer)
    {
        var n = 0;
        foreach (var e in _ejected)
            if (n < buffer.Length && Math.Abs(e.X - x) <= reach && Math.Abs(e.Y - y) <= reach)
                buffer[n++] = new FarmerView(e.Key, FieldTask.None, e.X, e.Y, e.Heading, false, 0);
        return n;
    }

    private static double Nearest(SimContext context, double x, double y)
    {
        var best = double.MaxValue;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected)
                best = Math.Min(best, Math.Max(Math.Abs(players[i].Position.X - x), Math.Abs(players[i].Position.Y - y)));
        return best;
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not FarmMachineTaken taken) return;
        // the farmer jumps off beside it and stays there for a while
        var v = vehicles.VehicleOf(taken.Thief);
        var heading = v?.Heading ?? 0;
        _ejected.Add(new Ejected(taken.Key, taken.X + Math.Sin(heading) * 3, taken.Y - Math.Cos(heading) * 3,
            Math.Atan2(-Math.Cos(heading), -Math.Sin(heading)), _seconds + ShoutSeconds));
        context.Publish(new VehicleNotice(taken.Thief, Shout));
    }

    public void Tick(SimContext context)
    {
        _seconds += context.Delta;
        _drop.Clear();
        foreach (var (key, shown) in _shown) Follow(key, shown, context);
        foreach (var key in _drop) _shown.Remove(key);
        if (context.Tick % 20 != 0) return;
        for (var i = _ejected.Count - 1; i >= 0; i--)
            if (_ejected[i].Until < _seconds) _ejected.RemoveAt(i);
        _drop.Clear();
        foreach (var (key, at) in _gone)
            if (at.Day != environment.Day && Nearest(context, at.X, at.Y) > Forget) _drop.Add(key);
        foreach (var key in _drop) _gone.Remove(key);
        var players = context.Players;
        for (var i = 0; i < players.Count && _shown.Count < MaxReal; i++)
            if (players[i].Connected) Appear(players[i].Position, context);
    }

    private void Follow(long key, Shown shown, SimContext context)
    {
        var v = shown.Vehicle;
        // a loaded save or a reset took it away
        if (vehicles.Find(v.Id) != v)
        {
            _drop.Add(key);
            return;
        }
        if (v.Driver is not null || v.Wrecked || v.Health < 100 || Math.Abs(v.X - shown.X) > Moved || Math.Abs(v.Y - shown.Y) > Moved)
        {
            if (v is { Manned: true, Driver: { } thief }) context.Publish(new FarmMachineTaken(key, thief, shown.X, shown.Y));
            v.Passing = v.Manned = v.Pto = false;
            _gone[key] = (v.X, v.Y, environment.Day);
            _drop.Add(key);
            return;
        }
        var working = !shown.Parked && countryside.Fields.Worked(shown.Parcel, environment.Day, environment.Hour, environment.Wetness);
        if (Nearest(context, v.X, v.Y) > Release || shown.Day != environment.Day || !shown.Parked && !working)
        {
            vehicles.Remove(v.Id);
            _drop.Add(key);
            return;
        }
        if (shown.Parked) return;
        // somebody next to it: the farmer waits
        if (Blocked(v, context))
        {
            shown.Lag += context.Delta / HourSeconds;
            (v.Speed, v.Pto, v.Steer) = (0, false, 0);
            return;
        }
        var pose = countryside.Fields.Pose(shown.Parcel, environment.Day, environment.Hour - shown.Lag, out var speed);
        var setup = FarmRigs.InField(shown.Parcel.Id, pose.Task, pose.Rig, pose.Progress);
        // the front wheels follow the bend of the headland
        v.Steer = Vehicle.SteerOfPath(Math.IEEERemainder(pose.Heading - v.Heading, Math.Tau), speed * context.Delta, v.Spec.Length);
        (v.X, v.Y, v.Heading, v.Speed, v.DriftX, v.DriftY, v.Spin) = (pose.X, pose.Y, pose.Heading, speed, 0, 0, 0);
        (v.Work, v.Load, v.Lowered, v.Pto) = (setup.Work, setup.Load, setup.Lowered, setup.Pto && speed > 0);
        (shown.X, shown.Y, shown.View) = (pose.X, pose.Y, pose with { State = MachineState.Real });
    }

    private bool Blocked(Vehicle own, SimContext context)
    {
        var reach = own.Spec.Length / 2 + Stop;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected && vehicles.VehicleOf(players[i].Id) is null
                && Square(players[i].Position.X - own.X, players[i].Position.Y - own.Y) < reach * reach) return true;
        double fx = Math.Cos(own.Heading), fy = Math.Sin(own.Heading);
        var list = vehicles.Vehicles;
        for (var i = 0; i < list.Count; i++)
        {
            double dx = list[i].X - own.X, dy = list[i].Y - own.Y, along = dx * fx + dy * fy;
            if (list[i] != own && along > 0 && along < reach + list[i].Spec.Length / 2 && Math.Abs(dy * fx - dx * fy) < own.Spec.Width) return true;
        }
        return false;
    }

    private static double Square(double x, double y) => x * x + y * y;

    private void Appear(WorldPos from, SimContext context)
    {
        int day = environment.Day;
        double hour = environment.Hour, wetness = environment.Wetness;
        // a parcel is listed by its box, so its machine can still be out of reach
        countryside.ParcelsNear(from.X, from.Y, Real, _near);
        for (var i = 0; i < _near.Count && _shown.Count < MaxReal; i++)
        {
            var parcel = _near[i];
            if (_shown.ContainsKey(parcel.Id) || _gone.ContainsKey(parcel.Id)) continue;
            var working = parcel.Area >= CountrysideSystem.MinWorkedArea && countryside.Fields.Worked(parcel, day, hour, wetness);
            var parked = working ? null : countryside.Fields.ParkedTractor(parcel, day, hour, wetness);
            if (!working && parked is null) continue;
            var view = working ? countryside.Fields.Pose(parcel, day, hour)
                : new FarmerView(parcel.Id, FieldTask.None, parked!.Value.X, parked.Value.Y, parked.Value.Heading, true, 0, State: MachineState.Gone);
            if (Nearest(context, view.X, view.Y) > Real || Taken(view.X, view.Y) || working && countryside.Grazed(parcel)) continue;
            // no stranger's machine on somebody's own land, also not the drawn one
            if (Owned?.Invoke(parcel) == true)
            {
                _gone[parcel.Id] = (view.X, view.Y, day);
                continue;
            }
            var setup = working ? FarmRigs.InField(parcel.Id, view.Task, view.Rig, view.Progress)
                : new FarmSetup(FarmRigs.SpecOf(FarmRig.Tractor, parcel.Id), 0, 0, false, false);
            var v = vehicles.Spawn(setup.Spec, view.X, view.Y, view.Heading, foreign: true);
            (v.Passing, v.Manned, v.Work, v.Load, v.Lowered, v.Pto) = (true, working, setup.Work, setup.Load, setup.Lowered, setup.Pto);
            _shown[parcel.Id] = new Shown
            {
                Parcel = parcel, Vehicle = v, Parked = !working, Day = day, X = v.X, Y = v.Y,
                View = working ? view with { State = MachineState.Real } : view,
            };
        }
    }

    // not on top of a vehicle that is there already
    private bool Taken(double x, double y)
    {
        var list = vehicles.Vehicles;
        for (var i = 0; i < list.Count; i++)
            if (Math.Abs(list[i].X - x) < Room && Math.Abs(list[i].Y - y) < Room) return true;
        return false;
    }

    public void Reset()
    {
        _shown.Clear();
        _gone.Clear();
        _ejected.Clear();
    }
}
