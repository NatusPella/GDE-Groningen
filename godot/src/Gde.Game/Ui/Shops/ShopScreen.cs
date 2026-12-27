using Gde.Core;
using Godot;

namespace Gde.Game.Ui.Shops;

/// <summary>
/// The shop and garage screen of one player: list left, chosen item right. Self-contained; the owner adds it
/// to a CanvasLayer, gives it texts and a way to send commands, and passes the simulation events after each step.
/// It never pauses the game: in multiplayer the world goes on.
/// </summary>
public partial class ShopScreen : Control
{
    private readonly ShopBook _book;
    private readonly ShopCounter _counter;
    private readonly Func<TextKey, string> _text;
    private readonly Action<ICommand> _send;
    private string? _shop;
    private Screen? _screen;
    private string? _selected, _focusedAction;
    private VBoxContainer _list = null!, _detail = null!;
    private Label _title = null!, _tagline = null!, _money = null!, _status = null!;
    private readonly Dictionary<string, Button> _rows = [];
    private readonly Dictionary<string, Button> _actions = [];

    public ShopScreen(ShopBook book, PlayerId player, Func<TextKey, string> text, Action<ICommand> send)
    {
        (_book, _counter, _text, _send) = (book, new ShopCounter(player), text, send);
        Visible = false;
    }

    public event Action? Closed;

    public bool IsOpen => Visible;

    public void OpenShop(string shop) => Open(shop);

    public void OpenGarage() => Open(null);

    private void Open(string? shop)
    {
        (_shop, _selected, _focusedAction) = (shop, null, null);
        _counter.Cancel(Now);
        _status.Text = "";
        Visible = true;
        Rebuild();
    }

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

