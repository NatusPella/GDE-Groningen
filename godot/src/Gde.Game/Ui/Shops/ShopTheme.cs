using Godot;

namespace Gde.Game.Ui.Shops;

/// <summary>
/// The summer screen print look (ui-taal.md) for these screens only: paper, ink, board green, summer yellow.
/// Meant to give way to the shared UI theme when the integrator wires one.
/// </summary>
internal static class ShopTheme
{
    public static readonly Color Paper = new("f3ead3"), Ink = new("1d1b17"), Green = new("0e6b3c"),
        Yellow = new("f9c80e"), Pink = new("e8505b");

    public const int Text = 20, Small = 17, Title = 26, Head = 46;

    private static Font? _condensed, _body;

    // the condensed face is shared with the JavaScript game, so there is one copy in the repository
    public static Font Condensed => _condensed ??= Load("res://../../../game/fonts/BarlowCondensed-ExtraBold.ttf");
    public static Font Body => _body ??= Load("res://../../../game/fonts/AtkinsonHyperlegible-Regular.ttf");

    private static Font Load(string path)
    {
        var font = new FontFile();
        return font.LoadDynamicFont(ProjectSettings.GlobalizePath(path)) == Error.Ok ? font : ThemeDB.FallbackFont;
    }

    public static StyleBoxFlat Sheet(Color fill, int shadow = 4, Color? edge = null)
    {
        var box = new StyleBoxFlat
        {
            BgColor = fill,
            BorderColor = edge ?? Ink,
            ShadowColor = Ink,
            ShadowSize = shadow > 0 ? 1 : 0,
            ShadowOffset = new Vector2(shadow, shadow),
        };
        box.SetBorderWidthAll(2);
        box.SetCornerRadiusAll(6);
        box.SetContentMarginAll(10);
        return box;
    }

    public static Label Label(string text, int size = Text, bool condensed = false, Color? color = null, bool wrap = false)
    {
        var label = new Label { Text = text };
        if (wrap)
        {
            label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            label.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        }
        label.AddThemeFontOverride("font", condensed ? Condensed : Body);
        label.AddThemeFontSizeOverride("font_size", size);
        label.AddThemeColorOverride("font_color", color ?? Ink);
        return label;
    }

    public static Button Button(string text, Color fill, Color? ink = null, int size = Title)
    {
        var button = new Button { Text = text, FocusMode = Control.FocusModeEnum.All };
        button.AddThemeFontOverride("font", Condensed);
        button.AddThemeFontSizeOverride("font_size", size);
        foreach (var state in new[] { "font_color", "font_focus_color" })
            button.AddThemeColorOverride(state, ink ?? Ink);
        foreach (var state in new[] { "font_hover_color", "font_pressed_color", "font_hover_pressed_color" })
            button.AddThemeColorOverride(state, Ink);
        button.AddThemeStyleboxOverride("normal", Sheet(fill, 3));
        button.AddThemeStyleboxOverride("hover", Sheet(Yellow, 4));
        button.AddThemeStyleboxOverride("pressed", Sheet(Yellow, 0));
        var focus = Sheet(Colors.Transparent, 0, Green);
        focus.SetBorderWidthAll(4);
        button.AddThemeStyleboxOverride("focus", focus);
        return button;
    }

    /// <summary>A bar; the part an upgrade adds is pink behind the green.</summary>
    public static Control Bar(double now, double? after)
    {
        var bar = new Control { CustomMinimumSize = new Vector2(160, 14), SizeFlagsVertical = Control.SizeFlags.ShrinkCenter, MouseFilter = Control.MouseFilterEnum.Ignore };
        bar.Draw += () =>
        {
            var size = bar.Size;
            bar.DrawRect(new Rect2(Vector2.Zero, size), Paper);
            if (after is { } a) bar.DrawRect(new Rect2(Vector2.Zero, new Vector2(size.X * (float)Math.Max(a, now), size.Y)), Pink);
            bar.DrawRect(new Rect2(Vector2.Zero, new Vector2(size.X * (float)(after is { } b ? Math.Min(b, now) : now), size.Y)), Green);
            bar.DrawRect(new Rect2(Vector2.Zero, size), Ink, false, 2);
        };
        return bar;
    }
}
