using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// The pieces of the picture-first screens (route B of ADR 0096) that the title screen, the loading screen and the
/// small pause sheet share: paper plates, the wordmark, icons and the game's own photos. The route is drawn on
/// 1280 by 720; <see cref="Scale"/> gives the factor to the real screen. Colours and fonts come from <see cref="UiTheme"/>.
/// </summary>
internal static partial class TitleArt
{
    public static readonly Color Selected = UiTheme.Selected;
    public static readonly Color SoftInk = UiTheme.SoftInk;
    public static readonly Color PaperDark = UiTheme.Paper2;

    private static readonly Dictionary<(string, int, Color), Texture2D> Icons = [];
    private static readonly Dictionary<string, Texture2D?> Photos = [];
    private static Font? _wordmark;

    public static float Scale(Vector2 size) => Math.Max(0.6f, Math.Min(size.X / 1280, size.Y / 720));

    /// <summary>Big Shoulders Display, for the wordmark only (DESIGN_SYSTEM.md), from the fonts of the JavaScript game.</summary>
    private static Font Wordmark
    {
        get
        {
            if (_wordmark is not null) return _wordmark;
            var font = new FontFile();
            var path = GamePaths.Asset("fonts", "BigShouldersDisplay-Black.ttf");
            return _wordmark = font.LoadDynamicFont(path) == Error.Ok ? font : UiTheme.Condensed;
        }
    }

    /// <summary>A render of the game (game/img/laad); null when the file is missing.</summary>
    public static Texture2D? Photo(string name)
    {
        if (Photos.TryGetValue(name, out var known)) return known;
        var path = GamePaths.Asset("img", "laad", name + ".jpg");
        var image = File.Exists(path) ? Image.LoadFromFile(path) : null;
        return Photos[name] = image is null ? null : ImageTexture.CreateFromImage(image);
    }

    public static bool Has(string name) => Paths.ContainsKey(name);

    public static Texture2D Icon(string name, int size, Color? color = null)
    {
        var ink = color ?? UiTheme.Ink;
        if (Icons.TryGetValue((name, size, ink), out var icon)) return icon;
        var image = new Image();
        var fill = "#" + ink.ToHtml(false);
        image.LoadSvgFromString($"<svg xmlns='http://www.w3.org/2000/svg' width='256' height='256' viewBox='0 0 256 256' fill='{fill}'>{Paths[name]}</svg>", size / 256f);
        return Icons[(name, size, ink)] = ImageTexture.CreateFromImage(image);
    }

    public static TextureRect IconRect(string name, int size, Color? color = null) => new()
    {
        Texture = Icon(name, size, color),
        StretchMode = TextureRect.StretchModeEnum.KeepCentered,
        CustomMinimumSize = new Vector2(size, size),
        SizeFlagsHorizontal = Control.SizeFlags.ShrinkCenter,
        SizeFlagsVertical = Control.SizeFlags.ShrinkCenter,
        MouseFilter = Control.MouseFilterEnum.Ignore,
    };

    public static TextureRect Cover(Texture2D? texture) => new()
    {
        Texture = texture,
        ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize,
        StretchMode = TextureRect.StretchModeEnum.KeepAspectCovered,
        ClipContents = true,
        MouseFilter = Control.MouseFilterEnum.Ignore,
    };

    public static StyleBoxFlat Box(Color fill, int shadow = 5, int border = 3, int radius = 10, int padX = 0, int padY = 0)
    {
        var box = UiTheme.Sheet(fill, shadow);
        box.SetBorderWidthAll(border);
        box.SetCornerRadiusAll(radius);
        box.ContentMarginLeft = box.ContentMarginRight = padX;
        box.ContentMarginTop = box.ContentMarginBottom = padY;
        return box;
    }

    public static PanelContainer Plate(Control child, int padX = 16, int padY = 8, int shadow = 4, int border = 3)
    {
        var plate = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        plate.AddThemeStyleboxOverride("panel", Box(UiTheme.Paper, shadow, border, 10, padX, padY));
        plate.AddChild(child);
        return plate;
    }

