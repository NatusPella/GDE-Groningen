using Gde.Core;

namespace Gde.Story;

public sealed partial class StoryRun
{
    /// <summary>Seconds each post of the running group has been manned, by stage; null while nobody is splitting up.</summary>
    internal Dictionary<int, double>? Posts { get; set; }
}

/// <summary>
/// Posts that are manned at the same time (game/js/samenposten.js): with more than one member, the goto and hold
/// pairs of a group fill side by side, in any order. Alone, the stages run one after the other as before.
/// </summary>
public sealed partial class StorySystem
{
    /// <summary>Outside its circle a post runs down half as fast as it fills.</summary>
    public const double PostDecay = 0.5;

    /// <summary>The stages of the group that are still open, for the guide.</summary>
    public static IEnumerable<AreaDef> OpenPosts(StoryRun run)
    {
        if (run.Posts is not { } posts) yield break;
        foreach (var (stage, held) in posts)
            if (held < run.Step.Stages[stage].Seconds) yield return run.Step.Stages[stage].At!;
    }

    private void ManPosts(StoryRun run, SimContext context)
    {
        var stages = run.Step.Stages;
        if (run.Posts is null)
        {
            run.Posts = [];
            for (var i = run.Stage; i < stages.Length && stages[i].Posts == run.Current.Posts; i++)
                if (stages[i].Kind == StageKind.Hold) run.Posts[i] = 0;
            foreach (var id in run.MemberList) context.Publish(new StoryNotice(id, new TextKey("story.posts.split")));
        }
        var open = false;
        var last = run.Stage;
        foreach (var i in run.Posts.Keys.ToArray())
        {
            var (stage, before) = (stages[i], run.Posts[i]);
            last = Math.Max(last, i);
            if (before >= stage.Seconds) continue;
            var manned = false;
            foreach (var id in run.MemberList)
                if (context.Find(id) is { Connected: true } p && stage.At!.Contains(p.Position) && Doing(run, id, stage.Mode, context)) manned = true;
            var held = manned ? before + context.Delta : Math.Max(0, before - context.Delta * PostDecay);
            run.Posts[i] = held;
            if (held < stage.Seconds)
            {
                open = true;
                continue;
            }
            foreach (var id in run.MemberList)
            {
                foreach (var scene in stage.Cues) context.Publish(new SceneCued(id, scene));
                context.Publish(new StoryNotice(id, new TextKey("story.posts.done")));
            }
        }
        if (open) return;
        run.Stage = last;
        NextStage(run, context);
    }
}
