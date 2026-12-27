using Gde.Core;
using Godot;


using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>
/// The "summer screen print" design system (ADR 0040, ui-taal.md): cream paper, ink, board green, summer
/// yellow. The only place with colours and fonts.
/// </summary>
public static class UiTheme
{
    public static readonly Color Paper = new("f3ead3");
    public static readonly Color Ink = new("1d1b17");
    public static readonly Color Green = new("0e6b3c");
    public static readonly Color Yellow = new("f9c80e");
    public static readonly Color Pink = new("e8505b");
    public static readonly Color Danger = new("d93f3f");
    public static readonly Color Backdrop = new("17301f");

    /// <summary>The colours that carry meaning; a colour mode puts the Okabe-Ito ones there (a11y.js).</summary>
    public static Color Good { get; private set; } = Green;
    public static Color Alert { get; private set; } = Pink;
    public static Color Bad { get; private set; } = Danger;
    public static bool ExtraShapes { get; private set; }

    public static void UseColors(Gde.Settings.ColorMode mode)
    {
        ExtraShapes = mode != Gde.Settings.ColorMode.Off;
        (Good, Alert, Bad) = mode == Gde.Settings.ColorMode.Off ? (Green, Pink, Danger)
            : mode == Gde.Settings.ColorMode.Tritanopia ? (new Color("00775a"), new Color("b34e00"), new Color("b34e00"))
            : (new Color("0072b2"), new Color("b34e00"), new Color("b34e00"));
    }

    public const int HelpSize = 16, TextSize = 20, ButtonSize = 26, NumberSize = 30, HeadingSize = 44;

    private static readonly Dictionary<string, Font> Fonts = [];
    private static Theme? _theme;

    public static Font Condensed => Font("BarlowCondensed-ExtraBold.ttf");
    public static Font Body => Font("AtkinsonHyperlegible-Regular.ttf");
    public static Font BodyBold => Font("AtkinsonHyperlegible-Bold.ttf");

    public static Theme Theme => _theme ??= Build();

    // In the project's own fonts folder, else the copy of the JavaScript game (both OFL).
    private static Font Font(string file)
    {
        if (Fonts.TryGetValue(file, out var font)) return font;
        var own = "res://fonts/" + file;
        if (ResourceLoader.Exists(own)) return Fonts[file] = GD.Load<Font>(own);
        var shared = new FontFile();
        var path = GamePaths.Asset("fonts", file);
        return Fonts[file] = shared.LoadDynamicFont(path) == Error.Ok ? shared : ThemeDB.FallbackFont;
    }

    private static Theme Build()
    {
        var theme = new Theme { DefaultFont = Body, DefaultFontSize = TextSize };
        foreach (var type in new[] { "Label", "CheckButton", "CheckBox", "LineEdit", "Button", "OptionButton", "PopupMenu" })
            theme.SetColor("font_color", type, Ink);
        theme.SetFont("font", "Button", Condensed);
        theme.SetFontSize("font_size", "Button", ButtonSize);
        foreach (var state in new[] { "font_hover_color", "font_focus_color", "font_pressed_color", "font_hover_pressed_color" })
        {
            theme.SetColor(state, "Button", Ink);
            theme.SetColor(state, "CheckButton", Ink);
            theme.SetColor(state, "CheckBox", Ink);
            theme.SetColor(state, "OptionButton", Ink);
        }
        theme.SetColor("font_disabled_color", "Button", new Color(Ink, 0.45f));
        theme.SetStylebox("normal", "Button", Sheet(Paper, 3));
        theme.SetStylebox("hover", "Button", Sheet(Yellow, 4));
        theme.SetStylebox("pressed", "Button", Sheet(Yellow, 0));
        theme.SetStylebox("disabled", "Button", Sheet(Paper, 0));
        theme.SetStylebox("normal", "OptionButton", Sheet(Paper, 0));
        theme.SetStylebox("hover", "OptionButton", Sheet(Yellow, 0));
        theme.SetStylebox("pressed", "OptionButton", Sheet(Yellow, 0));
        theme.SetStylebox("panel", "PopupMenu", Sheet(Paper, 4));
        var focus = Sheet(Colors.Transparent, 0);
        focus.BorderColor = Green;
        focus.SetBorderWidthAll(4);
        foreach (var type in new[] { "Button", "CheckButton", "CheckBox", "OptionButton", "LineEdit", "HSlider" })
            theme.SetStylebox("focus", type, focus);
        theme.SetStylebox("normal", "LineEdit", Sheet(Paper, 0));
        theme.SetColor("font_placeholder_color", "LineEdit", new Color(Ink, 0.5f));
        theme.SetColor("caret_color", "LineEdit", Ink);
        theme.SetStylebox("panel", "PanelContainer", Sheet(Paper, 4));
        theme.SetStylebox("slider", "HSlider", new StyleBoxFlat { BgColor = new Color(Ink, 0.25f), ContentMarginTop = 4, ContentMarginBottom = 4 });
        foreach (var area in new[] { "grabber_area", "grabber_area_highlight" })
            theme.SetStylebox(area, "HSlider", new StyleBoxFlat { BgColor = Green, ContentMarginTop = 4, ContentMarginBottom = 4 });
        return theme;
    }

    /// <summary>A sheet of paper with an ink edge and a hard shadow.</summary>
    public static StyleBoxFlat Sheet(Color fill, int shadow)
    {
        var box = new StyleBoxFlat
        {
            BgColor = fill,
            BorderColor = Ink,
            ShadowColor = Ink,
            ShadowSize = shadow > 0 ? 1 : 0,
            ShadowOffset = new Vector2(shadow, shadow),
        };
        box.SetBorderWidthAll(2);
        box.SetCornerRadiusAll(6);
        box.SetContentMarginAll(10);
        return box;
    }

    public static Label Label(string text, int size = TextSize, bool condensed = false, Color? color = null)
    {
        var label = new Label { Text = text, MouseFilter = Control.MouseFilterEnum.Ignore };
        if (condensed) label.AddThemeFontOverride("font", Condensed);
        label.AddThemeFontSizeOverride("font_size", size);
        if (color is { } c) label.AddThemeColorOverride("font_color", c);
        return label;
    }

    /// <summary>One yellow (primary) button per screen.</summary>
    public static Button Button(string text, Action pressed, bool primary = false)
    {
        var button = new Button { Text = text, SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin };
        if (primary) button.AddThemeStyleboxOverride("normal", Sheet(Yellow, 3));
        button.Pressed += pressed;
        return button;
    }

    /// <summary>A key as a little cap, so a key is never a word in a sentence.</summary>
    public static Control KeyCap(string key)
    {
        var cap = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        cap.AddThemeStyleboxOverride("panel", Sheet(new Color("fbfaf5"), 2));
        var label = Label(key, HelpSize);
        label.HorizontalAlignment = HorizontalAlignment.Center;
        label.CustomMinimumSize = new Vector2(24, 0);
        cap.AddChild(label);
        return cap;
    }

    public static PanelContainer Card(Control child)
    {
        var card = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        card.AddChild(child);
        return card;
    }

    public static VBoxContainer Column(int separation = 12)
    {
        var box = new VBoxContainer();
        box.AddThemeConstantOverride("separation", separation);
        return box;
    }

    public static HBoxContainer Row(int separation = 10)
    {
        var box = new HBoxContainer();
        box.AddThemeConstantOverride("separation", separation);
        return box;
    }
}
