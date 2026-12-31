using Gde.Game.Controls;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>What stands at the right of the tabs: each fact has this one place in the menu.</summary>
public readonly record struct MenuStand(long? Money, double? ClockMinutes, int? Health, bool WorldRuns);

/// <summary>
/// The menu of ADR 0096, picture first: seven tabs with a sign on top, the parts on the left, the page on the
/// right and the keys below. It draws the <see cref="MenuModel"/>; the pages come from <see cref="Page"/>. It
/// never pauses the world by itself. Q and E step the tabs (handled by the HUD), [ and ] or the triggers the parts.
/// </summary>
public partial class PauseMenu(MenuModel model, Texts texts) : Control
{
    /// <summary>A control in this group gets the focus when its page opens.</summary>
    public const string Primary = "menu_primary";

    // the menu is laid out on at least this much room and scaled down on a smaller window
    private const float MinWide = 1600, MinHigh = 900;
    // the measures of the design on 1920 by 1080: bar at y 36 and 117 high, one sheet from 183 to 969, foot 981 to 1059
    private const int SideMargin = 48, TopMargin = 36, BottomMargin = 21, BarHigh = 117, RailWide = 156, RailHigh = 138, RailLow = 84, RailGap = 9, RailPad = 12;

    // the world behind the menu: blurred and at 42 percent, from the smaller copies of the screen
    private const string Behind = """
        shader_type canvas_item;
        uniform sampler2D screen : hint_screen_texture, repeat_disable, filter_linear_mipmap;
        void fragment() {
            vec2 step = SCREEN_PIXEL_SIZE * 6.0;
            vec3 sum = vec3(0.0);
            for (int x = -1; x <= 1; x++)
                for (int y = -1; y <= 1; y++)
                    sum += textureLod(screen, SCREEN_UV + vec2(float(x), float(y)) * step, 2.0).rgb;
            COLOR = vec4(sum / 9.0 * 0.42, 1.0);
        }
        """;
    private static readonly Dictionary<string, string> TabIcons = new()
    {
        ["nu"] = "house-simple", ["kaart"] = "map-trifold", ["spelen"] = "play", ["bedrijven"] = "briefcase",
        ["spullen"] = "backpack", ["samen"] = "users", ["systeem"] = "sliders-horizontal",
    };

    private static readonly Dictionary<string, string> PartIcons = new()
    {
        ["nu"] = "house-simple", ["meldingen"] = "bell", ["kaart"] = "map-trifold", ["alles"] = "flag",
        ["verhaal"] = "book-open", ["vervoer"] = "car", ["werk"] = "briefcase", ["sport"] = "soccer-ball",
        ["album"] = "camera", ["overzicht"] = "house-line", ["boerderij"] = "tractor", ["horeca"] = "hamburger",
        ["winkels"] = "storefront", ["woningen"] = "buildings", ["club"] = "soccer-ball", ["tekoop"] = "receipt", ["voordelen"] = "ticket",
        ["bij_je"] = "backpack", ["kleding"] = "t-shirt", ["garage"] = "garage", ["samen"] = "users",
        ["spelers"] = "users-three", ["uitnodigen"] = "plus", ["sessie"] = "newspaper", ["opslaan"] = "floppy-disk",
        ["instellingen"] = "sliders-horizontal", ["besturing"] = "keyboard", ["cheats"] = "dice-five", ["moeilijkheid"] = "flag", ["over"] = "info",
    };

    private Control _stage = null!;
    private HBoxContainer _bar = null!, _stand = null!, _hints = null!;
    private VBoxContainer _column = null!, _side = null!, _content = null!;
    private ScrollContainer _rail = null!, _page = null!;
    private PanelContainer _railSheet = null!;
    private Button _resume = null!, _quit = null!, _find = null!;
    private LineEdit _search = null!;
    private string _shown = "";

