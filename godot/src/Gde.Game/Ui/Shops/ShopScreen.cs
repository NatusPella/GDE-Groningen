using Gde.Core;
using Godot;

namespace Gde.Game.Ui.Shops;

/// <summary>
/// The counter of a shop, a dealer, a workshop or the garage of one player: a shelf of pictured tiles with the
/// chosen one large beside it, or for vehicles the model on a podium with the row under it. Self-contained; the
/// owner adds it to a CanvasLayer, gives it texts and a way to send commands, and passes the simulation events
/// after each step. It never pauses the game: in multiplayer the world goes on.
/// </summary>
public partial class ShopScreen : Control
{
    private const int DetailWide = 480, DealerWide = 495, Columns = 5;

    private readonly ShopBook _book;
    private readonly ShopCounter _counter;
    private readonly Func<TextKey, string> _text;
    private readonly Action<ICommand> _send;
    private Func<Screen>? _source;
    private Func<IEvent, Line?>? _answers;
    private string _icon = "storefront";
    private Screen? _screen;
    private int _section;
    private string? _selected, _focusedAction;
    private ShopFrame _frame = null!;
    private MarginContainer? _detail, _podium;
    private Control? _stage;
    private readonly Dictionary<string, Button> _tiles = [];
    private readonly Dictionary<string, Button> _actions = [];

    public ShopScreen(ShopBook book, PlayerId player, Func<TextKey, string> text, Action<ICommand> send)
    {
        (_book, _counter, _text, _send) = (book, new ShopCounter(player), text, send);
        Visible = false;
    }

    public event Action? Closed;

    public bool IsOpen => Visible;

    public void OpenShop(string shop) => Open(() => _book.Shop(_counter.Player, shop), SignOf(shop));

    public void OpenGarage() => Open(() => _book.Garage(_counter.Player), "garage");

    /// <summary>Another counter in the same shape; <paramref name="answers"/> says what an event of it means.</summary>
    public void Open(Func<Screen> source, string icon, Func<IEvent, Line?>? answers = null)
    {
        (_source, _icon, _answers, _section, _selected, _focusedAction) = (source, icon, answers, 0, null, null);
        _counter.Cancel(Now);
        _frame.Say("");
        Visible = true;
        Rebuild();
    }

    private static string SignOf(string shop) => shop switch
    {
        "wapens" => "shield", "pand" => "hand-coins", "tabak" => "newspaper", "super" => "basket", "snack" => "hamburger",
        "fietsen" => "bicycle", "fietsenmaker" => "wrench", "auto" => "car-profile", "tuning" => "wrench", "boot" => "boat",
        "spuit" => "spray-bottle", "eikea" => "armchair", "heli" => "drone", "jacht" => "crosshair", "garagebox" => "package",
        _ => "storefront",
    };

    public void Close()
    {
        if (!Visible) return;
        Visible = false;
        Closed?.Invoke();
    }

