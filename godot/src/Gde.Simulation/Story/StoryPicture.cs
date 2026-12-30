using Gde.Core;

namespace Gde.Story;

/// <summary>One running step as a guest needs it to show and play it.</summary>
public sealed record RunPicture(
    int Id, string Step, int Stage, int Count, double Held, double TimeLeft, double Damage, bool Help, double StageAge, double WindowLeft,
    int Level, int[] Members, string[] Seen, string[] Tags, long? Vehicle, double TargetX, double TargetY, double Along, bool Engaged,
    double[] Movers, double Alert, double Eggs, int Home);

/// <summary>The museum at night for one player.</summary>
public sealed record HeistPicture(
    double Meter, bool Off, bool Tapped, double DistractedAt, bool[] DeadRows, int Done = 0, int Misses = 0, int Dial = 0, double Since = 0);

/// <summary>
/// The story of one player on the side that runs the simulation. The shared save holds no running missions, so a
/// guest gets this beside it and puts it into its own, never stepped, story systems.
/// </summary>
public sealed record StoryPicture(RunPicture? Mission, RunPicture? Activity, HeistPicture? Heist, double Drunk = 0, bool Skip = false);

public sealed partial class StoryWorld
{
    /// <summary>On a guest: the host's tick, which its own simulation does not count. Cleared by a load.</summary>
    public long? HostTick { get; set; }

    /// <summary>The tick that meters, guards and lasers move by.</summary>
    public long Now(long own) => HostTick ?? own;

    /// <summary>The command for the action button; a guest says which moment of the meter it saw.</summary>
    public ICommand PressFor(PlayerId player) => HostTick is { } seen ? new StoryActAt(player, seen) : new StoryAct(player);

    /// <summary>Null when the player has nothing running.</summary>
    public StoryPicture? Picture(PlayerId player)
    {
        var mission = story.MissionOf(player);
        var activity = story.ActivityOf(player) is { Ended: false } a ? a : null;
        var drunk = Math.Round(DrunkOf(player), 2);
        var skip = story.CanSkip(player);
        if (mission is null && activity is null && drunk == 0 && !skip) return null;
        return new StoryPicture(PictureOf(mission, player), PictureOf(activity, player), Heist?.Picture(player), drunk, skip);
    }

    private static double Alerted(State? state, PlayerId player) => state is null ? 0 : Alert(state.Hazards, player);

    // kind, x, y, angle per mover, rounded so a standing thing is not new every tick
    private static double[] Flat(State? state)
    {
        if (state is null) return [];
        var movers = state.Hazards.Movers;
        var flat = new double[movers.Count * 4];
        for (var i = 0; i < movers.Count; i++)
            (flat[i * 4], flat[i * 4 + 1], flat[i * 4 + 2], flat[i * 4 + 3]) =
                ((int)movers[i].Kind, Math.Round(movers[i].X, 1), Math.Round(movers[i].Y, 1), Math.Round(movers[i].Angle, 2));
        return flat;
    }

    private RunPicture? PictureOf(StoryRun? run, PlayerId player)
    {
        if (run is null) return null;
        var state = StateOf(run);
        var members = new int[run.Members.Count];
        for (var i = 0; i < members.Length; i++) members[i] = run.Members[i].Value;
        // rounded where only a clock moves, so the record is not new every tick
        return new RunPicture(run.Id, run.Step.Id, run.Stage, run.Count, Math.Round(run.Held, 1), Math.Ceiling(run.TimeLeft), Math.Round(run.Damage),
            run.Help, Math.Round(run.StageAge, 2), Math.Ceiling(run.WindowLeft), (int)run.Level, members, [.. run.Seen.Order(StringComparer.Ordinal)],
            [.. run.Tags.Keys.Order(StringComparer.Ordinal)], state?.Vehicle?.Value, state?.TargetX ?? 0, state?.TargetY ?? 0,
            state?.Along ?? 0, state?.Engaged ?? false, Flat(state), Math.Round(Alerted(state, player), 2),
            Math.Round(state?.Hazards.Eggs ?? 100), state?.Hazards.Home ?? 0);
    }

    /// <summary>On a guest: replaces what this player's story systems hold. Null clears it.</summary>
    public void Mirror(PlayerId player, StoryPicture? picture, StoryContent content)
    {
        _states.Clear();
        if (picture is { Drunk: > 0 }) _drunk[player] = (picture.Drunk, 0);
        else _drunk.Remove(player);
        var mission = RunOf(picture?.Mission, content);
        var activity = RunOf(picture?.Activity, content);
        story.Mirror(player, mission, activity, picture?.Skip ?? false);
        Keep(mission, picture?.Mission, player);
        Keep(activity, picture?.Activity, player);
        Heist?.Mirror(player, mission, picture?.Heist);
    }

    private StoryRun? RunOf(RunPicture? from, StoryContent content)
    {
        if (from is null || content.IndexOf(from.Step) is var index && index < 0 || (uint)from.Stage >= (uint)content.Steps[index].Stages.Length)
            return null;
        var run = new StoryRun(from.Id, content.Steps[index])
        {
            Stage = from.Stage, Count = from.Count, Held = from.Held, TimeLeft = from.TimeLeft, Damage = from.Damage,
            Help = from.Help, Level = (Gde.Combat.Difficulty)from.Level, StageAge = from.StageAge, WindowLeft = from.WindowLeft,
        };
        foreach (var id in from.Members) run.MemberList.Add(new PlayerId(id));
        foreach (var subject in from.Seen) run.Seen.Add(subject);
        foreach (var tag in from.Tags) run.Tags[tag] = 0;
        story.Prepare(run);
        return run;
    }

    private void Keep(StoryRun? run, RunPicture? from, PlayerId player)
    {
        if (run is null || from is null) return;
        var hazards = new Hazards { Eggs = from.Eggs, Home = from.Home };
        for (var i = 0; i + 3 < from.Movers.Length; i += 4)
            hazards.Movers.Add(new Mover((MoverKind)(int)from.Movers[i], from.Movers[i + 1], from.Movers[i + 2], from.Movers[i + 3]));
        hazards.Members[player] = new Participant { Meter = from.Alert };
        _states[run.Id] = new State
        {
            Run = run, Stage = run.Stage, Task = data.Tasks.GetValueOrDefault($"{run.Step.Id}:{run.Stage}"),
            Vehicle = from.Vehicle is { } id ? new EntityId(id) : null,
            TargetX = from.TargetX, TargetY = from.TargetY, Along = from.Along, Engaged = from.Engaged, Hazards = hazards,
        };
    }
}
