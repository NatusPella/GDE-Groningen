using Gde.Game.Controls;

namespace Gde.Game.Activities;

/// <summary>A key hint of the card: the actions (or a literal mark) and the sign beside the caps. No words.</summary>
public sealed record CardKey(string Icon, string[] Actions, string Mark = "", string Word = "");

/// <summary>A row of the card: an optional sign or number key and a few words.</summary>
/// <summary><paramref name="Level"/> draws that many of three dots before the words: what a medal asks.</summary>
public sealed record CardRow(string Text, string Icon = "", string Mark = "", int Level = 0);

/// <summary>What the card of a job or a sport says (.klus of the design): only what the player needs. Engine-free.</summary>
public sealed class CardModel
{
    public string Title = "", Icon = "", Clock = "";
    /// <summary>Medals earned, 0 to 3; null where there are none to earn.</summary>
    public int? Medals;
    /// <summary>A level as five dots with its sign, for comfort, warmth or cargo.</summary>
    public string PipsIcon = "";
    public int Pips;
    public readonly List<CardRow> Rows = [];
    public readonly List<CardKey> Keys = [];

    public bool Empty => Title.Length == 0 && Clock.Length == 0 && Medals is null && PipsIcon.Length == 0 && Rows.Count == 0 && Keys.Count == 0;

    /// <summary>Changes when anything on the card does, so it is only built again then.</summary>
    public string Signature => string.Join('|', Title, Icon, Clock, Medals, PipsIcon, Pips,
        string.Join(';', Rows), string.Join(';', Keys.Select(k => $"{k.Icon} {k.Word} {k.Mark} {string.Join(' ', k.Actions)}")));

    public static string Time(double seconds)
    {
        var s = (int)Math.Ceiling(Math.Max(0, seconds));
        return $"{s / 60}:{s % 60:00}";
    }

    /// <summary>What stands on a key cap: short, so a direction is an arrow and never "D-pad omhoog".</summary>
    public static string Cap(Glyph glyph, Func<string, string> words) => glyph.WordKey switch
    {
        "input.pad.up" or "input.key.up" => "↑",
        "input.pad.down" or "input.key.down" => "↓",
        "input.pad.left" or "input.key.left" => "←",
        "input.pad.right" or "input.key.right" => "→",
        "input.pad.lstick" => "L",
        "input.pad.rstick" => "R",
        "input.pad.dpad" or "input.key.arrows" => "↕",
        "input.key.mouse_left" => "LMB",
        "input.key.mouse_right" => "RMB",
        _ => Glyphs.Word(glyph, words),
    };

    /// <summary>The caps of one hint. Walking with four actions is the left stick on a pad.</summary>
    public static IEnumerable<string> Caps(CardKey key, Func<string, Glyph?> glyphOf, bool pad, Func<string, string> words)
    {
        if (key.Mark.Length > 0) return [key.Mark];
        if (pad && key.Actions.Length == 4) return ["L"];
        return key.Actions.Select(glyphOf).OfType<Glyph>().Select(g => Cap(g, words));
    }
}

/// <summary>The keys each game needs, as signs; the sentences of activitiesui.help are no longer on screen.</summary>
public static class SportKeys
{
    private static readonly string[] Walk = ["minigame_up", "minigame_left", "minigame_down", "minigame_right"];
    private static readonly string[] Sides = ["minigame_left", "minigame_right"];
    private static readonly string[] UpDown = ["minigame_up", "minigame_down"];
    private static readonly string[] Picks = ["minigame_pick_1", "minigame_pick_2", "minigame_pick_3"];
    private static readonly string[] Pans = ["pancake_pan_1", "pancake_pan_2", "pancake_pan_3"];
    private static readonly string[] Toppings = ["pancake_topping_1", "pancake_topping_2", "pancake_topping_3", "pancake_topping_4"];

    // the word is a key of activitiesui.key.*
    private static CardKey K(string icon, string word, params string[] actions) => new(icon, actions, Word: word);

