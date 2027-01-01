using Godot;

namespace Gde.Game.Ui;

/// <summary>What the title screen knows about the saved games.</summary>
/// <param name="Line">The next step of the game played last, or its name; null without a game to continue.</param>
/// <param name="Picture">The world as it was at the last save; null gives the aerial photo.</param>
/// <param name="Games">How many saved games there are.</param>
public sealed record TitleSummary(string? Line, Texture2D? Picture, int Games);

/// <summary>
/// The main menu of route B (ADR 0096): one large photo card "Doorgaan", four tiles beside it, small round buttons
/// for reporting, about and quitting. Over the aerial photo until the world is there.
/// </summary>
public partial class TitleScreen(Texts texts, TitleSummary summary, bool canLoad, string version) : Control
{
    private const string ReportUrl = "https://github.com/NatusPella/GDE-Groningen/issues/new/choose";

    private readonly List<Button> _items = [];
    private readonly List<Action> _chosen = [];
    private TextureRect _photo = null!, _shade = null!;
    private Control? _menu;
    private float _s;
    private int _last, _numbered;
    private bool _world;

    /// <summary>Opens the download of a newer version; null while there is none.</summary>
    public Func<Action?>? Update { get; init; }
    private Control? _back, _logo, _dot;

    /// <summary>Whether the news of this version has not been opened yet.</summary>
    public Func<bool>? Unread { get; init; }
    private bool _sheeted, _newer;
    private double _looked;

