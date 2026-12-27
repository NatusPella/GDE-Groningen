using System.Text.Json;
using Godot;

namespace Gde.Game.Ui;

/// <summary>The Phosphor icons (ADR 0041), asked for by meaning (game/js/iconmap.js), never by file.</summary>
public static class Icons
{
    private static Dictionary<string, string>? _meanings;

    public static Texture2D? Get(string meaning)
    {
        _meanings ??= JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(GamePaths.DataSource("ui", "icons.json")))!;
        return _meanings.TryGetValue(meaning, out var file) ? GD.Load<Texture2D>($"res://Ui/icons/{file}.svg") : null;
    }

    /// <summary>A picture of its own, tinted like the text beside it.</summary>
    public static TextureRect Rect(string meaning, int size, Color color) => new()
    {
        Texture = Get(meaning), CustomMinimumSize = new Vector2(size, size), Modulate = color,
        ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered,
        SizeFlagsVertical = Control.SizeFlags.ShrinkCenter, MouseFilter = Control.MouseFilterEnum.Ignore,
    };

    /// <summary>The picture in front of the text of a button.</summary>
    public static Button On(Button button, string meaning, int size = 24)
    {
        button.Icon = Get(meaning);
        button.AddThemeConstantOverride("icon_max_width", size);
        button.AddThemeConstantOverride("h_separation", 8);
        foreach (var state in (ReadOnlySpan<string>)["normal", "hover", "pressed", "focus", "hover_pressed"])
            button.AddThemeColorOverride($"icon_{state}_color", UiTheme.Ink);
        button.AddThemeColorOverride("icon_disabled_color", new Color(UiTheme.Ink, 0.45f));
        return button;
    }
}
