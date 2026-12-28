using System.Globalization;

namespace Gde.Challenge;

/// <summary>An on/off option that can also follow the player's own device setting.</summary>
public enum Choice { Own, On, Off }

public enum QteMode { Own, Easy, Normal, Skip }

/// <summary>One option of the difficulty tab (difficulty.js). Presets are relaxed, normal, hard.</summary>
public sealed record OptionDef(string Key, string Group, bool World, string[] Steps, string[] Presets);

/// <summary>
/// The level of a save with the options under it, resolved. Values of the JavaScript game; at the normal level every
/// value is neutral. World options (police, traffic) are shared, the others are each player's own.
/// </summary>
public sealed record DifficultyOptions
{
    public double PoliceEscape { get; init; } = 1;
    public double PoliceUnits { get; init; } = 1;
    /// <summary>"minder", "gewoon" or "meer".</summary>
    public string PoliceRoadblocks { get; init; } = "gewoon";
    public double TrafficDensity { get; init; } = 1;
    public double VehicleDamage { get; init; } = 1;
    public double DamageTaken { get; init; } = 1;
    public Choice DriveAssist { get; init; }
    public double RaceAi { get; init; } = 1;
    public QteMode Qte { get; init; }
    public double TimeFactor { get; init; } = 1;
    public double TargetFactor { get; init; } = 1;
    /// <summary>"volg", "ontspannen", "standaard" or "uitdagend".</summary>
    public string FootballAi { get; init; } = "volg";
    /// <summary>"eigen", "kort" or "normaal".</summary>
    public string FootballDuration { get; init; } = "eigen";
    public string FootballOffside { get; init; } = "uit";
    public double Income { get; init; } = 1;
    public double Fines { get; init; } = 1;
    public Choice Hints { get; init; }
    public bool StoryMode { get; init; }

    /// <summary>Time limits: none in story mode.</summary>
    public double Time => StoryMode ? double.PositiveInfinity : TimeFactor;
    /// <summary>Story mode lets quicktime events run by themselves.</summary>
    public QteMode QuickTime => StoryMode ? QteMode.Skip : Qte;

    private static OptionDef Def(string key, string group, bool world, string[] steps, string[] presets) => new(key, group, world, steps, presets);

    public static readonly OptionDef[] All =
    [
        Def("policeEscape", "politie", true, ["0.6", "0.8", "1", "1.25", "1.5"], ["0.8", "1", "1.25"]),
        Def("policeUnits", "politie", true, ["0.5", "0.75", "1", "1.25", "1.5"], ["0.75", "1", "1.25"]),
        Def("policeRoadblocks", "politie", true, ["minder", "gewoon", "meer"], ["minder", "gewoon", "meer"]),
        Def("trafficDensity", "verkeer", true, ["0.5", "0.75", "1", "1.25"], ["0.75", "1", "1.25"]),
        Def("vehicleDamage", "rijden", false, ["0.5", "0.75", "1", "1.25"], ["0.75", "1", "1.25"]),
        Def("damageTaken", "rijden", false, ["0.5", "0.75", "1", "1.25"], ["0.75", "1", "1.25"]),
        Def("driveAssist", "rijden", false, ["eigen", "aan", "uit"], ["aan", "eigen", "eigen"]),
        Def("raceAi", "races", false, ["0.9", "0.95", "1", "1.05", "1.1"], ["0.95", "1", "1.05"]),
        Def("qte", "minigames", false, ["eigen", "makkelijk", "normaal", "overslaan"], ["makkelijk", "eigen", "normaal"]),
        Def("timeFactor", "minigames", false, ["0.85", "1", "1.2", "1.35", "1.7"], ["1.35", "1", "0.85"]),
        Def("targetFactor", "minigames", false, ["0.8", "1", "1.25"], ["1.25", "1", "0.8"]),
        Def("footballAi", "voetbal", false, ["volg", "ontspannen", "standaard", "uitdagend"], ["volg", "volg", "volg"]),
        Def("footballDuration", "voetbal", false, ["eigen", "kort", "normaal"], ["eigen", "eigen", "eigen"]),
        Def("footballOffside", "voetbal", false, ["uit", "aan"], ["uit", "uit", "uit"]),
        Def("income", "geld", false, ["0.75", "0.9", "1", "1.15", "1.25"], ["1.15", "1", "0.9"]),
        Def("fines", "geld", false, ["0.5", "0.75", "1", "1.5"], ["0.5", "1", "1.5"]),
        Def("hints", "hulp", false, ["eigen", "aan", "uit"], ["aan", "eigen", "eigen"]),
        Def("storyMode", "hulp", false, ["uit", "aan"], ["uit", "uit", "uit"]),
    ];

    public static OptionDef? Find(string key) => Array.Find(All, d => d.Key == key);

    public static bool Valid(string key, string value) => Find(key) is { } d && Array.IndexOf(d.Steps, value) >= 0;

    /// <summary>The value of a level (0 relaxed, 1 normal, 2 hard) with the player's own changes over it.</summary>
    public static string Value(OptionDef def, int level, IReadOnlyDictionary<string, string>? custom) =>
        custom is not null && custom.TryGetValue(def.Key, out var own) && Array.IndexOf(def.Steps, own) >= 0
            ? own : def.Presets[Math.Clamp(level, 0, 2)];

    public static DifficultyOptions Resolve(int level, IReadOnlyDictionary<string, string>? custom = null)
    {
        string V(string key) => Value(Find(key)!, level, custom);
        double N(string key) => double.Parse(V(key), CultureInfo.InvariantCulture);
        Choice C(string key) => V(key) switch { "aan" => Choice.On, "uit" => Choice.Off, _ => Choice.Own };
        return new DifficultyOptions
        {
            PoliceEscape = N("policeEscape"), PoliceUnits = N("policeUnits"), PoliceRoadblocks = V("policeRoadblocks"),
            TrafficDensity = N("trafficDensity"), VehicleDamage = N("vehicleDamage"), DamageTaken = N("damageTaken"),
            DriveAssist = C("driveAssist"), RaceAi = N("raceAi"),
            Qte = V("qte") switch { "makkelijk" => QteMode.Easy, "normaal" => QteMode.Normal, "overslaan" => QteMode.Skip, _ => QteMode.Own },
            TimeFactor = N("timeFactor"), TargetFactor = N("targetFactor"), FootballAi = V("footballAi"),
            FootballDuration = V("footballDuration"), FootballOffside = V("footballOffside"), Income = N("income"), Fines = N("fines"), Hints = C("hints"),
            StoryMode = V("storyMode") == "aan",
        };
    }

    public static readonly DifficultyOptions Normal = new();
}
