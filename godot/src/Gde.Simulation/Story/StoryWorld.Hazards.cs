using Gde.Core;
using Gde.Vehicles;

namespace Gde.Story;

public enum MoverKind { Pursuer, Column, Rival, Fatbike, Shell, Watcher, Light, Crowd }

/// <summary>Something a running stage moves that is not a vehicle of the vehicle system.</summary>
public readonly record struct Mover(MoverKind Kind, double X, double Y, double Angle = 0);

/// <summary>
/// What makes a stage able to go wrong: followers, searchlights, shells, guards, fragile cargo, a column, rivals,
/// fatbikes and crowds. Everything is per member where the JavaScript game counts per player.
/// </summary>
public sealed partial class StoryWorld
{
    private const double ShellSeconds = 1.3, FillSeen = 0.7, DrainSeen = 1.6, CrowdReach = 7, CrowdEvery = 4, CrowdShove = 2;
    private const double TouchBike = 1.15, NearBike = 4.5, FarBike = 6.5, HalfLane = 2.1;
    private const int HitsToRestart = 2;
    private const double RestartSeconds = 15;

    private sealed class Participant
    {
        public double Meter, ShoveAt, LaneAlong;
        public bool Warned;
        public int Hits, Fired;
    }

    private sealed class Columnist
    {
        public double Along, Lag, WarnIn;
        public VehicleSpec Spec = null!;
    }

    private sealed class Bike
    {
        public double Along, Lateral, ToLateral, Speed, Closest = double.MaxValue;
        public int Direction;
        public bool Near, Done, Cross;
        public PlayerId Of;
    }

    private sealed class Hazards
    {
        public readonly Dictionary<PlayerId, Participant> Members = [];
        public readonly Trail Trail = new();
        public double PursuerAlong, Caught, Far;
        public bool PursuerOut, PursuerGone, Failed;
        public double ShellIn = 1.5;
        public readonly List<(double X, double Y, double Left)> Shells = [];
        public readonly List<Mover> Watchers = [];
        public double Eggs = 100, EggSpeed, EggHealth;
        public EntityId? EggVehicle;
        public int EggWarned = 100;
        public readonly Trail Column = new();
        public readonly List<Columnist> Columns = [];
        public double[] Rivals = [];
        public double PlayerAlong;
        public int Home;
        public readonly List<Bike> Bikes = [];
        public readonly List<Mover> Movers = [];
    }

    private Participant Of(Hazards h, PlayerId id)
    {
        if (!h.Members.TryGetValue(id, out var m)) h.Members[id] = m = new Participant();
        return m;
    }

    /// <summary>Hits a player took from fatbikes during this run; for the extra goal.</summary>
    public int HitsTaken(StoryRun run, PlayerId player) =>
        _states.TryGetValue(run.Id, out var s) && s.Hazards.Members.TryGetValue(player, out var m) ? m.Hits : 0;

    private bool Crouched(PlayerId player) => _crouching.Contains(player);
    private readonly HashSet<PlayerId> _crouching = [];

    private void NewStage(State state)
    {
        var (old, now) = (state.Hazards, new Hazards());
        // the column, the race, the load of eggs and the fatbike score belong to the whole mission
        if (old is not null)
        {
            now.Columns.AddRange(old.Columns);
            (now.Eggs, now.EggWarned, now.Home, now.PlayerAlong, now.Rivals) = (old.Eggs, old.EggWarned, old.Home, old.PlayerAlong, old.Rivals);
            foreach (var (id, m) in old.Members) now.Members[id] = new Participant { Hits = m.Hits };
        }
        state.Hazards = now;
    }

    private void Hazard(State state, StageDef stage, SimContext context)
    {
        var run = state.Run;
        var h = state.Hazards;
        h.Movers.Clear();
        if (stage.Kind is StageKind.Scene or StageKind.Choice) return;
        if (stage.Pursuer is { } pursuer) Pursue(state, pursuer, context);
        if (stage.Light is { } light) Search(state, light, context);
        if (stage.Fireworks is { } fireworks) Shell(state, stage, fireworks, context);
        if (stage.Watch is not null) Guards(state, stage, context);
        if (run.Step.Eggs is { } eggs && run.Stage >= eggs.From) Cargo(state, eggs, context);
        if (data.Tasks.GetValueOrDefault(run.Step.Id)?.Convoy is { Length: > 0 } column && stage.Kind == StageKind.Goto) Column(state, column, context);
        if (state.Task?.Rivals is { Length: > 1 } route) Race(state, route, context);
        if (state.Task?.Lane is { Length: > 1 } lane) Fatbikes(state, lane, context);
        if (state.Task?.Crowds is { Length: > 0 } crowds) Crowd(state, crowds, context);
    }

