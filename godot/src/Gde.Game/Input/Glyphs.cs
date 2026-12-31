using System.Text.RegularExpressions;

namespace Gde.Game.Controls;

public enum GlyphShape { Key, Face, Shoulder, Dpad, Stick, Mouse }

/// <summary>
/// What a hint draws: either a literal mark ("E", "LB") or a text key for a word ("input.key.space"). Face buttons of a
/// shape pad have Name cross, circle, square or triangle and no mark.
/// </summary>
public readonly record struct Glyph(GlyphShape Shape, string Mark, string? WordKey, string Name = "");

/// <summary>Turns actions and the {E} tokens of the texts into what the player's own device shows.</summary>
public sealed partial class Glyphs(Bindings bindings, Func<InputDevice> device, Func<PadLayout> layout)
{
    public InputDevice Device => device();

    /// <summary>True while the screen is what the player plays with: hints then name the buttons on it.</summary>
    public Func<bool> Touching { get; set; } = static () => false;

    /// <summary>What the player's keyboard layout prints on a physical letter key; the game sets this.</summary>
    public Func<string, string>? LocalLetter { get; set; }

    public PadLayout Layout => layout() == PadLayout.Auto ? PadLayout.Letters : layout();

    /// <summary>Pad layout from the name the system reports.</summary>
    public static PadLayout Recognise(string name)
    {
        var s = name.ToLowerInvariant();
        if (s.Contains("steam") || s.Contains("valve")) return PadLayout.Handheld;
        if (s.Contains("nintendo") || s.Contains("switch") || s.Contains("pro controller") || s.Contains("joy-con")) return PadLayout.Swapped;
        if (s.Contains("dualsense") || s.Contains("dualshock") || s.Contains("playstation") || s.Contains("ps4") || s.Contains("ps5")) return PadLayout.Shapes;
        return PadLayout.Letters;
    }

    /// <summary>On a pad with swapped letters confirm and back change places (only the four face buttons).</summary>
    public static string Physical(string button, PadLayout layout) => layout != PadLayout.Swapped ? button
        : button switch { "a" => "b", "b" => "a", "x" => "y", "y" => "x", _ => button };

    public Glyph Of(InputCode code)
    {
        if (code.Kind == CodeKind.Key)
        {
            var name = code.Name;
            if (name.Length == 1) return new(GlyphShape.Key, LocalLetter?.Invoke(name) ?? name, null);
            if (name.StartsWith("Key", StringComparison.Ordinal) && name.Length == 4) return new(GlyphShape.Key, name[3..], null);
            var mark = name switch { "Period" => ".", "Comma" => ",", "Minus" => "-", "Equal" => "=", "Bracketleft" => "[", "Bracketright" => "]", _ => null };
            if (mark is not null) return new(GlyphShape.Key, mark, null);
            return name is "Space" or "Shift" or "Ctrl" or "Alt" or "Enter" or "Escape" or "Backspace" or "Tab" or "Delete" or "Home" or "End" or "Up" or "Down" or "Left" or "Right"
                ? new(GlyphShape.Key, "", "input.key." + name.ToLowerInvariant())
                : new(GlyphShape.Key, name, null);
        }
        if (code.Kind == CodeKind.Mouse)
            return code.Name is "Left" or "Right" or "Middle" ? new(GlyphShape.Mouse, "", $"input.key.mouse_{code.Name.ToLowerInvariant()}") : new(GlyphShape.Mouse, code.Name, null);
        if (code.Kind == CodeKind.Wheel) return new(GlyphShape.Mouse, "", $"input.key.wheel_{code.Name.ToLowerInvariant()}");
        return PadGlyph(Physical(code.Name, Layout));
    }

    private Glyph PadGlyph(string button)
    {
        var l = Layout;
        switch (button)
        {
            case "a" or "b" or "x" or "y":
                if (l == PadLayout.Shapes) return new(GlyphShape.Face, "", null, button switch { "a" => "cross", "b" => "circle", "x" => "square", _ => "triangle" });
                return new(GlyphShape.Face, (l == PadLayout.Swapped ? Physical(button, l) : button).ToUpperInvariant(), null, button);
            case "up" or "down" or "left" or "right":
                return new(GlyphShape.Dpad, "", "input.pad." + button, button);
            case "view" or "start":
                return l == PadLayout.Swapped ? new(GlyphShape.Shoulder, button == "view" ? "−" : "+", null, button) : new(GlyphShape.Shoulder, "", "input.pad." + button, button);
        }
        var mark = button switch
        {
            "lb" => l == PadLayout.Letters ? "LB" : l == PadLayout.Swapped ? "L" : "L1",
            "rb" => l == PadLayout.Letters ? "RB" : l == PadLayout.Swapped ? "R" : "R1",
            "lt" => l == PadLayout.Letters ? "LT" : l == PadLayout.Swapped ? "ZL" : "L2",
            "rt" => l == PadLayout.Letters ? "RT" : l == PadLayout.Swapped ? "ZR" : "R2",
            "ls" => "L3",
            _ => "R3",
        };
        return new(GlyphShape.Shoulder, mark, null, button);
    }

