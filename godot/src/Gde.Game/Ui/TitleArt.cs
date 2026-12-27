using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// The pieces of the picture-first screens (ADR 0096) that the title screen, the loading screen and the small pause
/// sheet share: paper plates, the logo, icons and the game's own photos. Colours and fonts come from <see cref="UiTheme"/>.
/// </summary>
internal static partial class TitleArt
{
    public static readonly Color Selected = new("dcebdd");
    public static readonly Color SoftInk = new("4d483c");

    private static readonly Dictionary<(string, int), Texture2D> Icons = [];
    private static readonly Dictionary<string, Texture2D?> Photos = [];

    /// <summary>A render of the game (game/img/laad); null when the file is missing.</summary>
    public static Texture2D? Photo(string name)
    {
        if (Photos.TryGetValue(name, out var known)) return known;
        var path = GamePaths.Asset("img", "laad", name + ".jpg");
        var image = File.Exists(path) ? Image.LoadFromFile(path) : null;
        return Photos[name] = image is null ? null : ImageTexture.CreateFromImage(image);
    }

    public static Texture2D Icon(string name, int size)
    {
        if (Icons.TryGetValue((name, size), out var icon)) return icon;
        var image = new Image();
        var ink = "#" + UiTheme.Ink.ToHtml(false);
        image.LoadSvgFromString($"<svg xmlns='http://www.w3.org/2000/svg' width='256' height='256' viewBox='0 0 256 256' fill='{ink}'>{Paths[name]}</svg>", size / 256f);
        return Icons[(name, size)] = ImageTexture.CreateFromImage(image);
    }

    public static TextureRect IconRect(string name, int size) => new()
    {
        Texture = Icon(name, size),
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

    /// <summary>"GDE" with its misprint, the green place-name sign and the subtitle (logo.js).</summary>
    public static Control Logo(string subtitle, float scale = 1)
    {
        var column = UiTheme.Column(2);
        column.MouseFilter = Control.MouseFilterEnum.Ignore;
        var mark = Label("GDE", (int)(70 * scale));
        mark.AddThemeColorOverride("font_shadow_color", UiTheme.Pink);
        mark.AddThemeConstantOverride("shadow_offset_x", 3);
        mark.AddThemeConstantOverride("shadow_offset_y", 3);
        column.AddChild(mark);
        var sign = new PanelContainer { SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin, MouseFilter = Control.MouseFilterEnum.Ignore };
        sign.AddThemeStyleboxOverride("panel", Box(UiTheme.Green, 3, 2, 4, 12, 0));
        sign.AddChild(Label("GRONINGEN", (int)(32 * scale), true, Colors.White));
        column.AddChild(sign);
        column.AddChild(Label(subtitle.ToUpperInvariant(), (int)(19 * scale)));
        return column;
    }
}
