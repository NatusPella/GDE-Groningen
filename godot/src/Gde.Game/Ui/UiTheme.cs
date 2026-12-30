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
    public static readonly Color Danger = new("b3261e");
    public static readonly Color Paper2 = new("e6dabd");
    public static readonly Color SoftInk = new("4d483c");
    /// <summary>The fill of a chosen tile, row or part; the edge is <see cref="Green"/>.</summary>
    public static readonly Color Selected = new("dcebdd");
    /// <summary>The words on a red button.</summary>
    public static readonly Color DangerInk = new("8c1d18");
    /// <summary>A key cap and the shade along its bottom.</summary>
    public static readonly Color CapFill = new("fbfaf5"), CapShade = new("cfcbbd");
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
    // the design is drawn on 1280 by 720, the project on 1920 by 1080: every size is one and a half times the drawing
    public const int HelpSize = 21, TextSize = 24, CapSize = 24, LabelSize = 25, TileSize = 27, ButtonSize = 33, NumberSize = 33, HeadingSize = 60;
    /// <summary>The ink edge and the round corner of a sheet, tile or button.</summary>
    public const int Edge = 4, Corner = 15;
    /// <summary>The theme type of a label with the pink misprint (headings and photo headings).</summary>
    public const string Misprint = "Misprint";

    /// <summary>The project theme (project.godot), so every control has it without being told.</summary>
    public const string ThemePath = "res://Ui/gde_theme.tres";

    public static Font Condensed => GD.Load<Font>("res://fonts/BarlowCondensed-ExtraBold.ttf");
    public static Font Body => GD.Load<Font>("res://fonts/AtkinsonHyperlegible-Regular.ttf");
    public static Font BodyBold => GD.Load<Font>("res://fonts/AtkinsonHyperlegible-Bold.ttf");

    private static Font? _roadSign, _roadFigures;

    /// <summary>
    /// Lettering on everything that stands along a road or a track: Overpass, the free face closest to that of Dutch
    /// signs. Not the body font: its zero has a slash. The baker sizes its boards to this face (SignBoards.cs).
    /// </summary>
    public static Font RoadSign => _roadSign ??= GD.Load<Font>("res://fonts/Overpass-SemiBold.ttf");

    /// <summary>The heavier figures of speed and distance signs.</summary>
    public static Font RoadFigures => _roadFigures ??= GD.Load<Font>("res://fonts/Overpass-Bold.ttf");

    public static Theme Theme => GD.Load<Theme>(ThemePath);

    /// <summary>A sheet of paper with an ink edge and a hard shadow.</summary>
    public static StyleBoxFlat Sheet(Color fill, int shadow)
    {
        var box = new StyleBoxFlat
        {
            BgColor = fill,
            BorderColor = Ink,
            ShadowColor = Ink,
            ShadowSize = shadow > 0 && !Calm ? 1 : 0,
            ShadowOffset = new Vector2(shadow, shadow),
        };
        box.SetBorderWidthAll(Edge);
        box.SetCornerRadiusAll(Corner);
        box.SetContentMarginAll(Corner);
        return box;
    }

    /// <summary>A line straight over the world, white with a black edge: read over any ground, also when tinted.</summary>
    public static void OverGround(Label label, int size)
    {
        label.AddThemeColorOverride("font_color", Colors.White);
        label.AddThemeColorOverride("font_outline_color", Colors.Black);
        label.AddThemeConstantOverride("outline_size", 8);
        label.AddThemeFontSizeOverride("font_size", size);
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
        var cap = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Ignore, ThemeTypeVariation = "KeyCapPanel", CustomMinimumSize = new Vector2(42, 42),
            SizeFlagsVertical = Control.SizeFlags.ShrinkCenter, SizeFlagsHorizontal = Control.SizeFlags.ShrinkCenter };
        var label = KeyText.Legend(key);
        // a key is no word: the measuring skips it
        label.AddToGroup(KeyGroup);
        label.HorizontalAlignment = HorizontalAlignment.Center;
        label.VerticalAlignment = VerticalAlignment.Center;
        cap.AddChild(label);
        return cap;
    }

    /// <summary>The title of a screen, the same everywhere: a sign and the condensed face. The label is the second child.</summary>
    public static HBoxContainer Title(string icon, string text, Color? color = null)
    {
        var row = Row(18);
        row.AddChild(Icons.Picture(icon, 48, color ?? Ink));
        var label = Label(text, HeadingSize, true, color ?? Ink);
        label.ThemeTypeVariation = Misprint;
        row.AddChild(label);
        return row;
    }

    /// <summary>A button with a sign above its word; <paramref name="current"/> marks the chosen one (light green, green edge).</summary>
    public static Button Sign(string icon, string text, Action pressed, bool current = false, int iconSize = 48, int textSize = TileSize)
    {
        var button = new Button
        {
            // narrow side margins: a word on a tile is not broken in two
            ThemeTypeVariation = "Sign",
            Text = text,
            Icon = Icons.Get(icon, iconSize),
            IconAlignment = HorizontalAlignment.Center,
            VerticalIconAlignment = VerticalAlignment.Top,
            AutowrapMode = TextServer.AutowrapMode.WordSmart,
            ClipText = false,
        };
        SetSize(button, textSize);
        if (current)
            foreach (var state in new[] { "normal", "hover", "pressed" })
                button.AddThemeStyleboxOverride(state, Chosen(6));
        button.Pressed += pressed;
        return button;
    }

    /// <summary>The sheet of what is chosen (.op): light green with a green edge and a green shadow.</summary>
    public static StyleBoxFlat Chosen(int shadow)
    {
        var box = Sheet(Selected, shadow);
        box.BorderColor = box.ShadowColor = Green;
        return box;
    }

    /// <summary>A sheet without an edge of its own: a tab in the strip at the top.</summary>
    public static void Flat(Button button)
    {
        var clear = new StyleBoxFlat { BgColor = Colors.Transparent };
        clear.SetContentMarginAll(8);
        button.AddThemeStyleboxOverride("normal", clear);
    }

    /// <summary>A section heading: a sign and a word in board green (.kopje), without a rule.</summary>
    public static HBoxContainer Heading(string icon, string text) => UiKit.Caption(icon, text);

    // ---- text size and calm print: the theme and the labels that carry their own size

    private const string SizeMeta = "gde_size_";
    private static float _textFactor = 1;
    /// <summary>1 with normal text, more with a larger "Tekstgrootte".</summary>
    public static float TextFactor => _textFactor;
    /// <summary>The setting "Rustig drukwerk": no raster, no misprint, no shadows.</summary>
    public static bool Calm { get; private set; }
    private static readonly Dictionary<StyleBoxFlat, (int Shadow, int Border)> _plates = [];

    /// <summary>A font size that follows the setting "Tekstgrootte".</summary>
    public static void SetSize(Control control, int size, string name = "font_size")
    {
        control.SetMeta(SizeMeta + name, size);
        control.AddThemeFontSizeOverride(name, (int)Math.Round(size * _textFactor));
    }

    public static void UseText(Node root, float factor)
    {
        if (Mathf.IsEqualApprox(factor, _textFactor)) return;
        _textFactor = factor;
        if (ThemeDB.GetProjectTheme() is { } theme)
        {
            theme.DefaultFontSize = (int)Math.Round(TextSize * factor);
            foreach (var (type, size) in new[] { ("Button", ButtonSize), ("OptionButton", ButtonSize), ("TabBar", TileSize), ("TabContainer", TileSize), ("WorldLabel", 22) })
                theme.SetFontSize("font_size", type, (int)Math.Round(size * factor));
        }
        Resize(root);
        static void Resize(Node node)
        {
            if (node is Control control)
                foreach (var meta in control.GetMetaList())
                    if (meta.ToString() is var key && key.StartsWith(SizeMeta, StringComparison.Ordinal))
                        control.AddThemeFontSizeOverride(key[SizeMeta.Length..], (int)Math.Round(control.GetMeta(meta).AsInt32() * _textFactor));
            foreach (var child in node.GetChildren()) Resize(child);
        }
    }

    /// <summary>Rustig drukwerk: no offset shadows and heavier borders.</summary>
    public static void UseCalm(bool calm)
    {
        if (calm == Calm || ThemeDB.GetProjectTheme() is not { } theme) return;
        Calm = calm;
        theme.SetColor("font_shadow_color", Misprint, calm ? Colors.Transparent : Pink);
        // what is drawn by hand (the raster) draws again
        if (Engine.GetMainLoop() is SceneTree tree) tree.CallGroup(UiKit.PrintGroup, CanvasItem.MethodName.QueueRedraw);
        foreach (var type in theme.GetStyleboxTypeList())
        foreach (var name in theme.GetStyleboxList(type))
        {
            if (theme.GetStylebox(name, type) is not StyleBoxFlat box) continue;
            if (!_plates.TryGetValue(box, out var was)) _plates[box] = was = (box.ShadowSize, box.BorderWidthLeft);
            box.ShadowSize = calm ? 0 : was.Shadow;
            if (was.Border > 0) box.SetBorderWidthAll(calm ? was.Border + 1 : was.Border);
        }
    }

    // ---- the one way a view dresses a control: what it gives is brought to the design here

    /// <summary>Nothing drawn: a control that takes its look from what lies under it.</summary>
    public static StyleBoxEmpty Nothing => new();

    /// <summary>The sheet of a panel, with the ink edge and round corner of the design.</summary>
    public static void Panel(Control control, StyleBox box) => State(control, "panel", box);

    /// <summary>The sheet of one state of a control ("normal", "hover", ...), brought to the design as well.</summary>
    public static void State(Control control, string state, StyleBox box)
    {
        if (box is StyleBoxFlat flat) Square(flat);
        control.AddThemeStyleboxOverride(state, box);
    }

    // one edge width and one corner: a thin or a heavy edge and a corner of nearly 15 are the same design; bars, dots
    // and one-sided rules keep their own shape
    private static void Square(StyleBoxFlat box)
    {
        var edge = box.BorderWidthLeft;
        if (edge is 2 or 3 or 5 && box.BorderWidthTop == edge && box.BorderWidthRight == edge && box.BorderWidthBottom == edge && box.CornerRadiusTopLeft >= 8)
            box.SetBorderWidthAll(Edge);
        if (box.CornerRadiusTopLeft is > 8 and < 22 && box.CornerRadiusBottomRight == box.CornerRadiusTopLeft) box.SetCornerRadiusAll(Corner);
    }

    /// <summary>A colour of the design on a control.</summary>
    public static void Tint(Control control, string name, Color color) => control.AddThemeColorOverride(name, color);

    /// <summary>One of the three faces on a control.</summary>
    public static void Face(Control control, string name, Font font) => control.AddThemeFontOverride(name, font);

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

/// <summary>A box a view draws with its own fill: ink edges, no grey default.</summary>
public partial class PrintBox : StyleBoxFlat
{
    public PrintBox() => BorderColor = UiTheme.Ink;
}
