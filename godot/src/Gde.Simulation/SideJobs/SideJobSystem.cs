using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Combat;
using Gde.Core;
using Gde.Economy;
using Gde.Police;
using Gde.Story;
using Gde.Vehicles;

namespace Gde.SideJobs;

/// <summary>
/// The rules of every side job on top of the economy's shifts: the economy starts, invites, pays and ends a shift,
/// this system plays its rounds and reports JobRoundCompleted or JobFailed. Every member is equal; whoever leads is
/// only the first in line and the next one takes over. Running shifts are not saved.
/// </summary>
public sealed class SideJobSystem(SideJobData data, ISideJobWorld world, Action<ICommand> enqueue) : ISystem, IAdoptsPlayer
{
    public const double NextRoundDelay = 1.6, SpotRadius = 2.4, AwayLimit = 60, AboardRadius = 8, NightBonus = 1.25;
    public const double AccidentWindow = 3;
    public const long AccidentFine = 10;
    private const int AccidentStars = 2;
    private const int SampleTicks = 6;

    private sealed class Shift
    {
        public required SideJobDef Def;
        public required JobRun Run;
        public required RunContext Context;
        public double Elapsed, Wait, Away;
        public bool Between, Closing;
        public EntityId? Vehicle;
        public PlayerId Sampled;
        public WorldPos Last;
        public int Ticks;
        public double VelocityX, VelocityY;
        public double HitAt = double.NegativeInfinity;
        public int Accidents;
    }

    private readonly List<Shift> _shifts = [];
    private readonly Dictionary<(int Player, string Job), int> _rounds = [];
    private readonly Dictionary<PlayerId, EntityId> _vehicles = [];
    private readonly Dictionary<(int Player, string Job), int> _shiftsWorked = [];
    private bool _feast;

    private static readonly int[] MilestoneRounds = [10, 25, 50, 100, 250, 500];
    private static readonly long[] MilestonePay = [30, 60, 100, 200, 400, 750];

    public string Key => "sidejobs";
    public SideJobData Data => data;

    /// <summary>Paid rounds this player ever did in a job.</summary>
    public int Rounds(PlayerId player, string job) => _rounds.GetValueOrDefault((player.Value, job));

    /// <summary>How often this player ever began or joined a shift of a job.</summary>
    public int ShiftsWorked(PlayerId player, string job) => _shiftsWorked.GetValueOrDefault((player.Value, job));

    private void Count(PlayerId player, string job) => _shiftsWorked[(player.Value, job)] = ShiftsWorked(player, job) + 1;

    private Shift? Find(int id)
    {
        foreach (var s in _shifts)
            if (s.Context.Shift == id) return s;
        return null;
    }

    private Shift? Of(PlayerId player)
    {
        foreach (var s in _shifts)
            if (s.Context.Members.Contains(player)) return s;
        return null;
    }

    public JobRun? RunOf(PlayerId player) => Of(player)?.Run;
    public RunContext? ContextOf(PlayerId player) => Of(player)?.Context;

    /// <summary>Whether the bus this player drives on a shift stands with its doors open.</summary>
    public bool BusDoorsOpen(PlayerId driver) => Of(driver) is { Closing: false, Run: TimetableRun { DoorsOpen: true } } s && s.Context.Leader == driver;
    /// <summary>The story gate.</summary>
    public Func<PlayerId, string, TextKey?>? Locked { get; set; }
    public Func<PlayerId, double>? TimeFactor { get; set; }
    /// <summary>Water, road or building at a spot, for jobs that lay out a field.</summary>
    public Func<double, double, bool>? Solid { get; set; }

    /// <summary>Why this player cannot start the job at this moment, on top of the economy's own rules; null when open.</summary>
    public TextKey? Closed(PlayerId player, string job)
    {
        if (!data.Jobs.TryGetValue(job, out var def)) return Economy.Texts.NoJob;
        if (Locked?.Invoke(player, job) is { } later) return later;
        if (def.Night && world.Hour is >= 5 and < 22) return Texts.NightOnly;
        if (def.Once && Rounds(player, job) > 0) return Texts.OnlyOnce;
        return null;
    }

