using Gde.Game.Ui;
using Gde.Game.Ui.Shops;
using Godot;

namespace Gde.Game.Wardrobe;

/// <summary>
/// .kast: the mirror with the figure, the column of places, and the rack with a picture of every piece, the
/// colours under it and what is to pay at the bottom. Self-contained: give it pages (with Me and Send set) and
/// put it in a container; <paramref name="frame"/> adds the header and the keys of a full screen.
/// </summary>
public sealed partial class WardrobeView(FigurePages pages, ShopFrame? frame = null) : HBoxContainer
{
    private const int MirrorWide = 435, PlacesWide = 177, PerRow = 5, CardHigh = 183;
    private const double LookSeconds = 0.2;

    private readonly Dictionary<string, Button> _buttons = [];
    private readonly Portraits _studio = new();
    private FigurePreview _figure = null!;
    private VBoxContainer _places = null!, _rack = null!;
    private ScrollContainer _side = null!;
    private ScrollContainer? _scroll;
    private string _place = "", _stamp = "";
    private string? _focus;
    private double _wait;
    private int _scrolled, _settle;

    public override void _Ready()
    {
        AddThemeConstantOverride("separation", 15);
        AddChild(_studio);
        AddChild(Mirror());
        // a small window has less room than the places need: the column scrolls with the focus
        AddChild(_side = new ScrollContainer { HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, FollowFocus = true, CustomMinimumSize = new Vector2(PlacesWide + 18, 0) });
        var inner = new MarginContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill, SizeFlagsVertical = SizeFlags.ExpandFill };
        foreach (var side in new[] { "margin_left", "margin_right", "margin_top", "margin_bottom" }) inner.AddThemeConstantOverride(side, 9);
        _side.AddChild(inner);
        inner.AddChild(_places = UiTheme.Column(6));
        AddChild(_rack = UiTheme.Column(12));
        _rack.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        _place = pages.Places.FirstOrDefault()?.Id ?? "";
        _focus = "place:" + _place;
        Rebuild();
    }

    // the figure stands on paper with a floor, two round buttons turn it
    private Control Mirror()
    {
        var panel = new PanelContainer { CustomMinimumSize = new Vector2(MirrorWide, 0) };
        var back = UiTheme.Sheet(UiTheme.Paper2, 0);
        back.SetContentMarginAll(UiTheme.Edge);
        UiTheme.Panel(panel, back);
        var room = new Control { ClipContents = true };
        room.Draw += () => room.DrawRect(new Rect2(0, room.Size.Y * 0.8f, room.Size.X, room.Size.Y * 0.2f), new Color("cfc29d"));
        panel.AddChild(room);
        _figure = FigurePreview.Inline(pages);
        room.AddChild(_figure);
        _figure.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        _figure.OffsetBottom = -81;
        var turns = UiTheme.Row(21);
        turns.Alignment = AlignmentMode.Center;
        room.AddChild(turns);
        (turns.AnchorTop, turns.AnchorRight, turns.AnchorBottom, turns.OffsetTop, turns.OffsetBottom) = (1, 1, 1, -87, -15);
        turns.AddChild(Round("arrow-left", pages.Word("ui.a11y.turn_left"), () => _figure.Turn(-1)));
        turns.AddChild(Round("arrow-right", pages.Word("ui.a11y.turn_right"), () => _figure.Turn(1)));
        return panel;
    }

    private static Button Round(string icon, string says, Action pressed)
    {
        var button = new Button { CustomMinimumSize = new Vector2(72, 72), AccessibilityName = says };
        var sign = new CenterContainer { MouseFilter = MouseFilterEnum.Ignore };
        sign.AddChild(UiKit.Picture(icon, 39, UiTheme.Ink));
        button.AddChild(sign);
        sign.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        var round = UiTheme.Sheet(UiTheme.Paper, 4);
        round.SetCornerRadiusAll(40);
        round.SetContentMarginAll(0);
        foreach (var look in new[] { "normal", "hover", "pressed" }) UiTheme.State(button, look, round);
        button.Pressed += pressed;
        return button;
    }

    private bool _turned;

    private string Cap(string action, string keys) => Controls.GameInput.Cap(action, keys, frame!.Word);

    public override void _Input(InputEvent input)
    {
        if (!IsVisibleInTree()) return;
        var (turn, step) = input switch
        {
            InputEventKey { Pressed: true, PhysicalKeycode: Key.Bracketleft } => (-1, 0),
            // the triggers turn the figure
            InputEventJoypadMotion { Axis: JoyAxis.TriggerLeft, AxisValue: > 0.5f } when !_turned => (-1, 0),
            InputEventJoypadMotion { Axis: JoyAxis.TriggerRight, AxisValue: > 0.5f } when !_turned => (1, 0),
            InputEventKey { Pressed: true, PhysicalKeycode: Key.Bracketright } => (1, 0),
            InputEventKey { Pressed: true, Echo: false, PhysicalKeycode: Key.Q } or InputEventJoypadButton { Pressed: true, ButtonIndex: JoyButton.LeftShoulder } => (0, -1),
            InputEventKey { Pressed: true, Echo: false, PhysicalKeycode: Key.E } or InputEventJoypadButton { Pressed: true, ButtonIndex: JoyButton.RightShoulder } => (0, 1),
            _ => (0, 0),
        };
        if (input is InputEventJoypadMotion { Axis: JoyAxis.TriggerLeft or JoyAxis.TriggerRight } trigger) _turned = trigger.AxisValue > 0.5f;
        if (turn == 0 && step == 0) return;
        GetViewport().SetInputAsHandled();
        if (turn != 0) _figure.Turn(turn);
        var places = pages.Places;
        if (step == 0 || places.Count < 2) return;
        var at = places.ToList().FindIndex(p => p.Id == _place);
        Go(places[(at + step + places.Count) % places.Count].Id);
    }

    private void Go(string place)
    {
        (_place, _focus, _scroll) = (place, "place:" + place, null);
        Rebuild();
    }

    // what was picked takes a step of the simulation to arrive: the screen follows what it sees
    public override void _Process(double delta)
    {
        // the layout takes a few frames; following the focus in between must not leave the rack half a tile down
        if (_settle > 0 && --_settle == 0 && _scroll is not null) _scroll.ScrollVertical = _scrolled;
        if (!IsVisibleInTree() || (_wait -= delta) > 0) return;
        _wait = LookSeconds;
        if (pages.Stamp() != _stamp) Rebuild();
    }

    private void Rebuild()
    {
        _stamp = pages.Stamp();
        var scrolled = _scroll?.ScrollVertical ?? 0;
        _buttons.Clear();
        frame?.Head(pages.Icon, pages.Title, pages.Money);
        var places = pages.Places;
        var keys = new List<(string[], string)> { ([Cap("menu_accept", "Enter")], "wardrobeui.hint.pick") };
        if (places.Count > 1) keys.Add(([Cap("menu_prev", "Q"), Cap("menu_next", "E")], "wardrobeui.hint.place"));
        keys.Add(([Cap("menu_part_prev", "["), Cap("menu_part_next", "]")], "wardrobeui.hint.turn"));
        frame?.Hints([.. keys]);

        Clear(_places);
        _side.Visible = places.Count > 1;
        // large text makes the words wider; the rail grows with them
        _side.CustomMinimumSize = new Vector2(PlacesWide * Math.Max(1, UiTheme.TextFactor * 0.85f) + 18, 0);
        foreach (var place in places)
        {
            var row = UiTheme.Row(9);
            row.AddChild(UiKit.Picture(place.Icon, 36, UiTheme.Ink));
            row.AddChild(UiTheme.Label(place.Name, UiTheme.TileSize, true));
            var id = place.Id;
            var button = ShopArt.Tile(row, id == _place ? TileState.Current : TileState.Normal, new Vector2(0, 54), () => Later(() => Go(id)), 9);
            button.SizeFlagsVertical = SizeFlags.ExpandFill;
            Keep("place:" + id, button);
            _places.AddChild(button);
        }

        Clear(_rack);
        var rack = pages.Rack(_place);
        if (rack.Filters.Count > 0) _rack.AddChild(Tabs(rack.Filters));
        _scroll = new ScrollContainer { HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, FollowFocus = true, SizeFlagsVertical = SizeFlags.ExpandFill };
        _rack.AddChild(_scroll);
        var room = new MarginContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        foreach (var side in new[] { "margin_left", "margin_right", "margin_top", "margin_bottom" }) room.AddThemeConstantOverride(side, side == "margin_top" ? 18 : 12);
        _scroll.AddChild(room);
        var grid = new GridContainer { Columns = PerRow, SizeFlagsHorizontal = SizeFlags.ExpandFill };
        grid.AddThemeConstantOverride("h_separation", 15);
        grid.AddThemeConstantOverride("v_separation", 18);
        room.AddChild(grid);
        foreach (var card in rack.Cards) grid.AddChild(Tile(card));
        for (var i = rack.Cards.Count; i < PerRow; i++) grid.AddChild(new Control { SizeFlagsHorizontal = SizeFlags.ExpandFill });
        var rows = (rack.Cards.Count + PerRow - 1) / PerRow;
        var scroll = _scroll;
        scroll.Resized += () => WholeRows(grid, scroll.Size.Y, rows);

        if (rack.Swatches.Count > 0) _rack.AddChild(Colours(rack.Swatches));
        if (rack.Note.Length > 0 || rack.Bons.Count > 0 || rack.Deeds.Count > 0) _rack.AddChild(Bottom(rack));

        (_scrolled, _settle) = (scrolled, 3);
        Callable.From(() =>
        {
            if (!IsVisibleInTree()) return;
            var wanted = (_focus is { } f ? _buttons.GetValueOrDefault(f) : null) ?? _buttons.GetValueOrDefault("place:" + _place);
            if (wanted is not { } || !wanted.IsVisibleInTree()) wanted = _buttons.FirstOrDefault(b => b.Key.StartsWith("card:", StringComparison.Ordinal)).Value;
            wanted?.GrabFocus();
        }).CallDeferred();
    }

    // Alles, Heren, Dames, Uni over the rack
    private Control Tabs(IReadOnlyList<Filter> filters)
    {
        var row = UiTheme.Row(12);
        for (var i = 0; i < filters.Count; i++)
        {
            var filter = filters[i];
            var label = UiTheme.Label(filter.Name, UiTheme.TileSize, true);
            label.HorizontalAlignment = HorizontalAlignment.Center;
            var tab = ShopArt.Tile(label, filter.Chosen ? TileState.Current : TileState.Normal, new Vector2(120, 54), () => Later(() =>
            {
                filter.Pick();
                Rebuild();
            }), 6);
            Keep("tab:" + i, tab);
            row.AddChild(tab);
        }
        return row;
    }

    // the cards are as high as it takes for whole rows to fill the rack: half a card at the bottom reads as cut off
    private static void WholeRows(GridContainer grid, float room, int rows)
    {
        const float gap = 18, least = 150;
        var seen = Math.Clamp((int)(room / (least * Math.Max(1, UiTheme.TextFactor * 0.85f) + gap)), 1, Math.Max(1, rows));
        // with everything in sight the cards keep their own height
        var high = MathF.Floor(room / seen) - gap;
        if (seen >= rows) high = Math.Min(high, CardHigh * Math.Max(1, UiTheme.TextFactor));
        foreach (var child in grid.GetChildren())
            if (child is Button card) card.CustomMinimumSize = new Vector2(0, high);
    }

    private Button Tile(Card card)
    {
        var column = UiTheme.Column(3);
        Control picture;
        if (card.Look is { } look) picture = _studio.Picture(look, card.Crop);
        else
        {
            var centre = new CenterContainer();
            centre.AddChild(UiKit.Picture(card.Icon, 66, UiTheme.Ink));
            picture = centre;
        }
        picture.SizeFlagsVertical = SizeFlags.ExpandFill;
        column.AddChild(picture);
        var name = UiTheme.Label(card.Name, UiTheme.HelpSize, true);
        name.HorizontalAlignment = HorizontalAlignment.Center;
        name.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        name.MaxLinesVisible = 2;
        name.TextOverrunBehavior = TextServer.OverrunBehavior.TrimEllipsis;
        column.AddChild(name);
        var tile = ShopArt.Tile(column, card.Chosen ? TileState.Current : TileState.Normal, new Vector2(0, CardHigh), () => Later(() =>
        {
            card.Pick();
            Rebuild();
        }), 6);
        tile.TooltipText = card.Name;
        if (card.Mine) ShopArt.Hang(tile, ShopArt.Count(0), true);
        else if (card.Price > 0) ShopArt.Hang(tile, ShopArt.Plate($"€{card.Price}", 24), true);
        Keep("card:" + card.Id, tile);
        return tile;
    }

    // round dots of 60; the chosen one has a tick and a green ring, and its name stands beside the row
    private Control Colours(IReadOnlyList<Swatch> swatches)
    {
        var row = new HFlowContainer();
        row.AddThemeConstantOverride("h_separation", 12);
        row.AddThemeConstantOverride("v_separation", 9);
        for (var i = 0; i < swatches.Count; i++)
        {
            var swatch = swatches[i];
            var button = new Button { CustomMinimumSize = new Vector2(60, 60), TooltipText = swatch.Name };
            var dot = UiTheme.Sheet(swatch.Colour, 0);
            dot.SetCornerRadiusAll(40);
            dot.SetContentMarginAll(0);
            if (swatch.Chosen)
            {
                dot.BorderColor = UiTheme.Green;
                dot.SetBorderWidthAll(6);
            }
            foreach (var look in new[] { "normal", "hover", "pressed" }) UiTheme.State(button, look, dot);
            if (swatch.Chosen)
            {
                var centre = new CenterContainer { MouseFilter = MouseFilterEnum.Ignore };
                centre.AddChild(UiKit.Picture("check", 33, swatch.Colour.Luminance > 0.55f ? UiTheme.Ink : UiTheme.Paper));
                button.AddChild(centre);
                centre.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
            }
            button.Pressed += () => Later(() =>
            {
                swatch.Pick();
                Rebuild();
            });
            Keep("swatch:" + i, button);
            row.AddChild(button);
        }
        if (swatches.FirstOrDefault(s => s.Chosen) is { } chosen)
        {
            var name = UiTheme.Label(chosen.Name, UiTheme.TileSize, true);
            name.VerticalAlignment = VerticalAlignment.Center;
            name.CustomMinimumSize = new Vector2(0, 60);
            row.AddChild(name);
        }
        return row;
    }

    // the line over the bottom: what was tried on, and the one yellow button
    private Control Bottom(Rack rack)
    {
        var box = new MarginContainer();
        box.AddThemeConstantOverride("margin_top", 15);
        box.Draw += () => box.DrawRect(new Rect2(0, 0, box.Size.X, UiTheme.Edge), UiTheme.Ink);
        var row = new HFlowContainer { CustomMinimumSize = new Vector2(0, 114) };
        row.AddThemeConstantOverride("h_separation", 18);
        row.AddThemeConstantOverride("v_separation", 12);
        box.AddChild(row);
        for (var i = 0; i < rack.Bons.Count; i++)
        {
            var bon = rack.Bons[i];
            var column = UiTheme.Column(0);
            var picture = _studio.Picture(bon.Look, bon.Crop);
            picture.SizeFlagsVertical = SizeFlags.ExpandFill;
            column.AddChild(picture);
            var price = UiTheme.Label($"€{bon.Price}", UiTheme.HelpSize, true);
            price.HorizontalAlignment = HorizontalAlignment.Center;
            column.AddChild(price);
            var mini = ShopArt.Tile(column, TileState.Normal, new Vector2(99, 114), () => Later(() =>
            {
                bon.Remove();
                Rebuild();
            }), 4);
            mini.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;
            mini.TooltipText = bon.Name;
            Keep("bon:" + i, mini);
            row.AddChild(mini);
        }
        var note = UiTheme.Label(rack.Note, UiTheme.TextSize, false, UiTheme.SoftInk);
        note.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        note.VerticalAlignment = VerticalAlignment.Center;
        note.CustomMinimumSize = new Vector2(0, 78);
        row.AddChild(note);
        foreach (var deed in rack.Deeds)
        {
            var button = UiKit.Knob(deed.Icon, deed.Label, () => Later(() =>
            {
                if (!deed.Enabled) return;
                deed.Press();
                Rebuild();
            }), deed.Primary && deed.Enabled);
            Keep("deed:" + deed.Icon, button);
            row.AddChild(button);
        }
        return box;
    }

    private void Keep(string key, Button button)
    {
        _buttons[key] = button;
        button.FocusEntered += () => _focus = key;
    }

    // a pressed button is replaced outside its own signal
    private void Later(Action then) => Callable.From(() => { if (IsInsideTree()) then(); }).CallDeferred();

    private static void Clear(Node node)
    {
        foreach (var child in node.GetChildren())
        {
            node.RemoveChild(child);
            child.QueueFree();
        }
    }
}
