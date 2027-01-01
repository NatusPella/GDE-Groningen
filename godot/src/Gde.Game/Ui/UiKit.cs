using Godot;

namespace Gde.Game.Ui;

/// <summary>How a tile or row stands: open, chosen, still locked or not found yet.</summary>
public enum TileState { Normal, Current, Locked, Unknown }

/// <summary>
/// The building blocks of the design (the design prototype of 21-12, at one and a half times its 1280 by 720) that all
/// screens share: tiles, rows, the photo card, chips, captions, dots and the three print effects. Sizes and
/// colours come from <see cref="UiTheme"/>.
/// </summary>
public static class UiKit
{
    /// <summary>What is drawn by hand and follows "Rustig drukwerk".</summary>
    public const string PrintGroup = "calm_redraw";

    public const int ColumnGap = 33, TileHeight = 114, RowHeight = 102, ChipHeight = 69;

    /// <summary>A square tile: a sign with at most two words under it.</summary>
    public static Button Tile(string icon, string name, Action chosen, TileState state = TileState.Normal, string small = "", bool dot = false,
        int iconSize = 66, int textSize = UiTheme.TileSize, Control? picture = null)
    {
        var ink = state == TileState.Unknown ? UiTheme.SoftInk : UiTheme.Ink;
        var column = UiTheme.Column(12);
        column.Alignment = BoxContainer.AlignmentMode.Center;
        var sign = picture ?? Picture(state == TileState.Locked ? "lock-simple" : icon, iconSize, ink);
        if (state is TileState.Locked or TileState.Unknown) sign.Modulate = new Color(sign.Modulate, 0.55f);
        sign.SizeFlagsHorizontal = Control.SizeFlags.ShrinkCenter;
        column.AddChild(sign);
        var label = Words(name, textSize, true, ink, HorizontalAlignment.Center);
        // one word is never broken in two: the tile gets as wide as the word
        if (!name.Contains(' ')) label.AutowrapMode = TextServer.AutowrapMode.Off;
        column.AddChild(state == TileState.Locked ? Patch(label) : label);
        if (small.Length > 0) column.AddChild(Words(small, UiTheme.HelpSize, false, UiTheme.SoftInk, HorizontalAlignment.Center));
        var button = Card(column, chosen, state, new Vector2(0, TileHeight), 6, 9);
        if (dot) Pin(button, Dot(), 36);
        Said(button, state, dot);
        return button;
    }

    /// <summary>A full-width row: sign, name with a small line, and an arrow (.brij).</summary>
    public static Button RowButton(string icon, string name, string small, Action chosen, TileState state = TileState.Normal)
    {
        var ink = state == TileState.Unknown ? UiTheme.SoftInk : UiTheme.Ink;
        var row = UiTheme.Row(21);
        var sign = Picture(state == TileState.Locked ? "lock-simple" : icon, 57, ink);
        if (state is TileState.Locked or TileState.Unknown) sign.Modulate = new Color(sign.Modulate, 0.55f);
        row.AddChild(sign);
        var text = UiTheme.Column(0);
        text.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        text.SizeFlagsVertical = Control.SizeFlags.ShrinkCenter;
        text.AddChild(Line(name, 31, true, ink));
        if (small.Length > 0) text.AddChild(Line(small, UiTheme.HelpSize, false, UiTheme.SoftInk));
        row.AddChild(state is TileState.Locked or TileState.Unknown ? Patch(text) : text);
        row.AddChild(Picture("caret-right", 36, ink));
        var button = Card(row, chosen, state, new Vector2(0, RowHeight), 21, 6);
        button.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        Said(button, state, false);
        return button;
    }

