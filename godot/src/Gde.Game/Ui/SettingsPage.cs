using Gde.Core;
using Gde.Game.Controls;
using Gde.Game.Settings;
using Gde.Settings;
using Godot;

namespace Gde.Game.Ui;

/// <summary>What the settings page offers besides the rows of the catalogue.</summary>
public sealed record SettingsExtras
{
    /// <summary>Choices of other systems, under the group "Spel".</summary>
    public Control? Game { get; init; }
    /// <summary>Opens the screen with every key and button.</summary>
    public Action? Rebind { get; init; }
}

/// <summary>
/// The settings, applied and saved at once. Every player has their own. The categories stand above the page as signs,
/// per row a picture, a name and the value; the explanation shows for the row with the focus. Every row is one thing to
/// press: Enter switches it, left and right set it. A picture and "Standaard" stand on the right (design: .instel).
/// </summary>
public static partial class SettingsPage
{
    private const int RowHigh = 90, ValueWide = 450, SideWide = 450;

    // the sign of a category and the picture beside it
    private static readonly Dictionary<string, (string Icon, string Photo)> Looks = new()
    {
        ["video"] = ("camera", "luchtfoto"), ["sound"] = ("speaker-high", "kermis"), ["game"] = ("dice-five", "achtervolging"),
        ["controls"] = ("game-controller", "ringrace"), ["camera"] = ("binoculars", "rondvaart"), ["screen"] = ("house-line", "duif"),
        ["access"] = ("person-simple-run", "vismarkt"),
    };

    private static string _group = "video";
    private static readonly HashSet<string> Open = [];

    /// <summary>The station of the radio, set by the game once there is sound.</summary>
    public static RadioChoice? Radio { get; set; }

    private static string Diagnostics() => string.Join('\n',
        $"Systeem: {OS.GetName()} {OS.GetVersion()}",
        $"Videokaart: {RenderingServer.GetVideoAdapterName()} ({RenderingServer.GetVideoAdapterVendor()}, {RenderingServer.GetVideoAdapterType()})",
        $"Stuurprogramma: {RenderingServer.GetVideoAdapterApiVersion()}",
        $"Beeld: {DisplayServer.WindowGetSize()} van {DisplayServer.ScreenGetSize()}, {Engine.GetFramesPerSecond()} beelden per seconde",
        $"Videogeheugen: {Performance.GetMonitor(Performance.Monitor.RenderVideoMemUsed) / 1048576:0} MB");

    public static List<SettingRow> Rows(SettingsStore store)
    {
        var input = GameInput.Shared;
        return SettingsCatalog.Build(store, input?.Profile.Options, input is null ? null : input.Apply, Radio);
    }

