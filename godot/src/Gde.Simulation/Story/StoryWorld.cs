using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Activities;
using Gde.Challenge;
using Gde.Core;
using Gde.Police;
using Gde.Transit;
using Gde.Vehicles;

namespace Gde.Story;

/// <summary>What the presentation draws and prompts for one player's running stage.</summary>
public sealed class StoryGuide
{
    /// <summary>Spots that still ask for something.</summary>
    public List<TaskSpot> Spots { get; } = [];
    public bool PressToAct { get; internal set; }
    /// <summary>The timing meter, 0 to 1, with the zone to press in.</summary>
    public double? Meter { get; internal set; }
    public double ZoneFrom { get; internal set; }
    public double ZoneTo { get; internal set; }
    public EntityId? Vehicle { get; internal set; }
    /// <summary>The thing being chased; it is not a vehicle of the vehicle system.</summary>
    public WorldPos? Target { get; internal set; }
    /// <summary>Metres the target flies above the ground.</summary>
    public double TargetHeight { get; internal set; }
    /// <summary>The instruction of this stage, a text key.</summary>
    public string? Help { get; internal set; }
    /// <summary>Followers, the column, rivals, fatbikes, shells, watchers and crowds of the stage.</summary>
    public List<Mover> Movers { get; } = [];
    /// <summary>How close this player is to being seen, 0 to 1.</summary>
    public double Alert { get; internal set; }
    /// <summary>Whole eggs (or boxes) left and how many there were, while they are aboard.</summary>
    public (int Whole, int Total)? Eggs { get; internal set; }
    /// <summary>Rivals that are already home.</summary>
    public int Home { get; internal set; }
}

/// <summary>
/// Makes the story's signal stages happen in the world: it puts mission vehicles down, moves chase targets,
/// runs the timed actions and reports what players do as <see cref="StorySignal"/>. Add it after the
/// <see cref="StorySystem"/> and the <see cref="VehicleSystem"/>.
/// </summary>
public sealed partial class StoryWorld(StorySystem story, StoryWorldData data, VehicleSystem vehicles) : ISystem
{
    /// <summary>The tasks, shops and landmarks, so a stage can be pointed at (<see cref="StepGoal"/>).</summary>
    public StoryWorldData Data => data;

    private const double ShopReach = 14, LandmarkReach = 40, WakeReach = 80, LeftReach = 250, LeftSeconds = 45, LostSeconds = 20;
    private const double DamagePerImpact = 20;
    private const double HelpZone = 0.08, HomeReach = 60;
    private const int ScanEvery = 10;

    private sealed class State
    {
        public required StoryRun Run;
        public int Stage = -1;
        public TaskDef? Task;
        public EntityId? Vehicle;
        /// <summary>The vehicle the step put down itself, not one a chase ended with.</summary>
        public EntityId? Placed;
        public string? VehicleKey;
        /// <summary>Seconds an activity has been without the vehicle it needs.</summary>
        public double Without;
        public bool Boarded, Reported, Seen;
        public double Away, RailSpeed, Near, Far, Along, TargetX, TargetY, PressedAt = -1;
        public Evening? Arena;
        /// <summary>Side mission rounds hit, or hold lines told.</summary>
        public int Hits;
        public bool Engaged, Close;
        /// <summary>How far the nearest player was when a parked target was first looked at.</summary>
        public double? FirstNearest;
        public readonly HashSet<PlayerId> Airborne = [];
        public Hazards Hazards = null!;
        /// <summary>The vehicle that is chased, when it is a real one.</summary>
        public EntityId? Chased;
        public double Swarming;
        public bool Swarmed;
        /// <summary>Route points already drunk to.</summary>
        public int Drunk;
        public double Shot, Blocked, CloseFor, Misses;
        public int Landed;
        public PlayerId? Engineer;
        public double Throttle;
        public bool Reached, Braking;
        /// <summary>The road the chase of this step takes, kept free of parked cars from the start of the step.</summary>
        public PointDef[]? Route;
        public readonly Dictionary<PlayerId, BuildingVisit> Visits = [];
    }

    private readonly Dictionary<int, State> _states = [];
    private readonly List<int> _ended = [];
    private readonly List<long> _orphans = [];

    /// <summary>Metres from the middle of a chase route that stay free of parked cars; the kerb bays of a street lie at 3.4.</summary>
    public const double RouteClearance = 3;

    public string Key => "story.world";

    /// <summary>Whether this place is on the road of a chase somebody is busy with: nothing is parked there.</summary>
    public bool KeepClear(double x, double y)
    {
        foreach (var state in _states.Values)
            if (state.Route is { } route && OnRoute(route, x, y)) return true;
        return false;
    }