    /// <summary>A choice in a row of choices (.kies).</summary>
    public static Button Chip(string icon, string text, bool chosen, Action pressed)
    {
        var row = UiTheme.Row(12);
        row.Alignment = BoxContainer.AlignmentMode.Center;
        if (icon.Length > 0) row.AddChild(Picture(icon, 39, UiTheme.Ink));
        if (text.Length > 0) row.AddChild(Line(text, UiTheme.TileSize, true, UiTheme.Ink));
        var button = Card(row, pressed, chosen ? TileState.Current : TileState.Normal, new Vector2(ChipHeight, ChipHeight), 15, 6, 0);
        button.SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
        if (chosen) button.AccessibilityDescription = Word("ui.a11y.chosen");
        return button;
    }

    // what the colour, the lock and the dot say, in words
    private static void Said(Button button, TileState state, bool dot) => button.AccessibilityDescription = string.Join(", ", new[]
    {
        state switch { TileState.Current => "ui.a11y.chosen", TileState.Locked => "ui.a11y.locked", TileState.Unknown => "ui.a11y.unknown", _ => "" },
        dot ? "ui.a11y.news" : "",
    }.Where(key => key.Length > 0).Select(Word));

    private static Texts? _said;

    private static string Word(string key) => (_said ??= Texts.Load())[new(key)];

    public static HBoxContainer Chips(params Button[] chips)
    {
        var row = UiTheme.Row(12);
        foreach (var chip in chips) row.AddChild(chip);
        return row;
    }

    /// <summary>A heading inside a page (.kopje): green, no rule.</summary>
    public static HBoxContainer Caption(string icon, string text)
    {
        var row = UiTheme.Row(12);
        row.AddChild(Picture(icon, 33, UiTheme.Green));
        row.AddChild(Line(text, UiTheme.LabelSize, true, UiTheme.Green));
        return row;
    }

    /// <summary>A button of the design (.knop, 78 high) with its sign and, if given, the key that does the same.</summary>
    public static Button Knob(string icon, string text, Action pressed, bool primary = false, string? key = null)
    {
        var row = UiTheme.Row(15);
        row.Alignment = BoxContainer.AlignmentMode.Center;
        row.AddChild(Picture(icon, 39, UiTheme.Ink));
        row.AddChild(Line(text, UiTheme.ButtonSize, true, UiTheme.Ink));
        if (key is not null) row.AddChild(UiTheme.KeyCap(key));
        var button = new Button { SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin, SizeFlagsVertical = Control.SizeFlags.ShrinkCenter };
        if (primary) button.ThemeTypeVariation = "PrimaryButton";
        button.Pressed += pressed;
        UiMotion.Pressable(button);
        Fill(button, row, new Vector2(0, 78), 27, 6);
        return button;
    }