    /// <param name="focus">The id of a row the search found.</param>
    public static Control Build(SettingsStore store, Texts texts, SettingsExtras? extras = null, string? focus = null)
    {
        var rows = Rows(store);
        if (rows.Find(r => r.Id == focus) is { } wanted)
        {
            _group = wanted.Group;
            if (!SettingsCatalog.Basic.Contains(wanted.Id)) Open.Add(wanted.Group);
        }
        string T(string key) => texts[new(key)];

        var page = UiTheme.Column(18);
        var chips = UiTheme.Row(12);
        page.AddChild(chips);
        var left = UiTheme.Column(9);
        var scroll = new ScrollContainer { ScrollHintMode = ScrollContainer.ScrollHintModeEnum.All, SizeFlagsVertical = Control.SizeFlags.ExpandFill, FollowFocus = true, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled };
        left.AddChild(scroll);
        var list = UiTheme.Column(0);
        list.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        scroll.AddChild(list);
        // what the row with the focus does, or why it does nothing
        var help = UiTheme.Label("", UiTheme.HelpSize, false, UiTheme.SoftInk);
        help.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        help.CustomMinimumSize = new Vector2(300, 30);
        left.AddChild(help);

        var right = UiTheme.Column(18);
        var frame = new PanelContainer { CustomMinimumSize = new Vector2(SideWide, 285), MouseFilter = Control.MouseFilterEnum.Ignore };
        var edge = UiTheme.Sheet(UiTheme.Paper2, 0);
        edge.SetCornerRadiusAll(12);
        edge.SetContentMarginAll(UiTheme.Edge);
        frame.AddThemeStyleboxOverride("panel", edge);
        var photo = new TextureRect { ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, StretchMode = TextureRect.StretchModeEnum.KeepAspectCovered };
        frame.AddChild(photo);
        right.AddChild(frame);
        var halves = UiKit.Columns(left, right, SideWide);
        halves.SizeFlagsVertical = Control.SizeFlags.ExpandFill;
        page.AddChild(halves);

        var refresh = new List<Action>();
        void Refresh()
        {
            foreach (var row in refresh) row();
        }

        right.AddChild(UiKit.Knob("arrow-counter-clockwise", T("ui.k.default"), () =>
        {
            foreach (var row in rows.Where(r => r.Group == _group && r.Changed).ToList()) row.Reset();
            Refresh();
        }));

        void Show(string group, string? focused, bool toChip = false, bool toMore = false)
        {
            _group = group;
            refresh.Clear();
            foreach (var child in list.GetChildren().Concat(chips.GetChildren()))
            {
                child.GetParent().RemoveChild(child);
                // the extras are built once and move with their group
                if (child != extras?.Game) child.QueueFree();
            }
            Button? chosen = null;
            foreach (var (id, _) in SettingsCatalog.Groups)
            {
                var on = id == group;
                var name = T($"ui.group.{id}");
                var chip = UiKit.Chip(Looks[id].Icon, on ? name : "", on, () => Show(id, null, true));
                chip.Name = id;
                chip.TooltipText = name;
                // read aloud, not shown
                if (!on) chip.AddChild(new Label { Text = name, Visible = false });
                chip.AccessibilityName = on ? $"{name}, {T("ui.a11y.chosen")}" : name;
                if (on) chosen = chip;
                chips.AddChild(chip);
            }
            photo.Texture = TitleArt.Photo(Looks[group].Photo);

            var mine = rows.Where(r => r.Group == group).ToList();
            var open = Open.Contains(group);
            var lines = new List<Control>();
            help.Text = "";
            foreach (var row in mine.Where(r => open || SettingsCatalog.Basic.Contains(r.Id)))
                lines.Add(Line(list, row, texts, help, refresh, Refresh));
            // the facts somebody asks for when the picture is wrong (gpudiag.js)
            if (group == "video")
                list.AddChild(UiKit.Knob("camera", "Technische gegevens kopiëren", () =>
                {
                    DisplayServer.ClipboardSet(Diagnostics());
                    help.Text = texts[new Gde.Core.TextKey("ui.diagnostics.copied")];
                }));
            if (group == "sound")
            {
                var silent = UiTheme.Label("", UiTheme.HelpSize, false, UiTheme.Danger);
                silent.AutowrapMode = TextServer.AutowrapMode.WordSmart;
                list.AddChild(silent);
                refresh.Add(() =>
                {
                    var now = store.Current;
                    silent.Visible = now.Muted || now.Volume <= 0;
                    silent.Text = T(now.Subtitles ? "ui.set.silent" : "ui.set.silent.blind");
                });
            }

            Button? more = null;
            var others = mine.Any(r => !SettingsCatalog.Basic.Contains(r.Id)) || group == "game" && extras?.Game is not null
                || group == "screen";
            if (others)
            {
                if (open && group == "game" && extras?.Game is { } systems) list.AddChild(systems);
                if (open && group == "controls" && extras?.Rebind is { } rebind)
                    list.AddChild(UiKit.Knob("pencil-simple", T("ui.k.rebind"), rebind));
                if (open && group == "screen")
                {
                    Button again = null!;
                    again = UiKit.Knob("arrow-clockwise", T("ui.set.lessons_again"), () => { store.Set(s => s with { SeenLessons = "" }); again.Disabled = true; });
                    list.AddChild(again);
                }
                more = UiKit.Chip(open ? "minus" : "plus", T(open ? "ui.k.less" : "ui.k.more"), false, () =>
                {
                    if (!Open.Remove(group)) Open.Add(group);
                    Show(group, null, toMore: true);
                });
                list.AddChild(Spaced(more));
            }
            Refresh();
            scroll.ScrollVertical = 0;

            var target = lines.Find(l => l.Name.ToString() == focused) ?? (toChip || toMore ? null : lines.FirstOrDefault());
            if (toChip) chosen?.AddToGroup(PauseMenu.Primary);
            target?.AddToGroup(PauseMenu.Primary);
            var next = toChip ? chosen : toMore ? more : target;
            Callable.From(() =>
            {
                if (chosen is not null) Neighbours(chosen, lines);
                if (next is not null && GodotObject.IsInstanceValid(next) && next.IsInsideTree() && (toChip || toMore || focused is not null))
                    next.GrabFocus();
            }).CallDeferred();
        }

        // another group may be open: the extras are then not in the page and are not freed with it
        if (extras?.Game is { } kept)
            page.TreeExiting += () => { if (GodotObject.IsInstanceValid(kept) && kept.GetParent() is null) kept.QueueFree(); };
        Show(Looks.ContainsKey(_group) ? _group : "video", focus);
        return page;
    }

