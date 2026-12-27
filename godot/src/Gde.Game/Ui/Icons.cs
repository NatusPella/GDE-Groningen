using System.Text.Json;
using Godot;

namespace Gde.Game.Ui;

/// <summary>Icons by their Phosphor name, drawn in one ink at the size they are asked for.</summary>
public static partial class Icons
{
    private static readonly Dictionary<(string, int, Color), Texture2D?> Cache = [];

    public static bool Has(string name) => Paths.ContainsKey(name);

    public static Texture2D? Get(string name, int size, Color? color = null)
    {
        var ink = color ?? UiTheme.Ink;
        if (Cache.TryGetValue((name, size, ink), out var found)) return found;
        if (!Paths.TryGetValue(name, out var path)) return Cache[(name, size, ink)] = null;
        var image = new Image();
        var svg = $"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"256\" height=\"256\" fill=\"#{ink.ToHtml(false)}\">{path}</svg>";
        return Cache[(name, size, ink)] = image.LoadSvgFromString(svg, size / 256f) == Error.Ok ? ImageTexture.CreateFromImage(image) : null;
    }

    /// <summary>An icon that takes its own place in a row and lets the mouse through.</summary>
    public static TextureRect Picture(string name, int size, Color? color = null) => new()
    {
        Texture = Get(name, size, color),
        CustomMinimumSize = new Vector2(size, size),
        ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize,
        StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered,
        SizeFlagsVertical = Control.SizeFlags.ShrinkCenter,
        SizeFlagsHorizontal = Control.SizeFlags.ShrinkCenter,
        MouseFilter = Control.MouseFilterEnum.Ignore,
    };

    // the same icons asked for by meaning (game/js/iconmap.js)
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
