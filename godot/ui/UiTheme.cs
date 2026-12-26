using System.Collections.Generic;
using Godot;

// The "summer screen print" design system (ADR 0040, ui-taal.md): cream paper, ink, board green, summer yellow.
// The only place with colours and fonts; no other UI file defines its own.
public static class UiTheme
{
    public static readonly Color Paper = new("f3ead3");
    public static readonly Color Ink = new("1d1b17");
    public static readonly Color Green = new("0e6b3c");
    public static readonly Color Yellow = new("f9c80e");
    public static readonly Color Pink = new("e8505b");
    public static readonly Color Danger = new("d93f3f");

    public const int TextSize = 16; // never below 13
    public const int TitleSize = 22;
    public const int NumberSize = 30;

    private static readonly Dictionary<string, Font> Fonts = new();

    public static Font Condensed => Load("BarlowCondensed-ExtraBold.ttf");
    public static Font Body => Load("AtkinsonHyperlegible-Regular.ttf");

    // The fonts are shared with the JS game (OFL, game/fonts), so there is one copy in the repo.
    private static Font Load(string file)
    {
        if (Fonts.TryGetValue(file, out var font)) return font;
        var loaded = new FontFile();
        var path = ProjectSettings.GlobalizePath("res://").PathJoin("../game/fonts").PathJoin(file);
        font = loaded.LoadDynamicFont(path) == Error.Ok ? loaded : ThemeDB.FallbackFont;
        Fonts[file] = font;
        return font;
    }

    // A sheet of paper with an ink edge and a hard shadow.
    public static StyleBoxFlat Sheet(Color? fill = null, int shadow = 4)
    {
        var box = new StyleBoxFlat
        {
            BgColor = fill ?? Paper,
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

    public static Label Text(string text, int size = TextSize, bool condensed = false, Color? color = null)
    {
        var label = new Label { Text = text };
        label.AddThemeFontOverride("font", condensed ? Condensed : Body);
        label.AddThemeFontSizeOverride("font_size", size);
        label.AddThemeColorOverride("font_color", color ?? Ink);
        return label;
    }

    public static Button Button(string text, bool primary = false, int size = TitleSize)
    {
        var button = new Button { Text = text, FocusMode = Control.FocusModeEnum.All };
        button.AddThemeFontOverride("font", Condensed);
        button.AddThemeFontSizeOverride("font_size", size);
        foreach (var state in new[] { "font_color", "font_hover_color", "font_focus_color", "font_pressed_color", "font_hover_pressed_color" })
            button.AddThemeColorOverride(state, Ink);
        button.AddThemeStyleboxOverride("normal", Sheet(primary ? Yellow : Paper, 3));
        button.AddThemeStyleboxOverride("hover", Sheet(Yellow, 4));
        button.AddThemeStyleboxOverride("pressed", Sheet(Yellow, 0));
        var focus = Sheet(new Color(0, 0, 0, 0), 0);
        focus.BorderColor = Green;
        focus.SetBorderWidthAll(4);
        button.AddThemeStyleboxOverride("focus", focus);
        return button;
    }

    public static PanelContainer Card(Control child, Color? fill = null)
    {
        var card = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        card.AddThemeStyleboxOverride("panel", Sheet(fill));
        card.AddChild(child);
        return card;
    }
}
