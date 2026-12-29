using Gde.Core;
using Gde.Football;

namespace Gde.Activities;

public readonly record struct RunContext(double Delta, WorldPos Position, double Heading, IActivityWorld World)
{
    public PlayerId Player { get; init; }
}

public sealed record RunSetup(ActivityDefinition Definition, ActivityData Data, Difficulty Difficulty, int Option, ulong Seed, IActivityWorld World)
{
    public PlayerId Starter { get; init; }
    /// <summary>Padel club evening: the pair on the other side.</summary>
    public PadelPair? Rival { get; init; }
    /// <summary>The starter's own time, medal and rival options; 1 in a contest, which runs on one clock.</summary>
    public double TimeFactor { get; init; } = 1;
    public double TargetFactor { get; init; } = Difficulties.Target(Difficulty);
    public double RaceAi { get; init; } = 1;
    public string FootballAi { get; init; } = "volg";
    public string FootballDuration { get; init; } = "eigen";
    public string FootballOffside { get; init; } = "uit";
    /// <summary>Where the starter stands.</summary>
    public WorldPos Position { get; init; }
    public IFootballFixtures? Fixtures { get; init; }
    public FootballData? Football { get; init; }
}

/// <summary>The rules of one player's turn at an activity. Pure: no money, no records, no other players.</summary>
public abstract class ActivityRun
{
    private readonly List<(string Cue, double Value)> _cues = new(8);

    public Buttons Held { get; set; }
    public double AxisX { get; set; }
    public double AxisY { get; set; }
    public bool Done { get; protected set; }
    /// <summary>Finished without a result: no record, medal or reward.</summary>
    public bool Failed { get; protected set; }
    public double Score { get; protected set; }
    /// <summary>Done for the pleasure of it: no score, record, medal or money.</summary>
    public virtual bool Unranked => false;

    /// <summary>A medal the rules decide themselves; null lets the definition's thresholds decide.</summary>
    public virtual int? Medal => null;

    /// <summary>Waiting for a start signal: the vehicle of the player stays where it is.</summary>
    public virtual bool HoldsStart => false;

    /// <summary>A prize the rules work out themselves; null lets the definition's payout decide.</summary>
    public long? Money { get; protected set; }

    /// <summary>Money earned during the run (fish sold), paid by the system as it comes in.</summary>
    public long PendingMoney { get; set; }
    public int PendingXp { get; set; }

    public virtual void Press(ActivityPress press, in RunContext context) { }
    public virtual void Tick(in RunContext context) { }
    public virtual void Outcome(ActivityOutcome outcome) { }

    public List<(string Cue, double Value)> Cues => _cues;
    /// <summary>Events for other systems, published by the activity system.</summary>
    public List<IEvent> Events { get; } = [];
    protected void Cue(string cue, double value = 0) => _cues.Add((cue, value));

    protected bool Holding(Buttons b) => (Held & b) != 0;

    protected void Finish(double score, bool failed = false)
    {
        Score = score;
        Failed = failed;
        Done = true;
    }
}
