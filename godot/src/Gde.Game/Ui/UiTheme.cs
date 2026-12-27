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

    public const int HelpSize = 16, TextSize = 20, ButtonSize = 26, NumberSize = 30, HeadingSize = 44;

    /// <summary>The project theme (project.godot), so every control has it without being told.</summary>
    public const string ThemePath = "res://Ui/gde_theme.tres";

    public static Font Condensed => GD.Load<Font>("res://fonts/BarlowCondensed-ExtraBold.ttf");
    public static Font Body => GD.Load<Font>("res://fonts/AtkinsonHyperlegible-Regular.ttf");
    public static Font BodyBold => GD.Load<Font>("res://fonts/AtkinsonHyperlegible-Bold.ttf");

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
        if (primary) button.ThemeTypeVariation = "PrimaryButton";
        button.Pressed += pressed;
        return button;
    }

    /// <summary>A key as a little cap, so a key is never a word in a sentence.</summary>
    public static Control KeyCap(string key)
    {
        var cap = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Ignore, ThemeTypeVariation = "KeyCapPanel" };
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
