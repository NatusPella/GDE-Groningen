using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Challenge;
using Gde.Core;
using Gde.Combat;
using Gde.Economy;
using Gde.Police;
using Gde.Progress;

namespace Gde.Story;

/// <summary>
/// The player walked into their own flat. The home screen is drawn by each player's own game, so this is how the story
/// hears of it; it counts only while the player stands at the goal of a stage that asks for it.
/// </summary>
public sealed record EnterOwnHome(PlayerId Player) : ICommand;

/// <summary>The extra pay of a mission finished on Pittig.</summary>
public sealed record BravePaid(PlayerId Player, long Amount) : IEvent;

public sealed partial class StoryRun
{
    /// <summary>The player was at the goal when the stage started (<see cref="StageDef.Breather"/>).</summary>
    internal bool Pausing { get; set; }
    /// <summary>The clock of the stage runs already, before its hold is over (<see cref="StageDef.ClockHold"/>).</summary>
    internal bool ClockStarted { get; set; }
}

/// <summary>
/// The story. Progress is per player. Activities run for each player on their own; a mission is started by
/// one player and shared by those who accept, without extra rights for anyone. Every member who finishes
/// it gets the step in their own story and, once, the full reward.
/// </summary>
public sealed partial class StorySystem(StoryContent content, IWallet wallet, IStoryFacts facts) : ISystem, Gde.Saving.IAdoptsPlayer
{
    /// <summary>Seconds in which a late "yes" still counts for timed missions.</summary>
    public const double JoinWindow = 15;
    public const double GroupBonusPerPlayer = 0.5, GroupBonusMax = 1.5;
    /// <summary>A scene stage moves on by itself this long after its lines, so nobody can block the group.</summary>
    public const double SceneGrace = 5;
    public const double ResumeSeconds = 45;
    /// <summary>Each player's own share of a mission reward (difficulty); unset is all of it.</summary>
    public Func<PlayerId, double>? RewardScale { get; set; }

    /// <summary>The share of a mission reward paid on top to a player who plays on Pittig.</summary>
    public Func<PlayerId, double>? BraveShare { get; set; }
    /// <summary>A run takes the time and quicktime options of whoever started it.</summary>
    public Func<PlayerId, DifficultyOptions>? Options { get; set; }
    /// <summary>Each player's own difficulty; unset is the standard one.</summary>
    public Func<PlayerId, Difficulty>? DifficultyOf { get; set; }
    /// <summary>The light help stretches every time limit by this.</summary>
    public const double HelpTime = 1.5;
    /// <summary>A step may be skipped after one failed attempt, or after this long (game/js/storyskip.js).</summary>
    public const double SkipStuckSeconds = 300;
    public const double SkipPayShare = 0.5;
    internal const string Hijacked = "hijacked";
    public const string HomeEntered = "home:entered";

    private readonly List<PlayerStory> _players = [];
    private readonly List<StoryRun> _missions = [];
    private int _lastRun;

    /// <summary>Whether two players play the story together (<see cref="StoryGroups"/>); unset: everybody does.</summary>
    public Func<PlayerId, PlayerId, bool>? Together { get; set; }

    public string Key => "story";
    public IReadOnlyList<StoryRun> Missions => _missions;

    public bool IsDone(PlayerId player, string step) => Find(player)?.Done.Contains(step) == true;
    public StepDef? CurrentStep(PlayerId player) => Find(player) is { } p && Next(p) is var i && i >= 0 && i < content.Steps.Length ? content.Steps[i] : null;
    /// <summary>What the next mission still asks of this player ("owns:bike"), or null.</summary>
    public string? Missing(PlayerId player) => CurrentStep(player) is { Kind: StepKind.Mission } step ? Unmet(step, player) : null;

    public StoryRun? ActivityOf(PlayerId player) => Find(player)?.Activity;
    public StoryRun? MissionOf(PlayerId player) => Find(player)?.Mission;
    /// <summary>Whether the step in hand of this player has a stage that waits for this signal.</summary>
    public bool StepAsks(PlayerId player, string signal)
    {
        if (CurrentStep(player) is { } step)
            foreach (var stage in step.Stages)
                if (stage.Signal == signal) return true;
        return false;
    }

    /// <summary>The mission of this player stands at the paint shop: the respray it asks for is free and always offered.</summary>
    public bool WaitsForRespray(PlayerId player) => MissionOf(player) is { Current: { Kind: StageKind.Signal, Signal: "garage:resprayed" } };

    /// <summary>The side mission that starts where the player stands and that they have not done, or null.</summary>
    public StepDef? SideAt(PlayerId player, WorldPos at)
    {
        var steps = content.Steps;
        for (var i = 0; i < steps.Length; i++)
            if (steps[i] is { Side: true, Start: { } start } step && start.Contains(at) && !IsDone(player, step.Id)) return step;
        return null;
    }

    /// <summary>Whether the player's step waits for a calm moment before it goes on where they stand.</summary>
    public bool Pausing(PlayerId player) => Find(player)?.Activity is { Pausing: true };

    public bool IsTessa(PlayerId player) => Find(player)?.Tessa == true;
    public void SetTessa(PlayerId player, bool tessa) => State(player).Tessa = tessa;

    /// <summary>Whether the current step may be left behind: it failed once or holds somebody up, and it is not the opening or the end.</summary>
    public bool CanSkip(PlayerId player) => Find(player) is { Mission: null } p && CurrentStep(player) is { Built: true } step
        && step.Id is not ("M00" or "E") && (p.SkipByHost || p.Fails.ContainsKey(step.Id) || p.IdleStep == step.Id && p.Idle >= SkipStuckSeconds);

