using Gde.Core;
using Gde.Game.Controls;
using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// Keys as icons (DESIGN_SYSTEM.md, "Input glyphs"): a key or mouse button that has no single letter is drawn with
/// the Kenney input font, and a sentence with {TOKEN}s becomes words with caps between them.
/// </summary>
public static class KeyText
{
    private static Font? _font;
    private static Font Glyphs => _font ??= GD.Load<Font>("res://fonts/input/input-keys.ttf");

    // the names the game prints for a key, and the character of the font that draws it
    private static readonly Dictionary<string, char> Pictures = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Spatie"] = '\uE0CC', ["Shift"] = '\uE0C4', ["Wissen"] = '\uE039', ["Tab"] = '\uE0D2', ["Enter"] = '\uE0BB',
        ["↑"] = '\uE023', ["↓"] = '\uE01D', ["←"] = '\uE01F', ["→"] = '\uE021', ["Pijl omhoog"] = '\uE023', ["Pijl omlaag"] = '\uE01D',
        ["Pijl links"] = '\uE01F', ["Pijl rechts"] = '\uE021', ["↕"] = '\uE025', ["Pijltjes"] = '\uE025',
        ["LMB"] = '\uE0EB', ["RMB"] = '\uE0EF', ["Linkermuisknop"] = '\uE0EB', ["Rechtermuisknop"] = '\uE0EF',
        ["Middelste muisknop"] = '\uE0F1', ["Muiswiel"] = '\uE0F7', ["Muiswiel omhoog"] = '\uE0F5', ["Muiswiel omlaag"] = '\uE0F2', ["Wiel omhoog"] = '\uE0F5', ["Wiel omlaag"] = '\uE0F2',
        ["Muis"] = '\uE0ED',
    };

    /// <summary>The character that draws a key, or null for a key that stays a letter or a short legend.</summary>
    public static char? Picture(string key) => Pictures.TryGetValue(key, out var glyph) ? glyph : null;

    /// <summary>The inside of a key cap: the icon for a key with a long name, else the legend.</summary>
    public static Label Legend(string key)
    {
        var picture = Picture(key);
        var label = UiTheme.Label(picture?.ToString() ?? key, picture is null ? UiTheme.CapSize : UiTheme.CapSize + 14, true);
        if (picture is not null)
        {
            label.AddThemeFontOverride("font", Glyphs);
            label.AccessibilityName = key;
        }
        return label;
    }

    /// <summary>
    /// A wrapping line of words with a cap for every {TOKEN} of the raw text, following the device and the bindings.
    /// </summary>
    public static HFlowContainer Flow(string raw, Func<string, string> words, int size = UiTheme.TextSize, Font? font = null, Color? color = null)
    {
        var flow = new HFlowContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        flow.AddThemeConstantOverride("h_separation", Math.Max(4, size / 4));
        flow.AddThemeConstantOverride("v_separation", 4);
        Fill(flow, raw, words, size, font, color);
        return flow;
    }

    public static void Fill(Container flow, string raw, Func<string, string> words, int size = UiTheme.TextSize, Font? font = null, Color? color = null)
    {
        foreach (var child in flow.GetChildren())
        {
            flow.RemoveChild(child);
            child.QueueFree();
        }
        foreach (var word in raw.Split([' ', '\n'], StringSplitOptions.RemoveEmptyEntries))
        {
            var open = word.IndexOf('{');
            var close = open < 0 ? -1 : word.IndexOf('}', open);
            if (close < 0)
            {
                Word(word);
                continue;
            }
            // brackets and full stops around a key stay, the brackets fall away
            var before = word[..open].TrimEnd('(');
            var after = word[(close + 1)..].TrimStart(')');
            if (before.Length > 0) Word(before);
            foreach (var key in Keys(word[open..(close + 1)], words)) flow.AddChild(UiTheme.KeyCap(key));
            if (after.Length > 0) Word(after);
        }

        void Word(string text)
        {
            var label = UiTheme.Label(text, size, false, color);
            if (font is not null) label.AddThemeFontOverride("font", font);
            label.VerticalAlignment = VerticalAlignment.Center;
            label.SizeFlagsVertical = Control.SizeFlags.Fill;
            flow.AddChild(label);
        }
    }

    /// <summary>The caps of one token; walking with four keys is four caps.</summary>
    public static IEnumerable<string> Keys(string token, Func<string, string> words)
    {
        var shown = GameInput.Shared?.Glyphs.Expand(token, words) ?? token.Trim('{', '}');
        return token == "{WASD}" ? shown.Split(' ', StringSplitOptions.RemoveEmptyEntries) : [shown];
    }
}
