using Godot;

namespace Gde.Game.Ui;

/// <summary>What the title screen knows about the saved games.</summary>
/// <param name="Line">The next step of the game played last, or its name; null without a game to continue.</param>
/// <param name="Picture">The world as it was at the last save; null gives the aerial photo.</param>
/// <param name="Games">How many saved games there are.</param>
public sealed record TitleSummary(string? Line, Texture2D? Picture, int Games);

/// <summary>
/// The main menu of ADR 0096 (launchchoiceui.js, hoofdmenu.js): one large photo card "Doorgaan", tiles for the other
/// ways in, small round buttons for quitting and reporting. Over the aerial photo until the world is there.
/// </summary>
public partial class TitleScreen(Texts texts, TitleSummary summary, bool canLoad, string version) : Control
{
    private const string ReportUrl = "https://github.com/NatusPella/GDE-Groningen/issues/new/choose";

    private readonly List<Button> _items = [];
    private readonly List<Action> _chosen = [];
    private TextureRect _photo = null!, _thumb = null!, _shade = null!;
    private MarginContainer _margin = null!;
    private Button _held = null!;
    private VBoxContainer _heldBody = null!;
    private readonly List<Button> _tiles = [];
    private Button _first = null!;
    private int _last;
    private bool _world;

    public event Action? ContinueChosen;
    public event Action? NewGameChosen;
    public event Action? SavedGamesChosen;
    public event Action? TogetherChosen;
    public event Action? SettingsChosen;
    public event Action? QuitChosen;

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        _photo = TitleArt.Cover(TitleArt.Photo("luchtfoto"));
        AddFull(_photo);
        if (_photo.Texture is null) AddFull(new ColorRect { Color = UiTheme.Backdrop, MouseFilter = MouseFilterEnum.Ignore });
        _shade = TitleArt.Cover(Shade());
        _shade.StretchMode = TextureRect.StretchModeEnum.Scale;
        _shade.Visible = false;
        AddFull(_shade);

        _margin = new MarginContainer();
        AddFull(_margin);
        var column = UiTheme.Column(14);
        column.MouseFilter = MouseFilterEnum.Ignore;
        _margin.AddChild(column);
        var logo = TitleArt.Plate(TitleArt.Logo(texts[new("ui.subtitle")]), 30, 20, 5);
        logo.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;
        logo.RotationDegrees = -1.5f;
        column.AddChild(logo);
        column.AddChild(new Control { SizeFlagsVertical = SizeFlags.ExpandFill, MouseFilter = MouseFilterEnum.Ignore });

        var row = UiTheme.Row(16);
        column.AddChild(row);
        var canContinue = summary.Line is not null;
        row.AddChild(Held(canContinue));
        if (canContinue) Tile(row, "title.new", "nieuw", () => NewGameChosen?.Invoke());
        if (canLoad && summary.Games > 0) Tile(row, "title.games", "laden", () => SavedGamesChosen?.Invoke());
        Tile(row, "ui.title.together", "samen", () => TogetherChosen?.Invoke());
        Tile(row, "ui.part.instellingen", "instellingen", () => SettingsChosen?.Invoke());

        var foot = UiTheme.Row(14);
        column.AddChild(foot);
        Round(foot, "uitgang", "ui.quit", () => QuitChosen?.Invoke());
        // a fixed address with nothing of the player in it; the browser opens it on this click only
        Round(foot, "bericht", "title.report", () => OS.ShellOpen(ReportUrl));
        var age = UiTheme.Row(10);
        age.AddChild(TitleArt.Label("18", 20));
        age.AddChild(TitleArt.Label(version, 18, false, TitleArt.SoftInk));
        var chip = TitleArt.Plate(age, 14, 4, 0, 2);
        chip.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        foot.AddChild(chip);
        foot.AddChild(new Control { SizeFlagsHorizontal = SizeFlags.ExpandFill, MouseFilter = MouseFilterEnum.Ignore });
        var hints = UiTheme.Row(18);
        foreach (var (keys, word) in new[] { ("title.keys.arrows", "title.keys.choose"), ("title.keys.enter", "title.keys.do") })
        {
            var hint = UiTheme.Row(8);
            hint.AddChild(UiTheme.KeyCap(texts[new(keys)]));
            hint.AddChild(TitleArt.Label(texts[new(word)], 20, false));
            hints.AddChild(hint);
        }
        var plate = TitleArt.Plate(hints, 18, 8, 3);
        plate.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        foot.AddChild(plate);

        _first = _items[0];
        Resized += Fit;
        Fit();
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

    public void Focus() => _items[_last].CallDeferred(Control.MethodName.GrabFocus);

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

