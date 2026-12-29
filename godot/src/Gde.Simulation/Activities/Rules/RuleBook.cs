using Gde.Football;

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
        ["sjoel"] = s => new SjoelRun(s),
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
        ["skate"] = s => new SkateRun(s),
        ["fierljep"] = s => new FierljepRun(s),
        ["herd"] = s => new HerdRun(s),
        ["lesson"] = s => new LessonRun(s),
        ["skatebike"] = s => new SkateBikeRun(s),
        ["drill"] = s => new DrillRun(s),
        ["closest"] = s => new ClosestRun(s),
        ["midget"] = s => new MidgetRun(s),
        ["range"] = s => new RangeRun(s),
        ["bridges"] = s => new BridgeRun(s),
        ["fjord"] = s => new FjordRun(s),
    };

    private static readonly Dictionary<string, Func<RunSetup, ActivityArena?>> Arenas = new(StringComparer.Ordinal)
    {
        ["padel"] = s => new PadelArena(s),
        ["bumper"] = s => new BumperArena(s),
        ["regatta"] = s => new RegattaArena(s),
        ["football"] = s => new FootballArena(s.Football ?? throw new InvalidOperationException("football data missing"), s),
    };

    public static bool Knows(string rules) => Rules.ContainsKey(rules) || Arenas.ContainsKey(rules);

    public static ActivityArena? CreateArena(RunSetup setup) => Arenas.TryGetValue(setup.Definition.Rules, out var make) ? make(setup) : null;

    public static bool ValidOption(ActivityDefinition definition, ActivityData data, int option) => definition.Rules switch
    {
        "carillon" => option >= 0 && option < CarillonRun.TuneCount,
        "outcome" => option >= 0 && option < 20,
        "lesson" => LessonRun.Valid(data, option),
        "drill" => option is >= 0 and < 5,
        "football" => option >= 0 && option < 4 && data.Football is not null,
        // 0 a match, 1 the club evening
        "padel" => option is 0 or 1,
        // 0 against the clock, 1 without
        "climb" => option is 0 or 1,
        _ => option == 0,
    };

    public static ActivityRun Create(RunSetup setup) => Rules[setup.Definition.Rules](setup);
}
