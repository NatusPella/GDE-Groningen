using Gde.Combat;
using Gde.Core;
using Gde.Game.Settings;
using Gde.Settings;
using Godot;

using Gde.Ui;

namespace Gde.Game.Ui;

/// <summary>A sheet over the title screen (.vel): at the bottom, under the wordmark, with a heading and a round close.</summary>
public partial class TitleSheet : PanelContainer
{
    private readonly Button _close;

    public VBoxContainer Body { get; }

    public TitleSheet() : this("", () => { }) { }

    public TitleSheet(string heading, Action closed, int side = 84)
    {
        (AnchorLeft, AnchorRight, AnchorTop, AnchorBottom) = (0, 1, 1, 1);
        (OffsetLeft, OffsetRight, OffsetTop, OffsetBottom) = (side, -side, -126, -126);
        GrowVertical = GrowDirection.Begin;
        var box = UiTheme.Sheet(UiTheme.Paper, 7);
        box.ContentMarginLeft = box.ContentMarginRight = 42;
        box.ContentMarginTop = box.ContentMarginBottom = 36;
        UiTheme.Panel(this, box);
        var column = UiTheme.Column(27);
        AddChild(column);

        var head = UiTheme.Row(21);
        var title = UiTheme.Label(heading, UiTheme.HeadingSize, true);
        title.ThemeTypeVariation = UiTheme.Misprint;
        title.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        head.AddChild(title);
        _close = new Button { CustomMinimumSize = new Vector2(72, 72), SizeFlagsVertical = SizeFlags.ShrinkCenter, AccessibilityName = Texts.Load()[new("ui.a11y.close")] };
        var round = UiTheme.Sheet(UiTheme.Paper, 5);
        round.SetCornerRadiusAll(36);
        foreach (var state in new[] { "normal", "hover", "pressed" }) UiTheme.State(_close, state, round);
        var cross = UiKit.Picture("x", 36, UiTheme.Ink);
        cross.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        cross.StretchMode = TextureRect.StretchModeEnum.KeepCentered;
        _close.AddChild(cross);
        _close.Pressed += closed;
        head.AddChild(_close);
        column.AddChild(head);

        Body = UiTheme.Column(18);
        column.AddChild(Body);
    }

    public void FocusClose() => _close.CallDeferred(Control.MethodName.GrabFocus);
}

/// <summary>
/// The screen between "Nieuw spel" and the character creator: how hard, as three tiles. Where to live is behind
/// "Zelf instellen"; all start at the standard.
/// </summary>
public partial class NewGameScreen : TitleSheet
{
    private readonly NewGame _choices;
    private readonly Texts _texts;
    private readonly SettingsStore? _settings;
    private VBoxContainer _lines = null!;

    public event Action? Started;

    public NewGameScreen() : this(null!, null!) { }

    public NewGameScreen(NewGame choices, Texts texts, Action? cancelled = null, SettingsStore? settings = null)
        : base(texts?[new TextKey("ui.e.new.title")] ?? "", cancelled ?? (() => { }), 435) =>
        (_choices, _texts, _settings) = (choices, texts!, settings);

    public override void _Ready()
    {
        Fit();
        GetViewport().SizeChanged += Fit;
        Tiles();
    }

    public override void _ExitTree() => GetViewport().SizeChanged -= Fit;

    // the three tiles need their width: in a small window the sheet takes it from its side margins
    private void Fit()
    {
        var side = Math.Clamp((GetViewportRect().Size.X - TilesWide * UiTheme.TextFactor) / 2, 24, 435);
        (OffsetLeft, OffsetRight) = (side, -side);
    }

    private const float TilesWide = 1050;

    private string T(string key) => _texts[new(key)];

    private void Tiles()
    {
        Clear(Body);
        var row = UiTheme.Row(24);
        Body.AddChild(row);
        var tiles = new List<Control>();
        foreach (var (level, icon, bars) in new[] { (Difficulty.Ontspannen, "sun", 1), (Difficulty.Standaard, "bicycle", 2), (Difficulty.Uitdagend, "lightning", 3) })
        {
            var tile = Tile(level, icon, bars);
            row.AddChild(tile);
            tiles.Add(tile);
            if (level == _choices.Difficulty) tile.CallDeferred(Control.MethodName.GrabFocus);
        }
        var more = UiTheme.Row(21);
        more.AddChild(UiKit.Knob("sliders-horizontal", T("ui.e.new.own"), Own));
        if (_settings is not null)
        {
            Access(more, "ui.new.access.text", s => s.TextSize != TextSize.Normal, (s, on) => s with { TextSize = on ? TextSize.Larger : TextSize.Normal });
            Access(more, "ui.new.access.calm", s => s.ReduceMotion, (s, on) => s with { ReduceMotion = on, ReduceFlash = on });
            Access(more, "ui.new.access.read", s => s.Narration, (s, on) => s with { Narration = on });
        }
        Body.AddChild(more);
        // left and right stay on the tiles: the engine would jump to the row below
        for (var i = 0; i < tiles.Count; i++)
        {
            tiles[i].FocusNeighborLeft = tiles[i].GetPathTo(tiles[(i + tiles.Count - 1) % tiles.Count]);
            tiles[i].FocusNeighborRight = tiles[i].GetPathTo(tiles[(i + 1) % tiles.Count]);
        }
    }

