using System.Text.Json.Serialization;
using Gde.Core;

namespace Gde.SideJobs;

/// <summary>A marker on the map or in the world.</summary>
public readonly record struct SideJobMarker(WorldPos Where, TextKey Label);

public enum SideJobLoad : byte { None, Person, Parcels, Crates }

public enum SideJobPropKind : byte { Trailer, Bike, Thing, Letterbox, PaperBin, Tree, RipeTree }

/// <summary>An object of the job that stands (or rides) in the world. Heading is a math angle.</summary>
public readonly record struct SideJobProp(SideJobPropKind Kind, WorldPos Where, double Heading = 0);

/// <summary>What the presentation shows of one player's shift.</summary>
public sealed class SideJobView
{
    public int Shift;
    public string Job = "";
    public bool Leader;
    public TextKey Goal;
    public WorldPos? Marker;
    /// <summary>What stands at the marker and what the player carries, for the models in the world.</summary>
    public SideJobLoad AtMarker, Aboard;
    [JsonObjectCreationHandling(JsonObjectCreationHandling.Populate)]
    public readonly List<SideJobMarker> Dots = [];
    [JsonObjectCreationHandling(JsonObjectCreationHandling.Populate)]
    public readonly List<SideJobProp> Props = [];
    public int Done, Total;
    public double? TimeLeft;
    public double? ShiftLeft;
    /// <summary>Seconds until the next round begins, while there is nothing to do but wait.</summary>
    public double? WaitLeft;
    /// <summary>0..1: comfort, warmth, cargo, mood.</summary>
    public double? Quality;
    public TextKey? Prompt;
    [JsonObjectCreationHandling(JsonObjectCreationHandling.Populate)]
    public readonly List<TextKey> Facts = [];
    [JsonObjectCreationHandling(JsonObjectCreationHandling.Populate)]
    public readonly List<TextKey> Options = [];
    /// <summary>Timing bar: value and the green part, all 0..1.</summary>
    public double? Meter;
    public double MeterFrom, MeterTo;
    /// <summary>Grams on the scales, volume, and the like, with what is asked.</summary>
    public double Value, Target;
    public bool CanHelp;
    /// <summary>Which shift in this job this is for the one looking, the round within it and the rounds paid in a row.</summary>
    public int ShiftNumber, Round, Streak;
}

public sealed record RoundOutcome(bool Failed, int Base, int Tip, bool Flawless, TextKey Text, int Xp = 0, double Value = 0, TextKey? Of = null, bool KeepsStreak = true, bool HelpersOnly = false);

/// <summary>The shared surroundings of one shift, reused every tick.</summary>
public sealed class RunContext
{
    public required ISideJobWorld World;
    public required SideJobData Data;
    public SimContext Sim = null!;
    public Func<double, double, bool>? Solid;
    public int Shift;
    public readonly List<PlayerId> Members = [];
    public PlayerId Leader => Members.Count > 0 ? Members[0] : default;
    public int Level = 1, Streak, Round;
    /// <summary>The leader's own more-time option (game/js/bijbaanklok.js): the clock runs this much slower; infinite stops it.</summary>
    public double TimeFactor = 1;
    /// <summary>Motion of the leader, sampled a few times a second.</summary>
    public double Speed, Brake, Turn, Bump;

    public DeterministicRandom Random => Sim.Random;
    public double Delta => Sim.Delta;
    public double LevelPart => Math.Clamp((Level - 1) / 4.0, 0, 1);
    public WorldPos Position(PlayerId p) => Sim.Find(p)?.Position ?? default;
    public WorldPos LeaderPosition => Position(Leader);

    public bool Near(WorldPos target, double radius)
    {
        for (var i = 0; i < Members.Count; i++)
            if (Position(Members[i]).DistanceTo(target) <= radius) return true;
        return false;
    }

    /// <summary>A festival or match day.</summary>
    public bool Feast;

