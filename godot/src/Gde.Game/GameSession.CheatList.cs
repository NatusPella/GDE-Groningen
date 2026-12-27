using System.Text;

namespace Gde.Game;

/// <param name="Swap">Models drawn instead of the car, by its number.</param>
/// <param name="Keep">One in so many keeps its own model; 0 for none.</param>
public sealed record TrafficLook(string[]? Palette, float Size = 1, string[]? Swap = null, bool Rider = false, int Keep = 0)
{
    public string? Model(int variant) => Swap is null || Keep > 0 && Math.Abs(variant) % Keep == 0 ? null : Swap[Math.Abs(variant) % Swap.Length];

    public string? Paint(int variant) => Palette?[Math.Abs(variant) % Palette.Length];
}

/// <summary>Who a streek touches: only the player, or the world everybody shares (then the group decides).</summary>
public enum CheatScope : byte { Own, World }

/// <param name="Step">The story step that hands it over, null from the start.</param>
/// <param name="Achievement">The achievement that hands it over.</param>
/// <param name="Group">Streken of one group exclude each other.</param>
/// <param name="Safe">Only looks or words: stays on during a mission.</param>
public sealed record CheatDef(string Id, CheatScope Scope = CheatScope.Own, string? Step = null, string? Achievement = null,
    string? Group = null, bool Safe = false, bool Action = false);

/// <summary>
/// The streken of game/js/cheatlist.js. The old step names are mapped as STEP_ALIAS does.
/// </summary>
public static class CheatList
{
    public static readonly CheatDef[] All =
    [
        new(Cheats.Teleport, Action: true),
        new(Cheats.Vehicle, Action: true),
        new(Cheats.Gravity),
        new(Cheats.Dialect, Safe: true),
        new(Cheats.Evening, CheatScope.World, Group: "klok"),
        new(Cheats.Night, CheatScope.World, Group: "klok"),
        new(Cheats.FastDay, CheatScope.World, Achievement: "zonsopgang", Group: "klok"),
        new(Cheats.NoTraffic, CheatScope.World, Group: "verkeer"),
        new(Cheats.QuietRoad, CheatScope.World, Group: "verkeer"),
        new(Cheats.Bicycles, CheatScope.World, Step: "M04", Group: "verkeer"),
        new(Cheats.RushHour, CheatScope.World, Achievement: "wrakken_25", Group: "verkeer"),
        new(Cheats.Mopeds, CheatScope.World, Step: "M04", Group: "verkeer"),
        new(Cheats.Orange, CheatScope.World, Group: "verkeer", Safe: true),
        new(Cheats.Rainbow, CheatScope.World, Group: "verkeer", Safe: true),
        new(Cheats.Miniature, CheatScope.World, Group: "verkeer", Safe: true),
        new(Cheats.Tractors, CheatScope.World, Group: "verkeer", Safe: true),
        new(Cheats.Giants, CheatScope.World, Group: "verkeer", Safe: true),
        new(Cheats.Bins, CheatScope.World, Group: "verkeer", Safe: true),
        new(Cheats.Limo, CheatScope.World, Group: "verkeer", Safe: true),
        new(Cheats.BigHeads, Safe: true),
        new(Cheats.SmallPeople, Safe: true),
        new(Cheats.GiantPigeon, Safe: true),
        new(Cheats.PigeonStorm, Step: "M04", Safe: true),
        new(Cheats.Mirror, Safe: true),
        new(Cheats.Disco, Safe: true),
        new(Cheats.SlowCrash, CheatScope.World, Step: "M01"),
        new(Cheats.Bouncing, CheatScope.World, Achievement: "wrakken_25"),
        new(Cheats.AlwaysGreen, CheatScope.World),
        new(Cheats.Storm, CheatScope.World, Step: "M05"),
        new(Cheats.NoPolice, Step: "M06"),
        new(Cheats.Unbreakable, Step: "M09"),
        new(Cheats.GreasyRoads, Step: "M07"),
        new(Cheats.Turbo, Step: "M22"),
        new(Cheats.Magazine, Achievement: "ontsnapt_5"),
        new(Cheats.Showroom, Achievement: "fjord_klaar", Safe: true),
    ];

    private static readonly string[] Mopeds = ["brommer", "snorscooter", "pruttelaar", "stormvogel"];

    /// <summary>How a traffic streek draws the cars (game/js/streekverkeer.js); null for one that only changes how many drive.</summary>
    public static TrafficLook? Look(string cheat) => Looks.GetValueOrDefault(cheat);

