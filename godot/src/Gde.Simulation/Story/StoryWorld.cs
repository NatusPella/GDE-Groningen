using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Activities;
using Gde.Core;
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
}

/// <summary>
/// Makes the story's signal stages happen in the world: it puts mission vehicles down, moves chase targets,
/// runs the timed actions and reports what players do as <see cref="StorySignal"/>. Add it after the
/// <see cref="StorySystem"/> and the <see cref="VehicleSystem"/>.
/// </summary>
public sealed partial class StoryWorld(StorySystem story, StoryWorldData data, VehicleSystem vehicles) : ISystem
{
    private const double ShopReach = 14, LandmarkReach = 40, WakeReach = 80, LeftReach = 250, LeftSeconds = 45, LostSeconds = 20;
    private const double StuntChunk = 50, DamagePerImpact = 20;
    private const double HelpZone = 0.08, HomeReach = 60;
    private const int ScanEvery = 10;

    private sealed class State
    {
        public required StoryRun Run;
        public int Stage = -1;
        public TaskDef? Task;
        public EntityId? Vehicle;
        public string? VehicleKey;
        public bool Boarded, Reported, Seen;
        public double Away, Stunt, Near, Far, Along, TargetX, TargetY, PressedAt = -1;
        /// <summary>Side mission rounds hit, or hold lines told.</summary>
        public int Hits;
        public bool Engaged, Close;
        public readonly HashSet<PlayerId> Airborne = [];
    }

    private readonly Dictionary<int, State> _states = [];
    private readonly List<int> _ended = [];
    private readonly List<long> _orphans = [];

    public string Key => "story.world";

    /// <summary>The rules of the museum at night, when they are wired in.</summary>
    public HeistSystem? Heist { get; set; }

    public void Reset()
    {
        _states.Clear();
        _orphans.Clear();
        HostTick = null;
    }

    /// <summary>Running missions are not restored, so their vehicles are cleared away after a load.</summary>
    public JsonNode Save()
    {
        var list = new JsonArray();
        foreach (var s in _states.Values)
            if (s.Vehicle is { } id) list.Add(id.Value);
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
            if (_states[id].Vehicle is { } vehicle) Discard(vehicle);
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
        if (state.Stage != run.Stage) Enter(state, context);
        var stage = run.Current;
        Guard(state, context);
        if (state.Task?.Type == TaskKind.Ticks) Ticks(state, context);
        if (stage is not { Kind: StageKind.Signal, Signal: { } signal }) return;

        switch (state.Task?.Type)
        {
            case TaskKind.Board: Board(state, signal, context); break;
            case TaskKind.Touch: Touch(state, signal, context); break;
            case TaskKind.Follow: Follow(state, signal, context); break;
            case TaskKind.Land or TaskKind.Flight: Fly(state, signal, context); break;
            case TaskKind.Act: break;
            default: Watch(state, stage, signal, context); break;
        }
    }

    // ---- entering a stage

