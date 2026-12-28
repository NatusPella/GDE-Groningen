using Godot;

namespace Gde.Game.Ui
{
    /// <summary>The paths come from Gde.Game (Icons.Data.cs); this draws them in one ink.</summary>
    public static partial class Icons
    {
        public static Texture2D? Get(string name, int size, Color ink)
        {
            if (!Paths.TryGetValue(name, out var path)) return null;
            var image = new Image();
            var svg = $"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"256\" height=\"256\" fill=\"#{ink.ToHtml(false)}\">{path}</svg>";
            return image.LoadSvgFromString(svg, size / 256f) == Error.Ok ? ImageTexture.CreateFromImage(image) : null;
        }
    }
}

namespace Gde.LauncherApp
{
    using Gde.Game.Ui;

    /// <summary>The screen print of the game (ADR 0040): paper, ink, hard shadow, one yellow button.</summary>
    internal static class Look
    {
        public static readonly Color Paper = new("f3ead3"), Paper2 = new("ebe2cb"), Ink = new("1d1b17"), SoftInk = new("4d483c"),
            Green = new("0e6b3c"), Yellow = new("f9c80e"), YellowHover = new("fbd54a"), Pink = new("e8505b"), Red = new("8c1d18");

        private static readonly Dictionary<string, Font?> Fonts = [];

        private static Font? Load(string name)
        {
            if (!Fonts.TryGetValue(name, out var font))
                Fonts[name] = font = ResourceLoader.Exists($"res://fonts/{name}.ttf") ? GD.Load<Font>($"res://fonts/{name}.ttf") : null;
            return font;
        }

        public static Font? Heading => Load("BarlowCondensed-ExtraBold");

        public static StyleBoxFlat Box(Color fill, int shadow = 4, int border = 2, int margin = 10)
        {
            var box = new StyleBoxFlat
            {
                BgColor = fill,
                BorderColor = Ink,
                ShadowColor = Ink,
                ShadowSize = shadow > 0 ? 1 : 0,
                ShadowOffset = new Vector2(shadow, shadow),
            };
            box.SetBorderWidthAll(border);
            box.SetCornerRadiusAll(10);
            box.SetContentMarginAll(margin);
            box.ContentMarginLeft = box.ContentMarginRight = margin + 6;
            return box;
        }

        private static StyleBoxFlat Ring(Color color)
        {
            var ring = new StyleBoxFlat { DrawCenter = false, BorderColor = color };
            ring.SetBorderWidthAll(3);
            ring.SetCornerRadiusAll(12);
            ring.SetExpandMarginAll(4);
            return ring;
        }

        public static Theme Theme()
        {
            var theme = new Theme { DefaultFontSize = 18 };
            if (Load("AtkinsonHyperlegible-Regular") is { } body) theme.DefaultFont = body;
            foreach (var type in new[] { "Label", "Button", "OptionButton", "CheckBox", "PopupMenu" })
                foreach (var name in new[] { "font_color", "font_hover_color", "font_pressed_color", "font_focus_color", "font_hover_pressed_color" })
                    theme.SetColor(name, type, Ink);
            foreach (var type in new[] { "Button", "OptionButton" })
            {
                theme.SetColor("font_disabled_color", type, SoftInk);
                theme.SetStylebox("normal", type, Box(Paper));
                theme.SetStylebox("hover", type, Box(Paper2));
                theme.SetStylebox("pressed", type, Box(Paper2, 1));
                theme.SetStylebox("disabled", type, Box(Paper2, 0));
                theme.SetStylebox("focus", type, Ring(Green));
                if (Heading is { } heading) theme.SetFont("font", type, heading);
                theme.SetFontSize("font_size", type, 22);
            }
            theme.SetConstant("modulate_arrow", "OptionButton", 1);
            theme.SetConstant("h_separation", "Button", 8);
            theme.SetStylebox("panel", "PopupMenu", Box(Paper));
            theme.SetStylebox("hover", "PopupMenu", new StyleBoxFlat { BgColor = Paper2 });
            // a checkbox is a line of text with the box of the game, never a button
            foreach (var name in new[] { "normal", "hover", "pressed", "hover_pressed", "disabled" })
                theme.SetStylebox(name, "CheckBox", new StyleBoxEmpty());
            theme.SetStylebox("focus", "CheckBox", Ring(Green));
            theme.SetConstant("h_separation", "CheckBox", 10);
            if (ResourceLoader.Exists("res://branding/check_on.svg"))
            {
                theme.SetIcon("checked", "CheckBox", GD.Load<Texture2D>("res://branding/check_on.svg"));
                theme.SetIcon("unchecked", "CheckBox", GD.Load<Texture2D>("res://branding/check_off.svg"));
            }
            theme.SetStylebox("background", "ProgressBar", Box(Paper2, 0, 2, 0));
            var fill = Box(Green, 0, 2, 0);
            theme.SetStylebox("fill", "ProgressBar", fill);
            return theme;
        }