    /// <summary>For imports and tools: mark a step as passed without playing or paying it.</summary>
    public void MarkDone(PlayerId player, string step)
    {
        var p = State(player);
        p.Done.Add(step);
        p.Next = -1;
        if (p.Activity?.Step.Id == step) p.Activity = null;
    }

    /// <summary>The story as far as an old game got: nothing is paid again and nothing done here is undone.</summary>
    public void Import(PlayerId player, IEnumerable<string> passed, string? pick, bool tessa)
    {
        var p = State(player);
        foreach (var step in passed)
            if (content.IndexOf(step) >= 0) MarkDone(player, step);
        if (pick is not null && content.IndexOf(pick) >= 0 && !p.Done.Contains(pick)) p.Pick ??= pick;
        p.Tessa |= tessa;
        p.Next = -1;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case StartMission start: Start(State(start.Player), start.Step, start.Help, context); break;
            case SkipStoryStep skip: Skip(State(skip.Player), context); break;
            case SwitchCharacter change: State(change.Player).Tessa ^= true; break;
            case JoinMission { Accept: true } join: Join(State(join.Player), join.Mission, context); break;
            case LeaveMission leave: Drop(State(leave.Player), context); break;
            case SceneFinished scene: Watched(State(scene.Player), scene.Scene, context); break;
            case ChooseOption choice: Choose(State(choice.Player), choice.Option, context); break;
            case PickStoryStep pick: Pick(State(pick.Player), pick.Step); break;
            case HurryStoryHold hurry: Hurry(State(hurry.Player), context); break;
            case EnterOwnHome home when context.Find(home.Player) is { } at && State(home.Player).Activity is { } activity:
                Signal(activity, new StorySignal(home.Player, HomeEntered, Where: at.Position), context);
                break;
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is VehicleResprayed resprayed) happened = new StorySignal(resprayed.Player, "garage:resprayed");
        switch (happened)
        {
            case PlayerHurt hurt when MissionOf(hurt.Player) is { } hit:
                hit.HurtBy[hurt.Player] = hit.HurtBy.GetValueOrDefault(hurt.Player) + hurt.Amount;
                break;
            case WantedChanged wanted when MissionOf(wanted.Player) is { } chased:
                chased.Stars[wanted.Player] = Math.Max(chased.Stars.GetValueOrDefault(wanted.Player), wanted.Stars);
                break;
            case StorySignal signal when context.Find(signal.Player) is { Connected: true }:
                var p = State(signal.Player);
                if (p.Activity is { } activity) Signal(activity, signal, context);
                if (p.Mission is { } mission) Signal(mission, signal, context);
                break;
            // arrested or knocked out fails the mission (missions.js onRespawn); a fellow player downing you costs nothing
            case PlayerArrested arrested: Caught(arrested.Player, "story.caught.arrested", context); break;
            case PlayerDowned { ByPlayer: false } downed: Caught(downed.Player, "story.caught.down", context); break;
            case PlayerLeft left when Find(left.Player) is { } gone:
                Drop(gone, context);
                break;
            case PlayerJoined joined:
                Welcome(State(joined.Player), context);
                break;
        }
    }

    // whoever still has a fellow member plays on: the mission goes on for the group
    private void Caught(PlayerId player, string reason, SimContext context)
    {
        if (MissionOf(player) is not { } run) return;
        foreach (var member in run.MemberList)
            if (member != player && context.Find(member) is { Connected: true }) return;
        Fail(run, reason, context);
    }

    /// <summary>A newcomer whose own progress is still on its way: nothing starts by itself for them yet.</summary>
    public Func<PlayerId, bool>? Waits { get; set; }

    public void Tick(SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            if (!players[i].Connected) continue;
            var p = State(players[i].Id);
            if (p.Activity is { } activity) Advance(activity, context);
            if (p.Activity is null && Waits?.Invoke(p.Id) != true) StartActivity(p, context);
            if (CurrentStep(p.Id) is { } current && p.Mission is null)
            {
                if (p.IdleStep != current.Id) (p.IdleStep, p.Idle) = (current.Id, 0);
                p.Idle += context.Delta;
            }
        }
        // backwards: a finished or failed mission removes itself
        for (var i = _missions.Count - 1; i >= 0; i--) Advance(_missions[i], context);
    }

    // ---- players and steps

    /// <summary>How often this player has failed this step since it last went well.</summary>
    public int Failures(PlayerId player, string step) => Find(player)?.Fails.GetValueOrDefault(step) ?? 0;

    private PlayerStory? Find(PlayerId id)
    {
        foreach (var p in _players)
            if (p.Id == id) return p;
        return null;
    }

    /// <summary>The opening is under way: the films, the arrival or the first walk up to the flat.</summary>
    public bool OpeningNow => _players.Any(p => p.Activity?.Step.Id is "M00" or "h1x-flat");

    private PlayerStory State(PlayerId id)
    {
        if (Find(id) is { } found) return found;
        var created = new PlayerStory(id);
        _players.Add(created);
        return created;
    }

    /// <summary>The first step that is not done; optional steps only when picked. Steps.Length at the end.</summary>
    private int Next(PlayerStory p)
    {
        if (p.Next >= 0) return p.Next;
        if (p.Pick is { } pick && !p.Done.Contains(pick)) return p.Next = content.IndexOf(pick);
        var i = 0;
        while (i < content.Steps.Length && (content.Steps[i].Optional || p.Done.Contains(content.Steps[i].Id))) i++;
        return p.Next = i;
    }

    private void Pick(PlayerStory p, string? step)
    {
        if (step is not null)
        {
            var i = content.IndexOf(step);
            // optional steps only, and not ahead of where the main line is
            p.Pick = null;
            p.Next = -1;
            if (i < 0 || !content.Steps[i].Optional || content.Steps[i].Side || p.Done.Contains(step) || i > Next(p)) return;
        }
        p.Pick = step;
        p.Next = -1;
        if (p.Activity is { } a && a.Step != content.Steps.ElementAtOrDefault(Next(p))) p.Activity = null;
    }

    private void Welcome(PlayerStory p, SimContext context)
    {
        if (p.Activity is { } a) Announce(a, p.Id, context);
        foreach (var run in _missions)
            if (p.Mission is null && MayJoin(run, p)) Invite(run, p, context);
    }

    /// <summary>The step counts as done for this player alone; a mission pays half, on five euro.</summary>
    private void Skip(PlayerStory p, SimContext context)
    {
        if (!CanSkip(p.Id) || CurrentStep(p.Id) is not { } step) return;
        var paid = step.Kind == StepKind.Mission ? (long)Math.Round(step.Reward * SkipPayShare / 5, MidpointRounding.AwayFromZero) * 5 : 0;
        p.Done.Add(step.Id);
        p.Checkpoints.Remove(step.Id);
        p.Fails.Remove(step.Id);
        if (p.Activity?.Step == step) p.Activity = null;
        p.Next = -1;
        if (paid > 0) wallet.Earn(p.Id, paid, new TextKey(step.Title), context);
        context.Publish(new StepCompleted(p.Id, step.Id, paid));
    }

    /// <summary>On a guest, whose story never steps: the runs the host says this player is in.</summary>
    internal void Mirror(PlayerId player, StoryRun? mission, StoryRun? activity, bool mayskip)
    {
        var p = State(player);
        p.SkipByHost = mayskip;
        if (p.Mission is { } old) _missions.Remove(old);
        (p.Mission, p.Activity) = (mission, activity);
        if (mission is not null) _missions.Add(mission);
    }

    // ---- runs

    private void StartActivity(PlayerStory p, SimContext context)
    {
        var index = Next(p);
        if (index >= content.Steps.Length) return;
        var step = content.Steps[index];
        if (step.Kind != StepKind.Activity || !step.Built) return;
        var run = new StoryRun(++_lastRun, step);
        run.MemberList.Add(p.Id);
        p.Activity = run;
        Cue(step, CueWhen.Start, p.Id, context);
        Enter(run, context);
    }

    private void Start(PlayerStory p, string stepId, bool help, SimContext context)
    {
        if (p.Mission is not null || context.Find(p.Id) is not { } player) return;
        var index = content.IndexOf(stepId);
        if (index < 0) return;
        var step = content.Steps[index];
        if (step.Side ? p.Done.Contains(step.Id) : index != Next(p)) return;
        if (step.Kind != StepKind.Mission || !step.Built || !step.Start!.Contains(player.Position)) return;
        if (Unmet(step, p.Id) is { } missing)
        {
            context.Publish(new StoryNotice(p.Id, new TextKey("story.requires." + missing.Replace(':', '.'))));
            return;
        }

        var level = DifficultyOf?.Invoke(p.Id) ?? Difficulty.Standaard;
        var options = Options?.Invoke(p.Id);
        var run = new StoryRun(++_lastRun, step)
        {
            Help = help, Level = level, QuickTime = options?.QuickTime ?? default,
            TimeScale = (help ? HelpTime : 1) * (options?.Time ?? MissionPace.Of(level).Time),
            CatchScale = (help ? HelpTime : 1) * (options?.TimeFactor ?? MissionPace.Of(level).Time),
        };
        if (step.TimeLimit > 0) run.TimeLeft = run.Limit(step.TimeLimit);
        if (p.Checkpoints.TryGetValue(step.Id, out var cp) && cp.Stage < step.Stages.Length)
        {
            run.Stage = cp.Stage;
            if (step.TimeLimit > 0) run.TimeLeft = Math.Max(cp.TimeLeft * (options?.Time ?? 1), ResumeSeconds);
        }
        else cp = null;
        run.MemberList.Add(p.Id);
        p.Mission = run;
        _missions.Add(run);
        if (cp is not null)
            foreach (var (tag, at) in cp.Tags) run.Tags[tag] = at;
        // resumed inside a window: a fresh one
        if (step.Window is { } window && run.Stage > window.From && run.Stage <= window.Until) run.WindowLeft = run.Limit(window.Seconds);
        Cue(step, CueWhen.Start, p.Id, context);
        Enter(run, context);
        if (cp is not null && run.Stage == cp.Stage) (run.Count, run.Damage) = (cp.Count, cp.Damage);

        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            if (players[i].Id == p.Id || !players[i].Connected || !WithRun(run, players[i].Id)) continue;
            var other = State(players[i].Id);
            if (other.Mission is null) Invite(run, other, context);
        }
    }

    private string? Unmet(StepDef step, PlayerId player, bool joining = false)
    {
        foreach (var fact in step.Requires)
            if (joining && fact.StartsWith(StoryFacts.GearPrefix, StringComparison.Ordinal)) continue;
            else if (fact.StartsWith("done:", StringComparison.Ordinal) ? !IsDone(player, fact["done:".Length..]) : !facts.Has(player, fact)) return fact;
        return null;
    }

    private void Invite(StoryRun run, PlayerStory p, SimContext context) =>
        context.Publish(new MissionInvited(p.Id, run.Id, run.Step.Id, run.MemberList[0],
            !run.Step.Side && !p.Done.Contains(run.Step.Id) && content.IndexOf(run.Step.Id) > Next(p)));

    // a mission belongs to the group of those on it; others neither hear of it nor step in
    internal bool WithRun(StoryRun run, PlayerId player)
    {
        if (Together is null) return true;
        foreach (var member in run.MemberList)
            if (!Together(player, member)) return false;
        return true;
    }

    private bool MayJoin(StoryRun run, PlayerStory p)
    {
        if (!WithRun(run, p.Id)) return false;
        if (Unmet(run.Step, p.Id, joining: true) is not null) return false;
        if (run.Age <= JoinWindow || run.Left.Contains(p.Id)) return true;
        // later than the window: never for races and timed missions, and not once the last stage runs
        return run.Step.LateJoin == LateJoin.Open && run.Stage < run.Step.Stages.Length - 1;
    }

    private void Join(PlayerStory p, int id, SimContext context)
    {
        if (p.Mission is not null) return;
        foreach (var run in _missions)
        {
            if (run.Id != id || !MayJoin(run, p)) continue;
            run.MemberList.Add(p.Id);
            p.Mission = run;
            Announce(run, p.Id, context);
            return;
        }
    }

    /// <summary>
    /// A player left the group in the middle of a mission: those left behind change nothing, and the one who went
    /// plays on from the same place in a run of their own.
    /// </summary>
    internal void Fork(PlayerId leaver, StoryGroups groups, SimContext context)
    {
        if (Find(leaver) is not { Mission: { } old } p || old.MemberList.All(m => groups.Together(leaver, m))) return;
        var run = new StoryRun(++_lastRun, old.Step)
        {
            Stage = old.Stage, Count = old.Count, Held = old.Held, TimeLeft = old.TimeLeft, Damage = old.Damage, Help = old.Help,
            Level = old.Level, QuickTime = old.QuickTime, TimeScale = old.TimeScale, CatchScale = old.CatchScale, Age = old.Age,
            StageAge = old.StageAge, WindowLeft = old.WindowLeft, Extended = old.Extended, Forked = true,
        };
        foreach (var (tag, stage) in old.Tags) run.Tags[tag] = stage;
        foreach (var (stage, clock) in old.StageClocks) run.StageClocks[stage] = clock;
        foreach (var subject in old.Seen) run.Seen.Add(subject);
        run.Told.UnionWith(old.Told);
        if (old.Watched.Contains(leaver)) run.Watched.Add(leaver);
        if (old.HurtBy.TryGetValue(leaver, out var hurt)) run.HurtBy[leaver] = hurt;
        if (old.Stars.TryGetValue(leaver, out var stars)) run.Stars[leaver] = stars;
        old.MemberList.Remove(leaver);
        old.Left.Add(leaver);
        run.MemberList.Add(leaver);
        p.Mission = run;
        _missions.Add(run);
        Prepare(run);
        Announce(run, leaver, context);
    }

    private void Drop(PlayerStory p, SimContext context)
    {
        if (p.Mission is not { } run) return;
        Remember(run, p);
        run.MemberList.Remove(p.Id);
        p.Mission = null;
        if (run.MemberList.Count == 0) Close(run);
    }

    private static Checkpoint? Snapshot(StoryRun run)
    {
        if (!run.Step.Checkpoints) return null;
        // a choice cannot be rebuilt cold: resume before it
        var stage = run.Stage;
        while (stage > 0 && run.Step.Stages[stage].Kind == StageKind.Choice) stage--;
        if (stage == 0) return null;
        // choices that will be made again must not leave their tag behind
        var tags = run.Tags.Where(t => t.Value < stage).ToDictionary();
        // saved without the options of this run, so another level resumes fairly
        // the clock of the start of the stage, not of the moment it went wrong (missions.js saveCheckpoint)
        var clock = run.StageClocks.GetValueOrDefault(stage, run.TimeLeft);
        var left = double.IsFinite(clock) ? Math.Max(1, clock / run.TimeScale) : run.Step.TimeLimit;
        return new Checkpoint(stage, stage == run.Stage ? run.Count : 0, left, run.Damage, tags);
    }

    private static void Remember(StoryRun run, PlayerStory p)
    {
        if (Snapshot(run) is { } cp && !(p.Checkpoints.TryGetValue(run.Step.Id, out var old) && old.Stage > cp.Stage))
            p.Checkpoints[run.Step.Id] = cp;
    }

    private void Close(StoryRun run)
    {
        run.Ended = true;
        _missions.Remove(run);
        foreach (var id in run.MemberList)
            if (Find(id) is { } p) p.Mission = null;
    }

    private void Fail(StoryRun run, string? reason, SimContext context)
    {
        foreach (var id in run.MemberList)
        {
            var p = State(id);
            Remember(run, p);
            p.Fails[run.Step.Id] = p.Fails.GetValueOrDefault(run.Step.Id) + 1;
            context.Publish(new MissionFailed(id, run.Step.Id, reason is null ? null : new TextKey(reason)));
        }
        Close(run);
    }

    /// <summary>What a mission is done with is wrecked or gone, and the step has no words of its own for that.</summary>
    internal void LoseRide(StoryRun run, SimContext context)
    {
        if (!run.Ended) Fail(run, "story.world.ride.lost", context);
    }

    // ---- stages

    private static void Cue(StepDef step, CueWhen when, PlayerId player, SimContext context)
    {
        foreach (var cue in step.Cues)
            if (cue.When == when) context.Publish(new SceneCued(player, cue.Scene));
        foreach (var m in step.Messages)
            if (m.When == when) context.Publish(new StoryMessage(player, new TextKey(m.From), new TextKey(m.Text)));
    }

    private static void Announce(StoryRun run, PlayerId player, SimContext context)
    {
        var stage = run.Current;
        static TextKey? Key(string? id) => id is null ? null : new TextKey(id);
        context.Publish(new StageStarted(player, run.Step.Id, run.Stage, Key(stage.Label), Key(run.HasTag(Hijacked) ? stage.SayHijacked ?? stage.Say : stage.Say),
            Key(stage.Card?.Goal), Key(stage.Card?.Pressure), Key(stage.Card?.Outcome)));
        foreach (var scene in run.Playing) context.Publish(new SceneCued(player, scene));
        foreach (var scene in stage.Cues) context.Publish(new SceneCued(player, scene));
    }

    private void Enter(StoryRun run, SimContext context)
    {
        if (run.Step.Id == "M00" && run.Stage == 0) StageClock?.Invoke(OpeningStartHour, false, run, context);
        run.Count = 0;
        run.Held = 0;
        run.StageAge = 0;
        run.Seen.Clear();
        run.Watched.Clear();
        run.ClockStarted = false;
        run.Posts = null;
        run.StageClocks[run.Stage] = run.TimeLeft;
        var stage = run.Current;
        // whoever stands at the goal already gets a calm moment first
        run.Pausing = stage is { Kind: StageKind.Goto, Breather: > 0, At: { } here } && AnyWithin(run, here.X, here.Y, here.Radius, context);
        if ((stage.IfTag is { } needed && !run.HasTag(needed)) || (stage.UnlessTag is { } barred && run.HasTag(barred)))
        {
            NextStage(run, context);
            return;
        }
        Prepare(run);
        if (stage.Clock is { } hour) StageClock?.Invoke(hour, stage.ClockIfDay, run, context);
        if (run.Step.Window is { } window && run.Stage == window.From) (run.WindowLeft, run.Extended) = (run.Limit(window.Seconds), false);
        foreach (var id in run.MemberList)
        {
            Announce(run, id, context);
            if (stage.Stars > 0 || stage.Calm) context.Publish(new StoryWanted(id, stage.Stars));
        }
        if (run.Current.Kind != StageKind.Pay) return;
        var reason = new TextKey(run.Current.Reason!);
        // whoever is short pays what they have; the companion covers the rest
        foreach (var id in run.MemberList)
            if (Math.Min(wallet.Balance(id), run.Current.Amount) is var amount && amount > 0)
                wallet.TrySpend(id, amount, reason, context);
        NextStage(run, context);
    }

    /// <summary>Picks the scenes of the current stage and times them.</summary>
    internal void Prepare(StoryRun run)
    {
        run.Playing = run.Current.Scenes;
        foreach (var c in run.Current.ScenesByTag)
            if (run.HasTag(c.Tag)) { run.Playing = [c.Scene]; break; }
        run.SceneSeconds = 0;
        foreach (var scene in run.Playing) run.SceneSeconds += content.Scene(scene)?.Seconds ?? 0;
    }

    private const double VehicleGrace = 20;

    private void NextStage(StoryRun run, SimContext context)
    {
        if (run.Stage + 1 < run.Step.Stages.Length)
        {
            run.Stage++;
            Enter(run, context);
        }
        else Complete(run, context);
    }

    // the opening is an afternoon arrival under a high sun (#2015, owner 31-12): films and first moment of play
    private const double OpeningStartHour = 13.25, OpeningEndHour = 14;

    private void Complete(StoryRun run, SimContext context)
    {
        var step = run.Step;
        var reward = step.Reward;
        if (step.DamageFine > 0 && run.Damage >= 1)
            reward -= (long)Math.Min(Math.Round(reward * 0.75), Math.Round(run.Damage * step.DamageFine));
        reward = Math.Max(reward, step.MinReward);
        var bonus = Math.Min(GroupBonusMax, 1 + GroupBonusPerPlayer * (run.MemberList.Count - 1));
        reward = (long)Math.Round(reward * bonus, MidpointRounding.AwayFromZero);

        foreach (var id in run.MemberList)
        {
            var p = State(id);
            p.Checkpoints.Remove(step.Id);
            p.Fails.Remove(step.Id);
            if (p.Activity == run) p.Activity = null;
            // once per player: playing along again pays nothing
            if (step.Medal is { } medal) Award(run, step, medal, p, context);
            var paid = p.Done.Add(step.Id) ? (long)Math.Round(reward * (RewardScale?.Invoke(id) ?? 1), MidpointRounding.AwayFromZero) : 0;
            p.Next = -1;
            if (paid > 0) wallet.Earn(id, paid, new TextKey(step.Title), context);
            // Pittig has a reward of its own (#1597): a share on top of what a mission pays this player
            var brave = step.Kind == StepKind.Mission ? (long)Math.Round(paid * (BraveShare?.Invoke(id) ?? 0), MidpointRounding.AwayFromZero) : 0;
            if (brave > 0)
            {
                wallet.Earn(id, brave, new TextKey("story.brave.reason"), context);
                context.Publish(new BravePaid(id, brave));
            }
            context.Publish(new StepCompleted(id, step.Id, paid, step.Done is { } done ? new TextKey(done) : null,
                step.HandBack is { } back ? new TextKey(back) : null,
                step.Kind == StepKind.Mission ? run.Age : 0, Math.Max(run.HurtBy.GetValueOrDefault(id), run.Damage)));
            foreach (var scene in step.Outro) context.Publish(new SceneCued(id, scene));
            Cue(step, CueWhen.After, id, context);
        }
        // moving day goes on in the afternoon
        if (step.Id == "M00") StageClock?.Invoke(OpeningEndHour, false, run, context);
        if (step.Kind == StepKind.Mission) Close(run);
        else run.Ended = true;
    }

    /// <summary>Fatbikes (and whatever else counts as being hit) a member took during a run; set by the world.</summary>
    internal Func<StoryRun, PlayerId, int>? HitsTaken { get; set; }

    private const double ExtraTimeLeft = 60;

    // every member is judged on their own time, wounds and wanted level; a better medal pays its bonus once
    private void Award(StoryRun run, StepDef step, MedalDef medal, PlayerStory p, SimContext context)
    {
        var hurt = Math.Max(run.HurtBy.GetValueOrDefault(p.Id), run.Damage);
        var target = MissionPace.Of(DifficultyOf?.Invoke(p.Id) ?? Difficulty.Standaard).Target;
        HazardRules.MedalTime(run.Age, hurt, run.Stars.GetValueOrDefault(p.Id), medal with { Gold = medal.Gold * target, Silver = medal.Silver * target }, out var tier);
        context.Publish(new ResultRecorded(p.Id, medal.Record, Math.Round(run.Age, 1), tier, true));
        var extra = step.Stages.Any(s => s.Kind == StageKind.Route) && step.TimeLimit > 0
            ? run.TimeLeft >= ExtraTimeLeft
            : (HitsTaken?.Invoke(run, p.Id) ?? 0) == 0;
        if (extra) context.Publish(new AchievementEarned(p.Id, "m" + medal.Record["mission:".Length..] + "_extra"));
        var paid = p.Medals.GetValueOrDefault(step.Id);
        if (tier <= paid) return;
        p.Medals[step.Id] = tier;
        var bonus = (long)Math.Round(HazardRules.MedalBonus(step.Reward, paid, tier) * (RewardScale?.Invoke(p.Id) ?? 1), MidpointRounding.AwayFromZero);
        if (bonus > 0) wallet.Earn(p.Id, bonus, new TextKey("story.world.medal"), context);
    }

    private void Advance(StoryRun run, SimContext context)
    {
        var stage = run.Current;
        run.Age += context.Delta;
        run.StageAge += context.Delta;
        if (run.Step.TimeLimit > 0 && stage.Kind != StageKind.Scene && (run.StageAge > stage.ClockHold || run.ClockStarted) && (run.TimeLeft -= context.Delta) <= 0)
        {
            Fail(run, run.Step.TimeUp, context);
            return;
        }
        if (stage.TimeLimit > 0 && run.StageAge > run.Limit(stage.TimeLimit))
        {
            Fail(run, stage.TimeUp, context);
            return;
        }
        if (run.Step.Window is { } window && run.Stage >= window.From && run.Stage <= window.Until
            && stage.Kind != StageKind.Scene && (run.WindowLeft -= context.Delta) <= 0)
        {
            if (run.Extended)
            {
                Fail(run, window.Reason, context);
                return;
            }
            (run.Extended, run.WindowLeft) = (true, window.Extra * run.TimeScale);
            foreach (var id in run.MemberList) context.Publish(new StoryNotice(id, new TextKey(window.Extend)));
        }
        if (stage.Kind != StageKind.Scene) Beat(run, context);
        if (stage.Posts is not null && (run.Posts is not null || run.MemberList.Count > 1))
        {
            ManPosts(run, context);
            return;
        }
        switch (stage.Kind)
        {
            case StageKind.Scene:
                if (run.StageAge >= Math.Max(run.SceneSeconds, stage.Patience) + SceneGrace || AllWatched(run, context)) NextStage(run, context);
                break;
            case StageKind.Goto:
                Arrive(run, stage, context);
                break;
            case StageKind.Hold:
                var onFoot = stage.NoFact == StoryFacts.Driving;
                // whoever cannot get out still gets there after a while (game/js/reishandeling.js VANGNET_S)
                if (AnyWorking(run, stage.At!, context) && (!onFoot || !AnyHas(run, stage.NoFact) || run.StageAge > VehicleGrace))
                {
                    var before = run.Held;
                    var rate = run.Hurried > 0 ? HoldHurry.Factor : 1;
                    run.Hurried -= context.Delta;
                    if ((run.Held += context.Delta * rate) < stage.Seconds)
                    {
                        Ticked(run, stage, before, context);
                        break;
                    }
                    if (onFoot && stage.Reason is { } done)
                        foreach (var id in run.MemberList) context.Publish(new StoryNotice(id, new TextKey(done)));
                    NextStage(run, context);
                }
                else if (onFoot) run.Held = Math.Max(0, run.Held - context.Delta / 2);
                break;
            case StageKind.Route:
                var point = stage.Points[run.Count];
                if (!AnyDoing(run, stage.Mode, point.X, point.Y, stage.Radius, context)) break;
                run.TimeLeft += stage.BonusSeconds;
                if (++run.Count == stage.Points.Length) NextStage(run, context);
                else run.StageClocks[run.Stage] = run.TimeLeft;
                break;
        }
    }

    /// <summary>Whether this player's tap would help the wait they stand in along.</summary>
    public bool CanHurry(PlayerId player, WorldPos at) =>
        (MissionOf(player) ?? ActivityOf(player)) is { Ended: false, Current: { Kind: StageKind.Hold, At: { } area } } run
        && HoldHurry.Allowed(run.Step, run.Stage, content.Beats) && area.Contains(at);

    private void Hurry(PlayerStory p, SimContext context)
    {
        if (context.Find(p.Id) is not { Connected: true } player || !CanHurry(p.Id, player.Position)) return;
        var run = p.Mission ?? p.Activity!;
        if (MayWork is null || MayWork(run, p.Id, context)) run.Hurried = HoldHurry.Boost;
    }

    private void Beat(StoryRun run, SimContext context)
    {
        if (!content.Beats.TryGetValue(run.Step.Id, out var beats)) return;
        for (var i = 0; i < beats.Length; i++)
        {
            var beat = beats[i];
            var due = beat.Stage is { } at ? run.Stage == at && run.Count >= beat.Count && run.StageAge >= beat.Delay : run.Age >= beat.Time + beat.Delay;
            if (!due || !run.Told.Add(i)) continue;
            foreach (var id in run.MemberList) context.Publish(new StoryNotice(id, new TextKey(beat.Text)));
        }
    }

    // a line at each third of the wait (missions.js hold ticks)
    private static void Ticked(StoryRun run, StageDef stage, double before, SimContext context)
    {
        if (stage.Ticks.Length == 0) return;
        var third = (int)(run.Held / stage.Seconds * 3);
        if (third == (int)(before / stage.Seconds * 3) || third is < 1 or > 2 || third > stage.Ticks.Length) return;
        foreach (var id in run.MemberList) context.Publish(new StoryNotice(id, new TextKey(stage.Ticks[third - 1])));
    }

    private bool AnyHas(StoryRun run, string? fact)
    {
        if (fact is null) return false;
        for (var i = 0; i < run.MemberList.Count; i++)
            if (facts.Has(run.MemberList[i], fact)) return true;
        return false;
    }

    private static bool AnyWithin(StoryRun run, double x, double y, double radius, SimContext context)
    {
        for (var i = 0; i < run.MemberList.Count; i++)
        {
            if (context.Find(run.MemberList[i]) is not { Connected: true } player) continue;
            var dx = player.Position.X - x;
            var dy = player.Position.Y - y;
            if (dx * dx + dy * dy <= radius * radius) return true;
        }
        return false;
    }

    /// <summary>Whether this member is in the way of travelling the stage asks; unset: everybody is.</summary>
    internal Func<StoryRun, PlayerId, StageMode, SimContext, bool>? InMode { get; set; }
    /// <summary>The speed of this member's vehicle; unset: nobody moves.</summary>
    internal Func<PlayerId, double>? SpeedOf { get; set; }
    /// <summary>Whether something else (a column, a race) still holds the arrival back.</summary>
    internal Func<StoryRun, SimContext, bool>? Holding { get; set; }
    /// <summary>Puts the world clock at a mission's hour.</summary>
    public Action<double, bool, StoryRun, SimContext>? StageClock { get; set; }

    /// <summary>Metres per second under which a vehicle counts as standing still (missions.js).</summary>
    public const double StillSpeed = 2;

    private bool Doing(StoryRun run, PlayerId player, StageMode mode, SimContext context) =>
        mode == StageMode.Any || InMode is null || InMode(run, player, mode, context);

    private bool AnyDoing(StoryRun run, StageMode mode, double x, double y, double radius, SimContext context) =>
        Doer(run, mode, x, y, radius, context) is not null;

    private PlayerId? Doer(StoryRun run, StageMode mode, double x, double y, double radius, SimContext context)
    {
        for (var i = 0; i < run.MemberList.Count; i++)
        {
            if (context.Find(run.MemberList[i]) is not { Connected: true } player || !Doing(run, player.Id, mode, context)) continue;
            double dx = player.Position.X - x, dy = player.Position.Y - y;
            if (dx * dx + dy * dy <= radius * radius) return player.Id;
        }
        return null;
    }

    private void Arrive(StoryRun run, StageDef stage, SimContext context)
    {
        var area = stage.At!;
        if (run.Pausing)
        {
            run.Pausing = run.StageAge < stage.Breather && AnyWithin(run, area.X, area.Y, area.Radius, context);
            return;
        }
        if ((Arrived(run, stage, context) ?? AtFacade(run, stage.Mode, area, context)) is not { } who || AnyHas(run, stage.NoFact) || Holding?.Invoke(run, context) == true)
        {
            run.Held = 0;
            return;
        }
        if (stage.Stop > 0 && Math.Abs(SpeedOf?.Invoke(who) ?? 0) > StillSpeed)
        {
            run.Held = 0;
            return;
        }
        if ((run.Held += context.Delta) >= stage.Stop) NextStage(run, context);
    }

    // as Doer, with each member's own circle: smaller on foot than in a vehicle when a talk follows
    private PlayerId? Arrived(StoryRun run, StageDef stage, SimContext context)
    {
        var area = stage.At!;
        for (var i = 0; i < run.MemberList.Count; i++)
        {
            if (context.Find(run.MemberList[i]) is not { Connected: true } player || !Doing(run, player.Id, stage.Mode, context)) continue;
            var radius = ArrivalCircle.Radius(run.Step, run.Stage, stage.Mode == StageMode.Boat || facts.Has(player.Id, StoryFacts.Driving));
            double dx = player.Position.X - area.X, dy = player.Position.Y - area.Y;
            if (dx * dx + dy * dy <= radius * radius) return player.Id;
        }
        return null;
    }

    /// <summary>Whether a building stands at this spot; unset: nothing does.</summary>
    public Func<double, double, double, double, double>? Outline { get; set; }

    private PlayerId? AtFacade(StoryRun run, StageMode mode, AreaDef area, SimContext context)
    {
        if (Outline is not { } outline) return null;
        for (var i = 0; i < run.MemberList.Count; i++)
        {
            if (context.Find(run.MemberList[i]) is not { Connected: true } player || !Doing(run, player.Id, mode, context)) continue;
            double dx = player.Position.X - area.X, dy = player.Position.Y - area.Y;
            // only near the goal: asking what stands on a far one reads its terrain inside the tick
            if (dx * dx + dy * dy > GoalReach.Farthest * GoalReach.Farthest) continue;
            if (outline(area.X, area.Y, player.Position.X, player.Position.Y) < GoalReach.Reach) return player.Id;
        }
        return null;
    }

    /// <summary>Whether this member's presence counts for a hold stage (a job that belongs to one of them); null: everybody's does.</summary>
    internal Func<StoryRun, PlayerId, SimContext, bool>? MayWork { get; set; }

    private bool AnyWorking(StoryRun run, AreaDef area, SimContext context)
    {
        var mode = run.Current.Mode;
        for (var i = 0; i < run.MemberList.Count; i++)
        {
            if (context.Find(run.MemberList[i]) is not { Connected: true } player || MayWork is not null && !MayWork(run, player.Id, context)
                || !Doing(run, player.Id, mode, context)) continue;
            double dx = player.Position.X - area.X, dy = player.Position.Y - area.Y;
            if (dx * dx + dy * dy <= area.Radius * area.Radius) return true;
        }
        return false;
    }

    private static bool AllWatched(StoryRun run, SimContext context)
    {
        for (var i = 0; i < run.MemberList.Count; i++)
            if (context.Find(run.MemberList[i]) is { Connected: true } && !run.Watched.Contains(run.MemberList[i])) return false;
        return true;
    }

    private void Watched(PlayerStory p, string scene, SimContext context)
    {
        Mark(p.Activity);
        Mark(p.Mission);

        // the last scene of the stage is what counts: scenes are played in order
        void Mark(StoryRun? run)
        {
            if (run is { Ended: false } && run.Current.Kind == StageKind.Scene && run.Playing.Length > 0 && run.Playing[^1] == scene)
                run.Watched.Add(p.Id);
        }
    }

    private void Choose(PlayerStory p, int option, SimContext context)
    {
        if (p.Mission is not { } run || run.Current.Kind != StageKind.Choice || (uint)option >= (uint)run.Current.Options.Length) return;
        var picked = run.Current.Options[option];
        if (picked.Tag is { } tag) run.Tags[tag] = run.Stage;
        if (picked.Wrong && run.Current.CountTag is { } counted)
        {
            var n = 1;
            while (run.HasTag(counted + n)) n++;
            run.Tags[counted + n] = run.Stage;
        }
        var reply = new TextKey(picked.Reply);
        foreach (var id in run.MemberList) context.Publish(new ChoiceMade(id, reply));
        NextStage(run, context);
    }

    private void Signal(StoryRun run, StorySignal signal, SimContext context)
    {
        if (run.Ended) return;
        if (signal.Signal == "damage")
        {
            run.Damage += Math.Max(0, signal.Amount);
            return;
        }
        var stage = run.Current;
        if (FailedBy(run.Step.Fails, signal.Signal) is { } failing) { if (run.Step.Kind == StepKind.Mission) Fail(run, failing, context); return; }
        if (FailedBy(stage.Fails, signal.Signal) is { } lost) { if (run.Step.Kind == StepKind.Mission) Fail(run, lost, context); return; }
        if (stage.Kind != StageKind.Signal || stage.Signal != signal.Signal) return;
        if (stage.At is { } area && !(signal.Where is { } where && area.Contains(where))) return;
        if (stage.Distinct && (signal.Subject is null || !run.Seen.Add(signal.Subject))) return;
        // a stunt evening takes points back for a scrape
        run.Count = stage.Distinct ? run.Count + 1 : Math.Max(0, run.Count + (signal.Signal == "stunt-points" ? signal.Amount : Math.Max(0, signal.Amount)));
        if (run.Count >= stage.Count) NextStage(run, context);
        else run.StageClocks[run.Stage] = run.TimeLeft;
    }

    private static string? FailedBy(FailDef[] fails, string signal)
    {
        foreach (var f in fails)
            if (f.Signal == signal) return f.Reason;
        return null;
    }

    // ---- saving

    public JsonNode Save()
    {
        var players = new JsonArray();
        foreach (var p in _players)
        {
            var running = p.Mission is { } run ? Snapshot(run) : null;
            players.Add(p.Save(running, p.Mission?.Step.Id));
        }
        return new JsonObject { ["players"] = players };
    }

    /// <summary>Running missions are not restored: their members start again from the checkpoint.</summary>
    public void Reset() => _lastRun = 0;

    public void Adopt(PlayerId player, JsonObject share)
    {
        if (Find(player) is { } old)
        {
            // never over a mission under way; an activity that just started by itself gives way
            if (old.Mission is not null) return;
            _players.Remove(old);
        }
        ReadOwn(State(player), share);
    }

    private void ReadOwn(PlayerStory p, JsonNode node)
    {
        foreach (var step in node["done"].Items()) p.Done.Add(step.Text());
        foreach (var (step, cp) in node["checkpoints"] as JsonObject ?? [])
            if (cp is JsonObject) p.Checkpoints[step] = PlayerStory.Read(cp);
        p.Tessa = node["tessa"].Flag(false);
        foreach (var (step, n) in node["fails"] as JsonObject ?? []) p.Fails[step] = n.Int();
        foreach (var (step, n) in node["medals"] as JsonObject ?? []) p.Medals[step] = n.Int();
        p.Pick = node["pick"].Text() is var pick && content.IndexOf(pick) >= 0 ? pick : null;
    }

    public void Load(JsonNode data)
    {
        _players.Clear();
        _missions.Clear();
        foreach (var node in data["players"].Items())
        {
            var p = State(new PlayerId(node["id"].Int()));
            ReadOwn(p, node);
            if (node["activity"] is not { } a || content.IndexOf(a["step"].Text()) is var index && index < 0) continue;
            var activity = new StoryRun(++_lastRun, content.Steps[index]);
            var stage = a["stage"].Int();
            if (stage >= activity.Step.Stages.Length || p.Done.Contains(activity.Step.Id)) continue;
            // the story order can change between versions (#1597: Beppe's soup moved behind M02): a saved activity
            // that is not this player's step any more is left out, and plays from its start when its turn comes
            p.Next = -1;
            if (index != Next(p)) continue;
            activity.MemberList.Add(p.Id);
            activity.Stage = stage;
            activity.Count = a["count"].Int();
            activity.Held = a["held"].Num();
            foreach (var s in a["seen"].Items()) activity.Seen.Add(s.Text());
            Prepare(activity);
            p.Activity = activity;
        }
    }
}
