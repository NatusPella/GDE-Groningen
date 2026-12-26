namespace Gde.Activities;

/// <summary>The rule sets an activity definition can name.</summary>
public static class RuleBook
{
    private static readonly Dictionary<string, Func<RunSetup, ActivityRun>> Rules = new(StringComparer.Ordinal)
    {
        ["race"] = s => new CheckpointRun(s),
        ["walk"] = s => new WalkRun(s),
        ["swim"] = s => new SwimRun(),
        ["climb"] = s => new ClimbRun(s),
        ["ski"] = s => new SkiRun(),
        ["penalty"] = s => new PenaltyRun(s),
        ["pancake"] = s => new PancakeRun(s),
        ["carillon"] = s => new CarillonRun(s),
        ["fishing"] = s => new FishingRun(s),
        ["carbid"] = s => new CarbidRun(s),
        ["discgolf"] = s => new DiscGolfRun(s, back: false),
        ["discgolf18"] = s => new DiscGolfRun(s, back: true),
        ["pitchputt"] = s => new PitchPuttRun(s),
        ["drift"] = s => new DriftRun(s),
        ["wheel"] = s => new WheelRun(),
        ["dive"] = s => new DiveRun(),
        ["outcome"] = s => new OutcomeRun(),
        ["padel"] = s => new PadelRun(),
    };

    public static bool Knows(string rules) => Rules.ContainsKey(rules);

    public static bool ValidOption(ActivityDefinition definition, ActivityData data, int option) => definition.Rules switch
    {
        "carillon" => option >= 0 && option < CarillonRun.TuneCount,
        "outcome" => option >= 0 && option < 20,
        _ => option == 0,
    };

    public static ActivityRun Create(RunSetup setup) => Rules[setup.Definition.Rules](setup);
}