    /// <summary>The start spot within reach, for the prompt and the StartJobCommand.</summary>
    public string? SpotAt(WorldPos where)
    {
        string? best = null;
        var distance = SpotRadius;
        foreach (var def in data.Jobs.Values)
            if (def.Start.DistanceTo(where) is var d && d <= distance) (best, distance) = (def.Id, d);
        return best;
    }

    /// <summary>Set on a guest of a session: the view comes from the host.</summary>
    public Func<PlayerId, SideJobView, bool>? Remote { get; set; }

    /// <summary>Fills the view of this player's shift; false when the player has none.</summary>
    public bool Describe(PlayerId player, SideJobView view)
    {
        if (Remote is { } remote) return remote(player, view);
        view.Dots.Clear();
        view.Props.Clear();
        view.Facts.Clear();
        view.Options.Clear();
        (view.AtMarker, view.Aboard) = (SideJobLoad.None, SideJobLoad.None);
        (view.Marker, view.Prompt, view.TimeLeft, view.Quality, view.Meter, view.ShiftLeft) = (null, null, null, null, null, null);
        view.WaitLeft = null;
        (view.Done, view.Total, view.Value, view.Target, view.MeterFrom, view.MeterTo, view.CanHelp) = (0, 0, 0, 0, 0, 0, false);
        (view.ShiftNumber, view.Round, view.Streak) = (0, 0, 0);
        if (Of(player) is not { } s || s.Closing) return false;
        (view.Shift, view.Job, view.Leader) = (s.Context.Shift, s.Def.Id, s.Context.Leader == player);
        (view.ShiftNumber, view.Round, view.Streak) = (ShiftsWorked(player, s.Def.Id), s.Context.Round, s.Context.Streak);
        if (ShiftLength(s.Def) is { } length) view.ShiftLeft = Math.Max(0, length - s.Elapsed);
        if (s.Between)
        {
            view.Goal = Texts.Wait;
            view.WaitLeft = Math.Max(0, s.Wait);
            return true;
        }
        view.TimeLeft = s.Run.TimeLeft;
        s.Run.Describe(s.Context, player, view);
        view.CanHelp = s.Run.HelpPossible(s.Context, player);
        return true;
    }

    public static double? ShiftLength(SideJobDef def) => def.Once || def.NoShift ? null : def.Family == "kantoorklus" ? 240 : 300;

    public void Handle(ICommand command, SimContext context)
    {
        if (command is StopJobCommand stop) Drop(stop.Player);
        else if (command is SideJobAct or SideJobAdjust or SideJobHelp && Of(command.Player) is { Between: false, Closing: false } s)
        {
            s.Context.Sim = context;
            switch (command)
            {
                case SideJobAct a: s.Run.Act(s.Context, a.Player, a.Choice); break;
                case SideJobAdjust a: s.Run.Adjust(s.Context, a.Player, a.Direction); break;
                case SideJobHelp a: s.Run.Help(s.Context, a.Player); break;
            }
        }
    }

