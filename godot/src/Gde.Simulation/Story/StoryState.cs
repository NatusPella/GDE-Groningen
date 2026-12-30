using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Challenge;
using Gde.Combat;
using Gde.Core;

namespace Gde.Story;

/// <summary>A step being played: an activity of one player, or a mission shared by its members.</summary>
public sealed partial class StoryRun
{
    internal StoryRun(int id, StepDef step) => (Id, Step) = (id, step);

    public int Id { get; }
    public StepDef Step { get; }
    /// <summary>Split off a running mission: it carries on where its player stands.</summary>
    internal bool Forked { get; init; }
    public int Stage { get; internal set; }
    public int Count { get; internal set; }
    public double Held { get; internal set; }
    public double TimeLeft { get; internal set; }
    /// <summary>The clock as it stood when each stage (or its latest waypoint or count) began: a retry gets that back.</summary>
    internal Dictionary<int, double> StageClocks { get; } = [];
    public double Damage { get; internal set; }
    /// <summary>Started with the light help: more time, a wider meter, a chase that lets go later.</summary>
    public bool Help { get; internal set; }
    /// <summary>Factor on every time limit: the help of a failed run times the starter's option; infinite in story mode.</summary>
    public double TimeScale { get; internal set; } = 1;
    public QteMode QuickTime { get; internal set; }
    /// <summary>As <see cref="TimeScale"/> without story mode: that takes the clocks away, a chaser still catches.</summary>
    internal double CatchScale { get; set; } = 1;
    /// <summary>The difficulty of whoever started it; a shared run has one set of chasers.</summary>
    public Difficulty Level { get; internal set; } = Difficulty.Standaard;
    /// <summary>A time limit of the data, on this run's time factor and with the light help.</summary>
    public double Limit(double seconds) => Math.Round(seconds * TimeScale);
    internal HashSet<int> Told { get; } = [];
    internal double Age { get; set; }
    internal double StageAge { get; set; }
    internal double SceneSeconds { get; set; }
    /// <summary>Seconds of double speed left from a tap (<see cref="HoldHurry"/>); not saved.</summary>
    internal double Hurried { get; set; }
    public IReadOnlyList<PlayerId> Members => MemberList;
    internal List<PlayerId> MemberList { get; } = [];
    internal HashSet<string> Seen { get; } = [];
    /// <summary>Whether a distinct subject (landmark, spot) already counted in this stage.</summary>
    public bool HasSeen(string subject) => Seen.Contains(subject);
    internal HashSet<PlayerId> Watched { get; } = [];
    /// <summary>Who split off this run into their own: they may come back to it at any time.</summary>
    internal HashSet<PlayerId> Left { get; } = [];
    internal bool Ended { get; set; }
    internal Dictionary<PlayerId, double> HurtBy { get; } = [];
    internal Dictionary<PlayerId, int> Stars { get; } = [];
    /// <summary>Tags from choices, each with the stage that set it.</summary>
    internal Dictionary<string, int> Tags { get; } = [];
    public bool HasTag(string tag) => Tags.ContainsKey(tag);
    /// <summary>The scenes of the current stage, after the tags.</summary>
    public string[] Playing { get; internal set; } = [];
    /// <summary>Seconds left in the step's window, while inside it.</summary>
    public double WindowLeft { get; internal set; }
    internal bool Extended { get; set; }
    public StageDef Current => Step.Stages[Stage];

    /// <summary>Seconds left on the clock that fails this run first, or null without one.</summary>
    public double? SecondsLeft
    {
        get
        {
            double? left = Step.TimeLimit > 0 ? TimeLeft : null;
            if (Current.TimeLimit > 0) left = Math.Min(left ?? double.PositiveInfinity, Limit(Current.TimeLimit) - StageAge);
            if (Step.Window is { } window && Stage >= window.From && Stage <= window.Until) left = Math.Min(left ?? double.PositiveInfinity, WindowLeft);
            return left is { } s && double.IsFinite(s) ? s : null;
        }
    }
}

internal sealed record Checkpoint(int Stage, int Count, double TimeLeft, double Damage, Dictionary<string, int> Tags);

internal sealed class PlayerStory(PlayerId id)
{
    public PlayerId Id { get; } = id;
    public HashSet<string> Done { get; } = [];
    public Dictionary<string, Checkpoint> Checkpoints { get; } = [];
    public string? Pick { get; set; }
    public bool Tessa { get; set; }
    public Dictionary<string, int> Fails { get; } = [];
    /// <summary>The best medal whose bonus this player has been paid, per mission.</summary>
    public Dictionary<string, int> Medals { get; } = [];
    /// <summary>Since when the current step is current, for the offer to skip it.</summary>
    public double Idle { get; set; }
    public string? IdleStep { get; set; }
    /// <summary>On a guest: the host says this step may be skipped (the guest keeps no idle time of its own).</summary>
    public bool SkipByHost { get; set; }
    public StoryRun? Activity { get; set; }
    public StoryRun? Mission { get; set; }
    /// <summary>Index of the current step; -1 when it has to be looked up again.</summary>
    public int Next { get; set; } = -1;

    public JsonObject Save(Checkpoint? running, string? runningStep)
    {
        var done = new JsonArray();
        foreach (var step in Done.Order(StringComparer.Ordinal)) done.Add(step);
        var checkpoints = new JsonObject();
        foreach (var (step, cp) in Checkpoints) checkpoints[step] = Write(cp);
        if (running is not null) checkpoints[runningStep!] = Write(running);
        var data = new JsonObject { ["id"] = Id.Value, ["done"] = done, ["checkpoints"] = checkpoints };
        if (Pick is not null) data["pick"] = Pick;
        if (Tessa) data["tessa"] = true;
        if (Fails.Count > 0)
        {
            var fails = new JsonObject();
            foreach (var (step, n) in Fails.OrderBy(f => f.Key, StringComparer.Ordinal)) fails[step] = n;
            data["fails"] = fails;
        }
        if (Medals.Count > 0)
        {
            var medals = new JsonObject();
            foreach (var (step, n) in Medals.OrderBy(f => f.Key, StringComparer.Ordinal)) medals[step] = n;
            data["medals"] = medals;
        }
        if (Activity is { } a)
        {
            var seen = new JsonArray();
            foreach (var s in a.Seen.Order(StringComparer.Ordinal)) seen.Add(s);
            data["activity"] = new JsonObject { ["step"] = a.Step.Id, ["stage"] = a.Stage, ["count"] = a.Count, ["held"] = a.Held, ["seen"] = seen };
        }
        return data;
    }

    private static JsonObject Write(Checkpoint cp)
    {
        var tags = new JsonObject();
        foreach (var (tag, stage) in cp.Tags.OrderBy(t => t.Key, StringComparer.Ordinal)) tags[tag] = stage;
        return new JsonObject { ["stage"] = cp.Stage, ["count"] = cp.Count, ["timeLeft"] = cp.TimeLeft, ["damage"] = cp.Damage, ["tags"] = tags };
    }

    public static Checkpoint Read(JsonNode data) => new(
        data["stage"].Int(), data["count"].Int(), data["timeLeft"].Num(), data["damage"].Num(),
        (data["tags"] as JsonObject)?.ToDictionary(t => t.Key, t => t.Value.Int()) ?? []);
}