    private Button Item(Action chosen, Color fill)
    {
        var button = new Button { ClipContents = false, FocusMode = FocusModeEnum.All };
        var normal = TitleArt.Box(fill);
        var focus = TitleArt.Box(Colors.Transparent, 0, 5, 14);
        focus.BorderColor = UiTheme.Green;
        focus.SetExpandMarginAll(5);
        button.AddThemeStyleboxOverride("normal", normal);
        button.AddThemeStyleboxOverride("hover", normal);
        button.AddThemeStyleboxOverride("pressed", TitleArt.Box(fill, 0));
        button.AddThemeStyleboxOverride("focus", focus);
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
        _held = Item(() =>
        {
            if (canContinue) ContinueChosen?.Invoke();
            else NewGameChosen?.Invoke();
        }, UiTheme.Yellow);
        _thumb = TitleArt.Cover(summary.Picture ?? TitleArt.Photo("luchtfoto"));
        _thumb.Position = new Vector2(3, 3);
        _held.AddChild(_thumb);
        _heldBody = UiTheme.Column(0);
        _heldBody.MouseFilter = MouseFilterEnum.Ignore;
        _held.AddChild(_heldBody);
        var head = UiTheme.Row(10);
        head.AddChild(TitleArt.IconRect(canContinue ? "hervat" : "nieuw", 34));
        head.AddChild(TitleArt.Label(texts[new(canContinue ? "ui.title.continue" : "ui.title.new")], 40));
        head.AddChild(new Control { SizeFlagsHorizontal = SizeFlags.ExpandFill, MouseFilter = MouseFilterEnum.Ignore });
        head.AddChild(UiTheme.KeyCap(texts[new("title.keys.enter")]));
        _heldBody.AddChild(head);
        var line = TitleArt.Label(canContinue ? summary.Line! : texts[new("title.new.about")], 20, false);
        line.ClipText = true;
        line.TextOverrunBehavior = TextServer.OverrunBehavior.TrimEllipsis;
        _heldBody.AddChild(line);
        return _held;
    }

    private void Tile(Container row, string key, string icon, Action chosen)
    {
        var tile = Item(chosen, UiTheme.Paper);
        tile.SizeFlagsVertical = SizeFlags.ShrinkEnd;
        var inside = UiTheme.Column(12);
        inside.Alignment = BoxContainer.AlignmentMode.Center;
        inside.MouseFilter = MouseFilterEnum.Ignore;
        inside.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect, LayoutPresetMode.KeepSize, 8);
        tile.AddChild(inside);
        inside.AddChild(TitleArt.IconRect(icon, 64));
        var label = TitleArt.Label(texts[new(key)], 28);
        label.HorizontalAlignment = HorizontalAlignment.Center;
        label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        label.AddThemeConstantOverride("line_spacing", -6);
        inside.AddChild(label);
        row.AddChild(tile);
        _tiles.Add(tile);
    }

    private void Round(Container row, string icon, string key, Action chosen)
    {
        var button = Item(chosen, UiTheme.Paper);
        foreach (var state in new[] { "normal", "hover" }) button.AddThemeStyleboxOverride(state, TitleArt.Box(UiTheme.Paper, 3, 3, 28));
        var focus = TitleArt.Box(Colors.Transparent, 0, 5, 33);
        focus.BorderColor = UiTheme.Yellow;
        focus.SetExpandMarginAll(5);
        button.AddThemeStyleboxOverride("focus", focus);
        button.CustomMinimumSize = new Vector2(52, 52);
        button.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        button.TooltipText = texts[new(key)];
        button.AccessibilityName = texts[new(key)];
        var rect = TitleArt.IconRect(icon, 26);
        rect.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        button.AddChild(rect);
        row.AddChild(button);
    }

    // the sizes of launchchoiceui's grid: 4 vw at the sides, the card 31 rem wide, its picture 28 vh, the tiles 14 rem
    private void Fit()
    {
        var size = Size;
        if (size.X <= 0 || _held is null) return;
        _margin.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        foreach (var (side, value) in new[] { ("margin_left", size.X * 0.04f), ("margin_right", size.X * 0.04f), ("margin_top", size.Y * 0.05f), ("margin_bottom", size.Y * 0.04f) })
            _margin.AddThemeConstantOverride(side, (int)value);
        var card = MathF.Min(496, size.X * 0.4f);
        var picture = MathF.Round(size.Y * 0.28f);
        const float Body = 96;
        _held.CustomMinimumSize = new Vector2(card, picture + Body);
        _thumb.Size = new Vector2(card - 6, picture);
        _heldBody.Position = new Vector2(16, picture + 10);
        _heldBody.Size = new Vector2(card - 32, Body - 16);
        var free = size.X * 0.92f - card - 16 * _tiles.Count;
        var tile = MathF.Floor(MathF.Min(224, free / Math.Max(1, _tiles.Count)));
        foreach (var button in _tiles) button.CustomMinimumSize = new Vector2(tile, MathF.Min(224, picture + Body));
    }

    // every arrow steps through everything, 1 to 9 choose, as hoofdmenu.js menuToets does
    public override void _Input(InputEvent happened)
    {
        var at = _items.IndexOf(GetViewport().GuiGetFocusOwner() as Button ?? _first);
        // another screen on top has the focus: leave its keys alone
        if (!IsVisibleInTree() || at < 0 || GetViewport().GuiGetFocusOwner() is not Button focus || !_items.Contains(focus)) return;
        var key = happened is InputEventKey { Pressed: true, Echo: false } k ? k.PhysicalKeycode : Key.None;
        var count = _items.Count;
        if (happened.IsActionPressed("ui_left") || happened.IsActionPressed("ui_up") || key is Key.W or Key.A) _items[(at + count - 1) % count].GrabFocus();
        else if (happened.IsActionPressed("ui_right") || happened.IsActionPressed("ui_down") || key is Key.S or Key.D) _items[(at + 1) % count].GrabFocus();
        else if (key == Key.Home) _items[0].GrabFocus();
        else if (key == Key.End) _items[^1].GrabFocus();
        // never quit or open the browser by a number
        else if (key is >= Key.Key1 and <= Key.Key9 && (int)(key - Key.Key1) is var i && i < 1 + _tiles.Count) _chosen[i]();
        else return;
        GetViewport().SetInputAsHandled();
    }
}