    private void Fail(State state, PlayerId who, string kind, SimContext context, string? signal = null)
    {
        if (state.Hazards.Failed) return;
        state.Hazards.Failed = true;
        Report(state.Run, who, signal ?? $"{kind}:{state.Run.Step.Id}", context);
    }

    // ---- a car on your tail

    private void Pursue(State state, PursuerDef def, SimContext context)
    {
        var h = state.Hazards;
        if (h.PursuerGone || Lead(state, context) is not { } lead) return;
        var v = vehicles.VehicleOf(lead.Id);
        var (x, y) = (lead.Position.X, lead.Position.Y);
        if (!h.PursuerOut)
        {
            var heading = v?.Heading ?? 0;
            h.Trail.Push(x - Math.Cos(heading) * def.Behind, y - Math.Sin(heading) * def.Behind);
            h.Trail.Push(x, y);
            h.PursuerOut = true;
        }
        h.Trail.Push(x, y);
        var (px, py) = h.Trail.At(h.PursuerAlong);
        var distance = Math.Sqrt((x - px) * (x - px) + (y - py) * (y - py));
        var speed = HazardRules.PursuerCruise(def.Cruise, v?.Speed ?? 0, v?.Spec.TopSpeed ?? 0, distance);
        h.PursuerAlong = Math.Min(h.Trail.Length, h.PursuerAlong + speed * context.Delta);
        (px, py) = h.Trail.At(h.PursuerAlong);
        distance = Math.Sqrt((x - px) * (x - px) + (y - py) * (y - py));
        h.Movers.Add(new Mover(MoverKind.Pursuer, px, py, Math.Atan2(y - py, x - px)));

        h.Caught = distance < def.Caught ? h.Caught + context.Delta : Math.Max(0, h.Caught - context.Delta * 0.7);
        var allowed = def.CaughtFor * (state.Run.Help ? StorySystem.HelpTime : 1);
        if (h.Caught > allowed) { Fail(state, lead.Id, "caught", context); return; }
        h.Far = HazardRules.PursuerFar(h.Far, distance, def.Shake, context.Delta);
        if (distance <= def.Shake && h.Far <= HazardRules.PursuerGiveUp) return;
        h.PursuerGone = true;
        h.Movers.Clear();
        context.Publish(new StoryNotice(lead.Id, new TextKey("story.world.shaken")));
    }

    /// <summary>Who drives the mission vehicle, or else the first member who is there.</summary>
    private Player? Lead(State state, SimContext context)
    {
        if (state.Vehicle is { } id && vehicles.Find(id)?.Driver is { } driver && context.Find(driver) is { Connected: true } at) return at;
        return Member(state.Run, context);
    }

    // ---- the searchlight

    private void Search(State state, LightDef light, SimContext context)
    {
        var h = state.Hazards;
        var angle = HazardRules.SweepAngle(light, state.Run.StageAge);
        h.Movers.Add(new Mover(MoverKind.Light, light.X, light.Y, angle));
        foreach (var id in state.Run.Members)
        {
            if (context.Find(id) is not { Connected: true } p) continue;
            var m = Of(h, id);
            var open = vehicles.VehicleOf(id) is null;
            var inside = open && HazardRules.InBeam(light, angle, p.Position.X, p.Position.Y);
            var coming = inside || open && HazardRules.InBeam(light, angle, p.Position.X, p.Position.Y, 3);
            m.Meter = HazardRules.Exposure(m.Meter, context.Delta, inside, Crouched(id), light);
            if (coming && !m.Warned) { m.Warned = true; context.Publish(new StoryNotice(id, new TextKey("story.world.light"))); }
            if (m.Meter >= 1) { Fail(state, id, "light", context); return; }
        }
    }

    // ---- shells