    public static bool OnRoute(PointDef[] path, double x, double y)
    {
        for (var i = 1; i < path.Length; i++)
        {
            double ax = path[i - 1].X, ay = path[i - 1].Y, dx = path[i].X - ax, dy = path[i].Y - ay, l2 = dx * dx + dy * dy;
            var t = l2 > 0 ? Math.Clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1) : 0;
            double ex = x - ax - dx * t, ey = y - ay - dy * t;
            if (ex * ex + ey * ey < RouteClearance * RouteClearance) return true;
        }
        return false;
    }

    /// <summary>The rules of the museum at night, when they are wired in.</summary>
    public HeistSystem? Heist { get; set; }

    /// <summary>A vehicle a running mission put in the world.</summary>
    public bool IsMissionVehicle(EntityId id)
    {
        foreach (var state in _states)
            if (state.Value.Vehicle == id) return true;
        return false;
    }
    /// <summary>A mission vehicle of another story group: this player leaves it alone.</summary>
    internal bool Reserved(EntityId vehicle, PlayerId player)
    {
        foreach (var state in _states.Values)
            if (state.Vehicle == vehicle) return !story.WithRun(state.Run, player);
        return false;
    }

    /// <summary>The roads around the players, for who chases them; without them a chaser follows their trail.</summary>
    public RoadRouter? Roads { get; set; }
    /// <summary>Whether no wall stands between two points.</summary>
    public Func<double, double, double, double, bool>? SightClear { get; set; }
    /// <summary>The way by road between two points, or null while it is not known. Without it the straight line.</summary>
    public Func<PointDef, PointDef, IReadOnlyList<PointDef>?>? RoadPath { get; set; }
    /// <summary>Every solid stack of the story: they stand in the world whether or not its mission runs.</summary>
    public IEnumerable<BlockDef> Blocks => data.Tasks.Values.SelectMany(t => t.Blocks);

    public void Reset()
    {
        _states.Clear();
        _orphans.Clear();
        _crouching.Clear();
        _drunk.Clear();
        HostTick = null;
    }

    /// <summary>Running missions are not restored, so their vehicles are cleared away after a load.</summary>
    public JsonNode Save()
    {
        var list = new JsonArray();
        foreach (var s in _states.Values)
        {
            if (s.Vehicle is { } id) list.Add(id.Value);
            if (s.Chased is { } chased) list.Add(chased.Value);
        }
        foreach (var id in _orphans) list.Add(id);
        return new JsonObject { ["vehicles"] = list };
    }

    public void Load(JsonNode node)
    {
        Reset();
        foreach (var id in node["vehicles"].Items()) _orphans.Add(id.Long());
    }

    public void Tick(SimContext context)
    {
        if (_orphans.Count > 0)
        {
            foreach (var id in _orphans) Discard(new EntityId(id));
            _orphans.Clear();
        }
        foreach (var state in _states.Values) state.Seen = false;
        SoberUp(context);
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            if (!players[i].Connected) continue;
            if (story.ActivityOf(players[i].Id) is { Ended: false } activity) Update(activity, context);
            if (story.MissionOf(players[i].Id) is { Ended: false } mission) Update(mission, context);
        }
        _ended.Clear();
        foreach (var (id, state) in _states)
            if (!state.Seen) _ended.Add(id);
        foreach (var id in _ended)
        {
            Drink(_states[id]);
            if (_states[id].Vehicle is { } vehicle) Discard(vehicle);
            if (_states[id].Chased is { } chased) Discard(chased);
            _states.Remove(id);
        }
    }

    private void Discard(EntityId id)
    {
        if (vehicles.Find(id) is not { } v) return;
        // whoever still sits in it keeps it
        foreach (var seat in v.Occupants)
            if (seat is not null) return;
        vehicles.Remove(id);
    }

    private void Update(StoryRun run, SimContext context)
    {
        if (!_states.TryGetValue(run.Id, out var state)) _states[run.Id] = state = new State { Run = run };
        // a run with several members is updated once per tick
        if (state.Seen) return;
        state.Seen = true;
        if (state.Stage != run.Stage)
        {
            Drink(state);
            Enter(state, context);
        }
        Drink(state);
        var stage = run.Current;
        Guard(state, context);
        Hazard(state, stage, context);
        if (state.Task?.Type == TaskKind.Ticks) Ticks(state, context);
        if (stage is not { Kind: StageKind.Signal, Signal: { } signal }) return;

        switch (state.Task?.Type)
        {
            case TaskKind.Board: Board(state, signal, context); break;
            case TaskKind.Visit: Visit(state, signal, context); break;
            case TaskKind.Touch: Touch(state, signal, context); break;
            case TaskKind.Follow: Follow(state, signal, context); break;
            case TaskKind.Land or TaskKind.Flight: Fly(state, signal, context); break;
            case TaskKind.Act: Gesture(state, signal, context); break;
            case TaskKind.Rail: Rail(state, signal, context); break;
            default: Watch(state, stage, signal, context); break;
        }
    }

    /// <summary>The kind and variant of the building somebody is in, and whether they stand by an item there.</summary>
    public Func<PlayerId, (string Kind, string? Variant)?>? Indoors { get; set; }
    public Func<PlayerId, string, double, bool>? ByItem { get; set; }

    // every member does the visit themself; the first one through reports it
    private void Visit(State state, string signal, SimContext context)
    {
        var task = state.Task!;
        foreach (var m in state.Run.Members)
        {
            if (context.Find(m) is not { Connected: true }) continue;
            var inside = Indoors?.Invoke(m) is { } at && (task.Building is null || at.Kind == task.Building) && (task.Variant is null || at.Variant == task.Variant);
            var near = inside && task.Item is { } item && (ByItem?.Invoke(m, item, BuildingVisit.NearRadius) ?? false);
            if (!state.Visits.TryGetValue(m, out var visit)) state.Visits[m] = visit = new BuildingVisit();
            if (!visit.Step(task.Aim, task.Seconds, task.Leave, inside, near, context.Delta)) continue;
            state.Visits.Clear();
            Report(state.Run, m, signal, context);
            return;
        }
    }

    // ---- entering a stage

    private void Enter(State state, SimContext context)
    {
        state.Visits.Clear();
        var run = state.Run;
        var first = state.Stage < 0;
        state.Stage = run.Stage;
        state.Task = data.Tasks.GetValueOrDefault($"{run.Step.Id}:{run.Stage}");
        (state.Reported, state.Engaged, state.Close, state.Hits) = (false, false, false, 0);
        state.FirstNearest = null;
        (state.RailSpeed, state.Near, state.Far, state.Along, state.PressedAt) = (0, 0, 0, 0, -1);
        state.Arena = null;
        (state.Shot, state.Blocked, state.CloseFor, state.Misses, state.Landed) = (0, 0, 0, 0, 0);
        (state.Engineer, state.Reached, state.Throttle, state.Braking) = (null, false, 0, false);
        (state.Swarming, state.Swarmed, state.Drunk, state.Without) = (0, false, 0, 0);
        NewStage(state);
        state.Airborne.Clear();
        state.Route = null;
        for (var i = 0; i < run.Step.Stages.Length; i++)
            if (data.Tasks.GetValueOrDefault($"{run.Step.Id}:{i}") is { Type: TaskKind.Follow, Aircraft: false } chase) state.Route = chase.Path;
        // a run split off a mission goes on where its player stands: nothing carries them anywhere
        var forked = first && run.Forked;
        if (state.Task?.Warp is { } warp && !forked) Carry(run, warp, context);
        if (state.Task is { Type: TaskKind.Rounds } rounds && run.Count == 0) Tell(run, rounds.Rounds[0].Text, context);
        if (state.Task is { Type: TaskKind.Follow or TaskKind.Rail } follow) (state.TargetX, state.TargetY) = (follow.Path[0].X, follow.Path[0].Y);

        // the vehicle of this stage, or else the latest one the step brought before it
        var key = run.Step.Id;
        var spec = data.Tasks.GetValueOrDefault(key)?.Vehicle;
        for (var i = 0; i <= run.Stage; i++)
            if (data.Tasks.GetValueOrDefault($"{run.Step.Id}:{i}")?.Vehicle is { } found) (spec, key) = (found, $"{run.Step.Id}:{i}");
        // trying again picks up where the last leg ended, without the long way back
        var back = first && !forked && run.Stage > 0 && run.Step.Kind == StepKind.Mission ? LastPlace(run) : null;
        if (back is not null) Carry(run, back, context);
        if (state.Task?.Lift is { } lift && state.Vehicle is { } flying && vehicles.Find(flying) is { } aircraft)
        {
            (aircraft.X, aircraft.Y, aircraft.Z, aircraft.OnGround) = (lift.X, lift.Y, 60, false);
            foreach (var id in run.Members)
                if (aircraft.SeatOf(id) >= 0 && context.Find(id) is { } rider)
                {
                    rider.Position = aircraft.Position;
                    context.Publish(new StoryCarried(id, rider.Position));
                }
        }
        if (spec is null || state.VehicleKey == key) return;
        // resumed beyond the stage that brought it: it waits next to whoever resumes
        var resumed = first && !forked && run.Stage > 0 && key != $"{run.Step.Id}:{run.Stage}";
        // a boat lies on the spot itself: the quay beside it is no place for it
        if (resumed && back is not null) spec = spec with { X = back.X, Y = back.Y };
        // and finds a vehicle of its own beside them, not at the start of the step
        Place(state, spec, forked || resumed && back is null, context);
        state.VehicleKey = key;
        if (resumed) state.Boarded = false;
    }

    private static PointDef? LastPlace(StoryRun run)
    {
        for (var i = run.Stage - 1; i >= 0; i--)
        {
            var stage = run.Step.Stages[i];
            if (stage.At is { } at) return new PointDef(at.X, at.Y);
            if (stage.Points.Length > 0) return stage.Points[^1];
        }
        return null;
    }

    private void Carry(StoryRun run, PointDef to, SimContext context)
    {
        var offset = 0;
        foreach (var id in run.Members)
        {
            if (context.Find(id) is not { Connected: true } player) continue;
            vehicles.Eject(id, context);
            player.Position = new WorldPos(to.X + offset++, to.Y);
            context.Publish(new StoryCarried(id, player.Position));
        }
    }

    private void Place(State state, TaskVehicle spec, bool besideMember, SimContext context)
    {
        if (state.Vehicle is { } old) Discard(old);
        state.Boarded = false;
        double x, y;
        // whoever starts over beside its own spot finds it there: a boat or a plane cannot lie on the quay
        var atHome = spec.X is { } hx && spec.Y is { } hy && Member(state.Run, context) is { } near && Within(near, hx, hy, HomeReach);
        if ((!besideMember || atHome) && spec.X is { } sx && spec.Y is { } sy) (x, y) = (sx, sy);
        else if (!besideMember && (state.TargetX != 0 || state.TargetY != 0)) (x, y) = (state.TargetX, state.TargetY);
        else
        {
            if (Member(state.Run, context) is not { } member) return;
            (x, y) = (member.Position.X + 3, member.Position.Y);
        }
        var heading = spec.Model == "sloep" && Water is { } water ? BoatHeading.Pick(x, y, spec.Heading, water) : spec.Heading;
        state.Vehicle = state.Placed = vehicles.Spawn(spec.Model, x, y, heading, lent: true).Id;
    }

    private static Player? Member(StoryRun run, SimContext context)
    {
        foreach (var id in run.Members)
            if (context.Find(id) is { Connected: true } player) return player;
        return null;
    }

    private static void Report(StoryRun run, PlayerId player, string signal, SimContext context, int amount = 1, string? subject = null)
    {
        if (context.Find(player) is { } p) context.Publish(new StorySignal(player, signal, amount, subject, p.Position));
    }

    private static bool Within(Player player, double x, double y, double radius)
    {
        double dx = player.Position.X - x, dy = player.Position.Y - y;
        return dx * dx + dy * dy <= radius * radius;
    }

    // ---- the mission vehicle

    private void Guard(State state, SimContext context)
    {
        var run = state.Run;
        if (state.Vehicle is not { } id || Member(run, context) is not { } member) return;
        var v = vehicles.Find(id);
        if (run.Step.Kind != StepKind.Mission)
        {
            Replace(state, v, context);
            return;
        }
        if (v is not null)
            foreach (var m in run.Members)
                if (v.SeatOf(m) >= 0) state.Boarded = true;
        if (run.Current.Kind is StageKind.Scene or StageKind.Choice) return;
        // a step without a rule of its own for this must not wait for ever for a wreck
        if ((v is null || v.Wrecked || v.Disabled) && id == state.Placed && !Ruled(run, v is null ? "vehicle:gone" : "vehicle:wrecked"))
        {
            if (StillNeeded(run)) story.LoseRide(run, context);
            return;
        }
        // lost or written off before anybody got in fails as well: there is nothing left to get into
        if (v is null) Report(run, member.Id, "vehicle:gone", context);
        else if (v.Wrecked || v.Disabled) Report(run, member.Id, "vehicle:wrecked", context);
        else if (state.Boarded)
        {
            var near = false;
            foreach (var m in run.Members)
                if (context.Find(m) is { Connected: true } p && Within(p, v.X, v.Y, LeftReach)) near = true;
            state.Away = near ? 0 : state.Away + context.Delta;
            if (state.Away > LeftSeconds) Report(run, member.Id, "vehicle:left", context);
        }
    }

    private const double ReplaceSeconds = 8;

    private static bool Ruled(StoryRun run, string signal) =>
        run.Step.Fails.Any(f => f.Signal == signal) || run.Current.Fails.Any(f => f.Signal == signal);

    // whether this stage or a later one is still done with the vehicle
    private bool StillNeeded(StoryRun run)
    {
        for (var i = run.Stage; i < run.Step.Stages.Length; i++)
            if (run.Step.Stages[i].Mode is StageMode.Vehicle or StageMode.Boat
                || data.Tasks.GetValueOrDefault($"{run.Step.Id}:{i}") is { Type: TaskKind.Board or TaskKind.Follow or TaskKind.Land or TaskKind.Flight }
                || data.Tasks.GetValueOrDefault($"{run.Step.Id}:{i}") is { Type: TaskKind.Touch, Aircraft: true })
                return true;
        return false;
    }

    // an activity cannot fail: its wrecked or sunk vehicle is replaced once nobody sits in it any more
    private void Replace(State state, Vehicle? v, SimContext context)
    {
        if (v is { Wrecked: false, Disabled: false } || !StillNeeded(state.Run)
            || data.Tasks.GetValueOrDefault(state.VehicleKey ?? "")?.Vehicle is not { } spec)
        {
            state.Without = 0;
            return;
        }
        if ((state.Without += context.Delta) < ReplaceSeconds) return;
        state.Without = 0;
        Place(state, spec, true, context);
    }

    // ---- providers

    private void Board(State state, string signal, SimContext context)
    {
        if (state.Reported || state.Vehicle is not { } id || vehicles.Find(id) is not { } v) return;
        foreach (var m in state.Run.Members)
        {
            if (v.SeatOf(m) < 0) continue;
            state.Reported = true;
            Report(state.Run, m, signal, context);
            return;
        }
    }

    private bool Flying(State state, PlayerId player) =>
        state.Vehicle is { } id && vehicles.VehicleOf(player) is { } v && v.Id == id && !v.OnGround;

    private void Touch(State state, string signal, SimContext context)
    {
        var task = state.Task!;
        var run = state.Run;
        foreach (var m in run.Members)
        {
            if (context.Find(m) is not { Connected: true } p || task.Aircraft && !Flying(state, m)) continue;
            for (var i = 0; i < task.Spots.Length; i++)
            {
                var spot = task.Spots[i];
                if (spot.Id is { } id && run.Seen.Contains(id)) continue;
                if (Within(p, spot.X, spot.Y, spot.Radius) && Through(spot, m, context))
                    Report(run, m, signal, context, subject: spot.Id);
                // gates are flown in order: the ones behind it wait
                if (spot.High > 0) break;
            }
        }
    }

    /// <summary>Terrain height, for the gates in the air.</summary>
    public Func<double, double, double>? Ground { get; set; }
    public Func<double, double, bool>? Water { get; set; }

    // too high or too low is said once per pass, and the gate stays
    private bool Through(TaskSpot spot, PlayerId player, SimContext context)
    {
        if (spot.High <= 0 || Ground is null || vehicles.VehicleOf(player) is not { } craft) return true;
        var above = craft.Z - Ground(craft.X, craft.Y);
        if (above >= spot.Low && above <= spot.High) return true;
        if (context.Tick % 90 == 0)
            context.Publish(new StoryNotice(player, new TextKey(above > spot.High ? "story.world.gate.high" : "story.world.gate.low")));
        return false;
    }

    private void Fly(State state, string signal, SimContext context)
    {
        var task = state.Task!;
        foreach (var m in state.Run.Members)
        {
            var v = vehicles.VehicleOf(m);
            if (v is { Spec.Flies: true, OnGround: false })
            {
                state.Airborne.Add(m);
                continue;
            }
            if (v is not { Spec.Flies: true } || !state.Airborne.Remove(m) || v.Wrecked) continue;
            if (task.Type == TaskKind.Land && (v.Id != state.Vehicle || !Within(context.Find(m)!, task.Spots[0].X, task.Spots[0].Y, task.Spots[0].Radius))) continue;
            Report(state.Run, m, signal, context);
        }
    }

    private void Follow(State state, string signal, SimContext context)
    {
        var task = state.Task!;
        var run = state.Run;
        if (state.Reported) return;
        if (task.Hits > 0) { Chase(state, task, signal, context); return; }
        var nearest = double.MaxValue;
        PlayerId who = default;
        foreach (var m in run.Members)
        {
            if (context.Find(m) is not { Connected: true } p || task.Aircraft && !Flying(state, m)) continue;
            double dx = p.Position.X - state.TargetX, dy = p.Position.Y - state.TargetY, d = Math.Sqrt(dx * dx + dy * dy);
            // under or far over the basket is not near it
            if (task.Height > 0 && vehicles.VehicleOf(m) is { } craft && craft.Z - Height(task, run) is < -5 or > 16) d = Math.Max(d, task.Reach + 1);
            if (d < nearest) (nearest, who) = (d, m);
        }
        if (nearest == double.MaxValue) return;
        var end = task.Path[^1];
        state.Engaged |= nearest <= WakeReach;
        state.Close |= nearest <= WakeReach;
        var arrived = state.Engaged && Advance(state, task.Speed * context.Delta);

        if (task.Race)
        {
            foreach (var m in run.Members)
                if (context.Find(m) is { Connected: true } p && Within(p, end.X, end.Y, task.Reach))
                {
                    state.Reported = true;
                    Report(run, m, signal, context);
                    return;
                }
            if (arrived) Lose(state, who, context);
            return;
        }
        if (task.Escort)
        {
            if (!arrived || nearest > task.Reach) return;
            state.Reported = true;
            Report(run, who, signal, context);
            return;
        }
        state.Near = nearest <= task.Reach ? state.Near + context.Delta : 0;
        if (state.Near >= task.Seconds && state.Engaged)
        {
            state.Reported = true;
            Report(run, who, signal, context);
            return;
        }
        state.Far = state.Close && nearest > task.Lose * (run.Help ? StorySystem.HelpTime : 1) ? state.Far + context.Delta : 0;
        if (state.Far > LostSeconds * (run.Help ? 2 : 1)) Lose(state, who, context);
    }

    private static double Height(TaskDef task, StoryRun run) => task.Height + Math.Sin(run.StageAge * 0.21) * 2.5;

    private const double ParkedWait = 6, ChaseSeconds = 4, BlockSeconds = 2.5, BlockReach = 10, BlockSpeed = 1;

    /// <summary>
    /// A chased vehicle that is really there (missions.js updateChaseStage): it waits until somebody comes close or
    /// hits it, then drives its path. Shooting or ramming it flat, getting in, or holding it up stops it.
    /// </summary>
    private void Chase(State state, TaskDef task, string signal, SimContext context)
    {
        var run = state.Run;
        if (state.Chased is not { } id || vehicles.Find(id) is not { } v)
        {
            if (state.Chased is not null) return;
            var (sx, sy) = (task.Path[0].X, task.Path[0].Y);
            var next = task.Path[1];
            v = vehicles.Spawn(task.Look!, sx, sy, Math.Atan2(next.Y - sy, next.X - sx), lent: true);
            state.Chased = v.Id;
        }
        if (Member(run, context) is not { } any) return;
        var (nearest, who) = (double.MaxValue, any.Id);
        foreach (var m in run.Members)
        {
            if (context.Find(m) is not { Connected: true } p) continue;
            var d = Math.Sqrt((p.Position.X - v.X) * (p.Position.X - v.X) + (p.Position.Y - v.Y) * (p.Position.Y - v.Y));
            if (d < nearest) (nearest, who) = (d, m);
        }
        var hurt = 100 - v.Health;
        if (v.Driver is { } taken)
        {
            if (task.HijackText is { } said)
            {
                run.Tags[StorySystem.Hijacked] = run.Stage;
                context.Publish(new StoryNotice(taken, new TextKey(said)));
            }
            Stopped(state, v, signal, taken, context);
            return;
        }
        if (v.Wrecked) { Lose(state, who, context); return; }
        if (task.Swarm is { } swarm)
        {
            if (state.Swarming > 0)
            {
                (v.Speed, v.DriftX, v.DriftY) = (0, 0, 0);
                state.Hazards.Movers.Add(new Mover(MoverKind.Swarm, v.X, v.Y, (float)state.Swarming));
                if ((state.Swarming -= context.Delta) <= 0) Stopped(state, v, signal, who, context);
                return;
            }
            var late = task.TimeLimit;
            foreach (var (tag, seconds) in task.TimeByTag)
                if (run.HasTag(tag)) late = seconds;
            if (late > 0 && run.StageAge > run.Limit(late)) { Lose(state, who, context); return; }
            if (hurt >= task.Hits / 3 || state.CloseFor >= swarm.CloseFor || state.Swarmed)
            {
                Stop(state, v, signal, who, context);
                return;
            }
        }
        // a parked target does not wait for ever (missionrules.js chaseWaitMax): the time of the drive to it from where
        // the chase began, not from where the player is now, or it leaves while they are still on their way
        var start = state.FirstNearest ??= nearest;
        state.Engaged |= nearest <= task.Parked || hurt > 0 || run.StageAge > run.Limit(ParkedWait + Math.Max(0, start - task.Parked) / 10);
        if (state.Engaged)
        {
            state.Blocked = nearest < BlockReach && Blocking(run, v, context) ? state.Blocked + context.Delta : 0;
            if (task.CloseFor > 0 && nearest < task.CloseWithin) state.CloseFor += context.Delta;
            if (hurt >= task.Hits || state.Blocked > BlockSeconds || task.CloseFor > 0 && state.CloseFor >= task.CloseFor)
            {
                Stop(state, v, signal, who, context);
                return;
            }
            var halted = state.Blocked > 0;
            var arrived = Advance(state, halted ? 0 : task.Speed * context.Delta);
            if (arrived && (task.CloseFor > 0 && nearest < task.CloseWithin || task.Swarm is { } end && nearest < end.Near)) { Stop(state, v, signal, who, context); return; }
            var (dx, dy) = (state.TargetX - v.X, state.TargetY - v.Y);
            if (dx * dx + dy * dy > 0.0001) v.Heading = Math.Atan2(dy, dx);
            (v.X, v.Y, v.Speed, v.DriftX, v.DriftY) = (state.TargetX, state.TargetY, halted ? 0 : task.Speed, 0, 0);
            // out of reach for good
            if (nearest > task.Lose * (run.Help ? StorySystem.HelpTime : 1)) Lose(state, who, context);
        }
        else (state.TargetX, state.TargetY) = (v.X, v.Y);
    }

    // a finale does not just stop: the pigeons come down over it first
    private void Stop(State state, Vehicle v, string signal, PlayerId who, SimContext context)
    {
        if (state.Task!.Swarm is not { } swarm) { Stopped(state, v, signal, who, context); return; }
        state.Swarmed = true;
        state.Swarming = swarm.Seconds;
        foreach (var id in state.Run.Members) context.Publish(new SceneCued(id, swarm.Cue));
    }

    /// <summary>A member's vehicle right in front of the chased one.</summary>
    private bool Blocking(StoryRun run, Vehicle chased, SimContext context)
    {
        foreach (var m in run.Members)
        {
            if (vehicles.VehicleOf(m) is not { } own) continue;
            double dx = own.X - chased.X, dy = own.Y - chased.Y;
            if (dx * dx + dy * dy < BlockReach * BlockReach && Math.Abs(own.Speed) < BlockSpeed
                && dx * Math.Cos(chased.Heading) + dy * Math.Sin(chased.Heading) > 0) return true;
        }
        return false;
    }

    private void Stopped(State state, Vehicle v, string signal, PlayerId who, SimContext context)
    {
        state.Reported = true;
        (v.Speed, v.DriftX, v.DriftY) = (0, 0, 0);
        (state.TargetX, state.TargetY) = (v.X, v.Y);
        // the chased car is the one to get into next: it stays where it stopped
        if (state.Vehicle is { } old && old != v.Id) Discard(old);
        state.Vehicle = v.Id;
        state.Chased = null;
        state.VehicleKey = $"{state.Run.Step.Id}:{state.Run.Stage + 1}";
        context.Publish(new StoryNotice(who, new TextKey("story.world.chase.stopped")));
        Report(state.Run, who, signal, context);
    }

    // ---- the steam train (stagerit.js)

    private const double RailAccel = 1.1, RailBrake = 3, RailDrag = 0.05, RailBoard = 14, Overshoot = 70, ArrivedSpeed = 2;

    private void Rail(State state, string signal, SimContext context)
    {
        var (task, run) = (state.Task!, state.Run);
        if (state.Reported) return;
        if (state.Engineer is { } gone && context.Find(gone) is not { Connected: true }) state.Engineer = null;
        var (hx, hy) = (state.TargetX, state.TargetY);
        if (state.Engineer is not { } driver) return;
        var speed = state.RailSpeed;
        speed += (Math.Max(0, state.Throttle) * RailAccel - (state.Braking ? RailBrake : 0) - (speed > 0 ? RailDrag : 0)) * context.Delta;
        speed = Math.Clamp(speed, 0, task.Speed);
        state.RailSpeed = speed;
        var end = task.Path[^1];
        // past the last platform the line runs on: that is how a driver overshoots
        if (Advance(state, speed * context.Delta))
        {
            var (a, b) = (task.Path[^2], end);
            double dx = b.X - a.X, dy = b.Y - a.Y, leg = Math.Max(Math.Sqrt(dx * dx + dy * dy), 0.001), over = state.Along - PathLength(task.Path);
            (state.TargetX, state.TargetY) = (b.X + dx / leg * over, b.Y + dy / leg * over);
        }
        (hx, hy) = (state.TargetX, state.TargetY);
        foreach (var m in run.Members)
        {
            if (context.Find(m) is not { Connected: true } p || m != driver && !Within(p, hx, hy, RailBoard * 3)) continue;
            p.Position = new WorldPos(hx, hy);
        }
        var d = Math.Sqrt((end.X - hx) * (end.X - hx) + (end.Y - hy) * (end.Y - hy));
        if (d < task.Reach)
        {
            state.Reached = true;
            if (speed >= ArrivedSpeed) return;
            state.Reported = true;
            Report(run, driver, signal, context);
        }
        else if (state.Reached && d > task.Reach + Overshoot)
        {
            state.Reported = true;
            Fail(state, driver, "lost", context);
        }
    }

    private static double PathLength(PointDef[] path) => LengthOf(path);

    /// <summary>A timing stage that is a gesture: it goes by itself after a while.</summary>
    private void Gesture(State state, string signal, SimContext context)
    {
        if (state.Task is not { Auto: > 0 } task || task.Spots.Length == 0) return;
        if (state.Run.StageAge - Math.Max(state.PressedAt, 0) < task.Auto) return;
        foreach (var m in state.Run.Members)
        {
            if (context.Find(m) is not { Connected: true } p || !Within(p, task.Spots[0].X, task.Spots[0].Y, task.Spots[0].Radius)) continue;
            state.PressedAt = state.Run.StageAge;
            Report(state.Run, m, signal, context, subject: task.Spots[0].Id);
            return;
        }
    }

    private static void Lose(State state, PlayerId who, SimContext context)
    {
        foreach (var f in state.Run.Current.Fails)
        {
            state.Reported = true;
            Report(state.Run, who, f.Signal, context);
            return;
        }
    }

    /// <summary>Moves the target along its path; true at the end.</summary>
    private const double ChaseBend = 7;

    private static bool Advance(State state, double metres)
    {
        var path = state.Task!.Path;
        state.Along += metres;
        var total = PathLength(path);
        // corners as curves; the ends stay where the path has them
        var half = Math.Min(ChaseBend, Math.Min(state.Along, total - state.Along));
        if (half > 0.01 && path.Length is > 2 and <= 256)
        {
            Span<double> at = stackalloc double[path.Length], x = stackalloc double[path.Length], y = stackalloc double[path.Length];
            for (var i = 0; i < path.Length; i++)
                (at[i], x[i], y[i]) = (i == 0 ? 0 : at[i - 1] + Math.Sqrt(Math.Pow(path[i].X - path[i - 1].X, 2) + Math.Pow(path[i].Y - path[i - 1].Y, 2)), path[i].X, path[i].Y);
            (state.TargetX, state.TargetY, _, _) = Gde.World.Bends.Smooth(at, x, y, state.Along, half);
            return false;
        }
        var left = state.Along;
        for (var i = 1; i < path.Length; i++)
        {
            double dx = path[i].X - path[i - 1].X, dy = path[i].Y - path[i - 1].Y, length = Math.Sqrt(dx * dx + dy * dy);
            if (left < length)
            {
                (state.TargetX, state.TargetY) = (path[i - 1].X + dx * left / length, path[i - 1].Y + dy * left / length);
                return false;
            }
            left -= length;
        }
        (state.TargetX, state.TargetY) = (path[^1].X, path[^1].Y);
        return true;
    }

    /// <summary>Signals that follow from where players are and how they drive.</summary>
    private void Watch(State state, StageDef stage, string signal, SimContext context)
    {
        var run = state.Run;
        if (signal == "stunt-points") Stunt(state, stage, signal, context);
        else if (signal == "race:podium")
        {
            // the timed route before this stage is the race: making it is the podium
            if (state.Reported || Member(run, context) is not { } member) return;
            state.Reported = true;
            Report(run, member.Id, signal, context);
        }
        else if (context.Tick % ScanEvery != 0) return;
        else if (signal == "landmark")
        {
            foreach (var m in run.Members)
            {
                if (context.Find(m) is not { Connected: true } p) continue;
                for (var i = 0; i < data.Landmarks.Count; i++)
                {
                    var (id, x, y) = data.Landmarks[i];
                    if (!Within(p, x, y, LandmarkReach) || run.Seen.Contains(id)) continue;
                    if (stage.At is { } area && !area.Contains(p.Position)) continue;
                    Report(run, m, signal, context, subject: id);
                }
            }
        }
        else if (!state.Reported && signal.StartsWith("arrive:shop:", StringComparison.Ordinal)
            && data.Shops.TryGetValue(signal["arrive:shop:".Length..], out var shops))
        {
            foreach (var m in run.Members)
            {
                if (context.Find(m) is not { Connected: true } p) continue;
                foreach (var shop in shops)
                {
                    if (!Within(p, shop.X, shop.Y, ShopReach)) continue;
                    state.Reported = true;
                    Report(run, m, signal, context);
                    return;
                }
            }
        }
    }

    // ---- what players and other systems do

    /// <summary>The meter of a timed action right now, 0 to 1.</summary>
    public static double Meter(double speed, long tick)
    {
        var phase = tick * Simulation.TickSeconds * speed % 2;
        return phase < 1 ? phase : 2 - phase;
    }

    private State? StateOf(StoryRun? run) => run is not null && _states.TryGetValue(run.Id, out var state) && state.Stage == run.Stage ? state : null;

    /// <summary>How far back a guest's press may reach: the way there and back over the internet.</summary>
    private const int LatePress = 45;

    public void Handle(ICommand command, SimContext context)
    {
        var tick = context.Tick;
        if (command is SetCrouching crouch)
        {
            if (crouch.Crouching) _crouching.Add(crouch.Player);
            else _crouching.Remove(crouch.Player);
            return;
        }
        if (command is DriveCommand drive)
        {
            if (StateOf(story.MissionOf(drive.Player)) is { Engineer: { } engineer } at_ && engineer == drive.Player)
                (at_.Throttle, at_.Braking) = (drive.Throttle, drive.Brake > 0);
            return;
        }
        if (command is StoryActAt at) tick = Math.Clamp(at.Tick, context.Tick - LatePress, context.Tick);
        else if (command is not StoryAct) return;
        if (context.Find(command.Player) is not { } player) return;
        Board(StateOf(story.MissionOf(player.Id)), player);
        Act(StateOf(story.MissionOf(player.Id)), player, tick, context);
        Act(StateOf(story.ActivityOf(player.Id)), player, tick, context);
    }

    /// <summary>The action button at the head of the standing train takes the controls.</summary>
    private static void Board(State? state, Player player)
    {
        if (state is { Task.Type: TaskKind.Rail, Engineer: null } && Within(player, state.TargetX, state.TargetY, RailBoard))
            state.Engineer = player.Id;
    }

    // difficulty.js qteStandVan: the own device setting of the JavaScript game starts at easy
    private static (double Speed, double From, double To) Timing(TaskDef task, StoryRun run)
    {
        var easy = run.QuickTime != QteMode.Normal;
        // stagetiming.js: the zone of the difficulty first, then what the quicktime option and the light help add
        var (from, to) = TimingRules.Zone(task.ZoneFrom, task.ZoneTo, run.Level);
        var slack = (easy ? (to - from) * 0.125 : 0) + (run.Help ? HelpZone : 0);
        var speed = task.Speeds[Math.Min(run.Count, task.Speeds.Length - 1)] * (easy ? 0.75 : 1);
        return (speed, from - slack, to + slack);
    }

    private static void Act(State? state, Player player, long tick, SimContext context)
    {
        if (state is { Task.Type: TaskKind.Rounds, Run.Current: { Kind: StageKind.Signal, Signal: { } round } })
        {
            ActRound(state, round, player, tick, context);
            return;
        }
        if (state is not { Task: { Type: TaskKind.Act } task, Run.Current: { Kind: StageKind.Signal, Signal: { } signal } }) return;
        foreach (var spot in task.Spots)
        {
            if (spot.Id is { } id && state.Run.Seen.Contains(id) || !Within(player, spot.X, spot.Y, spot.Radius)) continue;
            var now = context.Tick * context.Delta;
            // one success per pass of the meter
            if (state.PressedAt >= 0 && now - state.PressedAt < 0.8) return;
            if (task.Speeds.Length > 0)
            {
                var (speed, from, to) = Timing(task, state.Run);
                var meter = Meter(speed, tick);
                var miss = state.Run.QuickTime != QteMode.Skip && (meter < from || meter > to);
                if (miss) context.Publish(new StoryNotice(player.Id, new TextKey("story.world.miss")));
                // without a score a miss is just another try; with one it is a round that did not count
                if (miss && task.GoodAt == 0) return;
                if (miss) state.Misses++;
                state.PressedAt = now;
                if (task.GoodAt > 0 && state.Run.Count + 1 >= state.Run.Current.Count)
                {
                    var tag = state.Run.Count + 1 - state.Misses >= task.GoodAt ? task.TagGood : task.TagLow;
                    if (tag is not null) state.Run.Tags[tag] = state.Run.Stage;
                }
            }
            context.Publish(new StorySignal(player.Id, signal, 1, spot.Id, player.Position));
            return;
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            // a flight counts for the step when it is the kind the step asks (heliwerk.js)
            case Gde.Aviation.HeliRunEnded { Success: true, Place: 0 } flight
                when flight.Variant == Gde.Aviation.HeliPlan.VariantOf(story.CurrentStep(flight.Player)?.Id):
                Offer(flight.Player, "telling:vlucht", context); break;
            case TrainAlighted train: Offer(train.Player, "telling:trein", context); break;
            case ActivityStarted { Activity: "kermis" or "hoogvlieger" } ride: Offer(ride.Player, "kermis:ride", context); break;
            case ActivityFinished { Activity: "penalty" or "voetbal" } match: Offer(match.Player, "telling:wedstrijd", context); break;
            case StepCompleted done: Reward(done, context); break;
            case Gde.Pedestrians.PedestrianRunOver { By: { } by }: StuntPersonHit(by, context); break;
            case ItemDiscovered { Set: "eierballen" } egg: Offer(egg.Player, "egg", context, egg.Item); break;
            case VehicleImpact impact:
                foreach (var state in _states.Values)
                    if (state.Vehicle == impact.Vehicle && Member(state.Run, context) is { } member)
                        Report(state.Run, member.Id, "damage", context, (int)Math.Round(impact.Strength * DamagePerImpact));
                break;
        }
    }

    private void Offer(PlayerId player, string signal, SimContext context, string? subject = null)
    {
        if (story.ActivityOf(player) is { } a && a.Current.Signal == signal || story.MissionOf(player) is { } m && m.Current.Signal == signal)
            context.Publish(new StorySignal(player, signal, 1, subject, context.Find(player)?.Position));
    }

    /// <summary>Connects the rules of travelling, standing still and the column to the story.</summary>
    public void Wire()
    {
        story.InMode = InMode;
        story.SpeedOf = player => vehicles.VehicleOf(player)?.Speed ?? 0;
        story.Holding = (run, _) => ColumnBehind(run);
        story.HitsTaken = HitsTaken;
    }

    private bool InMode(StoryRun run, PlayerId player, StageMode mode, SimContext context)
    {
        var v = vehicles.VehicleOf(player);
        return mode switch
        {
            StageMode.Foot => v is null,
            StageMode.Boat => v?.Spec.Family == VehicleFamily.Boat,
            // the mission's own vehicle when there is one (the van with the cash machine, not any car)
            StageMode.Vehicle => v is not null && (StateOf(run)?.Vehicle is not { } own || v.Id == own || vehicles.Find(own) is null),
            StageMode.Bike => v?.Spec.TwoWheeled == true,
            _ => true,
        };
    }

    private void DescribeHazards(State state, PlayerId player, StoryGuide guide)
    {
        var h = state.Hazards;
        guide.Movers.AddRange(h.Movers);
        guide.Alert = Alert(h, player);
        if (state.Run.Step.Eggs is { } eggs && state.Run.Stage >= eggs.From)
            guide.Eggs = ((int)Math.Round(h.Eggs / 100 * eggs.Count), eggs.Count);
        guide.Home = h.Home;
    }

    /// <summary>Where the player's mission lets them walk through walls, or null.</summary>
    public AreaDef? OpenArea(PlayerId player) => story.MissionOf(player) is { } run ? data.Tasks.GetValueOrDefault(run.Step.Id)?.Open : null;

    /// <summary>Fills the guide for the player's mission, or else their activity; false when there is nothing to show.</summary>
    public bool Describe(PlayerId player, long tick, StoryGuide guide, WorldPos at = default)
    {
        guide.Spots.Clear();
        guide.Movers.Clear();
        (guide.Alert, guide.Eggs, guide.Home, guide.Help, guide.TargetHeight) = (0, null, 0, null, 0);
        (guide.PressToAct, guide.Meter, guide.Vehicle, guide.Target) = (false, null, null, null);
        (guide.ZoneFrom, guide.ZoneTo) = (0, 0);
        if ((StateOf(story.MissionOf(player)) ?? StateOf(story.ActivityOf(player))) is not { } state) return false;
        guide.Vehicle = state.Vehicle;
        guide.Help = data.Tasks.GetValueOrDefault($"{state.Run.Step.Id}:{state.Stage}")?.Help;
        DescribeHazards(state, player, guide);
        foreach (var post in StorySystem.OpenPosts(state.Run)) guide.Spots.Add(new TaskSpot(post.X, post.Y, post.Radius));
        if (Heist?.Describe(player, at, guide, tick) == true) return true;
        if (state.Task is not { } task) return guide.Spots.Count > 0 || guide.Vehicle is not null || guide.Movers.Count > 0 || guide.Eggs is not null || guide.Help is not null;
        foreach (var spot in task.Spots)
            if (spot.Id is null || !state.Run.Seen.Contains(spot.Id)) guide.Spots.Add(spot);
        guide.PressToAct = task.Type == TaskKind.Act;
        DescribeRound(state, tick, guide);
        if (guide.PressToAct && task.Speeds.Length > 0)
        {
            var (speed, from, to) = Timing(task, state.Run);
            guide.Meter = Meter(speed, tick);
            (guide.ZoneFrom, guide.ZoneTo) = (from, to);
        }
        if (task.Type == TaskKind.Follow) guide.Target = new WorldPos(state.TargetX, state.TargetY);
        if (task.Height > 0) guide.TargetHeight = Height(task, state.Run);
        if (task.Type == TaskKind.Rail)
        {
            guide.Target = new WorldPos(state.TargetX, state.TargetY);
            guide.PressToAct = state.Engineer is null;
            if (guide.PressToAct) guide.Spots.Add(new TaskSpot(state.TargetX, state.TargetY, RailBoard));
        }
        return true;
    }
}