    // the shift itself stays until the economy says it ended: a last JobPaid may still be on its way
    private void Drop(PlayerId player)
    {
        foreach (var s in _shifts) s.Context.Members.Remove(player);
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case JobStarted started: Start(started, context); break;
            case JobJoined joined when Find(joined.Shift) is { } s && !s.Context.Members.Contains(joined.Player):
                s.Context.Members.Add(joined.Player);
                Count(joined.Player, s.Def.Id);
                break;
            case JobPaid paid when Find(paid.Shift) is { } s: Paid(paid.Player, s, context); break;
            case JobEnded ended when Find(ended.Shift) is { } s:
                _shifts.Remove(s);
                if (s.Def.Vehicle is { } model) context.Publish(new SideJobVehicleReleased(ended.Shift, model));
                break;
            case Gde.Business.FairChanged f: _feast = f.Open; break;
            case PlayerLeft left: Drop(left.Player); _vehicles.Remove(left.Player); break;
            case CyclistDown { Melee: false, By: { } by } when _vehicles.ContainsKey(by) && Of(by) is { } s && s.Context.Leader == by:
                s.HitAt = s.Elapsed;
                break;
            case WantedChanged w when w.Stars > 0:
                if (!Forgive(w, context)) Trouble(w.Player, false, context);
                break;
            case PlayerArrested a: Trouble(a.Player, true, context); break;
            case PlayerDowned { ByPlayer: false } d: Trouble(d.Player, true, context); break;
            case VehicleEntered v: _vehicles[v.Player] = v.Vehicle; break;
            case VehicleExited v: _vehicles.Remove(v.Player); break;
            case VehicleImpact impact:
                foreach (var s in _shifts)
                    if (_vehicles.TryGetValue(s.Context.Leader, out var id) && id == impact.Vehicle) s.Context.Bump += impact.Strength;
                break;
        }
    }

    private void Start(JobStarted started, SimContext context)
    {
        if (!data.Jobs.TryGetValue(started.Job, out var def)) return;
        if (Closed(started.Starter, started.Job) is { } why)
        {
            context.Publish(new SideJobRefused(started.Starter, started.Job, why));
            enqueue(new StopJobCommand(started.Starter));
            return;
        }
        Count(started.Starter, started.Job);
        var run = new RunContext { World = world, Data = data, Shift = started.Shift, Sim = context, Solid = Solid };
        run.Members.Add(started.Starter);
        var shift = new Shift { Def = def, Run = JobRun.Create(def, data), Context = run };
        _shifts.Add(shift);
        if (def.Vehicle is { } model) context.Publish(new SideJobVehicleRequested(started.Shift, started.Starter, model, def.Start));
        Begin(shift, context);
    }

    private void Begin(Shift s, SimContext context)
    {
        s.Between = false;
        s.Context.Sim = context;
        s.Context.Level = world.JobLevel(s.Context.Leader, s.Def.Id);
        s.Context.Bump = 0;
        s.Context.Feast = _feast;
        s.Run.Begin(s.Context);
        context.Publish(new SideJobRoundStarted(s.Context.Shift, s.Def.Id, s.Context.Round));
    }

    private void Trouble(PlayerId player, bool always, SimContext context)
    {
        if (Of(player) is not { Closing: false } s || (!always && s.Def.AllowWanted)) return;
        if (s.Context.Leader != player) enqueue(new StopJobCommand(player));
        else
        {
            s.Closing = true;
            context.Publish(new JobFailed(s.Context.Shift));
        }
    }

    // somebody rode into your way: the shift goes on, half the run is left and the fine grows (sidejobs.js forgiveAccident)
    private bool Forgive(WantedChanged w, SimContext context)
    {
        if (Of(w.Player) is not { Closing: false } s || s.Def.AllowWanted || s.Context.Leader != w.Player) return false;
        if (w.Stars > AccidentStars || s.Elapsed - s.HitAt > AccidentWindow) return false;
        var fine = AccidentFine * ++s.Accidents;
        s.Context.Streak /= 2;
        context.Publish(new JobAccident(s.Context.Shift, w.Player, fine));
        context.Publish(new SideJobNotice(s.Context.Shift, Texts.Accident, fine));
        return true;
    }

    private void Paid(PlayerId player, Shift s, SimContext context)
    {
        var rounds = Rounds(player, s.Def.Id) + 1;
        _rounds[(player.Value, s.Def.Id)] = rounds;
        context.Publish(new StorySignal(player, "sidejob:" + s.Def.Id));
        context.Publish(new StatRecorded(player, "sjRounds"));
        if (s.Def.Id == "taxi" && Array.IndexOf(MilestoneRounds, rounds) is var m and >= 0)
            context.Publish(new SharedReward([player], MilestonePay[m], Texts.Milestone));
    }

    public void Tick(SimContext context)
    {
        for (var i = 0; i < _shifts.Count; i++)
        {
            var s = _shifts[i];
            if (s.Closing || s.Context.Members.Count == 0) continue;
            s.Context.Sim = context;
            s.Elapsed += context.Delta;
            Sample(s, context);
            var length = ShiftLength(s.Def);
            if (s.Between)
            {
                if ((s.Wait -= context.Delta) > 0) continue;
                if (s.Elapsed >= length) Over(s, context);
                else
                {
                    s.Context.Round++;
                    Begin(s, context);
                }
                continue;
            }
            if (Abandoned(s, context)) continue;
            s.Context.TimeFactor = TimeFactor?.Invoke(s.Context.Leader) ?? 1;
            s.Run.Step(s.Context);
            s.Context.Bump = 0;
            if (s.Run.Outcome is { } outcome) Report(s, outcome, context);
            else if (s.Elapsed >= length + 90) Over(s, context);
        }
        Convoys(context.Delta);
    }

    // haulers of different shifts driving together earn a convoy bonus each
    private void Convoys(double delta)
    {
        for (var i = 0; i < _shifts.Count; i++)
        {
            var mine = _shifts[i];
            if (mine.Closing || mine.Between || mine.Run is not FreightRun { Hauling: true } run || mine.Context.Speed < 1) continue;
            for (var j = 0; j < _shifts.Count; j++)
            {
                var other = _shifts[j];
                if (j == i || other.Closing || other.Between || other.Run is not FreightRun || other.Context.Speed < 1) continue;
                if (Math.Abs(other.Context.Speed - mine.Context.Speed) > FreightRun.ConvoySpeed
                    || other.Context.LeaderPosition.DistanceTo(mine.Context.LeaderPosition) > FreightRun.ConvoyRange) continue;
                run.Accompanied(delta);
                break;
            }
        }
    }

    // on foot and far from the vehicle for too long ends the shift
    private bool Abandoned(Shift s, SimContext context)
    {
        if (_vehicles.ContainsKey(s.Context.Leader)) { (s.Vehicle, s.Away) = (_vehicles[s.Context.Leader], 0); return false; }
        if (s.Vehicle is null || s.Def.Vehicle is null || s.Def.Id is "verhuizing" or "fietsdepot" or "krantenwijk") return false;
        if ((s.Away += context.Delta) <= AwayLimit) return false;
        s.Closing = true;
        context.Publish(new SideJobNotice(s.Context.Shift, Texts.Abandoned));
        context.Publish(new JobFailed(s.Context.Shift));
        return true;
    }

    private static void Sample(Shift s, SimContext context)
    {
        var c = s.Context;
        if (s.Sampled != c.Leader)
        {
            (s.Sampled, s.Last, s.Ticks, s.VelocityX, s.VelocityY) = (c.Leader, c.LeaderPosition, 0, 0, 0);
            (c.Speed, c.Brake, c.Turn) = (0, 0, 0);
            return;
        }
        if (++s.Ticks < SampleTicks) return;
        var now = c.LeaderPosition;
        var time = s.Ticks * context.Delta;
        var (vx, vy) = ((now.X - s.Last.X) / time, (now.Y - s.Last.Y) / time);
        var speed = Math.Sqrt(vx * vx + vy * vy);
        // a jump is a teleport or a change of seat, not driving
        if (speed > 100) (vx, vy, speed) = (0, 0, 0);
        var before = Math.Sqrt(s.VelocityX * s.VelocityX + s.VelocityY * s.VelocityY);
        c.Brake = Math.Max(0, before - speed) / time;
        var turn = before > 0.5 && speed > 0.5 ? Math.Abs(Math.Atan2(s.VelocityX * vy - s.VelocityY * vx, s.VelocityX * vx + s.VelocityY * vy)) : 0;
        c.Turn = speed * turn / time;
        c.Speed = speed;
        (s.Last, s.VelocityX, s.VelocityY, s.Ticks) = (now, vx, vy, 0);
    }

    private void Report(Shift s, RoundOutcome outcome, SimContext context)
    {
        var id = s.Context.Shift;
        context.Publish(new SideJobNotice(id, outcome.Text, outcome.Value, outcome.Of));
        if (outcome.Failed)
        {
            s.Closing = true;
            context.Publish(new JobFailed(id));
            return;
        }
        // finished well within the time: a tempo bonus on the final pay, paid as tip
        var share = 0.0;
        if (s.Def.Tempo && s.Run.TimeLeft is { } left && s.Run.TimeBudget >= 20 && left > 0)
        {
            var rest = left / s.Run.TimeBudget;
            share = rest >= 0.5 ? 0.15 : rest >= 0.3 ? 0.08 : 0;
        }
        var aboard = new List<PlayerId>(s.Context.Members.Count);
        var leader = s.Context.LeaderPosition;
        foreach (var p in s.Context.Members)
            if (s.Context.Position(p).DistanceTo(leader) <= AboardRadius) aboard.Add(p);
        context.Publish(new JobRoundCompleted(id, outcome.Base, outcome.Tip, outcome.Flawless, outcome.Xp, aboard,
            s.Def.Night ? NightBonus : 1, share, outcome.KeepsStreak, outcome.HelpersOnly));
        s.Context.Streak = outcome.KeepsStreak ? s.Context.Streak + 1 : 0;
        (s.Between, s.Wait) = (true, NextRoundDelay);
        if (s.Def.Once) Over(s, context);
    }

    private void Over(Shift s, SimContext context)
    {
        s.Closing = true;
        context.Publish(new SideJobShiftDone(s.Context.Shift, s.Def.Id, s.Context.Round + 1));
        foreach (var p in s.Context.Members) enqueue(new StopJobCommand(p));
    }

    /// <summary>Rounds and shifts of a side job of the old game (sidejobs.js): the higher count stays.</summary>
    public void Import(PlayerId player, string job, int rounds, int shifts)
    {
        if (!data.Jobs.ContainsKey(job)) return;
        var key = (player.Value, job);
        if (rounds > _rounds.GetValueOrDefault(key)) _rounds[key] = rounds;
        if (shifts > _shiftsWorked.GetValueOrDefault(key)) _shiftsWorked[key] = shifts;
    }

    public JsonNode Save()
    {
        var list = new JsonArray();
        foreach (var ((player, job), rounds) in _rounds.OrderBy(e => e.Key.Player).ThenBy(e => e.Key.Job, StringComparer.Ordinal))
            list.Add(new JsonObject { ["player"] = player, ["job"] = job, ["rounds"] = rounds });
        var shifts = new JsonArray();
        foreach (var ((player, job), count) in _shiftsWorked.OrderBy(e => e.Key.Player).ThenBy(e => e.Key.Job, StringComparer.Ordinal))
            shifts.Add(new JsonObject { ["player"] = player, ["job"] = job, ["shifts"] = count });
        return new JsonObject { ["rounds"] = list, ["shifts"] = shifts };
    }

    /// <summary>A guest's own job levels come along; shifts under way go on.</summary>
    public void Adopt(PlayerId player, JsonObject share)
    {
        foreach (var e in share["shifts"].Objects()) Import(player, e["job"].Text(), 0, Math.Max(0, e["shifts"].Int()));
        foreach (var e in share["rounds"].Objects()) Import(player, e["job"].Text(), Math.Max(0, e["rounds"].Int()), 0);
    }

    public void Load(JsonNode node)
    {
        _shifts.Clear();
        _vehicles.Clear();
        _rounds.Clear();
        _shiftsWorked.Clear();
        foreach (var e in node["shifts"].Objects())
            if (e["job"].Text() is var job && data.Jobs.ContainsKey(job))
                _shiftsWorked[(e["player"].Int(), job)] = Math.Max(0, e["shifts"].Int());
        foreach (var e in node["rounds"].Objects())
            if (e["job"].Text() is var job && data.Jobs.ContainsKey(job))
                _rounds[(e["player"].Int(), job)] = Math.Max(0, e["rounds"].Int());
    }
}