    private void Shell(State state, StageDef stage, FireworksDef def, SimContext context)
    {
        var (h, area, run) = (state.Hazards, stage.At!, state.Run);
        if ((h.ShellIn -= context.Delta) <= 0 && Member(run, context) is { } target)
        {
            h.ShellIn = def.EveryMin + context.Random.NextDouble() * (def.EveryMax - def.EveryMin);
            var close = Within(target, area.X, area.Y, area.Radius * 2.5) && context.Random.NextDouble() < 0.6;
            var (cx, cy) = close ? (target.Position.X, target.Position.Y) : (area.X, area.Y);
            var (a, r) = (context.Random.NextDouble() * Math.PI * 2, context.Random.NextDouble() * 5);
            h.Shells.Add((cx + Math.Cos(a) * r, cy + Math.Sin(a) * r, ShellSeconds));
        }
        for (var i = h.Shells.Count - 1; i >= 0; i--)
        {
            var (x, y, left) = h.Shells[i];
            if ((left -= context.Delta) > 0)
            {
                h.Shells[i] = (x, y, left);
                h.Movers.Add(new Mover(MoverKind.Shell, x, y, left));
                continue;
            }
            h.Shells.RemoveAt(i);
            foreach (var id in run.Members)
            {
                if (context.Find(id) is not { Connected: true } p || vehicles.VehicleOf(id) is not null || !Within(p, x, y, def.Hit)) continue;
                run.Held = Math.Max(0, run.Held - def.Cost);
                context.Publish(new StoryNotice(id, new TextKey(stage.HitText ?? "story.world.hit")));
            }
        }
    }

    // ---- guards and cameras

    private void Guards(State state, StageDef stage, SimContext context)
    {
        var (h, run, to) = (state.Hazards, state.Run, stage.At!);
        var from = LastPlace(run) ?? new PointDef(run.Step.Start!.X, run.Step.Start.Y);
        double dx = to.X - from.X, dy = to.Y - from.Y, length = Math.Sqrt(dx * dx + dy * dy);
        if (length < 12) return;
        var (tx, ty) = (dx / length, dy / length);
        var seconds = context.Tick * context.Delta;
        var watch = stage.Watch!;
        for (var i = 0; i < watch.Cameras + watch.Guards; i++)
        {
            var camera = i < watch.Cameras;
            var share = Math.Min(0.85, camera ? 0.25 + i * 0.25 : 0.72 + (i - watch.Cameras) * 0.1);
            var (qx, qy) = (from.X + dx * share, from.Y + dy * share);
            var offset = camera ? 5.0 : 4.0;
            var (x, y) = (qx - ty * offset, qy + tx * offset);
            var centre = Math.Atan2(qy - y, qx - x);
            var (amp, period, half, range) = camera ? (0.95, 6.0, 0.38, offset + 5) : (1.1, 7.0, 0.5, offset + 5.5);
            var angle = centre + amp * Math.Sin((seconds + i * 1.7) * Math.PI * 2 / period);
            h.Movers.Add(new Mover(MoverKind.Watcher, x, y, angle));
            var watcher = new HeistWatcher(x, y, angle, range, half, camera, false, 0);
            foreach (var id in run.Members)
            {
                if (context.Find(id) is not { Connected: true } p || !HeistPlan.Sees(watcher, p.Position.X, p.Position.Y, false)) continue;
                Of(h, id).Warned = true;
            }
        }
        foreach (var id in run.Members)
        {
            if (context.Find(id) is not { Connected: true } p) continue;
            var m = Of(h, id);
            m.Meter = Math.Clamp(m.Warned ? m.Meter + context.Delta / FillSeen : m.Meter - context.Delta / DrainSeen, 0, 1);
            m.Warned = false;
            if (m.Meter < 1) continue;
            m.Meter = 0;
            vehicles.Eject(id, context);
            p.Position = new WorldPos(from.X, from.Y);
            context.Publish(new StoryCarried(id, p.Position));
            context.Publish(new StoryNotice(id, new TextKey("story.world.seen")));
        }
    }

    /// <summary>How far the "seen" meter of this player is, 0 to 1, over guards and searchlights.</summary>
    private static double Alert(Hazards h, PlayerId player) => h.Members.TryGetValue(player, out var m) ? m.Meter : 0;

    // ---- fragile cargo