    /// <summary>A photo with a heading, a line and buttons along its bottom (.foto.bheld); without a photo, the raster with a sign.</summary>
    public static Control PhotoCard(Texture2D? photo, string icon, string heading, string line, Control? chip, params Button[] buttons)
    {
        var frame = new PanelContainer { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill, SizeFlagsVertical = Control.SizeFlags.ExpandFill };
        var back = UiTheme.Sheet(photo is null ? UiTheme.Paper2 : UiTheme.Ink, 0);
        back.SetCornerRadiusAll(12);
        back.SetContentMarginAll(UiTheme.Edge);
        frame.AddThemeStyleboxOverride("panel", back);
        var view = new Control { ClipContents = true };
        frame.AddChild(view);

        void Lay(Control child)
        {
            child.MouseFilter = Control.MouseFilterEnum.Ignore;
            view.AddChild(child);
            child.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        }
        if (photo is not null)
            Lay(new TextureRect { Texture = photo, ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, StretchMode = TextureRect.StretchModeEnum.KeepAspectCovered });
        else
        {
            var blank = new CenterContainer();
            Lay(blank);
            Raster(view, 0);
            blank.AddChild(Picture(icon, 135, UiTheme.SoftInk));
        }
        var shade = new Gradient { Offsets = [0.34f, 1], Colors = [new Color(UiTheme.Ink, 0), new Color(UiTheme.Ink, 0.92f)] };
        Lay(new TextureRect
        {
            Texture = new GradientTexture2D { Gradient = shade, FillFrom = Vector2.Zero, FillTo = new Vector2(0, 1), Width = 8, Height = 256 },
            ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize,
        });

        var margin = new MarginContainer();
        foreach (var side in new[] { "margin_left", "margin_right", "margin_top", "margin_bottom" }) margin.AddThemeConstantOverride(side, 30);
        view.AddChild(margin);
        margin.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        var column = UiTheme.Column(18);
        column.MouseFilter = Control.MouseFilterEnum.Ignore;
        margin.AddChild(column);
        // with large text the card grows with what stands on it, so the buttons are never cut off
        margin.MinimumSizeChanged += () => view.CustomMinimumSize = new Vector2(0, margin.GetCombinedMinimumSize().Y);
        if (chip is not null)
        {
            chip.SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
            column.AddChild(chip);
        }
        column.AddChild(new Control { SizeFlagsVertical = Control.SizeFlags.ExpandFill, MouseFilter = Control.MouseFilterEnum.Ignore });

        var title = Words(heading, 75, true, UiTheme.Paper, HorizontalAlignment.Left);
        title.ThemeTypeVariation = UiTheme.Misprint;
        column.AddChild(title);
        if (line.Length > 0)
        {
            var label = Words(line, 28, false, UiTheme.Paper, HorizontalAlignment.Left);
            label.MaxLinesVisible = 3;
            label.TextOverrunBehavior = TextServer.OverrunBehavior.TrimWordEllipsis;
            column.AddChild(label);
        }
        if (buttons.Length > 0)
        {
            var actions = new HFlowContainer();
            actions.AddThemeConstantOverride("h_separation", 21);
            actions.AddThemeConstantOverride("v_separation", 15);
            foreach (var button in buttons) actions.AddChild(button);
            column.AddChild(actions);
        }
        return frame;
    }

    /// <summary>The pink dot of something new, 36 wide (21 on a tab or the rail).</summary>
    public static Control Dot(int size = 36)
    {
        var dot = new Control { CustomMinimumSize = new Vector2(size, size), Size = new Vector2(size, size), MouseFilter = Control.MouseFilterEnum.Ignore };
        dot.Draw += () =>
        {
            dot.DrawCircle(dot.Size / 2, size / 2f, UiTheme.Ink, true, -1, true);
            dot.DrawCircle(dot.Size / 2, size / 2f - (size < 30 ? 3 : 4), UiTheme.Alert, true, -1, true);
        };
        return dot;
    }

    /// <summary>Hangs a dot over the top right corner of a control.</summary>
    public static void Pin(Control on, Control dot, int size, int inset = -10)
    {
        on.AddChild(dot);
        dot.AnchorLeft = dot.AnchorRight = 1;
        dot.OffsetLeft = -size - inset;
        dot.OffsetRight = -inset;
        dot.OffsetTop = inset;
        dot.OffsetBottom = inset + size;
    }

    /// <summary>A level as dots: done green, the current one yellow (<paramref name="now"/>, from 0), the rest paper.</summary>
    public static Control Pips(int done, int of, int now = -1)
    {
        var pips = new Control { CustomMinimumSize = new Vector2(of * 26 - 6, 20), MouseFilter = Control.MouseFilterEnum.Ignore, SizeFlagsVertical = Control.SizeFlags.ShrinkCenter };
        pips.Draw += () =>
        {
            for (var i = 0; i < of; i++)
            {
                var centre = new Vector2(10 + i * 26, pips.Size.Y / 2);
                pips.DrawCircle(centre, 10, UiTheme.Ink, true, -1, true);
                pips.DrawCircle(centre, 7, i == now ? UiTheme.Yellow : i < done ? UiTheme.Good : UiTheme.Paper, true, -1, true);
            }
        };
        return pips;
    }

    /// <summary>Two columns side by side; with a width the right one is fixed.</summary>
    public static HBoxContainer Columns(Control left, Control right, int rightWidth = 0)
    {
        var row = UiTheme.Row(ColumnGap);
        left.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        if (rightWidth > 0) right.CustomMinimumSize = new Vector2(rightWidth, 0);
        else right.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        row.AddChild(left);
        row.AddChild(right);
        return row;
    }