    public void Say(TextKey text, double value = 0, TextKey? of = null) => Sim.Publish(new SideJobNotice(Shift, text, value, of));
}

/// <summary>The rules of one shift of one job: rounds, targets, timers and pay. No money, no careers.</summary>
public abstract class JobRun(SideJobDef def)
{
    public SideJobDef Def { get; } = def;
    public RoundOutcome? Outcome { get; private set; }
    public double? TimeLeft { get; protected set; }
    public double TimeBudget { get; set; }
    public int Helped { get; protected set; }

    public static JobRun Create(SideJobDef def, SideJobData data) => def.Kind switch
    {
        "taxi" => new TaxiRun(def),
        "delivery" => new DeliveryRun(def),
        "papers" => new PaperRun(def),
        "freight" => new FreightRun(def),
        "timetable" => new TimetableRun(def),
        "ride" => new RideRun(def),
        "moving" => new MovingRun(def),
        "depot" => new DepotRun(def),
        "rules" => new RuleRun(def),
        "desk" => new DeskRun(def, data.Questions[def.Desk!.Set], data.FlavorOf(def.Id).Verdicts),
        "rhythm" => new RhythmRun(def),
        "weigh" => new WeighRun(def),
        "fryer" => new FryerRun(def),
        "watch" => new WatchRun(def),
        "field" => new FieldRun(def),
        _ => throw new InvalidDataException($"{def.Id}: unknown kind {def.Kind}"),
    };

    public void Begin(RunContext c)
    {
        Outcome = null;
        TimeLeft = null;
        TimeBudget = 0;
        Helped = 0;
        Start(c);
    }

    /// <summary>One tick: rules first, then the clock.</summary>
    public void Step(RunContext c)
    {
        if (Outcome is not null) return;
        Tick(c);
        if (Outcome is not null || TimeLeft is not { } left) return;
        TimeBudget = Math.Max(TimeBudget, left);
        TimeLeft = left - (c.TimeFactor > 1 ? c.Delta / c.TimeFactor : c.Delta);
        if (TimeLeft <= 0) Fail(Texts.TimeUp);
    }

    protected abstract void Start(RunContext c);
    protected abstract void Tick(RunContext c);
    public virtual void Act(RunContext c, PlayerId player, int choice) { }
    public virtual void Adjust(RunContext c, PlayerId player, int direction) { }
    public abstract void Describe(RunContext c, PlayerId player, SideJobView view);

    /// <summary>Why a helper cannot help now, or null. The leader never helps his own job.</summary>
    protected virtual bool CanHelp(RunContext c, PlayerId helper) => false;
    protected virtual void ApplyHelp(RunContext c, PlayerId helper) { }

    public bool HelpPossible(RunContext c, PlayerId helper) =>
        Outcome is null && helper != c.Leader && c.Members.Contains(helper) && Helped < (Def.Help?.Max ?? 3) && CanHelp(c, helper);

    public bool Help(RunContext c, PlayerId helper)
    {
        if (!HelpPossible(c, helper)) return false;
        Helped++;
        ApplyHelp(c, helper);
        c.Say(Texts.Helped);
        return true;
    }

    protected int HelpTip => Helped * (Def.Help?.Tip ?? 0);
    protected bool HelperNear(RunContext c, PlayerId helper, WorldPos target) => c.Position(helper).DistanceTo(target) <= (Def.Help?.Range ?? 8);

    protected void Complete(double pay, double tip, bool flawless, TextKey text, int xp = 0, double value = 0, TextKey? of = null, bool keepsStreak = true, bool helpersOnly = false) =>
        Outcome ??= new RoundOutcome(false, Round(pay), Round(tip), flawless, text, xp, value, of, keepsStreak, helpersOnly);

    protected void Fail(TextKey why) => Outcome ??= new RoundOutcome(true, 0, 0, false, why);

    protected static int Round(double v) => (int)Math.Max(0, Math.Floor(v + 0.5));
}