    private static readonly Dictionary<string, TrafficLook> Looks = All.Where(c => MakeLook(c.Id) is not null).ToDictionary(c => c.Id, c => MakeLook(c.Id)!);

    private static TrafficLook? MakeLook(string cheat) => cheat switch
    {
        Cheats.Orange => new(["#e8761c", "#f08a24", "#d9631a", "#f5a03c"]),
        Cheats.Rainbow => new(["#d8352a", "#f0a020", "#f2d21c", "#2f9e4f", "#2a74c9", "#7a3fb5", "#e0589a"]),
        Cheats.Miniature => new(["#c98a4b", "#e3b26e", "#a8662f", "#f0d29a"], 0.7f),
        Cheats.Bins => new(["#7b8085", "#3f7f46", "#3a66a8", "#5a5f64"], 0.6f),
        Cheats.Tractors => new(["#3f8f3a", "#c0392b", "#2a5fa8", "#d9a21c"], 1.25f),
        Cheats.Limo => new(["#141414", "#1b1c1f", "#26262b", "#2b1a1a"], Swap: ["trekkerlimo"]),
        Cheats.Giants => new(null, 1.35f),
        // one car in five stays a car
        Cheats.Mopeds => new(null, Swap: Mopeds, Rider: true, Keep: 5),
        _ => null,
    };

    // no lambda: asked every tick and frame
    public static CheatDef? Find(string id)
    {
        foreach (var cheat in All)
            if (cheat.Id == id) return cheat;
        return null;
    }

    private const string Topic = "cheat:";

    /// <summary>The topic of the group vote that switches a world streek.</summary>
    public static string VoteTopic(string cheat) => Topic + cheat;

    public static CheatDef? OfTopic(string topic) => topic.StartsWith(Topic, StringComparison.Ordinal) ? Find(topic[Topic.Length..]) : null;

    private static readonly Dictionary<string, string> Gronings = new(StringComparer.Ordinal)
    {
        ["niet"] = "nait", ["een"] = "n", ["geen"] = "gain", ["hallo"] = "moi", ["hoi"] = "moi", ["dag"] = "moi", ["ja"] = "jo",
        ["jij"] = "doe", ["jou"] = "die", ["jouw"] = "dien", ["mijn"] = "mien", ["hij"] = "hai", ["zij"] = "zai", ["wij"] = "wie",
        ["we"] = "wie", ["huis"] = "hoes", ["uit"] = "oet", ["buiten"] = "boeten", ["goed"] = "goud", ["heel"] = "hail",
        ["klein"] = "lutje", ["kleine"] = "lutje", ["meisje"] = "wicht", ["jongen"] = "jong", ["kijk"] = "kiek", ["kijken"] = "kieken",
        ["even"] = "eefkes", ["beetje"] = "bietje", ["praten"] = "proaten", ["weet"] = "wait", ["met"] = "mit", ["naar"] = "noar",
        ["maar"] = "mor", ["nu"] = "nou", ["groningen"] = "Grunn", ["groninger"] = "Grunneger", ["groningers"] = "Grunnegers",
        ["heerlijk"] = "lekker", ["jullie"] = "joe", ["zeker"] = "vast", ["vandaag"] = "vandoage", ["morgen"] = "mörn",
        ["avond"] = "oavend", ["water"] = "woater", ["straat"] = "stroat", ["waar"] = "woar", ["daar"] = "doar",
        ["vriend"] = "moat", ["maat"] = "moat", ["gek"] = "mal", ["raar"] = "roar",
    };

    /// <summary>Plat Gronings for a subtitle, word by word (cheatmods.js grunnify); the voice stays as it is.</summary>
    public static string Grunnify(string text)
    {
        var result = new StringBuilder(text.Length);
        for (var i = 0; i < text.Length;)
        {
            var end = i;
            while (end < text.Length && char.IsLetter(text[end])) end++;
            if (end == i)
            {
                result.Append(text[i++]);
                continue;
            }
            var word = text[i..end];
            i = end;
            if (!Gronings.TryGetValue(word.ToLowerInvariant(), out var other)) result.Append(word);
            else if (word.Length > 1 && word.All(char.IsUpper)) result.Append(other.ToUpperInvariant());
            else result.Append(char.IsUpper(word[0]) ? char.ToUpperInvariant(other[0]) + other[1..] : other);
        }
        return result.ToString();
    }
}