    // ---- print effects

    private static Texture2D? _raster;

    // dots of radius 1.65 in a fixed grid of 9 by 9, over what lies there
    private static Texture2D RasterTexture
    {
        get
        {
            if (_raster is not null) return _raster;
            var image = Image.CreateEmpty(9, 9, false, Image.Format.Rgba8);
            for (var x = 0; x < 9; x++)
            for (var y = 0; y < 9; y++)
            {
                var far = new Vector2(x + 0.5f - 4.5f, y + 0.5f - 4.5f).Length();
                image.SetPixel(x, y, new Color(UiTheme.Ink, 0.55f * Math.Clamp((2.1f - far) / 0.45f, 0, 1)));
            }
            return _raster = ImageTexture.CreateFromImage(image);
        }
    }

    /// <summary>The printed raster over a control's own sheet, inside its edge; gone with calm print.</summary>
    public static void Raster(Control control, int inset = UiTheme.Edge)
    {
        control.TextureRepeat = CanvasItem.TextureRepeatEnum.Enabled;
        control.AddToGroup(PrintGroup);
        control.Draw += () =>
        {
            if (!UiTheme.Calm) control.DrawTextureRect(RasterTexture, new Rect2(Vector2.Zero, control.Size).Grow(-inset), true);
        };
    }

    /// <summary>A dashed ink edge (.bvaag), for what is not found yet.</summary>
    public static void Dashed(Control control)
    {
        control.Draw += () =>
        {
            const float dash = 12, gap = 9, half = UiTheme.Edge / 2f, r = UiTheme.Corner - half;
            var size = control.Size;
            void Side(Vector2 from, Vector2 to)
            {
                var length = from.DistanceTo(to);
                var step = from.DirectionTo(to);
                for (var at = 0f; at < length; at += dash + gap)
                    control.DrawLine(from + step * at, from + step * Math.Min(length, at + dash), UiTheme.Ink, UiTheme.Edge);
            }
            Side(new(half + r, half), new(size.X - half - r, half));
            Side(new(size.X - half, half + r), new(size.X - half, size.Y - half - r));
            Side(new(size.X - half - r, size.Y - half), new(half + r, size.Y - half));
            Side(new(half, size.Y - half - r), new(half, half + r));
            void Turn(float x, float y, float from) => control.DrawArc(new(x, y), r, from, from + MathF.PI / 2, 10, UiTheme.Ink, UiTheme.Edge, true);
            Turn(half + r, half + r, MathF.PI);
            Turn(size.X - half - r, half + r, -MathF.PI / 2);
            Turn(size.X - half - r, size.Y - half - r, 0);
            Turn(half + r, size.Y - half - r, MathF.PI / 2);
        };
    }

    /// <summary>A page that opens: 160 ms, from 21 lower and see-through.</summary>
    public static void Rise(Control control)
    {
        if (UiMotion.Still || !control.IsInsideTree()) return;
        control.Modulate = new Color(control.Modulate, 0);
        var at = control.Position;
        control.Position = at + new Vector2(0, 21);
        var tween = control.CreateTween().SetParallel().SetTrans(Tween.TransitionType.Cubic).SetEase(Tween.EaseType.Out);
        tween.TweenProperty(control, "modulate:a", 1.0, 0.16);
        tween.TweenProperty(control, "position", at, 0.16);
    }

    // ---- pieces

    /// <summary>Only the drawing of a sign: a node asked for its texture alone is never freed.</summary>
    public static Texture2D? Art(string name, int size, Color color) =>
        Icons.Has(name) ? Icons.Get(name, size, color) : GD.Load<Texture2D>($"res://Ui/icons/{name}.svg");

    /// <summary>A sign by its Phosphor name, also one that is only there as a file.</summary>
    public static TextureRect Picture(string name, int size, Color color)
    {
        if (Icons.Has(name)) return Icons.Picture(name, size, color);
        var picture = Icons.Picture(name, size, color);
        picture.Texture = GD.Load<Texture2D>($"res://Ui/icons/{name}.svg");
        picture.Modulate = color;
        return picture;
    }

