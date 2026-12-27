using Gde.Core;

namespace Gde.Story;

// What the side missions ask of the world: timed rounds that cannot fail, lines during a hold and the keepsake at the end.
public sealed partial class StoryWorld
{
    public SideStories Sides { get; init; } = SideStories.None;

    private static void Tell(StoryRun run, string text, SimContext context)
    {
        foreach (var id in run.Members) context.Publish(new StoryNotice(id, new TextKey(text)));
    }

    // one press per round: a hit is counted, a miss is a joke, and the round is over either way
    private static void ActRound(State state, string signal, Player player, long tick, SimContext context)
    {
        var task = state.Task!;
        var run = state.Run;
        if (run.Count >= task.Rounds.Length || !Within(player, task.Spots[0].X, task.Spots[0].Y, task.Spots[0].Radius)) return;
        var now = context.Tick * context.Delta;
        if (state.PressedAt >= 0 && now - state.PressedAt < 0.8) return;
        state.PressedAt = now;
        var round = task.Rounds[run.Count];
        var meter = Meter(round.Speed, tick);
        var slack = run.Help ? HelpZone : 0;
        var hit = meter >= round.ZoneFrom - slack && meter <= round.ZoneTo + slack;
        if (hit) state.Hits++;
        Tell(run, hit ? round.Ok : round.Bad, context);
        if (run.Count + 1 < task.Rounds.Length) Tell(run, task.Rounds[run.Count + 1].Text, context);
        else if ((state.Hits >= task.GoodAt ? task.Good : task.Low) is { } result) Tell(run, result, context);
        context.Publish(new StorySignal(player.Id, signal, 1, null, player.Position));
    }

    private static void DescribeRound(State state, long tick, StoryGuide guide)
    {
        if (state.Task is not { Type: TaskKind.Rounds } task || state.Run.Count >= task.Rounds.Length) return;
        var round = task.Rounds[state.Run.Count];
        var slack = state.Run.Help ? HelpZone : 0;
        guide.PressToAct = true;
        guide.Meter = Meter(round.Speed, tick);
        (guide.ZoneFrom, guide.ZoneTo) = (round.ZoneFrom - slack, round.ZoneTo + slack);
    }

    private void Ticks(State state, SimContext context)
    {
        var run = state.Run;
        var lines = state.Task!.Ticks;
        if (run.Current.Kind != StageKind.Hold || state.Hits >= lines.Length
            || run.Held < run.Current.Seconds * (state.Hits + 1) / (lines.Length + 1)) return;
        Tell(run, lines[state.Hits++], context);
    }

    private void Reward(StepCompleted done, SimContext context)
    {
        if (Sides.Find(done.Step) is not { } side) return;
        context.Publish(new StoryNotice(done.Player, new TextKey(side.Cost)));
        context.Publish(new StoryNotice(done.Player, new TextKey(side.Keepsake)));
        context.Publish(new StoryMessage(done.Player, new TextKey(side.From), new TextKey(side.Message)));
    }
}
