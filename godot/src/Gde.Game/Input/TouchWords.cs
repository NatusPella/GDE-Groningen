namespace Gde.Game.Controls;

/// <summary>
/// What a hint calls an action while the screen is touched: the word on the button that does it (Touch/TouchControls),
/// else the label it has on the sheet behind "Meer" or on its own button.
/// </summary>
public static class TouchWords
{
    private static readonly Dictionary<string, string> Buttons = new()
    {
        ["foot_interact"] = "touch.act", ["vehicle_interact"] = "touch.act", ["foot_jump"] = "touch.jump", ["foot_run"] = "touch.run",
        ["foot_attack"] = "touch.hit", ["foot_wheel"] = "touch.wheel", ["vehicle_wheel"] = "touch.wheel", ["vehicle_gas"] = "touch.gas",
        ["vehicle_brake"] = "touch.brake", ["vehicle_handbrake"] = "touch.handbrake", ["vehicle_horn"] = "touch.horn", ["pause"] = "touch.menu",
        ["menu_cancel"] = "touch.back", ["map_back"] = "touch.back", ["menu_accept"] = "touch.tap", ["map_pick"] = "touch.tap",
        ["dialogue_skip"] = "touch.skip",
    };

    /// <summary>The text key for an action of the catalogue.</summary>
    public static string Key(ActionDef action) =>
        Buttons.TryGetValue(action.Id, out var word) ? word
        : action.Group == "movement" && action.Context is "foot" or "vehicle" or "craft" or "minigame" ? "touch.stick"
        : action.LabelKey;
}