    private static Label Line(string text, int size, bool condensed, Color color)
    {
        var label = UiTheme.Label(text, size, condensed, color);
        label.VerticalAlignment = VerticalAlignment.Center;
        return label;
    }

    private static Label Words(string text, int size, bool condensed, Color color, HorizontalAlignment align)
    {
        var label = Line(text, size, condensed, color);
        label.HorizontalAlignment = align;
        label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        return label;
    }

    // a word that has to stay readable over the raster
    private static PanelContainer Patch(Control child)
    {
        var patch = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Ignore, SizeFlagsHorizontal = Control.SizeFlags.ShrinkCenter,
            SizeFlagsVertical = Control.SizeFlags.ShrinkCenter };
        var box = new StyleBoxFlat { BgColor = UiTheme.Paper2 };
        box.SetCornerRadiusAll(6);
        box.ContentMarginLeft = box.ContentMarginRight = 8;
        box.ContentMarginTop = box.ContentMarginBottom = 2;
        patch.AddThemeStyleboxOverride("panel", box);
        patch.AddChild(child);
        if (child is Label label)
        {
            // an autowrapped word in a shrunk patch would fold to one letter per line
            label.AutowrapMode = TextServer.AutowrapMode.Off;
        }
        return patch;
    }

    private static Button Card(Control content, Action chosen, TileState state, Vector2 least, int padX, int padY, int shadow = 6)
    {
        var button = new Button();
        var box = state switch
        {
            TileState.Current => UiTheme.Chosen(shadow),
            TileState.Locked or TileState.Unknown => UiTheme.Sheet(UiTheme.Paper2, 0),
            _ => UiTheme.Sheet(UiTheme.Paper, 0),
        };
        if (state == TileState.Unknown) box.SetBorderWidthAll(0);
        if (state != TileState.Normal)
            foreach (var look in new[] { "normal", "hover", "pressed" }) button.AddThemeStyleboxOverride(look, box);
        else
        {
            button.AddThemeStyleboxOverride("normal", box);
            button.AddThemeStyleboxOverride("pressed", UiTheme.Chosen(0));
            var under = UiTheme.Sheet(UiTheme.Yellow, 0);
            button.AddThemeStyleboxOverride("hover", under);
        }
        if (state is TileState.Locked or TileState.Unknown) Raster(button);
        if (state == TileState.Unknown) Dashed(button);
        button.Pressed += chosen;
        UiMotion.Pressable(button);
        Fill(button, content, least, padX, padY);
        return button;
    }

    // a Button does not grow with its children: it follows the content's size here
    private static void Fill(Button button, Control content, Vector2 least, int padX, int padY)
    {
        static void Deaf(Node node)
        {
            if (node is Control control) control.MouseFilter = Control.MouseFilterEnum.Ignore;
            foreach (var child in node.GetChildren()) Deaf(child);
        }
        Deaf(content);
        button.AddChild(content);
        content.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        (content.OffsetLeft, content.OffsetTop, content.OffsetRight, content.OffsetBottom) = (padX, padY, -padX, -padY);
        // a height or width the caller sets afterwards takes the place of ours
        var (own, set) = (Vector2.Zero, Vector2.Zero);
        void Grow()
        {
            if (button.CustomMinimumSize != set) own = button.CustomMinimumSize;
            var floor = new Vector2(own.X > 0 ? own.X : least.X, own.Y > 0 ? own.Y : least.Y);
            var need = content.GetCombinedMinimumSize() + new Vector2(padX, padY) * 2;
            // a wrapping label asks for no width of its own
            set = new Vector2(Math.Max(floor.X, need.X), Math.Max(floor.Y, need.Y));
            button.CustomMinimumSize = set;
        }
        content.MinimumSizeChanged += Grow;
        content.TreeEntered += Grow;
        Grow();
    }
}
