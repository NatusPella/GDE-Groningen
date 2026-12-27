using System.Text.Json;

namespace Gde.Activities;

/// <summary>
/// What the caddie, the greenkeeper, the skaters and the others say (game/js/minigamelines*.js). Picks the moment for a
/// cue of a run; the text key is activities.banter.{set}.{moment}.{n}.
/// </summary>
public sealed class ActivityBanter
{
    private readonly Dictionary<string, Dictionary<string, int>> _sets;

    public ActivityBanter(string json) =>
        _sets = JsonSerializer.Deserialize<Dictionary<string, Dictionary<string, int>>>(json) ?? throw new InvalidDataException("empty banter");

    /// <summary>The set of lines of a rule set.</summary>
    public static string SetOf(string rules) => rules switch { "discgolf18" => "discgolf", "closest" => "discext", "skatebike" => "skate", _ => rules };

    public int Count(string rules, string moment) =>
        _sets.TryGetValue(SetOf(rules), out var set) ? set.GetValueOrDefault(moment) : 0;

    /// <summary>A line for a moment, or null when nobody has something to say.</summary>
    public string? Pick(string rules, string moment, Random random)
    {
        var count = Count(rules, moment);
        return count == 0 ? null : $"activities.banter.{SetOf(rules)}.{moment}.{random.Next(count)}";
    }

    public static string End(int medal) => medal >= 2 ? "endGood" : "endPoor";

    /// <summary>The moment that belongs to a cue; <paramref name="value"/> is the value of the cue.</summary>
    public static string? MomentOf(string rules, string cue, double value) => (SetOf(rules), cue) switch
    {
        ("carbid", "bang") => "good",
        ("carbid", "early" or "dud") => "early",
        ("carbid", "gas_gone") => "late",
        ("carbid", "hit") => "hit",
        ("carbid", "splash") => "miss",
        ("discgolf", "water") => "water",
        ("discgolf", "over_par") => value switch { <= -2 => "eagle", -1 => "birdie", 0 => "par", 1 => "bogey", _ => "worse" },
        ("discgolf", "ace") => "ace",
        ("pitchputt", "water") => "rough",
        ("pitchputt", "ace") => "hole1",
        ("pitchputt", "over_par") => value switch { < 0 => "birdie", 0 => "par", _ => "bogey" },
        ("skate", "bail") => "bail",
        ("skate", "grindfall") => "grind",
        ("skate", "bank") => value >= 500 ? "big" : null,
        ("penalty", "goal") => "goal",
        ("penalty", "save") => "redding",
        ("penalty", "wide" or "over" or "post" or "bar") => "mis",
        ("swim", "dive") => value < 0.4 ? "flop" : "dive",
        ("climb", "fall") => "fall",
        ("climb", "chalk") => "rest",
        ("ski", "jump" or "fall" or "gate") => cue,
        ("ski", "land") => "clean",
        ("pancake", "guest") => "order",
        ("pancake", "left") => "leave",
        ("fishing", "early" or "bite" or "lost") => cue,
        ("walk", "checkpoint") => "stamp",
        _ => null,
    };
}