    public Func<string, Control> Page { get; set; } = _ => new Control();
    public Func<List<SearchLine>> Lines { get; set; } = () => [];
    public Action<SearchLine> Chosen { get; set; } = _ => { };
    public Func<MenuStand>? Stand { get; set; }
    public Action? Resume { get; set; }
    public Action? Quit { get; set; }
    /// <summary>"Meld dit": always at the foot, also for a controller.</summary>
    public Action? Report { get; set; }
    /// <summary>What stopping costs, under the question.</summary>
    public Func<string> QuitNote { get; set; } = () => "";
    /// <summary>The question whether to stop stands on the page; back only takes it away.</summary>
    public bool Asking { get; private set; }
    /// <summary>Whether something is new under "tab" or "tab/part": a pink dot on it.</summary>
    public Func<string, bool> Dot { get; set; } = _ => false;

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        Visible = false;
        AccessibilityName = texts[new("ui.a11y.menu")];
        var shade = new ColorRect { Material = new ShaderMaterial { Shader = new Shader { Code = Behind } } };
        shade.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        AddChild(shade);
        _stage = new Control { MouseFilter = MouseFilterEnum.Ignore };
        AddChild(_stage);
        var margin = new MarginContainer();
        margin.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        _stage.AddChild(margin);
        var safe = new MarginContainer();
        SafeArea.Pad(safe, Inset.Device);
        margin.AddChild(safe);
        margin.AddThemeConstantOverride("margin_left", SideMargin);
        margin.AddThemeConstantOverride("margin_right", SideMargin);
        margin.AddThemeConstantOverride("margin_top", TopMargin);
        margin.AddThemeConstantOverride("margin_bottom", BottomMargin);
        _column = UiTheme.Column(0);
        safe.AddChild(_column);

        // the bar: Q, seven tabs, E and what is yours
        var top = UiTheme.Row(0);
        _bar = UiTheme.Row(0);
        _bar.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        _stand = UiTheme.Row(27);
        top.AddChild(Sideways(_bar));
        top.AddChild(new ColorRect { Color = UiTheme.Ink, CustomMinimumSize = new Vector2(UiTheme.Edge, 0), MouseFilter = MouseFilterEnum.Ignore });
        top.AddChild(Padded(_stand, 30, 0, 27, 0));
        var strip = new PanelContainer { CustomMinimumSize = new Vector2(0, BarHigh) };
        var paper = UiTheme.Sheet(UiTheme.Paper, 6);
        paper.SetContentMarginAll(UiTheme.Edge);
        paper.ContentMarginLeft = 12;
        UiTheme.Panel(strip, paper);
        strip.AddChild(top);
        _column.AddChild(strip);
        _column.AddChild(Space(30));

        // one sheet with the parts and the page on it
        var body = new PanelContainer { SizeFlagsVertical = SizeFlags.ExpandFill };
        var sheet = UiTheme.Sheet(UiTheme.Paper, 6);
        sheet.SetContentMarginAll(UiTheme.Edge);
        UiTheme.Panel(body, sheet);
        var halves = UiTheme.Row(0);
        body.AddChild(halves);
        _column.AddChild(body);
        _railSheet = new PanelContainer { CustomMinimumSize = new Vector2(RailWide, 0) };
        var edge = new PrintBox { BgColor = Colors.Transparent, BorderColor = UiTheme.Ink, BorderWidthRight = UiTheme.Edge, ContentMarginRight = UiTheme.Edge };
        UiTheme.Panel(_railSheet, edge);
        _rail = new ScrollContainer { FollowFocus = true, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, VerticalScrollMode = ScrollContainer.ScrollMode.ShowNever };
        _side = UiTheme.Column(RailGap);
        _side.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        // the margin is inside the scroll, so the focus ring is not cut off
        var inset = Padded(_side, RailPad, RailPad, RailPad, RailPad);
        inset.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        _rail.AddChild(inset);
        _railSheet.AddChild(_rail);
        halves.AddChild(_railSheet);
        _content = UiTheme.Column(18);
        _content.SizeFlagsHorizontal = _content.SizeFlagsVertical = SizeFlags.ExpandFill;
        var padded = Padded(_content, 36, 30, 36, 30);
        padded.SizeFlagsHorizontal = padded.SizeFlagsVertical = SizeFlags.ExpandFill;
        // a page that asks for more than there is scrolls; it never pushes the foot off the screen
        _page = new ScrollContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        _page.AddChild(padded);
        halves.AddChild(_page);
        _column.AddChild(Space(12));

