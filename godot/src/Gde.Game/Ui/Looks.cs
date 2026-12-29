using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// The look of an activity or a trade (activiteitensfeer.js, carrieresfeer.js): a colour of its own, a name and a line
/// of its own. The words are in text/looks.nl.json.
/// </summary>
public static class Looks
{
    private static readonly Dictionary<string, Color> Games = new()
    {
        ["carbid"] = new Color("d9662e"),
        ["kermis"] = new Color("d45c86"),
        ["hoogvlieger"] = new Color("b9a27a"),
        ["geheimen"] = new Color("c9a227"),
        ["drift"] = new Color("f2b82a"),
        ["discgolf"] = new Color("f08a2e"),
        ["pitchputt"] = new Color("46b36a"),
        ["skatepark"] = new Color("e8523a"),
        ["penalty"] = new Color("5fae52"),
        ["voetbal"] = new Color("2f9e5b"),
        ["kartbaan"] = new Color("f2b82a"),
        ["zwembad"] = new Color("2fc4c9"),
        ["klimtoren"] = new Color("d9455f"),
        ["waterski"] = new Color("1f9e86"),
        ["carillon"] = new Color("c9a227"),
        ["pannenkoek"] = new Color("b8792a"),
        ["hengelen"] = new Color("7aa63a"),
        ["boeren"] = new Color("8fae45"),
        ["wandeling"] = new Color("a3c94a"),
        ["snackketen"] = new Color("b8792a"),
        ["evenementen"] = new Color("cf7f5a"),
        ["regatta"] = new Color("3f8fa0"),
        ["ringrace"] = new Color("1e9e56"),
        ["vliegschool"] = new Color("d9d4be"),
        ["safehuis"] = new Color("c9a227"),
        ["pvparena"] = new Color("c9568a"),
        ["vluchtdienst"] = new Color("8fb04a"),
        ["vaardienst"] = new Color("cf7f5a"),
        ["padel"] = new Color("cf6fb0"),
        ["machinist"] = new Color("b3b3a2"),
        ["station"] = new Color("b3b3a2"),
    };

    // which part of the job's id belongs to which look
    private static readonly (string Part, string Look, string Accent)[] Jobs =
    [
        ("taxi", "taxi", "f2b82a"), ("bus", "bus", "2f9e5b"), ("lijn", "bus", "2f9e5b"), ("trein", "trein", "b3b3a2"),
        ("pizza", "bezorg", "d9662e"), ("post", "bezorg", "d9662e"), ("koerier", "bezorg", "d9662e"), ("vracht", "vracht", "7aa63a"),
        ("boot", "water", "3f8fa0"), ("vaar", "water", "3f8fa0"), ("vlucht", "lucht", "8fb04a"), ("park", "handhaving", "c9568a"),
        ("horeca", "horeca", "b8792a"), ("kermis", "kermis", "d45c86"), ("oogst", "landbouw", "8fae45"), ("boer", "landbouw", "8fae45"),
    ];

    /// <summary>The look of a side job; every other job is a small job.</summary>
    public static (string Name, string Line, Color Accent) Job(string id)
    {
        var found = Array.Find(Jobs, j => id.Contains(j.Part, StringComparison.OrdinalIgnoreCase));
        var (look, accent) = found.Look is null ? ("klus", "cf7f5a") : (found.Look, found.Accent);
        return ($"looks.trade.{look}.name", $"looks.trade.{look}.line", new Color(accent));
    }

    /// <summary>The look of an activity by its id ("discgolf-achttien" is disc golf), or null.</summary>
    public static (string Name, string Line, Color Accent)? Game(string id)
    {
        var key = id.StartsWith("football", StringComparison.Ordinal) ? "voetbal" : Games.ContainsKey(id) ? id : id.Split('-')[0];
        return Games.TryGetValue(key, out var accent) ? ($"looks.game.{key}.name", $"looks.game.{key}.line", accent) : null;
    }
}