    private void Enter(State state, SimContext context)
    {
        var run = state.Run;
        var first = state.Stage < 0;
        state.Stage = run.Stage;
        state.Task = data.Tasks.GetValueOrDefault($"{run.Step.Id}:{run.Stage}");
        (state.Reported, state.Engaged, state.Close, state.Hits) = (false, false, false, 0);
        (state.Stunt, state.Near, state.Far, state.Along, state.PressedAt) = (0, 0, 0, 0, -1);
        state.Airborne.Clear();
        if (state.Task?.Warp is { } warp) Carry(run, warp, context);
        if (state.Task is { Type: TaskKind.Rounds } rounds && run.Count == 0) Tell(run, rounds.Rounds[0].Text, context);
        if (state.Task is { Type: TaskKind.Follow } follow) (state.TargetX, state.TargetY) = (follow.Path[0].X, follow.Path[0].Y);

        // the vehicle of this stage, or else the latest one the step brought before it
        var key = run.Step.Id;
        var spec = data.Tasks.GetValueOrDefault(key)?.Vehicle;
        for (var i = 0; i <= run.Stage; i++)
            if (data.Tasks.GetValueOrDefault($"{run.Step.Id}:{i}")?.Vehicle is { } found) (spec, key) = (found, $"{run.Step.Id}:{i}");
        // trying again picks up where the last leg ended, without the long way back
        var back = first && run.Stage > 0 && run.Step.Kind == StepKind.Mission ? LastPlace(run) : null;
        if (back is not null) Carry(run, back, context);
        if (spec is null || state.VehicleKey == key) return;
        // resumed beyond the stage that brought it: it waits next to whoever resumes
        var resumed = first && run.Stage > 0 && key != $"{run.Step.Id}:{run.Stage}";
        // a boat lies on the spot itself: the quay beside it is no place for it
        if (resumed && back is not null) spec = spec with { X = back.X, Y = back.Y };
        Place(state, spec, resumed && back is null, context);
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
        state.Vehicle = vehicles.Spawn(spec.Model, x, y, spec.Heading).Id;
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
        if (run.Step.Kind != StepKind.Mission || state.Vehicle is not { } id || Member(run, context) is not { } member) return;
        var v = vehicles.Find(id);
        if (v is not null)
            foreach (var m in run.Members)
                if (v.SeatOf(m) >= 0) state.Boarded = true;
        if (!state.Boarded || run.Current.Kind is StageKind.Scene or StageKind.Choice) return;
        if (v is null) Report(run, member.Id, "vehicle:gone", context);
        else if (v.Wrecked || v.Disabled) Report(run, member.Id, "vehicle:wrecked", context);
        else
        {
            var near = false;
            foreach (var m in run.Members)
                if (context.Find(m) is { Connected: true } p && Within(p, v.X, v.Y, LeftReach)) near = true;
            state.Away = near ? 0 : state.Away + context.Delta;
            if (state.Away > LeftSeconds) Report(run, member.Id, "vehicle:left", context);
        }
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
                if (spot.Id is { } id && run.Seen.Contains(id) || !Within(p, spot.X, spot.Y, spot.Radius)) continue;
                Report(run, m, signal, context, subject: spot.Id);
            }
        }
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
        var nearest = double.MaxValue;
        PlayerId who = default;
        foreach (var m in run.Members)
        {
            if (context.Find(m) is not { Connected: true } p) continue;
            double dx = p.Position.X - state.TargetX, dy = p.Position.Y - state.TargetY, d = Math.Sqrt(dx * dx + dy * dy);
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
    private static bool Advance(State state, double metres)
    {
        var path = state.Task!.Path;
        state.Along += metres;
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

    // driving fast on the square scores, throwing the wheel around scores double
    private void Stunt(State state, StageDef stage, string signal, SimContext context)
    {
        foreach (var m in state.Run.Members)
        {
            if (vehicles.VehicleOf(m) is not { } v || v.Driver != m || state.Vehicle is { } own && v.Id != own) continue;
            var speed = Math.Abs(v.Speed);
            if (speed < 3 || stage.At is { } area && !area.Contains(v.Position)) continue;
            state.Stunt += speed * context.Delta * (Math.Abs(v.Input.Steer) > 0.4 ? 3 : 1.5);
            if (state.Stunt < Math.Min(StuntChunk, stage.Count - state.Run.Count)) continue;
            var points = (int)Math.Ceiling(state.Stunt);
            state.Stunt = 0;
            Report(state.Run, m, signal, context, points);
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
        if (command is StoryActAt at) tick = Math.Clamp(at.Tick, context.Tick - LatePress, context.Tick);
        else if (command is not StoryAct) return;
        if (context.Find(command.Player) is not { } player) return;
        Act(StateOf(story.MissionOf(player.Id)), player, tick, context);
        Act(StateOf(story.ActivityOf(player.Id)), player, tick, context);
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
                var meter = Meter(task.Speeds[Math.Min(state.Run.Count, task.Speeds.Length - 1)], tick);
                var slack = state.Run.Help ? HelpZone : 0;
                if (meter < task.ZoneFrom - slack || meter > task.ZoneTo + slack)
                {
                    context.Publish(new StoryNotice(player.Id, new TextKey("story.world.miss")));
                    return;
                }
                state.PressedAt = now;
            }
            context.Publish(new StorySignal(player.Id, signal, 1, spot.Id, player.Position));
            return;
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case TrainAlighted train: Offer(train.Player, "telling:trein", context); break;
            case ActivityStarted { Activity: "kermis" or "hoogvlieger" } ride: Offer(ride.Player, "kermis:ride", context); break;
            case ActivityFinished { Activity: "penalty" or "voetbal" } match: Offer(match.Player, "telling:wedstrijd", context); break;
            case StepCompleted done: Reward(done, context); break;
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

    /// <summary>Where the player's mission lets them walk through walls, or null.</summary>
    public AreaDef? OpenArea(PlayerId player) => story.MissionOf(player) is { } run ? data.Tasks.GetValueOrDefault(run.Step.Id)?.Open : null;

    /// <summary>Fills the guide for the player's mission, or else their activity; false when there is nothing to show.</summary>
    public bool Describe(PlayerId player, long tick, StoryGuide guide, WorldPos at = default)
    {
        guide.Spots.Clear();
        (guide.PressToAct, guide.Meter, guide.Vehicle, guide.Target) = (false, null, null, null);
        (guide.ZoneFrom, guide.ZoneTo) = (0, 0);
        if ((StateOf(story.MissionOf(player)) ?? StateOf(story.ActivityOf(player))) is not { } state) return false;
        guide.Vehicle = state.Vehicle;
        if (Heist?.Describe(player, at, guide, tick) == true) return true;
        if (state.Task is not { } task) return guide.Vehicle is not null;
        foreach (var spot in task.Spots)
            if (spot.Id is null || !state.Run.Seen.Contains(spot.Id)) guide.Spots.Add(spot);
        guide.PressToAct = task.Type == TaskKind.Act;
        DescribeRound(state, tick, guide);
        if (guide.PressToAct && task.Speeds.Length > 0)
        {
            guide.Meter = Meter(task.Speeds[Math.Min(state.Run.Count, task.Speeds.Length - 1)], tick);
            var slack = state.Run.Help ? HelpZone : 0;
            (guide.ZoneFrom, guide.ZoneTo) = (task.ZoneFrom - slack, task.ZoneTo + slack);
        }
        if (task.Type == TaskKind.Follow) guide.Target = new WorldPos(state.TargetX, state.TargetY);
        return true;
    }
}