        var foot = UiTheme.Row(18);
        foot.CustomMinimumSize = new Vector2(0, 78);
        _column.AddChild(Sideways(foot));
        _resume = UiKit.Knob("play", texts[new("ui.menu.resume")], () => Resume?.Invoke(), key: _resumeKey = texts[new("title.keys.esc")]);
        foot.AddChild(_resume);
        _find = new Button { AccessibilityName = texts[new("ui.search")], Icon = Icons.Get("magnifying-glass", 36), IconAlignment = HorizontalAlignment.Center, CustomMinimumSize = new Vector2(72, 72), SizeFlagsVertical = SizeFlags.ShrinkCenter };
        var round = UiTheme.Sheet(UiTheme.Paper, 5);
        round.SetCornerRadiusAll(36);
        round.SetContentMarginAll(0);
        var lit = (StyleBoxFlat)round.Duplicate();
        lit.BgColor = UiTheme.Yellow;
        Looks(_find, round, lit);
        _find.Pressed += OpenSearch;
        foot.AddChild(_find);
        _search = new LineEdit
        {
            AccessibilityName = texts[new("ui.search")],
            PlaceholderText = texts[new("ui.search")], CustomMinimumSize = new Vector2(360, 0), MaxLength = 40,
            Visible = false, SizeFlagsVertical = SizeFlags.ShrinkCenter,
        };
        _search.TextChanged += Results;
        _search.TextSubmitted += query => { if (MenuSearch.Find(Lines(), query, 1) is [var first]) Choose(first); };
        _search.FocusExited += () => { if (_search.Text.Length == 0 && !Touch.ScreenKeyboard.IsOpen) _search.Visible = false; };
        foot.AddChild(_search);
        foot.AddChild(UiKit.Knob("flag", texts[new("report.title")], () => Report?.Invoke()));
        _quit = UiKit.Knob("x-circle", texts[new("ui.quit")], AskQuit);
        foot.AddChild(_quit);
        foot.AddChild(new Control { SizeFlagsHorizontal = SizeFlags.ExpandFill, MouseFilter = MouseFilterEnum.Ignore });
        _hints = UiTheme.Row(21);
        var hints = new PanelContainer { SizeFlagsVertical = SizeFlags.ShrinkCenter };
        var plate = UiTheme.Sheet(UiTheme.Paper, 5);
        (plate.ContentMarginLeft, plate.ContentMarginRight, plate.ContentMarginTop, plate.ContentMarginBottom) = (21, 21, 10, 10);
        UiTheme.Panel(hints, plate);
        hints.AddChild(_hints);
        foot.AddChild(hints);
        Resized += Fit;
        Fit();
    }

    private static MarginContainer Padded(Control child, int left, int top, int right, int bottom)
    {
        var margin = new MarginContainer { MouseFilter = MouseFilterEnum.Ignore };
        foreach (var (side, value) in new[] { ("margin_left", left), ("margin_top", top), ("margin_right", right), ("margin_bottom", bottom) })
            margin.AddThemeConstantOverride(side, value);
        margin.AddChild(child);
        return margin;
    }

    // large text never pushes a button off the screen: the row scrolls and follows the focus
    private static ScrollContainer Sideways(Control row)
    {
        var scroll = new ScrollContainer
        {
            FollowFocus = true, SizeFlagsHorizontal = SizeFlags.ExpandFill,
            VerticalScrollMode = ScrollContainer.ScrollMode.Disabled, HorizontalScrollMode = ScrollContainer.ScrollMode.ShowNever,
        };
        row.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        // without this the row only gets its least height and the chosen tab loses its word
        row.SizeFlagsVertical = SizeFlags.ExpandFill;
        scroll.AddChild(row);
        return scroll;
    }

    private static Control Space(int high) => new() { CustomMinimumSize = new Vector2(0, high), MouseFilter = MouseFilterEnum.Ignore };

    private void Fit()
    {
        if (Size.X <= 0 || Size.Y <= 0) return;
        var (scale, left, width, height) = ScreenLayout.Stage(Size.X, Size.Y, MinWide, MinHigh);
        _stage.Scale = new Vector2((float)scale, (float)scale);
        _stage.Position = new Vector2((float)left, 0);
        _stage.Size = new Vector2((float)width, (float)height);
    }

    /// <summary>The pad was picked up or put down: the keys shown follow, the focus stays.</summary>
    public void Redraw()
    {
        if (!Visible) return;
        DrawHints();
        DrawResume();
        DrawTabKeys();
    }

    // the keys at both ends of the tabs
    private void DrawTabKeys()
    {
        if (_bar.GetChildCount() < 2) return;
        foreach (var (at, action, key, left, right) in new[] { (0, "menu_prev", "Q", 0, 12), (_bar.GetChildCount() - 1, "menu_next", "E", 12, 0) })
        {
            var old = _bar.GetChild(at);
            _bar.RemoveChild(old);
            old.QueueFree();
            var next = Padded(Cap(action, key), left, 0, right, 0);
            _bar.AddChild(next);
            _bar.MoveChild(next, at);
        }
    }

    private string _resumeKey = "";

    private void DrawResume()
    {
        var key = GameInput.Cap("pause", texts[new("title.keys.esc")], k => texts[new(k)]);
        if (key == _resumeKey) return;
        var held = _resume.HasFocus();
        var next = UiKit.Knob("play", texts[new("ui.menu.resume")], () => Resume?.Invoke(), key: _resumeKey = key);
        next.Visible = _resume.Visible;
        var foot = _resume.GetParent();
        var at = _resume.GetIndex();
        foot.RemoveChild(_resume);
        _resume.QueueFree();
        foot.AddChild(_resume = next);
        foot.MoveChild(next, at);
        if (held) next.GrabFocus();
    }

    // the parts are 138 high and shrink to 99 when there are many; then the rail scrolls
    private void SizeRail()
    {
        var parts = _side.GetChildren().OfType<Button>().ToList();
        if (parts.Count == 0 || _rail.Size.Y <= 0) return;
        var high = Math.Clamp((_rail.Size.Y - 2 * RailPad - RailGap * (parts.Count - 1)) / parts.Count, RailLow, RailHigh);
        foreach (var part in parts)
        {
            // with large text the longest word sets the width of the rail
            var low = high < 99;
            if (part.GetChild(0).GetChild(0) is Control sign) sign.CustomMinimumSize = new Vector2(low ? 36 : 51, low ? 36 : 51);
            part.GetChild<BoxContainer>(0).AddThemeConstantOverride("separation", low ? 0 : 6);
            var size = new Vector2(part.GetChild<Control>(0).GetCombinedMinimumSize().X + 2 * UiTheme.Edge + 8, MathF.Floor(high));
            if (part.CustomMinimumSize != size) part.CustomMinimumSize = size;
        }
    }

    /// <summary>Rebuilds from the model and puts the focus on the primary action of the page.</summary>
    public void Refresh()
    {
        // Refresh before the first page: the stand and the pages are wired by then
        var opened = model.IsOpen && !Visible;
        Visible = model.IsOpen;
        if (!model.IsOpen)
        {
            _shown = "";
            return;
        }
        Fit();
        Asking = false;
        _search.Text = "";
        _search.Visible = false;
        var part = model.Part.Id;

        // the page first: what it shows as read carries no dot any more
        _page.ScrollVertical = _page.ScrollHorizontal = 0;
        Clear(_content);
        // the picture page and the map speak for themselves
        if (part is not ("nu" or "kaart")) _content.AddChild(UiTheme.Title(PartIcons[part], texts[model.Part.Label]));
        var page = Page(part);
        page.SizeFlagsVertical = SizeFlags.ExpandFill;
        _content.AddChild(page);

        Clear(_bar);
        var keys = GameInput.Shared is not { Touching: true };
        if (keys) _bar.AddChild(Padded(Cap("menu_prev", "Q"), 0, 0, 12, 0));
        Button? current = null;
        foreach (var tab in model.VisibleTabs)
        {
            var on = tab == model.Tab;
            var button = TabButton(tab, on);
            if (Dot(tab.Id) || tab.Parts.Any(p => Dot($"{tab.Id}/{p.Id}"))) UiKit.Pin(button, UiKit.Dot(21), 21, 9);
            _bar.AddChild(button);
            if (on) current = button;
        }
        if (keys) _bar.AddChild(Padded(Cap("menu_next", "E"), 12, 0, 12, 0));

        Clear(_side);
        _railSheet.Visible = model.VisibleParts.Count > 1;
        foreach (var item in model.VisibleParts)
        {
            var on = item == model.Part;
            var button = RailButton(item, on);
            if (Dot($"{model.Tab.Id}/{item.Id}")) UiKit.Pin(button, UiKit.Dot(21), 21, 6);
            _side.AddChild(button);
            if (on && _railSheet.Visible) current = button;
        }

        // "Spelen, Alles" has the way back on the story band
        _resume.Visible = part != "alles";
        _quit.Visible = model.Tab.Id == "systeem";
        DrawStand();
        DrawHints();
        DrawResume();
        // the page comes up when the menu opens or another part is chosen
        var now = $"{model.Tab.Id}/{part}";
        if (opened) UiKit.Rise(_column);
        else if (now != _shown) UiKit.Rise(_content);
        _shown = now;
        Callable.From(() => Focus(page, current)).CallDeferred();
    }

    // leaving the game always takes a second press; the focus starts on the way back
    private void AskQuit()
    {
        Asking = true;
        Clear(_content);
        var column = UiTheme.Column(24);
        column.Alignment = BoxContainer.AlignmentMode.Center;
        column.SizeFlagsVertical = SizeFlags.ExpandFill;
        _content.AddChild(column);
        var title = UiTheme.Label(texts[new("ui.e.quit.ask")], UiTheme.HeadingSize, true);
        title.HorizontalAlignment = HorizontalAlignment.Center;
        column.AddChild(title);
        var about = UiTheme.Label(QuitNote());
        about.HorizontalAlignment = HorizontalAlignment.Center;
        about.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        column.AddChild(about);
        var buttons = UiTheme.Row(24);
        buttons.Alignment = BoxContainer.AlignmentMode.Center;
        column.AddChild(buttons);
        // the menu goes away with the answer: not inside this click
        buttons.AddChild(UiKit.Knob("x-circle", texts[new("ui.e.save.quit")], () => Callable.From(() => Quit?.Invoke()).CallDeferred()));
        var back = UiKit.Knob("arrow-left", texts[new("ui.back")], () => Callable.From(Refresh).CallDeferred(), true);
        buttons.AddChild(back);
        back.CallDeferred(Control.MethodName.GrabFocus);
    }

    private Button TabButton(MenuTab tab, bool on)
    {
        var flat = new PrintBox { BgColor = on ? UiTheme.Green : Colors.Transparent };
        if (on) (flat.BorderColor, flat.BorderWidthLeft, flat.BorderWidthRight) = (UiTheme.Ink, UiTheme.Edge, UiTheme.Edge);
        var over = new PrintBox { BgColor = UiTheme.Yellow };
        over.SetCornerRadiusAll(12);
        // seven tabs in a small window: large text would run the words into each other
        var size = UiTheme.TextFactor > 1 && GetViewport().GetVisibleRect().Size.Y < 1000 ? (int)MathF.Round(28 / UiTheme.TextFactor) : 26;
        var button = Stacked(TabIcons[tab.Id], texts[tab.Label], 48, size, on ? UiTheme.Paper : UiTheme.Ink, flat, on ? flat : over);
        button.CustomMinimumSize = new Vector2(111, 0);
        button.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        button.Pressed += () => { model.Select(tab.Id); Refresh(); };
        Said(button, on, Dot(tab.Id) || tab.Parts.Any(p => Dot($"{tab.Id}/{p.Id}")));
        return button;
    }

    private Button RailButton(MenuPart item, bool on)
    {
        var box = new PrintBox { BgColor = on ? UiTheme.Selected : Colors.Transparent, BorderColor = UiTheme.Green };
        box.SetCornerRadiusAll(12);
        box.SetBorderWidthAll(on ? UiTheme.Edge : 0);
        var over = (StyleBoxFlat)box.Duplicate();
        if (!on) over.BgColor = UiTheme.Yellow;
        var button = Stacked(PartIcons[item.Id], texts[item.Label], 51, 23, UiTheme.Ink, box, over);
        button.CustomMinimumSize = new Vector2(0, RailHigh);
        button.Pressed += () => { model.Select(model.Tab.Id, item.Id); Refresh(); };
        Said(button, on, Dot($"{model.Tab.Id}/{item.Id}"));
        return button;
    }

    // what the colour and the pink dot say, in words
    private void Said(Button button, bool chosen, bool news) => button.AccessibilityDescription = string.Join(", ",
        new[] { chosen ? texts[new("ui.a11y.chosen")] : "", news ? texts[new("ui.a11y.news")] : "" }.Where(w => w.Length > 0));

    // a sign with its word under it, in the middle: a Button of its own icon and text does not get as low as the design
    private static Button Stacked(string icon, string text, int iconSize, int textSize, Color ink, StyleBox box, StyleBox hover)
    {
        var button = new RoleButton(AccessibilityServer.AccessibilityRole.Tab) { AccessibilityName = text };
        Looks(button, box, hover);
        var column = UiTheme.Column(6);
        column.Alignment = BoxContainer.AlignmentMode.Center;
        column.MouseFilter = MouseFilterEnum.Ignore;
        column.AddChild(Icons.Picture(icon, iconSize, ink));
        var label = UiTheme.Label(text, textSize, true, ink);
        label.HorizontalAlignment = HorizontalAlignment.Center;
        column.AddChild(label);
        button.AddChild(column);
        column.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        return button;
    }

    // every state, also the unused ones: a Button is as large as its largest stylebox
    private static void Looks(Button button, StyleBox box, StyleBox hover)
    {
        foreach (var state in new[] { "normal", "pressed", "disabled" }) UiTheme.State(button, state, box);
        foreach (var state in new[] { "hover", "hover_pressed" }) UiTheme.State(button, state, hover);
    }

    private void Focus(Control page, Button? current)
    {
        if (!IsInstanceValid(page) || !page.IsInsideTree()) return;
        var primary = GetTree().GetNodesInGroup(Primary).OfType<Control>().FirstOrDefault(c => page == c || page.IsAncestorOf(c));
        // otherwise the first thing to press on the page; a text field would swallow the menu keys
        primary ??= FirstToPress(page);
        if (primary is not null) primary.GrabFocus();
        else if (current is not null && IsInstanceValid(current) && current.IsInsideTree()) current.GrabFocus();
    }

    private static Control? FirstToPress(Node from)
    {
        if (from is Control { Visible: false }) return null;
        if (from is BaseButton { Disabled: false, FocusMode: FocusModeEnum.All } or Slider) return (Control)from;
        foreach (var child in from.GetChildren())
            if (FirstToPress(child) is { } found) return found;
        return null;
    }

    private void DrawStand()
    {
        Clear(_stand);
        if (Stand?.Invoke() is not { } stand) return;
        if (stand.Health is { } health)
        {
            var full = (int)Math.Ceiling(health / 20.0);
            _stand.AddChild(Fact("heart", new Blocks(full, 5, true) { AccessibilityName = $"{texts[new("ui.a11y.health")]}: {full}/5" }));
        }
        if (stand.Money is { } money) _stand.AddChild(Fact("coins", UiTheme.Label(UiFormat.Money(money), UiTheme.NumberSize, true)));
        if (stand.ClockMinutes is { } clock) _stand.AddChild(Fact("clock", UiTheme.Label(UiFormat.Clock(clock), UiTheme.NumberSize, true)));
        if (stand.WorldRuns)
        {
            var runs = UiTheme.Label(texts[new("ui.menu.world_runs")], UiTheme.HelpSize);
            runs.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            runs.CustomMinimumSize = new Vector2(130, 0);
            _stand.AddChild(runs);
        }
    }

    private static HBoxContainer Fact(string icon, Control value)
    {
        var row = UiTheme.Row(10);
        row.AddChild(Icons.Picture(icon, 36));
        value.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        row.AddChild(value);
        return row;
    }

    private string Key(string action, string fallback) => GameInput.Shared?.Glyphs is { } glyphs && glyphs.Of(action) is { } glyph
        ? Glyphs.Word(glyph, key => texts[new(key)]) : fallback;

    private Control Cap(string action, string fallback)
    {
        var cap = UiTheme.KeyCap(Key(action, fallback));
        cap.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        return cap;
    }

    private void DrawHints()
    {
        Clear(_hints);
        // a finger taps what it sees: a bar of buttons to press says nothing
        var panel = _hints.GetParent<Control>();
        panel.Visible = GameInput.Shared is not { Touching: true };
        if (!panel.Visible) return;
        void Hint(string key, params Control[] caps)
        {
            var row = UiTheme.Row(9);
            foreach (var cap in caps) row.AddChild(cap);
            row.AddChild(UiTheme.Label(texts[new(key)], 26, true));
            _hints.AddChild(row);
        }
        Hint("ui.menu.hint.choose", Cap("menu_accept", "Enter"));
        if (model.VisibleParts.Count > 1)
        {
            Hint("ui.menu.hint.part", UiTheme.KeyCap(GameInput.Cap("menu_part_prev", "[", k => texts[new(k)])), UiTheme.KeyCap(GameInput.Cap("menu_part_next", "]", k => texts[new(k)])));
        }
        // next to "Stoppen" the row does not fit and "terug" fell off the screen; the tab keys also stand beside the tabs
        if (!_quit.Visible) Hint("ui.menu.hint.tab", Cap("menu_prev", "Q"), Cap("menu_next", "E"));
        Hint("ui.menu.hint.back", UiTheme.KeyCap(GameInput.Cap("menu_cancel", texts[new("title.keys.esc")], k => texts[new(k)])));
        if (GameInput.Shared?.Device != Controls.InputDevice.Pad) return;
        Control Pad(string action) => UiTheme.KeyCap(GameInput.Cap(action, "", k => texts[new(k)]));
        if (model.Part.Id != "kaart")
        {
            if (!_quit.Visible) Hint("ui.menu.hint.search", Pad("map_self"));
            return;
        }
        Hint("ui.menu.hint.zoom", Pad("map_zoom_out"), Pad("map_zoom_in"));
        Hint("ui.menu.hint.me", Pad("map_self"));
        Hint("ui.menu.hint.wipe", Pad("map_clear"));
        Hint("ui.menu.hint.search", UiTheme.KeyCap("L3"));
    }

    private void OpenSearch()
    {
        _search.Visible = true;
        _search.GrabFocus();
        Touch.ScreenKeyboard.Offer(_search);
    }

    public override void _Notification(int what)
    {
        if (what == NotificationAccessibilityUpdate && GetAccessibilityElement() is { IsValid: true } element)
            AccessibilityServer.UpdateSetRole(element, AccessibilityServer.AccessibilityRole.Dialog);
    }

    public override void _Input(InputEvent happened)
    {
        if (!Visible || GetViewport().GuiGetFocusOwner() is LineEdit) return;
        var step = 0;
        if (happened is InputEventKey { Pressed: true, Echo: false } key)
        {
            if (key.PhysicalKeycode == Godot.Key.Bracketleft) step = -1;
            else if (key.PhysicalKeycode == Godot.Key.Bracketright) step = 1;
            else if (key.PhysicalKeycode == Godot.Key.Slash)
            {
                OpenSearch();
                GetViewport().SetInputAsHandled();
                return;
            }
        }
        // on the map Y brings you back to yourself; L3 searches there
        else if (happened is InputEventJoypadButton { Pressed: true, ButtonIndex: JoyButton.Y } && model.Part.Id != "kaart")
        {
            OpenSearch();
            GetViewport().SetInputAsHandled();
            return;
        }
        if (step == 0) return;
        model.StepPart(step);
        Refresh();
        GetViewport().SetInputAsHandled();
    }

    // The page follows the focus itself, a frame later: following at once, the engine complains about every control
    // that a list inside the page has not scrolled into view yet.
    public override void _EnterTree() => GetViewport().GuiFocusChanged += FollowPage;

    public override void _ExitTree() => GetViewport().GuiFocusChanged -= FollowPage;

    private void FollowPage(Control focused) => GetTree().Connect(SceneTree.SignalName.ProcessFrame, Callable.From(() =>
    {
        if (IsInstanceValid(this) && IsInstanceValid(focused) && focused.IsInsideTree() && _page.IsAncestorOf(focused)) _page.EnsureControlVisible(focused);
    }), (uint)ConnectFlags.OneShot);

    // the right stick scrolls a page that has nothing to walk through
    public override void _Process(double delta)
    {
        if (!Visible) return;
        SizeRail();
        if (GameInput.Shared is not { } input) return;
        var stick = input.RightStick().Y;
        if (Math.Abs(stick) < 0.3) return;
        var scroll = FindScroll(_content) ?? _page;
        scroll.ScrollVertical += (int)(stick * 900 * delta);
    }

    private static ScrollContainer? FindScroll(Node from)
    {
        foreach (var child in from.GetChildren())
        {
            if (child is ScrollContainer { Visible: true } scroll) return scroll;
            if (FindScroll(child) is { } found) return found;
        }
        return null;
    }

    private void Results(string query)
    {
        if (query.Trim().Length == 0)
        {
            Refresh();
            OpenSearch();
            return;
        }
        Clear(_content);
        var found = MenuSearch.Find(Lines(), query);
        if (found.Count == 0) _content.AddChild(UiTheme.Label(texts[new("ui.search.none")]));
        foreach (var line in found) _content.AddChild(UiTheme.Button($"{line.Label}  ·  {line.Place}", () => Choose(line)));
    }

    private void Choose(SearchLine line)
    {
        _search.Text = "";
        _search.ReleaseFocus();
        _search.Visible = false;
        Chosen(line);
    }

    private static void Clear(Container container)
    {
        foreach (var child in container.GetChildren()) { container.RemoveChild(child); child.QueueFree(); }
    }
}