    private static readonly Dictionary<string, CardKey[]> Games = new()
    {
        ["carbid"] = [K("drop", "water", "minigame_alt"), K("crosshair", "aim", Sides), K("arrow-up", "angle", UpDown), K("lightning", "fire", "minigame_primary")],
        ["discgolf"] = [K("crosshair", "aim", Sides), K("arrow-clockwise", "tilt", UpDown), K("squares-four", "disc", Picks), K("hand", "throw", "minigame_primary")],
        ["discgolf18"] = [K("crosshair", "aim", Sides), K("arrow-clockwise", "tilt", UpDown), K("squares-four", "disc", Picks), K("hand", "throw", "minigame_primary")],
        ["pitchputt"] = [K("crosshair", "aim", Sides), K("golf", "club", Picks), K("hand", "hit", "minigame_primary")],
        ["range"] = [K("crosshair", "aim", Sides), K("golf", "club", Picks), K("hand", "hit", "minigame_primary")],
        ["midget"] = [K("crosshair", "aim", Sides), K("golf", "hit", "minigame_primary")],
        ["closest"] = [K("crosshair", "aim", Sides), K("hand", "throw", "minigame_primary")],
        ["penalty"] = [K("crosshair", "aim", Walk), K("soccer-ball", "shoot", "minigame_primary")],
        ["sjoel"] = [K("crosshair", "aim", Walk), K("medal", "throw", "minigame_primary")],
        ["fjord"] = [K("hamburger", "pick", Picks), K("hamburger", "pick", "minigame_left", "minigame_up", "minigame_right"), K("check", "serve", "minigame_primary"), K("arrow-counter-clockwise", "clear", "minigame_alt")],
        ["carillon"] = [new("bell", [], "1-8", "ring")],
        ["fishing"] = [K("fish", "cast", "minigame_primary"), K("wrench", "rod", "minigame_pick_1"), K("path", "line", "minigame_pick_2"), K("package", "box", "minigame_pick_3")],
        ["pancake"] = [K("cooking-pot", "bake", Pans), K("cake", "topping", Toppings)],
        ["climb"] = [K("hand", "climb", Sides), K("drop", "chalk", "minigame_secondary")],
        ["swim"] = [K("swimming-pool", "swim", "minigame_primary"), K("arrows-left-right", "steer", Sides)],
        ["ski"] = [K("arrows-left-right", "steer", Sides), K("arrow-up", "jump", "minigame_primary"), K("arrow-clockwise", "turn", UpDown), K("hand-grabbing", "grab", "minigame_grab")],
        ["dive"] = [K("swimming-pool", "swim", Walk), K("arrow-down", "down", "minigame_secondary"), K("arrow-up", "up", "minigame_primary")],
        ["drill"] = [K("person-simple-run", "run", Walk), K("lightning", "go", "minigame_primary")],
        ["football"] = [K("person-simple-run", "run", Walk), K("lightning", "sprint", "minigame_grab"), K("soccer-ball", "shoot", "minigame_primary"), K("arrows-left-right", "pass", "minigame_secondary"),
            K("arrow-up", "high", "minigame_alt"), K("sneaker", "move", "minigame_pick_1"), K("users", "team", "minigame_pick_2"), K("camera", "camera", "minigame_pick_3")],
        ["padel"] = [K("person-simple-run", "run", Walk), K("racquet", "hit", "minigame_primary"), K("arrow-up", "lob", "minigame_secondary")],
        ["skate"] = [K("speedometer", "speed", UpDown), K("arrows-left-right", "steer", Sides), K("arrow-up", "jump", "minigame_primary"), K("arrow-clockwise", "turn", "minigame_pick_1", "minigame_pick_2"), K("hand-grabbing", "grab", "minigame_grab")],
        ["skatebike"] = [K("bicycle", "ride", Walk), K("arrow-up", "jump", "minigame_primary"), K("arrow-clockwise", "turn", "minigame_secondary"), K("hand-grabbing", "grab", "minigame_grab")],
        ["bumper"] = [K("car", "drive", Walk)],
        ["regatta"] = [K("steering-wheel", "steer", Sides), K("wind", "sail", UpDown)],
        ["fierljep"] = [K("arrow-up", "jump", "minigame_primary")],
    };

    public static readonly IReadOnlyDictionary<string, CardKey[]> All = Games;

    /// <summary>The hints of a game by its rules, with the way out of it last.</summary>
    public static IEnumerable<CardKey> For(string rules)
    {
        var quit = rules switch { "carillon" => "carillon_quit", "pancake" => "pancake_quit", _ => "minigame_quit" };
        return Games.GetValueOrDefault(rules, []).Append(K("x-circle", "stop", quit));
    }

    /// <summary>
    /// The buttons a game needs on a touch screen: every action of its hints but the directions, which the stick does.
    /// Number is 0 where the word says enough, else it tells the buttons with one word apart.
    /// </summary>
    public static IEnumerable<(string Action, string Word, int Number)> TouchActions(string rules)
    {
        foreach (var key in For(rules))
        {
            var actions = key.Mark == "1-8" ? [.. Enumerable.Range(1, 8).Select(i => "carillon_bell_" + i)]
                : key.Actions.Where(a => a is not ("minigame_up" or "minigame_down" or "minigame_left" or "minigame_right")).ToArray();
            for (var i = 0; i < actions.Length; i++) yield return (actions[i], key.Word, actions.Length > 1 ? i + 1 : 0);
        }
    }

    public static string IconOf(string rules) => rules switch
    {
        "padel" => "racquet", "football" or "penalty" or "drill" => "soccer-ball", "discgolf" or "closest" or "pitchputt" or "range" or "midget" => "golf",
        "fishing" => "fish", "swim" or "dive" => "swimming-pool", "skate" or "skatebike" => "sneaker", "carbid" => "lightning", "carillon" => "bell",
        "pancake" => "cooking-pot", "fjord" => "hamburger", "bumper" => "car", "regatta" => "sailboat", "ski" => "mountains", "herd" => "cow",
        "race" or "walk" or "drift" or "bridges" => "flag-checkered", _ => "medal",
    };
}
