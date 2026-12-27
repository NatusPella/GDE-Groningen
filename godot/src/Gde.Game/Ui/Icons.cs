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
}