    private static Control Spaced(Control child)
    {
        var margin = new MarginContainer { SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin };
        margin.AddThemeConstantOverride("margin_top", 12);
        margin.AddChild(child);
        return margin;
    }

    // up from the first row goes to its category, down from a category to the first row
    private static void Neighbours(Control chip, List<Control> lines)
    {
        if (!chip.IsInsideTree() || lines.Count == 0 || !lines[0].IsInsideTree()) return;
        foreach (var other in chip.GetParent().GetChildren().OfType<Control>())
            other.FocusNeighborBottom = lines[0].GetPath();
        lines[0].FocusNeighborTop = chip.GetPath();
    }

    private static Control Line(Container list, SettingRow row, Texts texts, Label help, List<Action> refresh, Action changed)
    {
        string T(string key) => texts[new(key)];
        var line = new RoleButton(row.Kind switch
        {
            SettingKind.Toggle => AccessibilityServer.AccessibilityRole.CheckButton,
            SettingKind.Slider => AccessibilityServer.AccessibilityRole.Slider,
            _ => AccessibilityServer.AccessibilityRole.SpinButton,
        })
        { Name = row.Id, CustomMinimumSize = new Vector2(0, RowHigh), SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
        var rule = Rule(Colors.Transparent);
        var lit = Rule(UiTheme.Selected);
        foreach (var state in (ReadOnlySpan<string>)["normal", "pressed", "disabled"]) line.AddThemeStyleboxOverride(state, rule);
        foreach (var state in (ReadOnlySpan<string>)["hover", "hover_pressed"]) line.AddThemeStyleboxOverride(state, lit);

        // the focus ring of the theme falls outside the row, where the scroll cuts it off: this one is drawn inside
        line.AddThemeStyleboxOverride("focus", new StyleBoxEmpty());
        var ink = Ring(UiTheme.Ink, 0, 11);
        var yellow = Ring(UiTheme.Yellow, 3, 6);
        line.Draw += () =>
        {
            if (!line.HasFocus()) return;
            line.DrawStyleBox(ink, new Rect2(Vector2.Zero, line.Size));
            line.DrawStyleBox(yellow, new Rect2(Vector2.Zero, line.Size));
        };

        var content = UiTheme.Row(21);
        content.MouseFilter = Control.MouseFilterEnum.Ignore;
        line.AddChild(content);
        content.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        content.OffsetLeft = 18;
        content.OffsetRight = -18;
        var icon = Icons.Rect(row.Icon, 42, UiTheme.Ink);
        content.AddChild(icon);
        var name = UiTheme.Label(T(row.Label), 30, true);
        name.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        name.VerticalAlignment = VerticalAlignment.Center;
        content.AddChild(name);
        // the value as words for reading aloud; what is seen is drawn
        var said = new Label { Visible = false };
        content.AddChild(said);
        // a row that does nothing now has a lock, so it is not grey alone
        var locked = UiKit.Picture("lock-simple", 33, UiTheme.SoftInk);
        content.AddChild(locked);
        var value = UiTheme.Row(12);
        value.MouseFilter = Control.MouseFilterEnum.Ignore;
        value.Alignment = BoxContainer.AlignmentMode.End;
        value.CustomMinimumSize = new Vector2(ValueWide, 0);
        content.AddChild(value);

        void Set(double to)
        {
            if (row.Why() is not null) return;
            row.Set(to);
            changed();
        }
        var count = row.Kind == SettingKind.Toggle ? 2 : row.Options.Length;
        Action<int> step;
        Action press = () => { };

        if (row.Kind == SettingKind.Slider)
        {
            var bar = new LevelBar { SizeFlagsVertical = Control.SizeFlags.ShrinkCenter };
            var number = UiTheme.Label("", UiTheme.TextSize);
            number.CustomMinimumSize = new Vector2(84, 0);
            number.HorizontalAlignment = HorizontalAlignment.Right;
            value.AddChild(bar);
            value.AddChild(number);
            double Share(double v) => (v - row.Min) / (row.Max - row.Min);
            double At(double share) => Math.Clamp(row.Min + Math.Round(share * (row.Max - row.Min) / row.Step) * row.Step, row.Min, row.Max);
            void Draw(double v)
            {
                bar.Share = Share(v);
                number.Text = said.Text = Number(row, v);
            }
            // arrows go a tenth at a time, the mouse as fine as the setting allows
            var tenth = Math.Max(1, Math.Round((row.Max - row.Min) / 10 / row.Step)) * row.Step;
            step = by => Set(Math.Clamp(row.Get() + by * tenth, row.Min, row.Max));
            var picked = row.Get();
            var dragging = false;
            bar.Picked += (share, done) =>
            {
                if (row.Why() is not null) return;
                picked = At(share);
                dragging = !done;
                Draw(picked);
                if (done || !row.OnRelease) Set(picked);
            };
            refresh.Add(() => { if (!dragging) Draw(row.Get()); });
        }
        else if (row.Kind == SettingKind.Toggle)
        {
            var knob = new Switch { SizeFlagsVertical = Control.SizeFlags.ShrinkCenter };
            value.AddChild(knob);
            step = by => Set(by > 0 ? 1 : 0);
            press = () => Set(row.Get() > 0.5 ? 0 : 1);
            refresh.Add(() =>
            {
                knob.On = row.Get() > 0.5;
                said.Text = T(knob.On ? "ui.on" : "ui.off");
            });
        }
        else if (count <= 4)
        {
            var parts = Segments(row, texts, i => Set(i), out var holder);
            value.AddChild(holder);
            step = by => Set(Math.Clamp((int)row.Get() + by, 0, count - 1));
            press = () => Set(((int)row.Get() + 1) % count);
            refresh.Add(() =>
            {
                for (var i = 0; i < parts.Count; i++) parts[i].SetPressedNoSignal(i == (int)row.Get());
                said.Text = T(row.Option((int)row.Get()));
            });
        }
        else
        {
            var word = UiTheme.Label("", UiTheme.TileSize, true);
            value.AddChild(word);
            step = by => Set((((int)row.Get() + by) % count + count) % count);
            press = () => step(1);
            refresh.Add(() =>
            {
                word.Text = $"‹ {T(row.Option((int)row.Get()))} ›";
                said.Text = "";
            });
        }

        void Explain()
        {
            var why = row.Why();
            help.Text = why is null ? T(row.Help) : T(why);
        }
        line.Pressed += () => press();
        line.FocusEntered += Explain;
        line.GuiInput += happened =>
        {
            var by = happened.IsActionPressed("ui_right", true) ? 1 : happened.IsActionPressed("ui_left", true) ? -1 : 0;
            if (by == 0) return;
            step(by);
            line.AcceptEvent();
        };
        refresh.Add(() =>
        {
            var why = row.Why();
            locked.Visible = why is not null;
            name.Modulate = icon.SelfModulate = value.Modulate = new Color(1, 1, 1, why is null ? 1 : 0.45f);
            if (line.HasFocus()) Explain();
        });
        // read aloud: the name with its value, then what it does or why it does nothing
        refresh.Add(() =>
        {
            var why = row.Why();
            var value = row.Kind switch
            {
                SettingKind.Slider => Number(row, row.Get()),
                SettingKind.Toggle => T(row.Get() > 0.5 ? "ui.on" : "ui.off"),
                _ => T(row.Option((int)row.Get())),
            };
            line.AccessibilityName = $"{T(row.Label)}: {value}";
            line.AccessibilityDescription = why is null ? T(row.Help) : T(why);
            line.State(row.Kind == SettingKind.Toggle && row.Get() > 0.5, value);
        });
        content.MinimumSizeChanged += () => line.CustomMinimumSize = new Vector2(content.GetCombinedMinimumSize().X + 36, RowHigh);
        list.AddChild(line);
        return line;
    }

    private static StyleBoxFlat Ring(Color color, int inset, int width)
    {
        var ring = new StyleBoxFlat { DrawCenter = false, BorderColor = color };
        ring.SetBorderWidthAll(width);
        ring.SetCornerRadiusAll(UiTheme.Corner - inset);
        ring.SetExpandMarginAll(-inset);
        return ring;
    }

    // the line under a row (.instel)
    private static StyleBoxFlat Rule(Color fill) => new()
    {
        BgColor = fill, BorderColor = new Color(UiTheme.Ink, 0.22f), BorderWidthBottom = 3,
    };

    // the choices side by side in one frame (.keu), the chosen one green
    private static List<Button> Segments(SettingRow row, Texts texts, Action<int> set, out Control holder)
    {
        var frame = new PanelContainer { SizeFlagsVertical = Control.SizeFlags.ShrinkCenter, MouseFilter = Control.MouseFilterEnum.Ignore };
        var box = UiTheme.Sheet(UiTheme.Paper, 0);
        box.SetCornerRadiusAll(12);
        box.SetContentMarginAll(UiTheme.Edge);
        frame.AddThemeStyleboxOverride("panel", box);
        var parts = UiTheme.Row(0);
        frame.AddChild(parts);
        var buttons = new List<Button>();
        for (var i = 0; i < row.Options.Length; i++)
        {
            var index = i;
            var button = new Button { Text = texts[new(row.Option(i))], ToggleMode = true, FocusMode = Control.FocusModeEnum.None };
            UiTheme.SetSize(button, UiTheme.CapSize);
            StyleBoxFlat Part(Color fill)
            {
                var part = new StyleBoxFlat { BgColor = fill, BorderColor = UiTheme.Ink, BorderWidthLeft = index == 0 ? 0 : 3 };
                (part.ContentMarginLeft, part.ContentMarginRight, part.ContentMarginTop, part.ContentMarginBottom) = (15, 15, 9, 9);
                return part;
            }
            var plain = Part(Colors.Transparent);
            var green = Part(UiTheme.Green);
            foreach (var state in (ReadOnlySpan<string>)["normal", "disabled"]) button.AddThemeStyleboxOverride(state, plain);
            button.AddThemeStyleboxOverride("hover", Part(UiTheme.Yellow));
            foreach (var state in (ReadOnlySpan<string>)["pressed", "hover_pressed"]) button.AddThemeStyleboxOverride(state, green);
            foreach (var state in (ReadOnlySpan<string>)["font_color", "font_hover_color"]) button.AddThemeColorOverride(state, UiTheme.Ink);
            foreach (var state in (ReadOnlySpan<string>)["font_pressed_color", "font_hover_pressed_color"]) button.AddThemeColorOverride(state, UiTheme.Paper);
            button.Pressed += () => set(index);
            buttons.Add(button);
            parts.AddChild(button);
        }
        holder = frame;
        return buttons;
    }

    private static string Number(SettingRow row, double value) => row.Unit switch
    {
        SliderUnit.Degrees => $"{value:0}°",
        SliderUnit.Times => value.ToString(row.Step < 0.05 ? "0.00" : "0.0#", Gde.Core.DutchCulture.Culture) + "×",
        // never a percentage: the rest on a scale of ten
        _ => $"{Math.Round((value - row.Min) / (row.Max - row.Min) * 10):0}",
    };

    // the switch (.sw): 93 by 48; off has the raster and the knob on the left, on is green with the knob on the right
    private sealed partial class Switch : Control
    {
        private bool _on;

        public Switch()
        {
            CustomMinimumSize = new Vector2(93, 48);
            MouseFilter = MouseFilterEnum.Ignore;
        }

        public bool On
        {
            get => _on;
            set { _on = value; QueueRedraw(); }
        }

        public override void _Draw()
        {
            var box = new StyleBoxFlat { BgColor = _on ? UiTheme.Good : UiTheme.Paper2, BorderColor = UiTheme.Ink };
            box.SetBorderWidthAll(UiTheme.Edge);
            box.SetCornerRadiusAll(24);
            DrawStyleBox(box, new Rect2(Vector2.Zero, Size));
            if (!_on && !UiTheme.Calm)
                for (var x = 15; x < Size.X - 12; x += 9)
                for (var y = 12; y < Size.Y - 9; y += 9)
                    DrawCircle(new Vector2(x, y), 1.65f, new Color(UiTheme.Ink, 0.55f));
            var centre = new Vector2(_on ? Size.X - 24 : 24, Size.Y / 2);
            DrawCircle(centre, 16, UiTheme.Ink, true, -1, true);
            DrawCircle(centre, 12, UiTheme.Paper, true, -1, true);
        }
    }

    // a level in ten blocks (.sch); the mouse picks a place along it
    private sealed partial class LevelBar : Control
    {
        private const int Count = 10, Wide = 22, Gap = 5;
        private double _share;
        private bool _held;

        /// <summary>The place picked from 0 to 1, and whether the button is let go.</summary>
        public event Action<double, bool>? Picked;

        public LevelBar() => CustomMinimumSize = new Vector2(Count * (Wide + Gap) - Gap, 36);

        public double Share
        {
            set { _share = value; QueueRedraw(); }
        }

        public override void _Draw()
        {
            var filled = (int)Math.Round(_share * Count);
            for (var i = 0; i < Count; i++)
            {
                var box = new StyleBoxFlat { BgColor = i < filled ? UiTheme.Good : UiTheme.Paper, BorderColor = UiTheme.Ink };
                box.SetBorderWidthAll(3);
                box.SetCornerRadiusAll(3);
                DrawStyleBox(box, new Rect2(i * (Wide + Gap), 0, Wide, Size.Y));
            }
        }

        public override void _GuiInput(InputEvent happened)
        {
            if (happened is InputEventMouseButton { ButtonIndex: MouseButton.Left } click)
            {
                _held = click.Pressed;
                Picked?.Invoke(Math.Clamp(click.Position.X / Size.X, 0, 1), !click.Pressed);
            }
            else if (_held && happened is InputEventMouseMotion move) Picked?.Invoke(Math.Clamp(move.Position.X / Size.X, 0, 1), false);
            else return;
            AcceptEvent();
        }
    }
}