    /// <summary>Call with Simulation.LastEvents after each step.</summary>
    public void OnEvents(IReadOnlyList<IEvent> events)
    {
        if (!Visible) return;
        var changed = false;
        for (var i = 0; i < events.Count; i++)
        {
            if (events[i] is PlayerLeft left && left.Player == _counter.Player) { Close(); return; }
            if (_answers?.Invoke(events[i]) is { } answer)
            {
                changed = true;
                Say(answer, good: true);
                continue;
            }
            if (!_counter.Hear(events[i], out var message, out var good)) continue;
            changed = true;
            if (message is not null) Say(message, good);
        }
        if (changed) Rebuild();
    }

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        MouseFilter = MouseFilterEnum.Stop;
        AddChild(_frame = new ShopFrame(_text, Close));
    }

    public override void _Input(InputEvent input)
    {
        if (!Visible) return;
        if (input.IsActionPressed("ui_cancel"))
        {
            GetViewport().SetInputAsHandled();
            // the first Esc takes back an open confirmation, the next one closes
            if (_counter.Cancel(Now)) { _frame.Say(""); Rebuild(); }
            else Close();
            return;
        }
        var step = input switch
        {
            InputEventKey { Pressed: true, Echo: false, PhysicalKeycode: Key.Q } or InputEventJoypadButton { Pressed: true, ButtonIndex: JoyButton.LeftShoulder } => -1,
            InputEventKey { Pressed: true, Echo: false, PhysicalKeycode: Key.E } or InputEventJoypadButton { Pressed: true, ButtonIndex: JoyButton.RightShoulder } => 1,
            _ => 0,
        };
        if (step == 0 || _screen is null || _screen.Sections.Count < 2) return;
        GetViewport().SetInputAsHandled();
        Choose((_section + step + _screen.Sections.Count) % _screen.Sections.Count);
    }

    private string Cap(string action, string keys) => Controls.GameInput.Cap(action, keys, k => _text(new TextKey(k)));

    private static long Now => System.Environment.TickCount64;

    // key hints in shared texts, such as {R}, show as the bare key name until key glyphs exist here
    private string Text(Line line) => line.Resolve(_text).Replace("{RMB}", _text(new TextKey("input.key.mouse_right")).ToLowerInvariant()).Replace("{", "").Replace("}", "");

    private string T(string key, params object[] args) => Text(Line.Of(key, args));

    private void Say(Line message, bool good) => _frame.Say(Text(message), good);

    private IReadOnlyList<Entry> Entries => _screen is { Sections.Count: > 0 } s ? s.Sections[Math.Min(_section, s.Sections.Count - 1)].Entries : [];

    private Entry? Selected() => Entries.FirstOrDefault(e => e.Id == _selected);

    private void Choose(int section)
    {
        (_section, _selected, _focusedAction) = (section, null, null);
        _counter.Cancel(Now);
        Rebuild();
    }

    // a screen opens on something that can be bought
    private string? FirstChoice() =>
        (Entries.FirstOrDefault(e => e.Status == EntryStatus.Available && e.Actions.Any(a => a is { Enabled: true, Danger: false, Price: > 0 }))
            ?? Entries.FirstOrDefault(e => e.Status == EntryStatus.Available)
            ?? Entries.FirstOrDefault(e => e.Status == EntryStatus.TooExpensive) ?? Entries.FirstOrDefault())?.Id;

    private void Rebuild()
    {
        if (_source is null) return;
        _screen = _source();
        _section = Math.Clamp(_section, 0, Math.Max(0, _screen.Sections.Count - 1));
        if (Selected() is null) _selected = FirstChoice();
        _frame.Head(_icon, Text(_screen.Title), _screen.Money);
        _tiles.Clear();
        _actions.Clear();
        (_detail, _podium, _stage) = (null, null, null);

        _frame.LeaveBelow = Entries.Count > 0;
        if (Entries.Count == 0)
        {
            _frame.Show(Empty());
            _frame.Hints();
            Focus();
            return;
        }
        // "Naar buiten" stands once, on its button
        if (_screen.Sections.Count > 1) _frame.Hints(([Cap("menu_accept", "Enter")], "shops.ui.choose"), ([Cap("menu_prev", "Q"), Cap("menu_next", "E")], "shops.ui.sort"));
        else _frame.Hints(([Cap("menu_accept", "Enter")], "shops.ui.choose"));
        _frame.Show(Entries.Any(e => e.Preview is not null) ? Dealer() : Shelf());
        Detail();
        Focus();
    }

    // an empty shop: its sign, one line and the way out
    private Control Empty()
    {
        var column = UiTheme.Column(30);
        column.Alignment = BoxContainer.AlignmentMode.Center;
        var sign = UiKit.Picture(_icon, 165, UiTheme.SoftInk);
        sign.SizeFlagsHorizontal = SizeFlags.ShrinkCenter;
        column.AddChild(sign);
        var note = _screen!.Note ?? _screen.Sections.Select(s => s.Note).FirstOrDefault(n => n is not null) ?? Line.Of("shops.note.nothingHere");
        var line = UiTheme.Label(Text(note), UiTheme.ButtonSize, true);
        line.HorizontalAlignment = HorizontalAlignment.Center;
        column.AddChild(line);
        var leave = UiKit.Knob("sign-out", T("shops.ui.leave"), Close, primary: true, key: Cap("menu_cancel", "Esc"));
        leave.SizeFlagsHorizontal = SizeFlags.ShrinkCenter;
        column.AddChild(leave);
        _actions["leave"] = leave;
        return column;
    }

    private int _scrolledTo, _scrolledIn = -1;

    private Control? Chips()
    {
        if (_screen!.Sections.Count < 2) return null;
        var row = new HFlowContainer();
        row.AddThemeConstantOverride("h_separation", 18);
        row.AddThemeConstantOverride("v_separation", 12);
        for (var i = 0; i < _screen.Sections.Count; i++)
        {
            var at = i;
            row.AddChild(UiKit.Chip("", Text(_screen.Sections[i].Title), i == _section, () => Callable.From(() => Choose(at)).CallDeferred()));
        }
        return row;
    }

    // .schap: tiles in rows of five, the chosen one large on the right
    private Control Shelf()
    {
        var row = UiTheme.Row(33);
        var left = UiTheme.Column(18);
        left.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        row.AddChild(left);
        if (Chips() is { } chips) left.AddChild(chips);
        // a column less in a small window, so a name is never broken in the middle of a word
        var columns = !Tight ? Columns : UiTheme.TextFactor > 1 ? Columns - 2 : Columns - 1;
        var grid = new GridContainer { Columns = columns, SizeFlagsHorizontal = SizeFlags.ExpandFill };
        grid.AddThemeConstantOverride("h_separation", 18);
        grid.AddThemeConstantOverride("v_separation", 21);
        var scroll = Scroll(left, grid);
        scroll.SizeFlagsVertical = SizeFlags.ExpandFill;
        // a redraw after buying keeps the place in a long shelf (game/js/scrollbehoud.js)
        var (kept, section) = (_scrolledTo, _section);
        if (section == _scrolledIn) Callable.From(() => { if (GodotObject.IsInstanceValid(scroll)) scroll.ScrollVertical = kept; }).CallDeferred();
        scroll.GetVScrollBar().ValueChanged += value => (_scrolledTo, _scrolledIn) = ((int)value, section);
        foreach (var entry in Entries) grid.AddChild(Tile(entry, new Vector2(150, 240), true));
        // a short row keeps the width of a full one
        for (var i = Entries.Count; i < columns; i++) grid.AddChild(new Control { SizeFlagsHorizontal = SizeFlags.ExpandFill });
        row.AddChild(_detail = DetailColumn(Tight && UiTheme.TextFactor > 1 ? DetailWide + 150 : DetailWide));
        return row;
    }

    // .dealer: the model large on a podium, its figures beside it and the row of vehicles under it
    private Control Dealer()
    {
        var page = UiTheme.Column(21);
        if (Chips() is { } chips) page.AddChild(chips);
        var top = UiTheme.Row(33);
        top.SizeFlagsVertical = SizeFlags.ExpandFill;
        page.AddChild(top);
        var frame = new PanelContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        var back = UiTheme.Sheet(UiTheme.Paper2, 0);
        back.SetContentMarginAll(UiTheme.Edge);
        UiTheme.Panel(frame, back);
        var floor = new Control { ClipContents = true };
        floor.Draw += () =>
        {
            floor.DrawSetTransform(new Vector2(floor.Size.X / 2, floor.Size.Y * 0.72f), 0, new Vector2(1, 0.22f));
            floor.DrawCircle(Vector2.Zero, floor.Size.X * 0.4f, new Color("cfc29d"), true, -1, true);
            floor.DrawSetTransform(Vector2.Zero);
        };
        frame.AddChild(floor);
        _podium = new MarginContainer();
        floor.AddChild(_podium);
        _podium.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        top.AddChild(frame);
        top.AddChild(_detail = DetailColumn(DealerWide));
        var row = UiTheme.Row(18);
        var scroll = new ScrollContainer { FollowFocus = true, VerticalScrollMode = ScrollContainer.ScrollMode.Disabled, CustomMinimumSize = new Vector2(0, 177) };
        var room = new MarginContainer();
        foreach (var side in new[] { "margin_left", "margin_right", "margin_top", "margin_bottom" }) room.AddThemeConstantOverride(side, 12);
        room.AddChild(row);
        scroll.AddChild(room);
        page.AddChild(scroll);
        foreach (var entry in Entries)
        {
            var tile = Tile(entry, new Vector2(204, 141), false);
            tile.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;
            row.AddChild(tile);
        }
        return page;
    }

    private static ScrollContainer Scroll(Node parent, Control content)
    {
        var scroll = new ScrollContainer { HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, FollowFocus = true };
        parent.AddChild(scroll);
        var room = new MarginContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        foreach (var side in new[] { "margin_left", "margin_right", "margin_top", "margin_bottom" }) room.AddThemeConstantOverride(side, side == "margin_top" ? 18 : 12);
        scroll.AddChild(room);
        room.AddChild(content);
        return scroll;
    }

    private static MarginContainer DetailColumn(int wide)
    {
        var column = new MarginContainer { CustomMinimumSize = new Vector2(wide, 0) };
        column.AddThemeConstantOverride("margin_left", 33);
        column.Draw += () => column.DrawRect(new Rect2(0, 0, UiTheme.Edge, column.Size.Y), UiTheme.Ink);
        return column;
    }

    // a small window scales the interface up, so fewer units fit on it
    private bool Tight => UiTheme.TextFactor > 1 || IsInsideTree() && GetViewportRect().Size.Y < 1000;

    private static long PriceOf(Entry entry) => entry.Actions.FirstOrDefault(a => a.Id is "buy" or "eat" or "repair" or "take" or "rent")?.Price ?? 0;

    // a vehicle is a small world of its own; a list of thirty in one frame was a hang, so they come in a few at a time
    private const int ModelsPerFrame = 2;
    private readonly Queue<(Control Place, string Key, Vector2 Size)> _models = [];

    private Control TilePicture(string key, Vector2 size)
    {
        if (!key.StartsWith("vehicle:", StringComparison.Ordinal)) return ShopArt.Picture(key, size, _book);
        var place = new MarginContainer { CustomMinimumSize = size, MouseFilter = MouseFilterEnum.Ignore };
        _models.Enqueue((place, key, size));
        return place;
    }

    public override void _Process(double delta)
    {
        for (var made = 0; made < ModelsPerFrame && _models.TryDequeue(out var next);)
        {
            // a list that was built anew meanwhile has thrown its places away
            if (!IsInstanceValid(next.Place) || !next.Place.IsInsideTree() || next.Place.IsQueuedForDeletion()) continue;
            next.Place.AddChild(ShopArt.Picture(next.Key, next.Size, _book));
            made++;
        }
    }

    private Button Tile(Entry entry, Vector2 least, bool named)
    {
        var column = UiTheme.Column(6);
        var picture = TilePicture(entry.Picture ?? "package", new Vector2(0, named ? Tight ? 105 : 144 : 0));
        column.ClipContents = true;
        picture.SizeFlagsVertical = SizeFlags.ExpandFill;
        column.AddChild(picture);
        if (named)
        {
            var name = UiTheme.Label(Text(entry.Title), UiTheme.TextFactor > 1 ? UiTheme.HelpSize - 3 : UiTheme.TileSize, true);
            name.HorizontalAlignment = HorizontalAlignment.Center;
            name.VerticalAlignment = VerticalAlignment.Center;
            name.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            name.MaxLinesVisible = 3;
            name.TextOverrunBehavior = TextServer.OverrunBehavior.TrimEllipsis;
            // room for the second line in large text too
            name.CustomMinimumSize = new Vector2(0, 66 * Math.Max(1, UiTheme.TextFactor));
            column.AddChild(name);
        }
        var state = entry.Status == EntryStatus.Locked ? TileState.Locked : entry.Id == _selected ? TileState.Current : TileState.Normal;
        var tile = ShopArt.Tile(column, state, least, () =>
        {
            Select(entry.Id);
            // Enter or A on a tile moves on to its buttons; buying is always a separate press
            _actions.Values.FirstOrDefault()?.GrabFocus();
        });
        tile.FocusEntered += () => Select(entry.Id);
        tile.TooltipText = Text(entry.Title);
        if (entry.Status == EntryStatus.Locked) ShopArt.Hang(tile, UiKit.Picture("lock-simple", 36, UiTheme.Ink), false);
        else if (entry.Count > 0) ShopArt.Hang(tile, ShopArt.Count(entry.Count), false);
        else if (entry.Status == EntryStatus.Owned) ShopArt.Hang(tile, ShopArt.Count(0), false);
        if (entry.Status is not (EntryStatus.Owned or EntryStatus.Locked) && PriceOf(entry) is > 0 and var price)
            ShopArt.Hang(tile, ShopArt.Plate(Money.Euro(price), 27), true);
        _tiles[entry.Id] = tile;
        return tile;
    }

    private void Select(string id)
    {
        if (_selected == id) return;
        var old = _selected;
        (_selected, _focusedAction) = (id, null);
        _counter.Cancel(Now);
        // only the two tiles change, so the focus stays where it is
        foreach (var key in new[] { old, id })
            if (key is not null && _tiles.TryGetValue(key, out var tile) && Entries.FirstOrDefault(e => e.Id == key) is { Status: not EntryStatus.Locked })
                foreach (var look in new[] { "normal", "hover", "pressed" })
                    UiTheme.State(tile, look, key == id ? UiTheme.Chosen(6) : UiTheme.Sheet(UiTheme.Paper, 0));
        Detail();
    }

    private void Detail()
    {
        if (_detail is null) return;
        foreach (var child in _detail.GetChildren()) { _detail.RemoveChild(child); child.QueueFree(); }
        _actions.Clear();
        if (Selected() is not { } entry) return;
        var scroll = new ScrollContainer { HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, FollowFocus = true };
        var stack = UiTheme.Column(15);
        _detail.AddChild(stack);
        scroll.SizeFlagsVertical = SizeFlags.ExpandFill;
        stack.AddChild(scroll);
        var room = new MarginContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        room.AddThemeConstantOverride("margin_right", 9);
        room.AddThemeConstantOverride("margin_bottom", 9);
        scroll.AddChild(room);
        var column = UiTheme.Column(18);
        room.AddChild(column);

        var dealer = _podium is not null;
        // price and button stay under the figures, never scrolled or cut away
        var bar = new HFlowContainer();
        bar.AddThemeConstantOverride("h_separation", 18);
        bar.AddThemeConstantOverride("v_separation", 12);
        stack.AddChild(bar);
        if (dealer) Podium(entry);
        // in a small window or with large text the words need the room; the tile shows the picture already
        else if (!Tight) column.AddChild(ShopArt.Product(entry.Picture ?? "package", new Vector2(0, 240), _book));

        var name = UiTheme.Label(Text(entry.Title), dealer ? UiTheme.HeadingSize : 48, true);
        name.ThemeTypeVariation = UiTheme.Misprint;
        name.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        column.AddChild(name);
        // the dealer keeps to the figures (S2); elsewhere the line of the shopkeeper stays
        // a key or mouse button in the line is drawn as a cap
        if (!dealer && entry.Description is { } description)
            // the texts arrive with the name of the button filled in: back to its token
            column.AddChild(description.Resolve(_text).Replace(_text(new TextKey("input.key.mouse_right")), "{RMB}") is var said && said.Contains("{RMB}")
                ? KeyText.Flow(said, k => _text(new TextKey(k)), UiTheme.HelpSize, color: UiTheme.SoftInk)
                : Wrapped(Text(description), UiTheme.HelpSize, UiTheme.SoftInk));
        if (entry.Effect is { } effect) column.AddChild(ShopArt.Note(EffectSign(effect), Text(effect)));
        if (entry.Chip is { } chip && entry.Status != EntryStatus.TooExpensive)
            column.AddChild(ShopArt.Note(entry.Status == EntryStatus.Locked ? "lock-simple" : "check-circle", Text(chip), colour: UiTheme.Green));
        if (entry.Stats.Count > 0) column.AddChild(Stats(entry));

        var money = _screen!.Money;
        var price = PriceOf(entry);
        if (price > 0 && entry.Status is not (EntryStatus.Owned or EntryStatus.Locked))
        {
            var plate = ShopArt.Plate(Money.Euro(price), 54);
            plate.SizeFlagsVertical = SizeFlags.ShrinkCenter;
            bar.AddChild(plate);
            if (price > money) column.AddChild(ShopArt.Note("hourglass", T("shops.ui.save", Money.Euro(price - money)), colour: UiTheme.DangerInk));
            // the receipt: what is left, or what can be had instead (game/js/shopbon.js)
            if (price <= money) column.AddChild(Wrapped(T("shops.ui.left", Money.Euro(money - price)), UiTheme.HelpSize, UiTheme.SoftInk));
            else if (Entries.Where(e => e.Id != entry.Id && e.Status == EntryStatus.Available && PriceOf(e) is > 0 and var other && other <= money).MaxBy(PriceOf) is { } instead)
                column.AddChild(Wrapped(T("shops.ui.instead", Text(instead.Title), Money.Euro(PriceOf(instead))), UiTheme.HelpSize, UiTheme.SoftInk));
            if (entry.Actions.Any(a => a is { Enabled: true, Danger: true })) column.AddChild(Wrapped(T("shops.ui.risk"), UiTheme.HelpSize, UiTheme.DangerInk));
        }

        // one yellow button: the first thing that can be done, the rest is paper
        var primary = entry.Actions.FirstOrDefault(a => a is { Enabled: true, Danger: false });
        foreach (var action in entry.Actions)
        {
            // what is owned or locked has no button that cannot work
            if (!action.Enabled && entry.Status is EntryStatus.Owned or EntryStatus.Locked && action.Id == "buy")
            {
                if (entry.Status == EntryStatus.Locked && action.Why is { } locked) column.AddChild(Wrapped(Text(locked), UiTheme.TextSize, UiTheme.Ink));
                continue;
            }
            var armed = _counter.Armed(entry.Id, action, Now);
            var label = armed ? $"{T("shops.confirm.button")}: {Text(action.Label)}" : ButtonText(action);
            var look = action == primary ? "PrimaryButton" : action is { Enabled: true, Danger: true } ? "DangerButton" : "";
            // what cannot be taken back is held, not asked twice
            var button = action is { Danger: true, Enabled: true } ? new HoldButton { Text = Text(action.Label) }
                : new Button { Text = label, ThemeTypeVariation = look };
            button.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;
            button.CustomMinimumSize = new Vector2(240, 78);
            // not Disabled: a press must still be able to say why it cannot
            if (button is HoldButton hold) hold.Held += () => Press(entry.Id, action, held: true);
            else button.Pressed += () => Press(entry.Id, action);
            button.FocusEntered += () => _focusedAction = action.Id;
            bar.AddChild(button);
            _actions[action.Id] = button;
            if (action.Why is { } why && !(action.Price > money)) column.AddChild(Wrapped(Text(why), UiTheme.HelpSize, UiTheme.SoftInk));
        }
    }

    // the price stands large beside the button, so the button only says what it does
    private string ButtonText(EntryAction action) => action.Id switch
    {
        "buy" when action.Price > 0 => T("shops.ui.buy"),
        "eat" => T("shops.ui.eat"),
        "rent" => T("shops.ui.rent"),
        "repair" when action.Price > 0 => T("shops.ui.repair"),
        _ => Text(action.Label),
    };

    private static string EffectSign(Line effect) => effect.Key switch
    {
        "shops.effect.health" => "heart",
        "shops.effect.armor" => "shield",
        "shops.effect.installed" => "wrench",
        _ => "crosshair",
    };

    private Control Stats(Entry entry)
    {
        var grid = new GridContainer { Columns = 3 };
        grid.AddThemeConstantOverride("h_separation", 15);
        grid.AddThemeConstantOverride("v_separation", 12);
        foreach (var stat in entry.Stats)
        {
            var label = UiTheme.Row(12);
            label.AddChild(UiKit.Picture(stat.Label.Key switch
            {
                "shops.stat.speed" => "speedometer",
                "shops.stat.accel" => "lightning",
                "shops.stat.brake" => "hand",
                "shops.stat.turn" => "steering-wheel",
                _ => "wrench",
            }, 36, UiTheme.Ink));
            label.AddChild(UiTheme.Label(Text(stat.Label), UiTheme.TextSize));
            grid.AddChild(label);
            grid.AddChild(ShopArt.Pips(stat.Now, stat.After));
            grid.AddChild(UiTheme.Label(stat.Value is { } v ? Text(v) : "", UiTheme.HelpSize, false, UiTheme.SoftInk));
        }
        return grid;
    }

    private void Podium(Entry entry)
    {
        var shown = entry.Preview is { } p && _book.Vehicles is not null ? p.Vehicle + "/" + p.Parts : entry.Picture ?? "";
        if (_stage?.Name == shown.Replace('/', '_').Replace(':', '_').Replace(", ", "_") && _stage.GetParent() == _podium) return;
        foreach (var child in _podium!.GetChildren()) { _podium.RemoveChild(child); child.QueueFree(); }
        _stage = entry.Preview is { } preview && _book.Vehicles?.Catalog is { } catalog
            ? new VehiclePreviewView(catalog[preview.Vehicle], preview.Parts)
            : ShopArt.Product(entry.Picture ?? "package", Vector2.Zero, _book);
        _stage.Name = shown.Replace('/', '_').Replace(':', '_').Replace(", ", "_");
        // the vehicle in the showroom can be turned and brought closer
        if (_stage is not VehiclePreviewView) _stage.MouseFilter = MouseFilterEnum.Ignore;
        _podium.AddChild(_stage);
    }

    private static Label Wrapped(string text, int size, Color colour)
    {
        var label = UiTheme.Label(text, size, false, colour);
        label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        return label;
    }

    private void Press(string entry, EntryAction action, bool held = false)
    {
        _focusedAction = action.Id;
        var command = _counter.Press(entry, action, _screen!.Money, Now, out var message);
        // holding is the answer to the question the counter would ask
        if (held && command is null) command = _counter.Press(entry, action, _screen!.Money, Now, out message);
        if (command is not null) _send(command);
        else if (action is { Enabled: true, Local: { } local }) local();
        if (message is not null) Say(message, good: false);
        // the pressed button is replaced outside its own signal
        Callable.From(() => { if (Visible) { Detail(); Focus(); } }).CallDeferred();
    }

    private void Focus()
    {
        if (!IsInsideTree()) return;
        Callable.From(() =>
        {
            if (!Visible) return;
            if (_focusedAction is { } a && _actions.TryGetValue(a, out var action) && action.IsInsideTree()) action.GrabFocus();
            else if (_selected is { } s && _tiles.TryGetValue(s, out var tile) && tile.IsInsideTree()) tile.GrabFocus();
            else if ((_tiles.Values.FirstOrDefault() ?? _actions.Values.FirstOrDefault()) is { } any && any.IsInsideTree()) any.GrabFocus();
        }).CallDeferred();
    }
}
