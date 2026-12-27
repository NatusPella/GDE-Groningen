using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// The pictures and the name of the start and loading screen. The pictures are the approved game renders of the
/// JavaScript game (game/img/laad, loadscene.js); the name is built as in logo.js, never as an image.
/// </summary>
public static class Backdrop
{
    public static readonly string[] Pictures = ["vismarkt", "luchtfoto", "rondvaart", "kermis", "duif"];

    public static Control Picture(string name, float shade = 0.45f)
    {
        var back = new ColorRect { Color = UiTheme.Backdrop, MouseFilter = Control.MouseFilterEnum.Ignore };
        back.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        var file = GamePaths.Asset("img", "laad", name + ".jpg");
        if (!File.Exists(file) || Image.LoadFromFile(file) is not { } image) return back;
        var picture = new TextureRect
        {
            Texture = ImageTexture.CreateFromImage(image), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize,
            StretchMode = TextureRect.StretchModeEnum.KeepAspectCovered, MouseFilter = Control.MouseFilterEnum.Ignore, ClipContents = true,
        };
        picture.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        back.AddChild(picture);
        var dim = new ColorRect { Color = new Color(UiTheme.Ink, shade), MouseFilter = Control.MouseFilterEnum.Ignore };
        dim.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        back.AddChild(dim);
        return back;
    }

    /// <summary>GDE, the place on a place-name plate and the subtitle.</summary>
    public static Control Logo(string mark, string place, string subtitle)
    {
        var column = UiTheme.Column(4);
        column.MouseFilter = Control.MouseFilterEnum.Ignore;
        column.AddChild(Word(mark, "Black", 112, UiTheme.Paper));
        var plate = new PanelContainer { SizeFlagsHorizontal = Control.SizeFlags.ShrinkCenter, MouseFilter = Control.MouseFilterEnum.Ignore };
        var sign = new StyleBoxFlat { BgColor = UiTheme.Green, BorderColor = Colors.White };
        sign.SetBorderWidthAll(4);
        sign.SetCornerRadiusAll(10);
        sign.ContentMarginLeft = sign.ContentMarginRight = 28;
        sign.ContentMarginTop = sign.ContentMarginBottom = 2;
        sign.ShadowColor = UiTheme.Ink;
        sign.ShadowSize = 1;
        sign.ShadowOffset = new Vector2(5, 5);
        plate.AddThemeStyleboxOverride("panel", sign);
        plate.AddChild(Word(place, "ExtraBold", 64, Colors.White));
        column.AddChild(plate);
        var sub = UiTheme.Label(subtitle, 34, true, UiTheme.Yellow);
        sub.HorizontalAlignment = HorizontalAlignment.Center;
        column.AddChild(sub);
        return column;
    }

    private static readonly Dictionary<string, Font> Fonts = [];

    private static Label Word(string text, string weight, int size, Color color)
    {
        var label = UiTheme.Label(text, size, true, color);
        label.HorizontalAlignment = HorizontalAlignment.Center;
        if (!Fonts.TryGetValue(weight, out var font))
        {
            var file = new FontFile();
            font = Fonts[weight] = file.LoadDynamicFont(GamePaths.Asset("fonts", $"BigShouldersDisplay-{weight}.ttf")) == Error.Ok ? file : UiTheme.Condensed;
        }
        label.AddThemeFontOverride("font", font);
        return label;
    }
}
