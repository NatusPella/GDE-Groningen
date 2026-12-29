using Gde.Game.Controls;

namespace Gde.Game.Activities;

/// <summary>A key hint of the card: the actions (or a literal mark) and the sign beside the caps. No words.</summary>
public sealed record CardKey(string Icon, string[] Actions, string Mark = "");

/// <summary>A row of the card: an optional sign or number key and a few words.</summary>
public sealed record CardRow(string Text, string Icon = "", string Mark = "");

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
        string.Join(';', Rows), string.Join(';', Keys.Select(k => $"{k.Icon} {k.Mark} {string.Join(' ', k.Actions)}")));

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

    private static CardKey K(string icon, params string[] actions) => new(icon, actions);

    private static readonly Dictionary<string, CardKey[]> Games = new()
    {
        ["carbid"] = [K("drop", "minigame_alt"), K("crosshair", Sides), K("arrow-up", UpDown), K("lightning", "minigame_primary")],
        ["discgolf"] = [K("crosshair", Sides), K("arrow-clockwise", UpDown), K("squares-four", Picks), K("hand", "minigame_primary")],
        ["discgolf18"] = [K("crosshair", Sides), K("arrow-clockwise", UpDown), K("squares-four", Picks), K("hand", "minigame_primary")],
        ["pitchputt"] = [K("crosshair", Sides), K("golf", Picks), K("hand", "minigame_primary")],
        ["range"] = [K("crosshair", Sides), K("golf", Picks), K("hand", "minigame_primary")],
        ["midget"] = [K("crosshair", Sides), K("golf", "minigame_primary")],
        ["closest"] = [K("crosshair", Sides), K("hand", "minigame_primary")],
        ["penalty"] = [K("crosshair", Walk), K("soccer-ball", "minigame_primary")],
        ["sjoel"] = [K("crosshair", Walk), K("medal", "minigame_primary")],
        ["fjord"] = [K("hamburger", Picks), K("hamburger", "minigame_left", "minigame_up", "minigame_right"), K("check", "minigame_primary"), K("arrow-counter-clockwise", "minigame_alt")],
        ["carillon"] = [new("bell", [], "1-8")],
        ["fishing"] = [K("fish", "minigame_primary"), K("wrench", "minigame_pick_1"), K("path", "minigame_pick_2"), K("package", "minigame_pick_3")],
        ["pancake"] = [K("cooking-pot", Pans), K("cake", Toppings)],
        ["climb"] = [K("hand", Sides), K("drop", "minigame_secondary")],
        ["swim"] = [K("swimming-pool", "minigame_primary"), K("arrows-left-right", Sides)],
        ["ski"] = [K("arrows-left-right", Sides), K("arrow-up", "minigame_primary"), K("arrow-clockwise", UpDown), K("hand-grabbing", "minigame_grab")],
        ["dive"] = [K("swimming-pool", Walk), K("arrow-down", "minigame_secondary"), K("arrow-up", "minigame_primary")],
        ["drill"] = [K("person-simple-run", Walk), K("lightning", "minigame_primary")],
        ["football"] = [K("person-simple-run", Walk), K("lightning", "minigame_grab"), K("soccer-ball", "minigame_primary"), K("arrows-left-right", "minigame_secondary"),
            K("arrow-up", "minigame_alt"), K("sneaker", "minigame_pick_1"), K("users", "minigame_pick_2"), K("camera", "minigame_pick_3")],
        ["padel"] = [K("person-simple-run", Walk), K("racquet", "minigame_primary"), K("arrow-up", "minigame_secondary")],
        ["skate"] = [K("speedometer", UpDown), K("arrows-left-right", Sides), K("arrow-up", "minigame_primary"), K("arrow-clockwise", "minigame_pick_1", "minigame_pick_2"), K("hand-grabbing", "minigame_grab")],
        ["skatebike"] = [K("bicycle", Walk), K("arrow-up", "minigame_primary"), K("arrow-clockwise", "minigame_secondary"), K("hand-grabbing", "minigame_grab")],
        ["bumper"] = [K("car", Walk)],
        ["regatta"] = [K("steering-wheel", Sides), K("wind", UpDown)],
        ["fierljep"] = [K("arrow-up", "minigame_primary")],
    };

    public static readonly IReadOnlyDictionary<string, CardKey[]> All = Games;

    /// <summary>The hints of a game by its rules, with the way out of it last.</summary>
    public static IEnumerable<CardKey> For(string rules)
    {
        var quit = rules switch { "carillon" => "carillon_quit", "pancake" => "pancake_quit", _ => "minigame_quit" };
        return Games.GetValueOrDefault(rules, []).Append(K("x-circle", quit));
    }

    public static string IconOf(string rules) => rules switch
    {
        "padel" => "racquet", "football" or "penalty" or "drill" => "soccer-ball", "discgolf" or "closest" or "pitchputt" or "range" or "midget" => "golf",
        "fishing" => "fish", "swim" or "dive" => "swimming-pool", "skate" or "skatebike" => "sneaker", "carbid" => "lightning", "carillon" => "bell",
        "pancake" => "cooking-pot", "fjord" => "hamburger", "bumper" => "car", "regatta" => "sailboat", "ski" => "mountains", "herd" => "cow",
        "race" or "walk" or "drift" or "bridges" => "flag-checkered", _ => "medal",
    };
}
