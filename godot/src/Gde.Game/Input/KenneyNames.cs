namespace Gde.Game.Controls;

/// <summary>Which character of the Kenney input fonts (CC0, game/fonts/input) draws a key or button (inputglyphs.js).</summary>
public static class KenneyNames
{
    /// <summary>The font set and the name in its map, or null when the key is drawn by hand.</summary>
    public static (string Set, string Name)? Of(Glyph glyph, PadLayout layout)
    {
        if (glyph.Shape is GlyphShape.Key or GlyphShape.Mouse)
        {
            if (glyph.WordKey?.StartsWith("input.key.", StringComparison.Ordinal) == true)
            {
                var key = glyph.WordKey["input.key.".Length..];
                if (glyph.Shape == GlyphShape.Mouse)
                    return ("keys", key switch
                    {
                        "mouse_left" => "mouse_left", "mouse_right" => "mouse_right", "wheel_up" => "mouse_scroll_up", "wheel_down" => "mouse_scroll_down",
                        "wheel" => "mouse_scroll", "mouse_middle" => "mouse_scroll", _ => "mouse",
                    });
                return key switch
                {
                    "space" or "shift" or "ctrl" or "alt" or "enter" or "escape" or "backspace" or "tab" or "delete" or "home" or "end" or "arrows" => ("keys", "keyboard_" + key),
                    "up" or "down" or "left" or "right" => ("keys", "keyboard_arrow_" + key),
                    _ => null,
                };
            }
            if (glyph.Mark.Length == 1 && char.IsAsciiLetterOrDigit(glyph.Mark[0])) return ("keys", "keyboard_" + char.ToLowerInvariant(glyph.Mark[0]));
            return glyph.Mark switch
            {
                "." => ("keys", "keyboard_period"), "," => ("keys", "keyboard_comma"), "-" => ("keys", "keyboard_minus"),
                "Pageup" => ("keys", "keyboard_page_up"), "Pagedown" => ("keys", "keyboard_page_down"), _ => null,
            };
        }
        var set = layout switch { PadLayout.Shapes => "ps", PadLayout.Handheld => "deck", PadLayout.Swapped => null, _ => "xbox" };
        // a pad with swapped letters has no font of its own; it is drawn
        if (set is null) return null;
        var prefix = set switch { "ps" => "playstation", "deck" => "steamdeck", _ => "xbox" };
        var name = glyph.Name;
        var full = name switch
        {
            "up" or "down" or "left" or "right" => $"{prefix}_dpad_{name}",
            "dpad" => $"{prefix}_dpad",
            "lstick" => $"{prefix}_stick_l",
            "rstick" => $"{prefix}_stick_r",
            "lb" or "rb" or "lt" or "rt" => set switch
            {
                "xbox" => $"xbox_{name}",
                "ps" => $"playstation_trigger_{name[0]}{(name[1] == 'b' ? 1 : 2)}",
                _ => $"steamdeck_button_{name[0]}{(name[1] == 'b' ? 1 : 2)}",
            },
            "ls" or "rs" => set == "ps" ? $"playstation_button_{name[0]}3" : $"{prefix}_stick_{name[0]}_press",
            "view" => set == "xbox" ? "xbox_button_view" : set == "deck" ? "steamdeck_button_view" : null,
            "start" => set == "xbox" ? "xbox_button_menu" : set == "deck" ? "steamdeck_button_options" : null,
            "a" or "b" or "x" or "y" or "cross" or "circle" or "square" or "triangle" => $"{prefix}_button_{name}",
            _ => null,
        };
        return full is null ? null : (set, full);
    }
}