    public event Action? ContinueChosen;
    public event Action? NewGameChosen;
    public event Action? SavedGamesChosen;
    public event Action? TogetherChosen;
    public event Action? SettingsChosen;
    public event Action? AboutChosen;
    public event Action? NewsChosen;
    public event Action? QuitChosen;

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        AccessibilityName = texts[new("ui.a11y.title")];
        _photo = TitleArt.Cover(TitleArt.Photo("luchtfoto"));
        AddFull(_photo);
        if (_photo.Texture is null) AddFull(new ColorRect { Color = UiTheme.Backdrop, MouseFilter = MouseFilterEnum.Ignore });
        _shade = TitleArt.Cover(Shade());
        _shade.StretchMode = TextureRect.StretchModeEnum.Scale;
        _shade.Visible = false;
        AddFull(_shade);
        Resized += Build;
        Build();
        Focus();
    }

    /// <summary>The world is on screen behind the menu: the photo makes way, with a soft shade under the menu.</summary>
    public void ShowWorld()
    {
        if (_world || !IsNodeReady()) return;
        _world = true;
        _shade.Visible = true;
        var fade = CreateTween();
        fade.TweenProperty(_photo, "modulate:a", 0f, 1.4);
        foreach (var child in GetChildren())
            if (child is ColorRect back) back.Visible = false;
    }

    /// <summary>A sheet lies over the title screen: the hint line says how to get back.</summary>
    public void Sheeted(bool open)
    {
        _sheeted = open;
        // inert behind the sheet: the pad and the keys stay on the sheet
        foreach (var item in _items) item.FocusMode = open ? FocusModeEnum.None : FocusModeEnum.All;
        if (_back is not null) _back.Visible = open;
        Shrink();
    }

    // under a sheet the wordmark steps back, so that the sheet does not cover it
    private void Shrink()
    {
        if (_logo is not null) _logo.Scale = Vector2.One * (_sheeted ? 0.82f : 1);
    }

    // the answer about a newer version comes a while after the start
    public override void _Process(double delta)
    {
        if (_newer || (_looked += delta) < 1) return;
        _looked = 0;
        if (Update?.Invoke() is null) return;
        _newer = true;
        _s = 0;
        Build();
    }

    public void Focus()
    {
        if (_items.Count > 0) _items[_last].CallDeferred(Control.MethodName.GrabFocus);
    }

    private void AddFull(Control child)
    {
        child.SetAnchorsPreset(LayoutPreset.FullRect);
        AddChild(child);
    }

    private static GradientTexture2D Shade()
    {
        var ink = UiTheme.Ink;
        var gradient = new Gradient
        {
            Offsets = [0f, 0.45f, 0.8f, 1f],
            Colors = [new Color(ink, 0), new Color(ink, 0), new Color(ink, 0.62f), new Color(ink, 0.62f)],
        };
        return new GradientTexture2D { Gradient = gradient, FillFrom = Vector2.Zero, FillTo = new Vector2(0, 1), Width = 4, Height = 256 };
    }

    private int P(float value) => (int)MathF.Round(value * _s);

    // the sizes of route B on 1280 by 720, built again when the window changes
    private void Build()
    {
        var s = TitleArt.Scale(Size);
        if (Size.X <= 0 || (_menu is not null && Math.Abs(s - _s) < 0.01f)) return;
        _s = s;
        var focused = _menu is not null && GetViewport().GuiGetFocusOwner() is Button owner && _items.Contains(owner);
        _menu?.QueueFree();
        _items.Clear();
        _chosen.Clear();
        _menu = new Control { MouseFilter = MouseFilterEnum.Ignore };
        AddFull(_menu);
        // under the sheets the HUD puts on the title (new game, saved games)
        MoveChild(_menu, _shade.GetIndex() + 1);

        var logo = TitleArt.Plate(TitleArt.Logo(texts[new("ui.subtitle")], 1.25f * _s), P(20), P(12), P(5));
        logo.Position = new Vector2(P(56), P(44));
        logo.RotationDegrees = -2;
        _menu.AddChild(logo);
        _logo = logo;
        Shrink();

        var row = UiTheme.Row(P(18));
        row.AnchorTop = row.AnchorBottom = 1;
        row.OffsetLeft = P(56);
        row.OffsetTop = row.OffsetBottom = -P(Controls.GameInput.Shared is { Touching: true } ? 102 : 84);
        row.GrowVertical = GrowDirection.Begin;
        _menu.AddChild(row);
        var canContinue = summary.Line is not null;
        row.AddChild(Held(canContinue));
        if (canContinue) Tile(row, "title.new", "nieuw", () => NewGameChosen?.Invoke());
        if (canLoad && summary.Games > 0) Tile(row, "title.games", "laden", () => SavedGamesChosen?.Invoke());
        Tile(row, "ui.title.together", "samen", () => TogetherChosen?.Invoke());
        Tile(row, "ui.part.instellingen", "instellingen", () => SettingsChosen?.Invoke());
        _numbered = _items.Count;

        var foot = UiTheme.Row(P(12));
        foot.AnchorTop = foot.AnchorBottom = foot.AnchorRight = 1;
        foot.OffsetLeft = P(56);
        foot.OffsetRight = -P(56);
        foot.OffsetTop = foot.OffsetBottom = -P(18);
        foot.GrowVertical = GrowDirection.Begin;
        _menu.AddChild(foot);
        // a fixed address with nothing of the player in it; the browser opens it on this click only
        News(foot);
        Round(foot, "bericht", "title.report", () => OS.ShellOpen(ReportUrl));
        Round(foot, "info", "title.about", () => AboutChosen?.Invoke());
        Round(foot, "aan_uit", "ui.quit", () => QuitChosen?.Invoke());
        if (_newer && Update?.Invoke() is { } download)
        {
            var button = Round(foot, null, "title.update", download);
            var sign = UiKit.Picture("download-simple", P(25), UiTheme.Ink);
            sign.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
            sign.StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered;
            sign.ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize;
            (sign.OffsetLeft, sign.OffsetTop, sign.OffsetRight, sign.OffsetBottom) = (P(12), P(12), -P(12), -P(12));
            button.AddChild(sign);
            UiKit.Pin(button, UiKit.Dot(P(14)), P(14), -P(3));
        }
        var age = UiTheme.Row(P(10));
        age.AddChild(TitleArt.Label(texts[new("title.age")], P(17)));
        age.AddChild(TitleArt.Label(version, P(15), false, TitleArt.SoftInk));
        var chip = TitleArt.Plate(age, P(9), P(4), 0, 2);
        chip.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        foot.AddChild(chip);
        foot.AddChild(new Control { SizeFlagsHorizontal = SizeFlags.ExpandFill, MouseFilter = MouseFilterEnum.Ignore });
        var hints = UiTheme.Row(P(14));
        _hints = hints;
        Caps();
        var hint = TitleArt.Plate(hints, P(12), P(5), P(3));
        hint.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        foot.AddChild(hint);
        hint.Visible = Controls.GameInput.Shared is not { Touching: true };

        _last = Math.Min(_last, _items.Count - 1);
        if (focused) Focus();
    }

    private string Word(string action, string keys) => Controls.GameInput.Cap(action, texts[new(keys)], k => texts[new(k)]);

    private HBoxContainer? _hints;

    // the pad was picked up or put down: only the caps follow, so a button that is being pressed stays
    private void Caps()
    {
        if (_hints is not { } hints || !IsInstanceValid(hints)) return;
        // keys and buttons to choose with say nothing to a finger
        if (hints.GetParent() is Control plate) plate.Visible = Controls.GameInput.Shared is not { Touching: true };
        foreach (var child in hints.GetChildren())
        {
            hints.RemoveChild(child);
            child.QueueFree();
        }
        var pad = Controls.GameInput.Shared?.Glyphs.Device == Controls.InputDevice.Pad;
        var choose = UiTheme.Row(P(8));
        choose.AddChild(pad ? TitleArt.Cap(Word("menu_accept", "title.keys.enter"), _s) : TitleArt.EnterCap(_s, texts[new("title.keys.enter")]));
        choose.AddChild(TitleArt.Label(texts[new("title.keys.choose")], P(16), false));
        hints.AddChild(choose);
        _back = TitleArt.Hint(Word("menu_cancel", "title.keys.esc"), texts[new("title.keys.back")], _s);
        _back.Visible = _sheeted;
        hints.AddChild(_back);
    }

    public override void _EnterTree()
    {
        if (Controls.GameInput.Shared is { } input) input.Changed += Later;
    }

    public override void _ExitTree()
    {
        if (Controls.GameInput.Shared is { } input) input.Changed -= Later;
    }

    private void Later() => Callable.From(() => { if (IsInstanceValid(this) && IsInsideTree()) Caps(); }).CallDeferred();

    private Button Item(Action chosen, Color fill, int radius, Color ring)
    {
        var button = new Button { ClipContents = false, FocusMode = FocusModeEnum.All };
        var normal = TitleArt.Box(fill, P(4), P(3), radius);
        var focus = TitleArt.Box(Colors.Transparent, 0, P(5), radius + P(5));
        focus.BorderColor = ring;
        focus.SetExpandMarginAll(P(5));
        UiTheme.State(button, "normal", normal);
        UiTheme.State(button, "hover", normal);
        UiTheme.State(button, "pressed", TitleArt.Box(fill, 0, P(3), radius));
        UiTheme.State(button, "focus", focus);
        var index = _items.Count;
        button.Pressed += chosen;
        button.MouseEntered += button.GrabFocus;
        button.FocusEntered += () => _last = index;
        _items.Add(button);
        _chosen.Add(chosen);
        return button;
    }

    // the one yellow card: continue where you were, or begin
    private Button Held(bool canContinue)
    {
        var held = Item(() =>
        {
            if (canContinue) ContinueChosen?.Invoke();
            else NewGameChosen?.Invoke();
        }, UiTheme.Yellow, P(12), UiTheme.Green);
        held.CustomMinimumSize = new Vector2(P(430), P(236));
        var picture = TitleArt.Cover(summary.Picture ?? TitleArt.Photo("luchtfoto"));
        picture.Position = new Vector2(P(3), P(3));
        picture.Size = new Vector2(P(424), P(155));
        held.AddChild(picture);
        held.AddChild(new ColorRect { Color = UiTheme.Ink, Position = new Vector2(P(3), P(158)), Size = new Vector2(P(424), P(3)), MouseFilter = MouseFilterEnum.Ignore });

        var band = UiTheme.Row(P(14));
        band.MouseFilter = MouseFilterEnum.Ignore;
        band.Position = new Vector2(P(16), P(161));
        band.Size = new Vector2(P(398), P(72));
        held.AddChild(band);
        band.AddChild(TitleArt.IconRect(canContinue ? "hervat" : "nieuw", P(44)));
        var words = UiTheme.Column(0);
        words.MouseFilter = MouseFilterEnum.Ignore;
        words.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        words.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        words.AddChild(TitleArt.Label(texts[new(canContinue ? "ui.title.continue" : "ui.title.new")], P(34)));
        var line = TitleArt.Label(canContinue ? summary.Line! : texts[new("title.new.about")], P(15), false);
        line.ClipText = true;
        line.TextOverrunBehavior = TextServer.OverrunBehavior.TrimEllipsis;
        words.AddChild(line);
        band.AddChild(words);
        return held;
    }

    private void Tile(Container row, string key, string icon, Action chosen)
    {
        var tile = Item(chosen, UiTheme.Paper, P(10), UiTheme.Green);
        tile.CustomMinimumSize = new Vector2(P(150), P(150));
        tile.SizeFlagsVertical = SizeFlags.ShrinkEnd;
        var inside = UiTheme.Column(P(8));
        inside.Alignment = BoxContainer.AlignmentMode.Center;
        inside.MouseFilter = MouseFilterEnum.Ignore;
        inside.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect, LayoutPresetMode.KeepSize, P(6));
        tile.AddChild(inside);
        inside.AddChild(TitleArt.IconRect(icon, P(58)));
        var label = TitleArt.Label(texts[new(key)], P(21));
        label.HorizontalAlignment = HorizontalAlignment.Center;
        label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        inside.AddChild(label);
        row.AddChild(tile);
    }

    private Button Round(Container row, string? icon, string key, Action chosen)
    {
        var button = Item(chosen, UiTheme.Paper, P(24), UiTheme.Yellow);
        // a thumb needs more than a mouse pointer
        var side = P(Controls.GameInput.Shared is { Touching: true } ? 66 : 48);
        button.CustomMinimumSize = new Vector2(side, side);
        button.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        button.TooltipText = texts[new(key)];
        button.AccessibilityName = texts[new(key)];
        if (icon is not null)
        {
            var rect = TitleArt.IconRect(icon, P(25));
            rect.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
            button.AddChild(rect);
        }
        row.AddChild(button);
        return button;
    }

    // a button with its name on it, so a first player finds it; the dot says there is something unread
    private void News(Container row)
    {
        var button = Item(() => NewsChosen?.Invoke(), UiTheme.Paper, P(24), UiTheme.Yellow);
        var name = TitleArt.Label(texts[new("title.news")], P(17));
        name.HorizontalAlignment = HorizontalAlignment.Center;
        name.VerticalAlignment = VerticalAlignment.Center;
        name.MouseFilter = MouseFilterEnum.Ignore;
        name.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        button.AddChild(name);
        button.CustomMinimumSize = new Vector2(name.GetMinimumSize().X + P(40), P(Controls.GameInput.Shared is { Touching: true } ? 66 : 48));
        button.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        var unread = Unread?.Invoke() == true;
        button.AccessibilityName = texts[new(unread ? "title.news.unread" : "title.news")];
        _dot = unread ? UiKit.Dot(P(14)) : null;
        if (_dot is not null) UiKit.Pin(button, _dot, P(14), -P(3));
        row.AddChild(button);
    }

    public void HideNewsDot()
    {
        if (_dot is not null && IsInstanceValid(_dot)) _dot.Visible = false;
        _dot = null;
    }

    // every arrow steps through everything, 1 to 9 choose, as hoofdmenu.js menuToets does
    public override void _Input(InputEvent happened)
    {
        // another screen on top has the focus: leave its keys alone
        if (!IsVisibleInTree() || GetViewport().GuiGetFocusOwner() is not Button focus || !_items.Contains(focus)) return;
        var at = _items.IndexOf(focus);
        var key = happened is InputEventKey { Pressed: true, Echo: false } k ? k.PhysicalKeycode : Key.None;
        var count = _items.Count;
        if (happened.IsActionPressed("ui_left") || happened.IsActionPressed("ui_up") || key is Key.W or Key.A) _items[(at + count - 1) % count].GrabFocus();
        else if (happened.IsActionPressed("ui_right") || happened.IsActionPressed("ui_down") || key is Key.S or Key.D) _items[(at + 1) % count].GrabFocus();
        else if (key == Key.Home) _items[0].GrabFocus();
        else if (key == Key.End) _items[^1].GrabFocus();
        // never quit or open the browser by a number
        else if (key is >= Key.Key1 and <= Key.Key9 && (int)(key - Key.Key1) is var i && i < _numbered) _chosen[i]();
        else return;
        GetViewport().SetInputAsHandled();
    }
}
