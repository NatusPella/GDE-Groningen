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
    public static bool ExtraShapes { get; set; }
    /// <summary>The setting "Beweging beperken", for whatever moves or flashes in the interface.</summary>
    public static bool ReducedMotion { get; set; }

    /// <summary>The marker roles of the map (a11y.js): yourself, danger and your own goal.</summary>
    public static Color MarkOk { get; private set; } = new("3fc97a");
    public static Color MarkDanger { get; private set; } = new("d93f3f");
    public static Color MarkUser { get; private set; } = new("c068ff");

    public static void UseColors(Gde.Settings.ColorMode mode)
    {
        ExtraShapes = mode != Gde.Settings.ColorMode.Off;
        (MarkOk, MarkDanger, MarkUser) = mode switch
        {
            Gde.Settings.ColorMode.Deuteranopia => (new Color("56b4e9"), new Color("d55e00"), new Color("cc79a7")),
            Gde.Settings.ColorMode.Protanopia => (new Color("56b4e9"), new Color("ff7f0e"), new Color("cc79a7")),
            Gde.Settings.ColorMode.Tritanopia => (new Color("009e73"), new Color("d55e00"), new Color("cc79a7")),
            _ => (new Color("3fc97a"), new Color("d93f3f"), new Color("c068ff")),
        };
        (Good, Alert, Bad) = mode == Gde.Settings.ColorMode.Off ? (Green, Pink, Danger)
            : mode == Gde.Settings.ColorMode.Tritanopia ? (new Color("00775a"), new Color("b34e00"), new Color("b34e00"))
            : (new Color("0072b2"), new Color("b34e00"), new Color("b34e00"));
    }

    public const string KeyGroup = "key_cap";
    public const int HelpSize = 16, TextSize = 20, ButtonSize = 26, NumberSize = 30, HeadingSize = 44;

    /// <summary>The project theme (project.godot), so every control has it without being told.</summary>
    public const string ThemePath = "res://Ui/gde_theme.tres";

    public static Font Condensed => GD.Load<Font>("res://fonts/BarlowCondensed-ExtraBold.ttf");
    public static Font Body => GD.Load<Font>("res://fonts/AtkinsonHyperlegible-Regular.ttf");
    public static Font BodyBold => GD.Load<Font>("res://fonts/AtkinsonHyperlegible-Bold.ttf");

    public static Theme Theme => GD.Load<Theme>(ThemePath);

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
        SetSize(label, size);
        if (color is { } c) label.AddThemeColorOverride("font_color", c);
        return label;
    }

    /// <summary>One yellow (primary) button per screen.</summary>
    public static Button Button(string text, Action pressed, bool primary = false)
    {
        var button = new Button { Text = text, SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin };
        if (primary) button.ThemeTypeVariation = "PrimaryButton";
        button.Pressed += pressed;
        UiMotion.Pressable(button);
        return button;
    }

    /// <summary>A key as a little cap, so a key is never a word in a sentence.</summary>
    public static Control KeyCap(string key)
    {
        var cap = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Ignore, ThemeTypeVariation = "KeyCapPanel" };
        var label = Label(key, HelpSize);
        // a key is no word: the measuring skips it
        label.AddToGroup(KeyGroup);
        label.HorizontalAlignment = HorizontalAlignment.Center;
        label.CustomMinimumSize = new Vector2(24, 0);
        cap.AddChild(label);
        return cap;
    }

    /// <summary>The title of a screen, the same everywhere: a sign and the condensed face. The label is the second child.</summary>
    public static HBoxContainer Title(string icon, string text, Color? color = null)
    {
        var row = Row(12);
        row.AddChild(Icons.Picture(icon, 36, color ?? Ink));
        row.AddChild(Label(text, HeadingSize, true, color ?? Ink));
        return row;
    }

    /// <summary>A button with a sign above its word.</summary>
    public static Button Sign(string icon, string text, Action pressed, bool current = false, int iconSize = 32, int textSize = 22)
    {
        var ink = current ? Paper : Ink;
        var button = new Button
        {
            Text = text,
            Icon = Icons.Get(icon, iconSize, ink),
            IconAlignment = HorizontalAlignment.Center,
            VerticalIconAlignment = VerticalAlignment.Top,
            AutowrapMode = TextServer.AutowrapMode.WordSmart,
            ClipText = false,
        };
        button.AddThemeFontSizeOverride("font_size", textSize);
        if (current)
        {
            button.AddThemeStyleboxOverride("normal", Sheet(Green, 0));
            button.AddThemeStyleboxOverride("hover", Sheet(Green, 0));
            button.AddThemeStyleboxOverride("pressed", Sheet(Green, 0));
            foreach (var state in new[] { "font_color", "font_hover_color", "font_focus_color", "font_pressed_color" })
                button.AddThemeColorOverride(state, Paper);
            // the green focus edge would not show on a green sheet
            var focus = Sheet(Colors.Transparent, 0);
            focus.BorderColor = Yellow;
            focus.SetBorderWidthAll(4);
            button.AddThemeStyleboxOverride("focus", focus);
        }
        button.Pressed += pressed;
        return button;
    }

    /// <summary>A sheet without an edge of its own: a tab in the strip at the top.</summary>
    public static void Flat(Button button)
    {
        var clear = new StyleBoxFlat { BgColor = Colors.Transparent };
        clear.SetContentMarginAll(8);
        button.AddThemeStyleboxOverride("normal", clear);
    }

    /// <summary>A section heading: a sign and a word in board green with a rule after it.</summary>
    public static HBoxContainer Heading(string icon, string text)
    {
        var row = Row(8);
        row.AddChild(Icons.Picture(icon, 22, Green));
        row.AddChild(Label(text, ButtonSize, true, Green));
        var rule = new ColorRect { Color = Ink, CustomMinimumSize = new Vector2(0, 3), MouseFilter = Control.MouseFilterEnum.Ignore };
        rule.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        rule.SizeFlagsVertical = Control.SizeFlags.ShrinkCenter;
        row.AddChild(rule);
        return row;
    }

    // ---- text size and calm print: the theme and the labels that carry their own size

    private const string SizeMeta = "gde_size";
    private static float _textFactor = 1;
    private static bool _calm;
    private static readonly Dictionary<StyleBoxFlat, (int Shadow, int Border)> _plates = [];

    /// <summary>A font size that follows the setting "Tekstgrootte".</summary>
    public static void SetSize(Control control, int size)
    {
        control.SetMeta(SizeMeta, size);
        control.AddThemeFontSizeOverride("font_size", (int)Math.Round(size * _textFactor));
    }

    public static void UseText(Node root, float factor)
    {
        if (Mathf.IsEqualApprox(factor, _textFactor)) return;
        _textFactor = factor;
        if (ThemeDB.GetProjectTheme() is { } theme)
        {
            theme.DefaultFontSize = (int)Math.Round(TextSize * factor);
            foreach (var (type, size) in new[] { ("Button", ButtonSize), ("OptionButton", ButtonSize), ("TabBar", 22), ("TabContainer", 22), ("WorldLabel", 22) })
                theme.SetFontSize("font_size", type, (int)Math.Round(size * factor));
        }
        Resize(root);
        static void Resize(Node node)
        {
            if (node is Control control && control.HasMeta(SizeMeta))
                control.AddThemeFontSizeOverride("font_size", (int)Math.Round(control.GetMeta(SizeMeta).AsInt32() * _textFactor));
            foreach (var child in node.GetChildren()) Resize(child);
        }
    }

    /// <summary>Rustig drukwerk: no offset shadows and heavier borders.</summary>
    public static void UseCalm(bool calm)
    {
        if (calm == _calm || ThemeDB.GetProjectTheme() is not { } theme) return;
        _calm = calm;
        foreach (var type in theme.GetStyleboxTypeList())
        foreach (var name in theme.GetStyleboxList(type))
        {
            if (theme.GetStylebox(name, type) is not StyleBoxFlat box) continue;
            if (!_plates.TryGetValue(box, out var was)) _plates[box] = was = (box.ShadowSize, box.BorderWidthLeft);
            box.ShadowSize = calm ? 0 : was.Shadow;
            if (was.Border > 0) box.SetBorderWidthAll(calm ? was.Border + 1 : was.Border);
        }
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