        public static Label Title(string text, int size, Color? color = null)
        {
            var label = new Label { Text = text };
            if (Heading is { } font) label.AddThemeFontOverride("font", font);
            label.AddThemeFontSizeOverride("font_size", size);
            label.AddThemeColorOverride("font_color", color ?? Ink);
            return label;
        }

        public static Label Text(Container into, string text = "", Color? color = null)
        {
            var label = new Label { Text = text, AutowrapMode = TextServer.AutowrapMode.WordSmart };
            if (color is { } c) label.AddThemeColorOverride("font_color", c);
            into.AddChild(label);
            return label;
        }

        public static void Icon(Button button, string name, int size = 22, Color? ink = null)
        {
            var color = ink ?? Ink;
            button.Icon = Icons.Get(name, size, color);
            foreach (var state in new[] { "normal", "hover", "pressed", "focus", "hover_pressed" })
                button.AddThemeColorOverride($"icon_{state}_color", Colors.White);
        }

        public static TextureRect Picture(string name, int size, Color? ink = null) => new()
        {
            Texture = Icons.Get(name, size, ink ?? Ink),
            StretchMode = TextureRect.StretchModeEnum.KeepCentered,
            CustomMinimumSize = new Vector2(size, size),
            SizeFlagsVertical = Control.SizeFlags.ShrinkCenter,
        };

        public static Button Button(Container into, string text, Action pressed, string? icon = null, int height = 44)
        {
            var button = new Button { Text = text, CustomMinimumSize = new Vector2(0, height) };
            if (icon is not null) Icon(button, icon);
            button.Pressed += pressed;
            into.AddChild(button);
            return button;
        }

        /// <summary>The one thing you can do now.</summary>
        public static void Primary(Button button)
        {
            button.AddThemeStyleboxOverride("normal", Box(Yellow, 5));
            button.AddThemeStyleboxOverride("hover", Box(YellowHover, 5));
            button.AddThemeStyleboxOverride("pressed", Box(Yellow, 1));
        }

        /// <summary>What cannot be undone.</summary>
        public static void Danger(Button button)
        {
            foreach (var state in new[] { "normal", "hover", "pressed" })
            {
                var box = Box(Paper, state == "pressed" ? 1 : 4);
                box.BorderColor = Red;
                button.AddThemeStyleboxOverride(state, box);
            }
            foreach (var name in new[] { "font_color", "font_hover_color", "font_pressed_color", "font_focus_color" })
                button.AddThemeColorOverride(name, Red);
        }

        public static VBoxContainer Column(Container into, int gap = 12)
        {
            var column = new VBoxContainer();
            column.AddThemeConstantOverride("separation", gap);
            into.AddChild(column);
            return column;
        }

        public static HBoxContainer Row(Container into, int gap = 12)
        {
            var row = new HBoxContainer();
            row.AddThemeConstantOverride("separation", gap);
            into.AddChild(row);
            return row;
        }
    }
}
