namespace Gde.Game.Controls;

/// <summary>Which hand the input comes from; bindings are stored per device.</summary>
public enum InputDevice { Keyboard, Pad }

public enum CodeKind { Key, Mouse, Wheel, Pad }

/// <summary>
/// One physical key or button, written as "key:W", "mouse:Left", "wheel:Up" or "pad:a". Key names are those of
/// the engine's key enum (physical position, so other keyboard layouts keep the same places); pad names are
/// positions: a is the lower face button, lt/rt are the triggers.
/// </summary>
public readonly record struct InputCode(CodeKind Kind, string Name)
{
    public static readonly string[] PadButtons = ["a", "b", "x", "y", "lb", "rb", "lt", "rt", "view", "start", "ls", "rs", "up", "down", "left", "right"];

    /// <summary>Keys that open menus or confirm, and keys the system keeps; they cannot be bound.</summary>
    private static readonly HashSet<string> Reserved = ["Escape", "Enter", "KpEnter", "Up", "Down", "Left", "Right", "Meta", "Alt", "Capslock", "Menu", "Unknown", "None"];

    public InputDevice Device => Kind == CodeKind.Pad ? InputDevice.Pad : InputDevice.Keyboard;

    public bool Bindable => Kind switch
    {
        CodeKind.Key => !Reserved.Contains(Name) && !(Name.Length > 1 && Name[0] == 'F' && char.IsAsciiDigit(Name[1])),
        CodeKind.Pad => Name != "start" && PadButtons.Contains(Name),
        _ => true,
    };

    public static InputCode? Parse(string text)
    {
        var split = text.IndexOf(':');
        if (split <= 0 || split == text.Length - 1) return null;
        var name = text[(split + 1)..];
        CodeKind? kind = text[..split] switch
        {
            "key" when name.All(char.IsAsciiLetterOrDigit) => CodeKind.Key,
            "mouse" when name is "Left" or "Right" or "Middle" or "Xbutton1" or "Xbutton2" => CodeKind.Mouse,
            "wheel" when name is "Up" or "Down" => CodeKind.Wheel,
            "pad" when PadButtons.Contains(name) => CodeKind.Pad,
            _ => null,
        };
        return kind is { } k ? new InputCode(k, name) : null;
    }

    public override string ToString() => $"{Kind.ToString().ToLowerInvariant()}:{Name}";
}