    // for this machine and at once; the rest stands under Instellingen
    private void Access(Container row, string key, Func<GameSettings, bool> on, Func<GameSettings, bool, GameSettings> set)
    {
        var button = UiTheme.Button("", () => { });
        void Say() => button.Text = string.Format(T(on(_settings!.Current) ? "ui.new.access.on" : "ui.new.access.off"), T(key));
        button.Pressed += () =>
        {
            _settings!.Set(s => set(s, !on(s)));
            Say();
        };
        Say();
        row.AddChild(button);
    }

    private Button Tile(Difficulty level, string icon, int bars)
    {
        var button = new Button { CustomMinimumSize = new Vector2(0, 405), SizeFlagsHorizontal = SizeFlags.ExpandFill };
        if (level == _choices.Difficulty)
            foreach (var state in new[] { "normal", "hover", "pressed" }) UiTheme.State(button, state, UiTheme.Chosen(6));
        var column = UiTheme.Column(21);
        column.Alignment = BoxContainer.AlignmentMode.Center;
        column.MouseFilter = MouseFilterEnum.Ignore;
        button.AddChild(column);
        column.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        column.AddChild(Centred(UiKit.Picture(icon, 66, UiTheme.Ink)));
        var name = UiTheme.Label(T($"combatui.difficulty.{level.ToString().ToLowerInvariant()}"), 39, true);
        name.HorizontalAlignment = HorizontalAlignment.Center;
        column.AddChild(name);
        var meters = UiTheme.Column(14);
        meters.MouseFilter = MouseFilterEnum.Ignore;
        meters.SizeFlagsHorizontal = SizeFlags.ShrinkCenter;
        column.AddChild(meters);
        foreach (var (sign, what) in new[] { ("clock", "ui.e.new.time"), ("siren", "ui.e.new.police"), ("car", "ui.e.new.traffic") })
        {
            var meter = UiTheme.Row(12);
            meter.MouseFilter = MouseFilterEnum.Ignore;
            meter.AccessibilityName = $"{T(what)}: {bars}/3";
            meter.AddChild(UiKit.Picture(sign, 39, UiTheme.Ink));
            for (var i = 0; i < 3; i++) meter.AddChild(Block(i < bars));
            meters.AddChild(meter);
        }
        button.Pressed += () =>
        {
            _choices.Difficulty = level;
            Started?.Invoke();
        };
        UiMotion.Pressable(button);
        return button;
    }

    private static Control Block(bool full)
    {
        var block = new Panel { CustomMinimumSize = new Vector2(33, 24), SizeFlagsVertical = SizeFlags.ShrinkCenter, MouseFilter = MouseFilterEnum.Ignore };
        var box = new PrintBox { BgColor = full ? UiTheme.Ink : UiTheme.Paper, BorderColor = UiTheme.Ink };
        box.SetBorderWidthAll(3);
        box.SetCornerRadiusAll(5);
        UiTheme.Panel(block, box);
        if (!full) UiKit.Raster(block, 3);
        return block;
    }

    private static Control Centred(Control child)
    {
        child.SizeFlagsHorizontal = SizeFlags.ShrinkCenter;
        return child;
    }

    // "Zelf instellen": everything that can be chosen, one line each
    private void Own()
    {
        Clear(Body);
        var scroll = new ScrollContainer { CustomMinimumSize = new Vector2(0, 450), FollowFocus = true };
        Body.AddChild(scroll);
        _lines = UiTheme.Column(10);
        scroll.AddChild(_lines);
        var buttons = UiTheme.Row(21);
        Body.AddChild(buttons);
        var start = UiTheme.Button(T("ui.new.next"), () => Started?.Invoke(), true);
        buttons.AddChild(start);
        buttons.AddChild(UiTheme.Button(T("ui.back"), Tiles));
        Lines(-1);
        start.CallDeferred(Control.MethodName.GrabFocus);
    }

    private static void Clear(Container container)
    {
        foreach (var child in container.GetChildren()) { container.RemoveChild(child); child.QueueFree(); }
    }

    private void Lines(int focus)
    {
        Clear(_lines);
        Line(focus, "combatui.settings.difficulty", $"combatui.difficulty.{_choices.Difficulty.ToString().ToLowerInvariant()}",
            () => _choices.Difficulty = (Difficulty)(((int)_choices.Difficulty + 1) % 3));
        Line(focus, "ui.new.home", $"ui.home.{_choices.Home}", _choices.NextHome);
        var about = UiTheme.Label(T($"ui.home.{_choices.Home}.info"), UiTheme.HelpSize);
        about.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        about.CustomMinimumSize = new Vector2(616, 0);
        _lines.AddChild(about);
    }

    // one line per choice; pressing steps to the next option
    private void Line(int focus, string label, string value, Action next)
    {
        var index = _lines.GetChildCount();
        var line = UiTheme.Row(16);
        var name = UiTheme.Label(T(label));
        name.CustomMinimumSize = new Vector2(320, 0);
        line.AddChild(name);
        var button = UiTheme.Button(T(value), () => { next(); Lines(index); });
        button.CustomMinimumSize = new Vector2(280, 0);
        line.AddChild(button);
        _lines.AddChild(line);
        if (index == focus) button.CallDeferred(Control.MethodName.GrabFocus);
    }
}
