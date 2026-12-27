using System.Text;

namespace Gde.Game;

/// <summary>Who a streek touches: only the player, or the world everybody shares (then the group decides).</summary>
public enum CheatScope : byte { Own, World }

/// <param name="Step">The story step that hands it over, null from the start.</param>
/// <param name="Achievement">The achievement that hands it over.</param>
/// <param name="Group">Streken of one group exclude each other.</param>
/// <param name="Safe">Only looks or words: stays on during a mission.</param>
public sealed record CheatDef(string Id, CheatScope Scope = CheatScope.Own, string? Step = null, string? Achievement = null,
    string? Group = null, bool Safe = false, bool Action = false);

/// <summary>
/// The streken of game/js/cheatlist.js that the port has. The old step names are mapped as STEP_ALIAS does.
/// Missing still: the looks of traffic, walkers and pigeons, mirror, disco, bouncing, slow motion and Brommerstad.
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
        new(Cheats.AlwaysGreen, CheatScope.World),
        new(Cheats.Storm, CheatScope.World, Step: "M05"),
        new(Cheats.NoPolice, Step: "M06"),
        new(Cheats.Unbreakable, Step: "M09"),
        new(Cheats.GreasyRoads, Step: "M07"),
        new(Cheats.Turbo, Step: "M22"),
        new(Cheats.Magazine, Achievement: "ontsnapt_5"),
        new(Cheats.Showroom, Achievement: "fjord_klaar"),
    ];

    public static CheatDef? Find(string id) => Array.Find(All, c => c.Id == id);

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