    private void Cargo(State state, EggsDef def, SimContext context)
    {
        var h = state.Hazards;
        if (state.Vehicle is not { } id || vehicles.Find(id) is not { Driver: { } driver } v) { h.EggVehicle = null; return; }
        var speed = Math.Abs(v.Speed);
        if (h.EggVehicle == id)
            h.Eggs = Math.Max(0, h.Eggs - HazardRules.EggLoss(def, h.EggSpeed, speed, h.EggHealth - v.Health, context.Delta));
        (h.EggVehicle, h.EggSpeed, h.EggHealth) = (id, speed, v.Health);
        foreach (var level in (ReadOnlySpan<int>)[75, 60, 45])
        {
            if (h.Eggs >= level || h.EggWarned <= level) continue;
            h.EggWarned = level;
            context.Publish(new StoryNotice(driver, new TextKey("story.world.eggs." + level)));
        }
        if (def.FailAt > 0 && h.Eggs <= def.FailAt) Fail(state, driver, "eggs", context);
    }

    // ---- the column behind the snack wagon

    private void Column(State state, string[] column, SimContext context)
    {
        var h = state.Hazards;
        if (Lead(state, context) is not { } lead) return;
        var v = vehicles.VehicleOf(lead.Id);
        var (x, y) = (lead.Position.X, lead.Position.Y);
        if (h.Columns.Count == 0)
            foreach (var model in column) h.Columns.Add(new Columnist { Spec = vehicles.Catalog[model] });
        if (h.Column.Empty)
        {
            var heading = v?.Heading ?? 0;
            var back = column.Length * HazardRules.ConvoyLinkGap;
            h.Column.Push(x - Math.Cos(heading) * back, y - Math.Sin(heading) * back);
            h.Column.Push(x, y);
            for (var i = 0; i < h.Columns.Count; i++)
                h.Columns[i].Along = h.Column.Length - (i + 1) * HazardRules.ConvoyLinkGap;
        }
        h.Column.Push(x, y);
        var speed = Math.Abs(v?.Speed ?? 0);
        var (ahead, aheadSpeed) = (h.Column.Length, speed);
        for (var i = 0; i < h.Columns.Count; i++)
        {
            var c = h.Columns[i];
            var link = ahead - c.Along;
            var top = HazardRules.ConvoyTop(c.Spec.TopSpeed, speed, h.Column.Length - c.Along);
            var cruise = HazardRules.ConvoyCruise(aheadSpeed, link, top, i == 0);
            var before = c.Along;
            c.Along = Math.Max(c.Along, Math.Min(c.Along + cruise * context.Delta, ahead - 8));
            link = ahead - c.Along;
            c.Lag = link > HazardRules.ConvoyMaxGap ? c.Lag + context.Delta : Math.Max(0, c.Lag - context.Delta * 2);
            c.WarnIn = Math.Max(0, c.WarnIn - context.Delta);
            if (link > HazardRules.ConvoyWarnGap && c.WarnIn <= 0)
            {
                c.WarnIn = HazardRules.ConvoyWarnEvery;
                context.Publish(new StoryNotice(lead.Id, new TextKey("story.world.column.lag")));
            }
            if (c.Lag > HazardRules.ConvoyLagSeconds) { Fail(state, lead.Id, "lost", context); return; }
            var (cx, cy) = h.Column.At(c.Along);
            h.Movers.Add(new Mover(MoverKind.Column, cx, cy));
            (ahead, aheadSpeed) = (c.Along, (c.Along - before) / context.Delta);
        }
    }

    /// <summary>The arrival waits until most of the column is there.</summary>
    private bool ColumnBehind(StoryRun run)
    {
        if (!_states.TryGetValue(run.Id, out var state) || state.Stage != run.Stage) return false;
        var h = state.Hazards;
        if (h.Columns.Count == 0 || data.Tasks.GetValueOrDefault(run.Step.Id)?.Convoy is not { Length: > 0 }) return false;
        var (near, ahead) = (0, h.Column.Length);
        foreach (var c in h.Columns)
        {
            if (ahead - c.Along > HazardRules.ConvoyWarnGap) break;
            (near, ahead) = (near + 1, c.Along);
        }
        return near < Math.Ceiling(h.Columns.Count * HazardRules.ConvoyTogether);
    }

    // ---- the race