        var dim = new ColorRect { Color = new Color(UiTheme.Ink, 0.55f), MouseFilter = MouseFilterEnum.Ignore };
        AddChild(dim);
        dim.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);

        var margin = new MarginContainer();
        AddChild(margin);
        margin.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        foreach (var side in new[] { "margin_left", "margin_right" }) margin.AddThemeConstantOverride(side, 160);
        foreach (var side in new[] { "margin_top", "margin_bottom" }) margin.AddThemeConstantOverride(side, 90);

        var sheet = new PanelContainer();
        sheet.ThemeTypeVariation = "ShopSheet";
        margin.AddChild(sheet);
        var page = Column(sheet, 14);

        var head = new HBoxContainer();
        page.AddChild(head);
        var names = Column(head, 0);
        names.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        _title = Label("", UiTheme.HeadingSize, condensed: true, color: UiTheme.Green);
        _tagline = Label("", Small, wrap: true);
        var sign = new HBoxContainer();
        sign.AddThemeConstantOverride("separation", 12);
        sign.AddChild(Icons.Picture("storefront", 36, UiTheme.Green));
        sign.AddChild(_title);
        names.AddChild(sign);
        names.AddChild(_tagline);
        _money = Label("", UiTheme.HeadingSize, condensed: true);
        head.AddChild(_money);

        var body = new HBoxContainer { SizeFlagsVertical = SizeFlags.ExpandFill };
        body.AddThemeConstantOverride("separation", 24);
        page.AddChild(body);
        _list = Scroll(body, 1.1f);
        _detail = Scroll(body, 1);

        var foot = new HBoxContainer();
        foot.AddThemeConstantOverride("separation", 16);
        page.AddChild(foot);
        var close = Button(Text(Line.Of("shops.close")));
        close.Pressed += Close;
        foot.AddChild(close);
        _status = Label("", wrap: true);
        foot.AddChild(_status);
    }

    public override void _Input(InputEvent input)
    {
        if (!Visible || !input.IsActionPressed("ui_cancel")) return;
        GetViewport().SetInputAsHandled();
        // the first Esc takes back an open confirmation, the next one closes
        if (_counter.Cancel(Now)) { _status.Text = ""; Rebuild(); }
        else Close();
    }

    private static long Now => System.Environment.TickCount64;

    private static VBoxContainer Column(Node parent, int gap)
    {
        var box = new VBoxContainer();
        box.AddThemeConstantOverride("separation", gap);
        parent.AddChild(box);
        return box;
    }

    private static VBoxContainer Scroll(Node parent, float share)
    {
        var scroll = new ScrollContainer
        {
            SizeFlagsHorizontal = SizeFlags.ExpandFill, SizeFlagsVertical = SizeFlags.ExpandFill, SizeFlagsStretchRatio = share,
            HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, FollowFocus = true,
        };
        parent.AddChild(scroll);
        var inner = new MarginContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        foreach (var side in new[] { "margin_left", "margin_right", "margin_top", "margin_bottom" }) inner.AddThemeConstantOverride(side, 6);
        scroll.AddChild(inner);
        return Column(inner, 10);
    }

    // key hints in shared texts, such as {R}, show as the bare key name until key glyphs exist here
    private string Text(Line line) => line.Resolve(_text).Replace("{", "").Replace("}", "");

    private void Say(Line message, bool good)
    {
        _status.Text = Text(message);
        _status.AddThemeColorOverride("font_color", good ? UiTheme.Green : UiTheme.Ink);
    }

    private static void Clear(Node node)
    {
        foreach (var child in node.GetChildren())
        {
            node.RemoveChild(child);
            child.QueueFree();
        }
    }

    private Entry? Selected() => _screen?.Sections.SelectMany(s => s.Entries).FirstOrDefault(e => e.Id == _selected);

    private void Rebuild()
    {
        _screen = _shop is null ? _book.Garage(_counter.Player) : _book.Shop(_counter.Player, _shop);
        _title.Text = Text(_screen.Title);
        _tagline.Text = _screen.Tagline is { } tagline ? Text(tagline) : "";
        _money.Text = Money.Euro(_screen.Money);

        Clear(_list);
        _rows.Clear();
        if (_screen.Note is { } note) _list.AddChild(Label(Text(note), wrap: true));
        foreach (var section in _screen.Sections)
        {
            _list.AddChild(Label(Text(section.Title), UiTheme.ButtonSize, condensed: true, color: UiTheme.Green));
            if (section.Note is { } hint) _list.AddChild(Label(Text(hint), Small, wrap: true));
            foreach (var entry in section.Entries) Row(entry);
        }
        if (Selected() is null) _selected = _screen.Sections.SelectMany(s => s.Entries).FirstOrDefault()?.Id;
        Detail();
        Focus();
    }

    private void Row(Entry entry)
    {
        var row = new HBoxContainer();
        row.AddThemeConstantOverride("separation", 10);
        _list.AddChild(row);
        var button = Button(Text(entry.Title), size: UiTheme.TextSize);
        button.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        button.Alignment = HorizontalAlignment.Left;
        button.ClipText = true;
        button.FocusEntered += () => Select(entry.Id);
        button.Pressed += () =>
        {
            Select(entry.Id);
            // Enter or A on a row moves on to its buttons; buying is always a separate press
            if (_actions.Values.FirstOrDefault() is { } first) first.GrabFocus();
        };
        row.AddChild(button);
        _rows[entry.Id] = button;

        var price = entry.Actions.Count > 0 ? entry.Actions[0] : null;
        var tail = entry.Status == EntryStatus.TooExpensive ? Text(Line.Of("shops.chip.tooExpensive"))
            : entry.Chip is { } chip ? Text(chip) : "";
        // a row shows what it costs to get the thing, not what a delivery costs
        if (price is { Price: > 0, Id: "buy" or "eat" or "repair" }) tail = tail.Length > 0 ? $"{tail}  {Money.Euro(price.Price)}" : Money.Euro(price.Price);
        var label = Label(tail, Small);
        label.CustomMinimumSize = new Vector2(190, 0);
        label.HorizontalAlignment = HorizontalAlignment.Right;
        label.VerticalAlignment = VerticalAlignment.Center;
        row.AddChild(label);
    }

    private void Select(string id)
    {
        if (_selected == id) return;
        (_selected, _focusedAction) = (id, null);
        _counter.Cancel(Now);
        Detail();
    }

    private void Detail()
    {
        Clear(_detail);
        _actions.Clear();
        if (Selected() is not { } entry) return;
        _detail.AddChild(Label(Text(entry.Title), UiTheme.ButtonSize, condensed: true, wrap: true));
        if (entry.Chip is { } chip) _detail.AddChild(Label(Text(chip), Small, color: UiTheme.Green));
        if (entry.Description is { } description) _detail.AddChild(Label(Text(description), wrap: true));
        if (entry.Effect is { } effect) _detail.AddChild(Label(Text(effect), wrap: true, color: UiTheme.Green));

        if (entry.Preview is { } preview && _book.Vehicles?.Catalog is { } catalog)
            _detail.AddChild(new VehiclePreviewView(catalog[preview.Vehicle], preview.Parts));

        if (entry.Stats.Count > 0)
        {
            var grid = new GridContainer { Columns = 3 };
            grid.AddThemeConstantOverride("h_separation", 14);
            _detail.AddChild(grid);
            foreach (var stat in entry.Stats)
            {
                grid.AddChild(Label(Text(stat.Label), Small));
                grid.AddChild(Bar(stat.Now, stat.After));
                grid.AddChild(Label(stat.Value is { } v ? Text(v) : "", Small));
            }
        }

        var money = _screen!.Money;
        // one yellow button: the first thing that can be done, the rest is paper
        var primary = entry.Actions.FirstOrDefault(a => a is { Enabled: true, Danger: false });
        foreach (var action in entry.Actions)
        {
            var armed = _counter.Armed(entry.Id, action, Now);
            var label = armed ? $"{Text(Line.Of("shops.confirm.button"))}: {Text(action.Label)}" : Text(action.Label);
            var look = action == primary ? "PrimaryButton" : action is { Enabled: true, Danger: true } ? "DangerButton" : "";
            // what cannot be taken back is held, not asked twice
            var button = action is { Danger: true, Enabled: true } ? new HoldButton { Text = Text(action.Label) } : Button(label, look);
            button.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            // not Disabled: a press must still be able to say why it cannot
            if (button is HoldButton hold) hold.Held += () => Press(entry.Id, action, held: true);
            else button.Pressed += () => Press(entry.Id, action);
            button.FocusEntered += () => _focusedAction = action.Id;
            _detail.AddChild(button);
            _actions[action.Id] = button;

            if (action.Why is { } why) _detail.AddChild(Label(Text(why), Small, wrap: true));
        }

        var first = entry.Actions.Count > 0 ? entry.Actions[0] : null;
        if (first is null || (first.Price <= 0 && first.Income <= 0)) return;
        var lines = new List<Line> { Line.Of("shops.receipt.money", Money.Euro(money)) };
        // what is short is already said under the button
        if (first.Price <= money) lines.Add(Line.Of("shops.receipt.after", Money.Euro(money - first.Price + first.Income)));
        foreach (var line in lines) _detail.AddChild(Label(Text(line), Small));
    }

    private void Press(string entry, EntryAction action, bool held = false)
    {
        _focusedAction = action.Id;
        var command = _counter.Press(entry, action, _screen!.Money, Now, out var message);
        // holding is the answer to the question the counter would ask
        if (held && command is null) command = _counter.Press(entry, action, _screen!.Money, Now, out message);
        if (command is not null) _send(command);
        if (message is not null) Say(message, good: false);
        // the pressed button is replaced outside its own signal
        Callable.From(() => { Detail(); Focus(); }).CallDeferred();
    }

    private void Focus()
    {
        if (!IsInsideTree()) return;
        if (_focusedAction is { } a && _actions.TryGetValue(a, out var action)) action.GrabFocus();
        else if (_selected is { } s && _rows.TryGetValue(s, out var row)) row.GrabFocus();
        else (_rows.Values.FirstOrDefault())?.GrabFocus();
    }

    private const int Small = 17;

    private static Label Label(string text, int size = UiTheme.TextSize, bool condensed = false, Color? color = null, bool wrap = false)
    {
        var label = UiTheme.Label(text, size, condensed, color);
        if (!wrap) return label;
        label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        label.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        return label;
    }

    private static Button Button(string text, string look = "", int size = UiTheme.ButtonSize)
    {
        var button = new Button { Text = text, ThemeTypeVariation = look };
        button.AddThemeFontSizeOverride("font_size", size);
        return button;
    }

    /// <summary>A bar; the part an upgrade adds is pink behind the green.</summary>
    private static Control Bar(double now, double? after)
    {
        var bar = new Control { CustomMinimumSize = new Vector2(160, 14), SizeFlagsVertical = SizeFlags.ShrinkCenter, MouseFilter = MouseFilterEnum.Ignore };
        bar.Draw += () =>
        {
            var size = bar.Size;
            bar.DrawRect(new Rect2(Vector2.Zero, size), UiTheme.Paper);
            if (after is { } a) bar.DrawRect(new Rect2(Vector2.Zero, new Vector2(size.X * (float)Math.Max(a, now), size.Y)), UiTheme.Pink);
            bar.DrawRect(new Rect2(Vector2.Zero, new Vector2(size.X * (float)(after is { } b ? Math.Min(b, now) : now), size.Y)), UiTheme.Green);
            bar.DrawRect(new Rect2(Vector2.Zero, size), UiTheme.Ink, false, 2);
        };
        return bar;
    }
}