    /// <summary>The current glyph of an action, or nothing when the device has no code for it.</summary>
    public Glyph? Of(string action)
    {
        if (Touching() && bindings.Catalog.Find(action) is { } def) return new(GlyphShape.Key, "", TouchWords.Key(def));
        var codes = bindings.Of(action, Device);
        return codes.Count > 0 ? Of(codes[0]) : null;
    }

    [GeneratedRegex("[{](action:[a-z0-9_]+|[A-Z][A-Z0-9]*)[}]")]
    private static partial Regex Token();

    /// <summary>
    /// Replaces {action:id} and the tokens {E}, {SPACE}, {RMB}, {WASD}, ... A key token stands for the action that
    /// has that key by default in the given context, so it follows rebinding and the pad. Format holes like {0} stay.
    /// </summary>
    public string Expand(string text, Func<string, string> words, string context = "foot") =>
        !text.Contains('{') ? text : Token().Replace(text, m =>
        {
            var token = m.Groups[1].Value;
            var glyph = token.StartsWith("action:", StringComparison.Ordinal) ? Of(token[7..]) ?? new Glyph(GlyphShape.Key, "", "input.key.none") : ForToken(token, context);
            return Word(glyph, words);
        });

    /// <summary>The glyph as running text, for labels that cannot hold a drawing.</summary>
    public static string Word(Glyph glyph, Func<string, string> words) =>
        glyph.WordKey is { } key ? words(key) : glyph.Mark.Length > 0 ? glyph.Mark
        : glyph.Name switch { "cross" => "✕", "circle" => "○", "square" => "□", "triangle" => "△", _ => glyph.Name };

    private Glyph ForToken(string token, string context)
    {
        var pad = Device == InputDevice.Pad;
        if (Touching() && token is "WASD" or "ARROWS" or "MOUSE" or "WHEEL")
            return new(GlyphShape.Key, "", token is "WASD" or "ARROWS" ? "touch.stick" : "touch.swipe");
        switch (token)
        {
            case "WASD":
                if (pad) return new(GlyphShape.Stick, "", "input.pad.lstick", "lstick");
                var keys = new[] { "forward", "left", "back", "right" }.Select(d => Of($"foot_{d}") is { } g ? g.Mark : "");
                return new(GlyphShape.Key, string.Join(' ', keys), null);
            case "ARROWS": return pad ? new(GlyphShape.Dpad, "", "input.pad.dpad", "dpad") : new(GlyphShape.Key, "", "input.key.arrows");
            case "MOUSE": return pad ? new(GlyphShape.Stick, "", "input.pad.rstick", "rstick") : new(GlyphShape.Mouse, "", "input.key.mouse");
            case "WHEEL" when !pad: return new(GlyphShape.Mouse, "", "input.key.wheel");
        }
        InputCode code = token switch
        {
            "LMB" => new(CodeKind.Mouse, "Left"),
            "RMB" => new(CodeKind.Mouse, "Right"),
            "WHEEL" => new(CodeKind.Wheel, "Down"),
            "ESC" => new(CodeKind.Key, "Escape"),
            "SPATIE" => new(CodeKind.Key, "Space"),
            _ when token.Length == 1 && char.IsAsciiDigit(token[0]) => new(CodeKind.Key, "Key" + token),
            _ when token.Length == 1 => new(CodeKind.Key, token),
            _ => new(CodeKind.Key, token[0] + token[1..].ToLowerInvariant()),
        };
        var action = bindings.Catalog.Actions.FirstOrDefault(a => a.Context == context && a.Keys.Contains(code))
            ?? bindings.Catalog.Actions.FirstOrDefault(a => a.Context == "global" && a.Keys.Contains(code))
            ?? bindings.Catalog.Actions.FirstOrDefault(a => a.Keys.Contains(code));
        return action is not null && Of(action.Id) is { } glyph ? glyph : Of(code);
    }
}