    private static (double X, double Y, double Angle) PointAt(PointDef[] path, double metres)
    {
        for (var i = 1; i < path.Length; i++)
        {
            double dx = path[i].X - path[i - 1].X, dy = path[i].Y - path[i - 1].Y, length = Math.Sqrt(dx * dx + dy * dy);
            if (metres <= length && length > 0)
                return (path[i - 1].X + dx * metres / length, path[i - 1].Y + dy * metres / length, Math.Atan2(dy, dx));
            metres -= length;
        }
        return (path[^1].X, path[^1].Y, 0);
    }

    private static double LengthOf(PointDef[] path)
    {
        var sum = 0.0;
        for (var i = 1; i < path.Length; i++) sum += Math.Sqrt(Math.Pow(path[i].X - path[i - 1].X, 2) + Math.Pow(path[i].Y - path[i - 1].Y, 2));
        return sum;
    }

    /// <summary>Metres along the path of the point nearest to here, searched forward from where the player was.</summary>
    private static double Progress(PointDef[] path, double from, double length, double x, double y)
    {
        var (best, at) = (double.MaxValue, from);
        for (var m = from; m <= Math.Min(length, from + 120); m += 3)
        {
            var (px, py, _) = PointAt(path, m);
            var d = (px - x) * (px - x) + (py - y) * (py - y);
            if (d < best) (best, at) = (d, m);
        }
        return at;
    }

    private void Race(State state, PointDef[] path, SimContext context)
    {
        var h = state.Hazards;
        if (Lead(state, context) is not { } lead) return;
        var length = LengthOf(path);
        if (h.Rivals.Length == 0) h.Rivals = new double[HazardRules.Students.Length];
        h.PlayerAlong = Progress(path, h.PlayerAlong, length, lead.Position.X, lead.Position.Y);
        var top = vehicles.VehicleOf(lead.Id)?.Spec.TopSpeed ?? 0;
        var home = 0;
        for (var i = 0; i < h.Rivals.Length; i++)
        {
            var (rivalTop, skill) = HazardRules.Students[i];
            if (top > 0) rivalTop = Math.Min(rivalTop, top + HazardRules.StudentMargin);
            if (h.Rivals[i] < length)
                h.Rivals[i] += rivalTop * skill * HazardRules.RubberBand(h.Rivals[i] - h.PlayerAlong) * context.Delta;
            if (h.Rivals[i] >= length) { home++; continue; }
            var (x, y, a) = PointAt(path, h.Rivals[i]);
            h.Movers.Add(new Mover(MoverKind.Rival, x, y, a));
        }
        h.Home = home;
        if (home >= 3) Fail(state, lead.Id, "race", context, "race:lost");
    }

    // ---- fatbikes

    private void Fatbikes(State state, PointDef[] lane, SimContext context)
    {
        var (h, run) = (state.Hazards, state.Run);
        var length = LengthOf(lane);
        var waves = Math.Clamp((int)Math.Round(length / 55), 4, 8);
        foreach (var id in run.Members)
        {
            if (context.Find(id) is not { Connected: true } p || vehicles.VehicleOf(id) is not null) continue;
            var m = Of(h, id);
            m.LaneAlong = Progress(lane, m.LaneAlong, length, p.Position.X, p.Position.Y);
            // fatbikes.js planWaves: the column gets faster, and alternates from ahead, across, in a row and from behind
            while (m.Fired < waves && m.LaneAlong >= (m.Fired + 0.4) / waves * length * 0.96 - 30)
                Wave(h, id, m.Fired++, m.LaneAlong);
        }
        for (var i = h.Bikes.Count - 1; i >= 0; i--)
        {
            var b = h.Bikes[i];
            b.Along += b.Direction * b.Speed * context.Delta;
            if (b.Cross) b.Lateral += Math.Sign(b.ToLateral - b.Lateral) * Math.Min(Math.Abs(b.ToLateral - b.Lateral), 1.6 * context.Delta);
            if (b.Along < -20 || b.Along > length + 60) { h.Bikes.RemoveAt(i); continue; }
            var (x, y, a) = PointAt(lane, Math.Clamp(b.Along, 0, length));
            (x, y) = (x - Math.Sin(a) * b.Lateral, y + Math.Cos(a) * b.Lateral);
            h.Movers.Add(new Mover(MoverKind.Fatbike, x, y, b.Direction > 0 ? a : a + Math.PI));
            if (b.Done || context.Find(b.Of) is not { Connected: true } p) continue;
            double dx = p.Position.X - x, dy = p.Position.Y - y, d = Math.Sqrt(dx * dx + dy * dy);
            if (d < TouchBike)
            {
                b.Done = true;
                Knocked(state, lane, length, b.Of, p, context);
            }
            else if (d < NearBike) (b.Near, b.Closest) = (true, Math.Min(b.Closest, d));
            else if (b.Near && d > FarBike) b.Done = true;
        }
    }