    public static Label Label(string text, int size, bool condensed = true, Color? color = null) =>
        UiTheme.Label(text, size, condensed, color ?? UiTheme.Ink);

    /// <summary>A key as a cap, at the size of the screen.</summary>
    public static Control Cap(string key, float s)
    {
        var label = Label(key, (int)(16 * s));
        label.HorizontalAlignment = HorizontalAlignment.Center;
        label.CustomMinimumSize = new Vector2(20 * s, 0);
        var cap = Plate(label, (int)(6 * s), (int)(2 * s), 0, 2);
        cap.AddThemeStyleboxOverride("panel", Box(new Color("fbfaf5"), 0, 2, (int)(6 * s), (int)(6 * s), (int)(2 * s)));
        cap.SizeFlagsVertical = Control.SizeFlags.ShrinkCenter;
        return cap;
    }

    /// <summary>The Enter key as a cap with its sign, drawn: the fonts have no such letter.</summary>
    public static Control EnterCap(float s, string name)
    {
        var sign = new Control { CustomMinimumSize = new Vector2(20 * s, 18 * s), MouseFilter = Control.MouseFilterEnum.Ignore, AccessibilityName = name };
        sign.Draw += () =>
        {
            var wide = 1.8f * s;
            sign.DrawPolyline([new(16 * s, 3 * s), new(16 * s, 10 * s), new(4 * s, 10 * s)], UiTheme.Ink, wide, true);
            sign.DrawPolyline([new(8 * s, 6 * s), new(4 * s, 10 * s), new(8 * s, 14 * s)], UiTheme.Ink, wide, true);
        };
        var cap = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Ignore, SizeFlagsVertical = Control.SizeFlags.ShrinkCenter };
        cap.AddThemeStyleboxOverride("panel", Box(new Color("fbfaf5"), 0, 2, (int)(6 * s), (int)(6 * s), (int)(2 * s)));
        cap.AddChild(sign);
        return cap;
    }

    /// <summary>A key and what it does, for the hint line.</summary>
    public static Control Hint(string key, string word, float s)
    {
        var row = UiTheme.Row((int)(8 * s));
        row.AddChild(Cap(key, s));
        row.AddChild(Label(word, (int)(16 * s), false));
        return row;
    }

    // the wordmark of the game (.sp-logo): "GDE" in Big Shoulders with its misprint, the green place-name sign, the subtitle
    public static Control Logo(string subtitle, float scale = 1)
    {
        var column = UiTheme.Column((int)(4 * scale));
        column.MouseFilter = Control.MouseFilterEnum.Ignore;
        var mark = Label("GDE", (int)(72 * scale));
        mark.AddThemeFontOverride("font", Wordmark);
        mark.AddThemeColorOverride("font_shadow_color", UiTheme.Pink);
        mark.AddThemeConstantOverride("shadow_offset_x", (int)MathF.Round(3 * scale));
        mark.AddThemeConstantOverride("shadow_offset_y", (int)MathF.Round(2 * scale));
        mark.AddThemeConstantOverride("line_spacing", 0);
        column.AddChild(mark);
        var sign = new PanelContainer { SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin, MouseFilter = Control.MouseFilterEnum.Ignore };
        sign.AddThemeStyleboxOverride("panel", Box(UiTheme.Green, (int)(2 * scale), (int)(2 * scale), (int)(4 * scale), (int)(12 * scale), 0));
        sign.AddChild(Spaced(Label("GRONINGEN", (int)(30 * scale), true, Colors.White), 3 * scale));
        column.AddChild(sign);
        column.AddChild(Spaced(Label(subtitle.ToUpperInvariant(), (int)(17 * scale)), 2 * scale));
        return column;
    }

    private static Label Spaced(Label label, float spacing)
    {
        label.AddThemeFontOverride("font", new FontVariation { BaseFont = UiTheme.Condensed, SpacingGlyph = (int)MathF.Round(spacing) });
        return label;
    }
}
