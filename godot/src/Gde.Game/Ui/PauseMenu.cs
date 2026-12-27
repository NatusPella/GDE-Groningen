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
    private const float Triggered = 0.5f;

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
        ["winkels"] = "storefront", ["woningen"] = "buildings", ["club"] = "soccer-ball", ["tekoop"] = "receipt",
        ["bij_je"] = "backpack", ["kleding"] = "t-shirt", ["garage"] = "garage", ["samen"] = "users",
        ["spelers"] = "users-three", ["uitnodigen"] = "plus", ["sessie"] = "newspaper", ["opslaan"] = "floppy-disk",
        ["instellingen"] = "sliders-horizontal", ["besturing"] = "keyboard", ["cheats"] = "dice-five", ["over"] = "info",
    };

    private Control _stage = null!;
    private HBoxContainer _bar = null!, _stand = null!, _hints = null!;
    private VBoxContainer _side = null!, _content = null!;
    private ScrollContainer _rail = null!;
    private PanelContainer _railSheet = null!;
    private Button _resume = null!, _quit = null!;
    private LineEdit _search = null!;
    private Control _full = null!, _short = null!;
    // "Hele menu" was chosen while a job runs
    private bool _whole;
    private int _trigger;

    public Func<string, Control> Page { get; set; } = _ => new Control();
    public Func<List<SearchLine>> Lines { get; set; } = () => [];
    public Action<SearchLine> Chosen { get; set; } = _ => { };
    public Func<MenuStand>? Stand { get; set; }
    public Action? Resume { get; set; }
    public Action? Quit { get; set; }
    public Func<ShortPause?>? Short { get; set; }

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        Visible = false;
        var shade = new ColorRect { Color = new Color(UiTheme.Ink, 0.6f) };
        shade.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        AddChild(shade);
        _stage = new Control { MouseFilter = MouseFilterEnum.Ignore };
        AddChild(_stage);
        var margin = new MarginContainer();
        margin.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        foreach (var (side, size) in new[] { ("margin_left", 56), ("margin_right", 56), ("margin_top", 32), ("margin_bottom", 24) })
            margin.AddThemeConstantOverride(side, size);
        _stage.AddChild(margin);
        _full = margin;
        _short = new Control { MouseFilter = MouseFilterEnum.Ignore, Visible = false };
        _short.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        _stage.AddChild(_short);
        var column = UiTheme.Column(16);
        margin.AddChild(column);

        var top = UiTheme.Row(8);
        _bar = UiTheme.Row(4);
        _bar.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        _stand = UiTheme.Row(20);
        top.AddChild(_bar);
        top.AddChild(new VSeparator());
        top.AddChild(_stand);
        var strip = new PanelContainer();
        strip.AddChild(top);
        column.AddChild(strip);

        var body = UiTheme.Row(16);
        body.SizeFlagsVertical = SizeFlags.ExpandFill;
        column.AddChild(body);
        _railSheet = new PanelContainer();
        _rail = new ScrollContainer { FollowFocus = true, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, CustomMinimumSize = new Vector2(156, 0) };
        _side = UiTheme.Column(8);
        _side.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        // room for the hard shadows of the buttons inside the scroll
        var inset = new MarginContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        inset.AddThemeConstantOverride("margin_right", 6);
        inset.AddThemeConstantOverride("margin_bottom", 6);
        inset.AddChild(_side);
        _rail.AddChild(inset);
        _railSheet.AddChild(_rail);
        body.AddChild(_railSheet);
        var sheet = new PanelContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill, SizeFlagsVertical = SizeFlags.ExpandFill };
        body.AddChild(sheet);
        _content = UiTheme.Column(12);
        sheet.AddChild(_content);

        var foot = UiTheme.Row(16);
        column.AddChild(foot);
        _resume = new Button { Icon = Icons.Get("play", 24), FocusMode = FocusModeEnum.All };
        _resume.Pressed += () => Resume?.Invoke();
        foot.AddChild(_resume);
        _quit = new Button { Icon = Icons.Get("x-circle", 24) };
        _quit.Pressed += () => Quit?.Invoke();
        foot.AddChild(_quit);
        _search = new LineEdit
        {
            PlaceholderText = texts[new("ui.search")], CustomMinimumSize = new Vector2(300, 0), MaxLength = 40,
            RightIcon = Icons.Get("magnifying-glass", 24),
        };
        _search.TextChanged += Results;
        _search.TextSubmitted += query => { if (MenuSearch.Find(Lines(), query, 1) is [var first]) Choose(first); };
        foot.AddChild(_search);
        foot.AddChild(new Control { SizeFlagsHorizontal = SizeFlags.ExpandFill, MouseFilter = MouseFilterEnum.Ignore });
        _hints = UiTheme.Row(8);
        var hints = new PanelContainer();
        hints.AddChild(_hints);
        foot.AddChild(hints);
        Resized += Fit;
        Fit();
    }

    private void Fit()
    {
        if (Size.X <= 0 || Size.Y <= 0) return;
        var scale = Math.Min(1, Math.Min(Size.X / MinWide, Size.Y / MinHigh));
        _stage.Scale = new Vector2(scale, scale);
        _stage.Size = Size / scale;
    }

    /// <summary>Rebuilds from the model and puts the focus on the primary action of the page.</summary>
    public void Refresh()
    {
        // Refresh before the first page: the stand and the pages are wired by then
        var opened = model.IsOpen && !Visible;
        Visible = model.IsOpen;
        if (!model.IsOpen)
        {
            _whole = false;
            return;
        }
        Fit();
        var job = !_whole && model.Tab.Id == "nu" && model.Part.Id == "nu" ? Short?.Invoke() : null;
        _full.Visible = job is null;
        _short.Visible = job is not null;
        if (job is not null)
        {
            DrawShort(job);
            return;
        }
        _whole = true;
        _search.Text = "";
        var part = model.Part.Id;

        Clear(_bar);
        _bar.AddChild(Cap("menu_prev", "Q"));
        Button? current = null;
        foreach (var tab in model.VisibleTabs)
        {
            var on = tab == model.Tab;
            var button = UiTheme.Sign(TabIcons[tab.Id], texts[tab.Label], () => { model.Select(tab.Id); Refresh(); }, on, 34);
            if (!on) UiTheme.Flat(button);
            button.AutowrapMode = TextServer.AutowrapMode.Off;
            button.CustomMinimumSize = new Vector2(132, 84);
            button.SizeFlagsHorizontal = SizeFlags.ExpandFill;
            _bar.AddChild(button);
            if (on) current = button;
        }
        _bar.AddChild(Cap("menu_next", "E"));

        Clear(_side);
        _railSheet.Visible = model.VisibleParts.Count > 1;
        foreach (var item in model.VisibleParts)
        {
            var on = item == model.Part;
            var button = UiTheme.Sign(PartIcons[item.Id], texts[item.Label], () => { model.Select(model.Tab.Id, item.Id); Refresh(); }, on, 26, 18);
            button.CustomMinimumSize = new Vector2(140, 66);
            _side.AddChild(button);
            if (on && _railSheet.Visible) current = button;
        }

        Clear(_content);
        // the picture page and the map speak for themselves
        if (part is not ("nu" or "kaart")) _content.AddChild(UiTheme.Title(PartIcons[part], texts[model.Part.Label]));
        var page = Page(part);
        page.SizeFlagsVertical = SizeFlags.ExpandFill;
        _content.AddChild(page);
        // one place per fact: the picture page has its own way back into the game
        _resume.Visible = part != "nu";
        _resume.Text = texts[new("ui.menu.resume")];
        _quit.Visible = model.Tab.Id == "systeem";
        _quit.Text = texts[new("ui.quit")];
        DrawStand();
        DrawHints();
        Callable.From(() => Focus(page, current)).CallDeferred();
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

    // route B: during a job Esc gives a small sheet; the whole menu is one button further
    private void DrawShort(ShortPause job)
    {
        foreach (var child in _short.GetChildren()) { _short.RemoveChild(child); child.QueueFree(); }
        var column = UiTheme.Column(12);
        column.CustomMinimumSize = new Vector2(480, 0);
        column.AddChild(UiTheme.Title(job.Icon, job.Title));
        if (job.Line.Length > 0)
        {
            var line = UiTheme.Label(job.Line);
            line.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            column.AddChild(line);
        }
        var resume = UiTheme.Button(texts[new("ui.menu.resume")], () => Resume?.Invoke(), true);
        resume.Icon = Icons.Get("play", 26);
        column.AddChild(resume);
        var keys = UiTheme.Button(texts[new("ui.part.besturing")], () => Whole("systeem", "besturing"));
        keys.Icon = Icons.Get("keyboard", 26);
        column.AddChild(keys);
        // stopping loses the job: it asks once more
        var stop = new Button { Text = texts[new("ui.menu.stop_job")], Icon = Icons.Get("x-circle", 26) };
        stop.AddThemeColorOverride("font_color", UiTheme.Pink);
        var sure = false;
        stop.Pressed += () =>
        {
            if (!sure)
            {
                sure = true;
                stop.Text = texts[new("ui.menu.stop_sure")];
                return;
            }
            job.Stop();
            Resume?.Invoke();
        };
        column.AddChild(stop);
        var whole = UiTheme.Button(texts[new("ui.menu.whole")], () => Whole("nu", "nu"));
        column.AddChild(whole);
        foreach (var button in column.GetChildren().OfType<Button>()) button.SizeFlagsHorizontal = SizeFlags.Fill;
        var card = UiTheme.Card(column);
        card.Position = new Vector2(56, 56);
        _short.AddChild(card);
        resume.CallDeferred(Control.MethodName.GrabFocus);
    }

    private void Whole(string tab, string part)
    {
        _whole = true;
        model.Select(tab, part);
        Refresh();
    }

    private void DrawStand()
    {
        Clear(_stand);
        if (Stand?.Invoke() is not { } stand) return;
        if (stand.Health is { } health) _stand.AddChild(Fact("heart", new Blocks((int)Math.Ceiling(health / 20.0), 5)));
        if (stand.Money is { } money) _stand.AddChild(Fact("coins", UiTheme.Label(UiFormat.Money(money), UiTheme.NumberSize, true)));
        if (stand.ClockMinutes is { } clock) _stand.AddChild(Fact("clock", UiTheme.Label(UiFormat.Clock(clock), UiTheme.NumberSize, true)));
        if (stand.WorldRuns)
        {
            var runs = UiTheme.Label(texts[new("ui.menu.world_runs")], UiTheme.HelpSize);
            runs.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            runs.CustomMinimumSize = new Vector2(100, 0);
            _stand.AddChild(runs);
        }
    }

    private static HBoxContainer Fact(string icon, Control value)
    {
        var row = UiTheme.Row(8);
        row.AddChild(Icons.Picture(icon, 26));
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
        void Hint(string key, params Control[] caps)
        {
            foreach (var cap in caps) _hints.AddChild(cap);
            _hints.AddChild(UiTheme.Label(texts[new(key)], UiTheme.HelpSize));
        }
        Hint("ui.menu.hint.choose", Cap("menu_accept", "Enter"));
        if (model.VisibleParts.Count > 1)
        {
            var pad = GameInput.Shared?.Device == Controls.InputDevice.Pad;
            Hint("ui.menu.hint.part", UiTheme.KeyCap(pad ? "LT" : "["), UiTheme.KeyCap(pad ? "RT" : "]"));
        }
        Hint("ui.menu.hint.tab", Cap("menu_prev", "Q"), Cap("menu_next", "E"));
        Hint("ui.menu.hint.back", Cap("menu_cancel", "Esc"));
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
                _search.GrabFocus();
                GetViewport().SetInputAsHandled();
                return;
            }
        }
        // the triggers step the parts, once per pull
        else if (happened is InputEventJoypadMotion { Axis: JoyAxis.TriggerLeft or JoyAxis.TriggerRight } pull)
        {
            var side = pull.Axis == JoyAxis.TriggerLeft ? -1 : 1;
            if (pull.AxisValue > Triggered && _trigger != side) step = _trigger = side;
            else if (pull.AxisValue <= Triggered && _trigger == side) _trigger = 0;
        }
        if (step == 0) return;
        model.StepPart(step);
        Refresh();
        GetViewport().SetInputAsHandled();
    }

    // the right stick scrolls a page that has nothing to walk through
    public override void _Process(double delta)
    {
        if (!Visible || GameInput.Shared is not { } input) return;
        var stick = input.RightStick().Y;
        if (Math.Abs(stick) < 0.3 || FindScroll(_content) is not { } scroll) return;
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
            _search.CallDeferred(Control.MethodName.GrabFocus);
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
        Chosen(line);
    }

    private static void Clear(Container container)
    {
        foreach (var child in container.GetChildren()) { container.RemoveChild(child); child.QueueFree(); }
    }
}