    private static void Wave(Hazards h, PlayerId of, int k, double from)
    {
        ReadOnlySpan<int> pattern = [0, 1, 2, 1, 3, 0, 1, 2]; // ahead, across, row, behind
        var kind = pattern[k % pattern.Length];
        var n = Math.Min(5, 2 + k / 2);
        var gap = 8 + (k * 3) % 6;
        var side = k % 2 == 0 ? 1 : -1;
        var speed = 5.4 + Math.Min(2.4, k * 0.35) + 0.4;
        for (var i = 0; i < n; i++)
        {
            var bike = new Bike { Of = of, Direction = kind == 3 ? 1 : -1, Speed = speed };
            switch (kind)
            {
                case 0: (bike.Along, bike.Lateral) = (from + 48 + i * gap, (i % 2 == 0 ? -1 : 1) * side * HalfLane * 0.6); break;
                case 2: (bike.Along, bike.Lateral, bike.Speed) = (from + 52 + i * 4, -HalfLane + (i + 0.5) * (2 * HalfLane / n), speed - 0.6); break;
                case 3: (bike.Along, bike.Lateral, bike.Speed) = (from - (34 + i * gap * 0.7), (i % 2 == 0 ? -1 : 1) * HalfLane * 0.5, speed + 0.8); break;
                default:
                    var start = (i % 2 == 0 ? 1 : -1) * side;
                    (bike.Along, bike.Lateral, bike.ToLateral, bike.Cross, bike.Speed) = (from + 20 + i * gap * 0.8, start * (HalfLane + 0.3), -start * HalfLane, true, speed - 1.2);
                    break;
            }
            h.Bikes.Add(bike);
        }
    }

    private void Knocked(State state, PointDef[] lane, double length, PlayerId id, Player p, SimContext context)
    {
        var (h, run) = (state.Hazards, state.Run);
        var m = Of(h, id);
        m.Hits++;
        context.Publish(new StoryNotice(id, new TextKey("story.world.fatbike.hit")));
        if (m.Hits % HitsToRestart != 0) return;
        var third = length / 3;
        var start = Math.Clamp((int)(m.LaneAlong / third), 0, 2) * third;
        var (x, y, _) = PointAt(lane, start);
        p.Position = new WorldPos(x, y);
        context.Publish(new StoryCarried(id, p.Position));
        context.Publish(new StoryNotice(id, new TextKey("story.world.fatbike.restart")));
        h.Bikes.RemoveAll(b => b.Of == id);
        (m.LaneAlong, m.Fired) = (start, (int)(start / Math.Max(length, 1) * Math.Clamp((int)Math.Round(length / 55), 4, 8)));
        run.TimeLeft += RestartSeconds;
    }

    // ---- crowds

    private void Crowd(State state, PointDef[] crowds, SimContext context)
    {
        var (h, run) = (state.Hazards, state.Run);
        foreach (var crowd in crowds) h.Movers.Add(new Mover(MoverKind.Crowd, crowd.X, crowd.Y));
        var seconds = context.Tick * context.Delta;
        foreach (var id in run.Members)
        {
            if (context.Find(id) is not { Connected: true } p || vehicles.VehicleOf(id) is not null) continue;
            var m = Of(h, id);
            if (seconds < m.ShoveAt) continue;
            foreach (var crowd in crowds)
            {
                if (!Within(p, crowd.X, crowd.Y, CrowdReach)) continue;
                m.ShoveAt = seconds + CrowdEvery;
                var (dx, dy) = (p.Position.X - crowd.X, p.Position.Y - crowd.Y);
                var d = Math.Max(0.1, Math.Sqrt(dx * dx + dy * dy));
                p.Position = new WorldPos(p.Position.X + dx / d * CrowdShove, p.Position.Y + dy / d * CrowdShove);
                context.Publish(new StoryCarried(id, p.Position));
                context.Publish(new StoryNotice(id, new TextKey("story.world.crowd")));
                break;
            }
        }
    }
}
