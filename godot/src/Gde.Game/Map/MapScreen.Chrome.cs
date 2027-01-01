using Gde.Core;
using Gde.Game.Ui;
using Gde.Transit;
using Gde.Ui;
using Gde.World;
using Godot;

namespace Gde.Game.Map;

/// <summary>
/// What lies on the map (the design prototype of 21-12, "kaart"): the layers on the left with their switches beside them,
/// round buttons and the zoom on the right, the card of a chosen place, the scale bar and the credit. Every part is a
/// button, so the pad and the keys reach all of it from the map.
/// </summary>
public partial class MapScreen
{
    private const int Margin = 24, ColumnWide = 132, CardWide = 429, Round = 72;
    /// <summary>The zoom stops of the minus and plus, in pixels per metre; the last step out is the province.</summary>
    private static readonly float[] Stops = [2.1f, 1.1f, 0.5f, 0.1f];

    private PanelContainer _layers = null!, _flyout = null!, _card = null!, _scalePlate = null!, _notePlate = null!;
    private GridContainer _column = null!;
    private VBoxContainer _cardBody = null!;
    private VBoxContainer _rounds = null!;
    private Label _scaleText = null!, _credit = null!, _note = null!;
    private Control _ruler = null!, _dots = null!;
    private Button _find = null!;
    private MapGroup? _open;

    private void BuildChrome()
    {
        _column = new GridContainer();
        _column.AddThemeConstantOverride("h_separation", 5);
        _column.AddThemeConstantOverride("v_separation", 5);
        _layers = Plate(_column, 8);
        _flyout = Plate(new HBoxContainer(), 12);
        _flyout.Visible = false;

        _rounds = UiTheme.Column(15);
        _find = RoundButton("magnifying-glass", "map.find", OpenNear);
        _rounds.AddChild(_find);
        _rounds.AddChild(RoundButton("navigation-arrow", "map.me", ToSelf));
        _rounds.AddChild(RoundButton("list", "map.legend", ToggleLegend));
        var zoom = UiTheme.Column(6);
        zoom.Alignment = BoxContainer.AlignmentMode.Center;
        zoom.AddChild(ZoomButton("plus", "map.zoom_in", () => Step(-1)));
        _dots = new Control { CustomMinimumSize = new Vector2(57, 5 * 21), MouseFilter = MouseFilterEnum.Ignore };
        _dots.Draw += PaintDots;
        zoom.AddChild(_dots);
        zoom.AddChild(ZoomButton("minus", "map.zoom_out", () => Step(1)));
        var pill = Plate(zoom, 8);
        var round = (StyleBoxFlat)pill.GetThemeStylebox("panel");
        round.SetCornerRadiusAll(99);
        RemoveChild(pill);
        _rounds.AddChild(pill);
        if (!_embedded) _rounds.AddChild(RoundButton("x", "map.close", Close));
        AddChild(_rounds);

        _cardBody = UiTheme.Column(15);
        var scroll = new ScrollContainer { ScrollHintMode = ScrollContainer.ScrollHintModeEnum.All, HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, FollowFocus = true };
        _cardBody.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        scroll.AddChild(_cardBody);
        _card = Plate(scroll, 21);
        _card.Visible = false;

        var bar = UiTheme.Row(12);
        _ruler = new Control { CustomMinimumSize = new Vector2(120, 24), MouseFilter = MouseFilterEnum.Ignore };
        _ruler.Draw += () =>
        {
            var (w, h) = (_ruler.Size.X, _ruler.Size.Y);
            _ruler.DrawPolyline([new(2, 8), new(2, h - 4), new(w - 2, h - 4), new(w - 2, 8)], UiTheme.Ink, 4);
        };
        bar.AddChild(_ruler);
        _scaleText = UiTheme.Label("", 24, true);
        bar.AddChild(_scaleText);
        bar.AddChild(UiKit.Picture("compass", 33, UiTheme.Ink));
        _scalePlate = Plate(bar, 12);
        _note = UiTheme.Label("", 27, true);
        _notePlate = Plate(_note, 12);
        _notePlate.Visible = false;
        _credit = UiTheme.Label(T("map.attribution"), 20, true);
        UiTheme.Tint(_credit, "font_outline_color", MapStyle.Halo);
        _credit.AddThemeConstantOverride("outline_size", 6);
        _credit.MouseFilter = MouseFilterEnum.Ignore;
        AddChild(_credit);

        BuildNear();
        BuildLegend();
        Resized += Arrange;
        MinimumSizeChanged += Arrange;
        ShowLayers();
    }

    private PanelContainer Plate(Control child, int margin)
    {
        var plate = new PanelContainer();
        var box = UiTheme.Sheet(UiTheme.Paper, 5);
        box.SetContentMarginAll(margin);
        UiTheme.Panel(plate, box);
        plate.AddChild(child);
        AddChild(plate);
        return plate;
    }

    public override void _EnterTree()
    {
        if (_embedded) Bleed(0, 0);
    }

    public override void _ExitTree()
    {
        if (_embedded) Bleed(36, 30);
    }

    // the map fills the sheet of the menu: the page margin around it goes while it is there
    private void Bleed(int side, int top)
    {
        if (GetParent()?.GetParent() is not MarginContainer margin) return;
        margin.AddThemeConstantOverride("margin_left", side);
        margin.AddThemeConstantOverride("margin_right", side);
        margin.AddThemeConstantOverride("margin_top", top);
        margin.AddThemeConstantOverride("margin_bottom", top);
    }

    public override void _Ready()
    {
        Arrange();
        // left and right from the map go to what lies on it
        FocusNeighborRight = GetPathTo(_find);
        if (_column.GetChildCount() > 0) FocusNeighborLeft = GetPathTo(_column.GetChild(0));
        Chain(_column.GetChildren().OfType<Button>().ToList());
        Chain(_rounds.FindChildren("*", nameof(Button), true, false).OfType<Button>().ToList());
    }

    // the chrome is laid out by hand: it lies on the map and moves with the card
    private void Arrange()
    {
        if (Size.Y <= 0) return;
        // a low map (small window, large text) takes two columns, so no sign loses its word
        var content = _column.GetChildren().OfType<Button>().Select(b => b.GetChild<Control>(0).GetCombinedMinimumSize().Y).DefaultIfEmpty(0).Max();
        var room = Size.Y - 2 * Margin - 16;
        _column.Columns = MapGroups.All.Length * (content + 5) > room ? 2 : 1;
        var rows = (MapGroups.All.Length + _column.Columns - 1) / _column.Columns;
        var high = Math.Clamp(MathF.Floor((room - (rows - 1) * 5) / rows), 48, Math.Max(75, content));
        foreach (var button in _column.GetChildren().OfType<Button>()) button.CustomMinimumSize = new Vector2(ColumnWide - 16, high);
        _layers.ResetSize();
        _layers.Position = new Vector2(Margin, Margin);
        if (_open is not null)
        {
            _flyout.ResetSize();
            var at = Array.IndexOf(MapGroups.All, _open);
            _flyout.Position = new Vector2(Margin + _layers.Size.X + 12, Math.Clamp(Margin + 8 + at * (high + 5) - 12, Margin, Math.Max(Margin, Size.Y - _flyout.Size.Y - Margin)));
        }
        var right = Size.X - Margin;
        if (_card.Visible)
        {
            _card.Position = new Vector2(Size.X - Margin - CardWide, Margin);
            _card.Size = new Vector2(CardWide, Size.Y - 2 * Margin);
            right -= CardWide + 15;
        }
        _rounds.ResetSize();
        _rounds.Position = new Vector2(right - _rounds.Size.X, Margin);
        _scalePlate.ResetSize();
        _scalePlate.Position = new Vector2(right - _scalePlate.Size.X, Size.Y - Margin - _scalePlate.Size.Y);
        _notePlate.ResetSize();
        _notePlate.Position = new Vector2(right - _notePlate.Size.X, _scalePlate.Position.Y - 12 - _notePlate.Size.Y);
        _credit.ResetSize();
        _credit.Position = new Vector2(_layers.Position.X + _layers.Size.X + 16, Size.Y - _credit.Size.Y - 6);
        if (_legend.Visible)
        {
            _legend.ResetSize();
            _legend.Position = new Vector2(Math.Max(Margin, _rounds.Position.X - 24 - _legend.Size.X), Margin);
        }
        if (_near.Visible)
        {
            _near.ResetSize();
            _near.Position = new Vector2(Math.Max(Margin, _rounds.Position.X - 24 - _near.Size.X), Margin);
        }
    }

    // ---- the layers

    private void ShowLayers()
    {
        var focused = IsInsideTree() ? _column.GetChildren().OfType<Button>().ToList().FindIndex(b => b.HasFocus()) : -1;
        foreach (var child in _column.GetChildren())
        {
            _column.RemoveChild(child);
            child.QueueFree();
        }
        foreach (var group in MapGroups.All)
        {
            var shown = !Off(group);
            var button = Stacked(group.Icon, T($"map.g.{group.Id}"), 42, 21, !shown, _open == group);
            button.CustomMinimumSize = new Vector2(ColumnWide - 16, 75);
            button.Pressed += () => Toggle(group);
            _column.AddChild(button);
        }
        if (IsInsideTree()) Chain(_column.GetChildren().OfType<Button>().ToList());
        LinkFlyout();
        if (focused >= 0) ((Button)_column.GetChild(focused)).GrabFocus();
        if (IsInsideTree()) FocusNeighborLeft = GetPathTo(_column.GetChild(0));
        Arrange();
    }

    // the map under them is one big control, which the engine would rather jump to than to the next button
    private static void Chain(List<Button> buttons)
    {
        for (var i = 0; i < buttons.Count; i++)
        {
            buttons[i].FocusNeighborTop = buttons[i].GetPathTo(buttons[(i + buttons.Count - 1) % buttons.Count]);
            buttons[i].FocusNeighborBottom = buttons[i].GetPathTo(buttons[(i + 1) % buttons.Count]);
        }
    }

    // the switches of the open group lie to the right of its button
    private void LinkFlyout()
    {
        if (!IsInsideTree() || _open is not { } group) return;
        var rail = (Button)_column.GetChild(Array.IndexOf(MapGroups.All, group));
        var switches = _flyout.GetChild(0).GetChildren().OfType<Button>().ToList();
        if (switches.Count == 0) return;
        rail.FocusNeighborRight = rail.GetPathTo(switches[0]);
        for (var i = 0; i < switches.Count; i++)
        {
            var button = switches[i];
            button.FocusNeighborLeft = button.GetPathTo(i == 0 ? rail : switches[i - 1]);
            button.FocusNeighborRight = button.GetPathTo(switches[Math.Min(i + 1, switches.Count - 1)]);
        }
    }

    // "rustig" and "oogstklaar" filter rather than show, so they say nothing about their group
    private bool Starts(string layer) => layer is not ("alleenBelangrijk" or "oogstklaarAlleen") && On(layer);

    // off is what you turned off yourself: a group that starts off says nothing
    private bool Off(MapGroup group) => !group.Layers.Any(Starts) && group.Layers.Any(l => MapLegend.All.Any(d => d.Id == l && d.DefaultOn && l != "oogstklaarAlleen"));

    /// <summary>Test pictures: the switches of one group.</summary>
    public void ShowGroup(string id)
    {
        _open = null;
        Toggle(MapGroups.All.First(g => g.Id == id));
    }

    private void Toggle(MapGroup group)
    {
        CloseSearch();
        _open = _open == group ? null : group;
        ShowFlyout();
        ShowLayers();
    }

    private void CloseFlyout()
    {
        if (_open is null) return;
        _open = null;
        _flyout.Visible = false;
        ShowLayers();
    }

    private void ShowFlyout()
    {
        var row = (HBoxContainer)_flyout.GetChild(0);
        foreach (var child in row.GetChildren())
        {
            row.RemoveChild(child);
            child.QueueFree();
        }
        _flyout.Visible = _open is not null;
        if (_open is not { } group) return;
        row.AddThemeConstantOverride("separation", 10);
        var any = group.Layers.Any(Starts);
        var eye = Stacked(any ? "eye" : "eye-slash", "", 42, 21, !any, false);
        eye.TooltipText = string.Format(T("map.toggle_group"), T($"map.g.{group.Id}"));
        eye.CustomMinimumSize = new Vector2(96, 99);
        eye.Pressed += () => Switch(group.Layers.Where(l => l is not ("alleenBelangrijk" or "oogstklaarAlleen")), !any);
        row.AddChild(eye);
        foreach (var item in group.Switches)
        {
            var on = item.Layers.Any(On);
            var button = Stacked(item.Icon, T($"map.s.{item.Key}"), 42, 21, !on, false);
            button.CustomMinimumSize = new Vector2(117, 99);
            // the switch of a sign shows that sign, so the key is where you choose
            if (Array.Exists(MapLegend.All, d => d.Id == item.Layers[0] && d.Group != LegendGroup.View)) Swap(button, item.Layers[0], on);
            button.Pressed += () => Switch(item.Layers, !on);
            row.AddChild(button);
        }
        if (group.Id != "together" || _state.Players.Count(p => p.Connected) < 2 || _state.Fog is null) return;
        var share = Stacked("map-trifold", T("map.s.share"), 42, 21, false, false);
        share.CustomMinimumSize = new Vector2(117, 99);
        share.Pressed += () =>
        {
            ShareAsked?.Invoke();
            CloseFlyout();
        };
        row.AddChild(share);
    }

    private static void Swap(Button button, string layer, bool on)
    {
        var column = button.GetChild<BoxContainer>(button.GetChildCount() - 1);
        var picture = column.GetChild(0);
        column.RemoveChild(picture);
        picture.QueueFree();
        var sample = Sample(layer, 54, 1.45f);
        if (!on) sample.Modulate = new Color(1, 1, 1, 0.45f);
        column.AddChild(sample);
        column.MoveChild(sample, 0);
    }

    private void Switch(IEnumerable<string> layers, bool on)
    {
        var row = _flyout.GetChild(0);
        var focused = row.GetChildren().OfType<Button>().ToList().FindIndex(b => b.HasFocus());
        foreach (var layer in layers.ToList()) _state.Layers.Set(layer, on);
        ShowFlyout();
        ShowLayers();
        if (focused >= 0) ((Button)row.GetChild(focused)).GrabFocus();
    }

    // a sign with its word under it; off is printed with the raster and a faded sign, so colour is not alone
    private static Button Stacked(string icon, string text, int iconSize, int textSize, bool off, bool open)
    {
        var button = new Button();
        var box = new PrintBox { BgColor = off ? UiTheme.Paper2 : UiTheme.Selected, BorderColor = UiTheme.Green };
        box.SetCornerRadiusAll(10);
        box.SetBorderWidthAll(open ? UiTheme.Edge : 0);
        foreach (var state in new[] { "normal", "pressed" }) UiTheme.State(button, state, box);
        var over = (StyleBoxFlat)box.Duplicate();
        over.BgColor = UiTheme.Yellow;
        UiTheme.State(button, "hover", over);
        if (off) UiKit.Raster(button, 0);
        var column = UiTheme.Column(0);
        column.Alignment = BoxContainer.AlignmentMode.Center;
        column.MouseFilter = MouseFilterEnum.Ignore;
        var picture = UiKit.Picture(icon, iconSize, UiTheme.Ink);
        picture.SizeFlagsHorizontal = SizeFlags.ShrinkCenter;
        if (off) picture.Modulate = new Color(picture.Modulate, 0.45f);
        column.AddChild(picture);
        if (text.Length > 0)
        {
            var label = UiTheme.Label(text, textSize, true, UiTheme.Ink);
            label.HorizontalAlignment = HorizontalAlignment.Center;
            column.AddChild(label);
        }
        button.AddChild(column);
        column.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        return button;
    }

    // ---- round buttons and zoom

    private Button RoundButton(string icon, string tip, Action pressed, int side = Round)
    {
        var button = new Button { TooltipText = T(tip), CustomMinimumSize = new Vector2(side, side), SizeFlagsHorizontal = SizeFlags.ShrinkCenter };
        var box = UiTheme.Sheet(UiTheme.Paper, 5);
        box.SetCornerRadiusAll(side / 2);
        box.SetContentMarginAll(0);
        foreach (var state in new[] { "normal", "pressed" }) UiTheme.State(button, state, box);
        var over = (StyleBoxFlat)box.Duplicate();
        over.BgColor = UiTheme.Yellow;
        UiTheme.State(button, "hover", over);
        Sit(button, icon, side / 2);
        button.Pressed += pressed;
        return button;
    }

    private Button ZoomButton(string icon, string tip, Action pressed)
    {
        var button = new Button { TooltipText = T(tip), CustomMinimumSize = new Vector2(57, 57) };
        var none = UiTheme.Nothing;
        foreach (var state in new[] { "normal", "pressed" }) UiTheme.State(button, state, none);
        var over = new PrintBox { BgColor = UiTheme.Yellow };
        over.SetCornerRadiusAll(29);
        UiTheme.State(button, "hover", over);
        Sit(button, icon, 36);
        button.Pressed += pressed;
        return button;
    }

    private static void Sit(Button button, string icon, int size)
    {
        var centre = new CenterContainer { MouseFilter = MouseFilterEnum.Ignore };
        centre.AddChild(UiKit.Picture(icon, size, UiTheme.Ink));
        button.AddChild(centre);
        centre.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
    }

    private float ProvinceScale() => _state.Map?.Province.Pyramid is { } pyramid && Size.X > 0
        ? Math.Clamp((float)Math.Min(Size.X / pyramid.Width, Size.Y / pyramid.Height) * 0.94f, MinScale, MaxScale)
        : 0.015f;

    // the stop nearest to how far you are zoomed now; 4 is the province
    private int Stop()
    {
        var best = 4;
        var far = Math.Abs(MathF.Log(_scale / ProvinceScale()));
        for (var i = 0; i < Stops.Length; i++)
            if (Math.Abs(MathF.Log(_scale / Stops[i])) < far) (best, far) = (i, Math.Abs(MathF.Log(_scale / Stops[i])));
        return best;
    }

    private void Step(int out_)
    {
        var next = Math.Clamp(Stop() + out_, 0, 4);
        if (next == 4) ShowProvince();
        else
        {
            // back from the province: to yourself
            if (Stop() == 4) (_x, _y) = (_state.At.X, _state.At.Y);
            Zoom(Stops[next] / _scale, Size / 2);
        }
    }

    private void PaintDots()
    {
        var now = Stop();
        for (var i = 0; i < 5; i++)
        {
            var at = new Vector2(_dots.Size.X / 2, 10 + i * 21);
            _dots.DrawCircle(at, i == now ? 10 : 7, UiTheme.Ink, true, -1, true);
            _dots.DrawCircle(at, i == now ? 7 : 4, i == now ? UiTheme.Green : UiTheme.Paper, true, -1, true);
        }
    }

    private double _barMetres = -1;

    /// <summary>The scale bar, and why there is no route when there is none.</summary>
    private void ShowScale()
    {
        // 1, 2 or 5 times a power of ten, between 60 and 180 units long
        var metres = Math.Pow(10, Math.Floor(Math.Log10(180 / _scale)));
        if (metres * _scale < 72) metres *= metres * _scale < 36 ? 5 : 2;
        var wide = (float)(metres * _scale);
        var note = _state.Tracker is { Target: not null, Route: null }
            ? T(_state.Routes?.Searching == true ? "map.route_searching" : "map.route_none") : "";
        if (metres == _barMetres && Math.Abs(_ruler.CustomMinimumSize.X - wide) < 1 && _note.Text == note) return;
        (_barMetres, _scaleText.Text, _note.Text) = (metres, MapText.Distance(_texts, metres), note);
        _ruler.CustomMinimumSize = new Vector2(wide, 24);
        _notePlate.Visible = note.Length > 0;
        _ruler.QueueRedraw();
        _dots.QueueRedraw();
        Arrange();
    }

    // ---- the card of a chosen place

    private void ShowCard(string title, double metres, IReadOnlyList<string> signs)
    {
        CloseSearch();
        foreach (var child in _cardBody.GetChildren())
        {
            _cardBody.RemoveChild(child);
            child.QueueFree();
        }
        var head = UiTheme.Row(12);
        var name = UiTheme.Label(title, 48, true);
        name.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        name.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        name.ThemeTypeVariation = UiTheme.Misprint;
        head.AddChild(name);
        var shut = RoundButton("x", "map.cancel", HideBar, 60);
        shut.SizeFlagsVertical = SizeFlags.ShrinkBegin;
        head.AddChild(shut);
        _cardBody.AddChild(head);

        var far = UiTheme.Row(12);
        far.AddChild(UiKit.Picture("navigation-arrow", 42, UiTheme.Ink));
        far.AddChild(UiTheme.Label(string.Format(T("map.pick.distance"), MapText.Distance(_texts, metres)), 33, true));
        _cardBody.AddChild(far);
        foreach (var line in signs) _cardBody.AddChild(UiTheme.Label(line, UiTheme.TextSize));

        // how the route goes
        var modes = UiTheme.Row(10);
        var chosen = PreferredMode ?? (_state.Mode == TravelMode.Bus ? TravelMode.Car : _state.Mode);
        foreach (var (mode, icon, key) in new[] { (TravelMode.Foot, "person-simple-walk", "map.mode.foot"), (TravelMode.Bike, "bicycle", "map.mode.bike"), (TravelMode.Car, "car", "map.mode.car") })
        {
            var tile = Mode(icon, T(key), mode == chosen);
            var buttons = modes;
            tile.Pressed += () =>
            {
                PreferredMode = mode;
                var at = buttons.GetChildren().IndexOf(tile);
                ShowCard(title, metres, signs);
                (_cardBody.GetChildren().OfType<HBoxContainer>().Last().GetChild(at) as Button)?.GrabFocus();
            };
            modes.AddChild(tile);
        }
        _cardBody.AddChild(modes);

        var waypoint = _picked is var (px, py) && OnWaypoint(px, py);
        var set = UiKit.Knob(waypoint ? "x" : "path", T(waypoint ? "map.waypoint.remove" : "map.card.set"), Choose, primary: true);
        set.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        _cardBody.AddChild(set);
        ShowRides();
        _card.Visible = true;
        Arrange();
        if (_controller) set.CallDeferred(Control.MethodName.GrabFocus);
    }

    private static Button Mode(string icon, string word, bool chosen)
    {
        var button = Stacked(icon, word, 48, 24, false, false);
        var box = chosen ? UiTheme.Chosen(6) : UiTheme.Sheet(UiTheme.Paper, 0);
        foreach (var state in new[] { "normal", "pressed" }) UiTheme.State(button, state, box);
        button.CustomMinimumSize = new Vector2(117, 120);
        button.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        return button;
    }

    // travelling there at once: the group decides, with the price of every ride
    private void ShowRides()
    {
        if (_travelTopic.Length == 0 || _picked is not var (x, y)) return;
        var topic = _travelTopic;
        void Propose(string vote)
        {
            TravelProposed?.Invoke(vote);
            HideBar();
        }
        if (Rides is null)
        {
            var ask = UiKit.Knob("users", T("map.travel.propose"), () => Propose(topic));
            ask.SizeFlagsHorizontal = SizeFlags.ExpandFill;
            _cardBody.AddChild(ask);
            return;
        }
        var row = UiTheme.Row(10);
        var why = new List<string>();
        foreach (var option in Rides(new WorldPos(_state.At.X, _state.At.Y), new WorldPos(x, y)))
        {
            var label = string.Format(T($"map.travel.{option.Mode}"), option.Line);
            var tile = Mode(option.Mode switch { RideMode.Train => "train", RideMode.Bus => "bus", _ => "taxi" },
                string.Format(T("map.card.price"), option.Price), false);
            tile.TooltipText = label;
            tile.Disabled = option.Blocked is not null;
            if (option.Blocked is { } blocked)
            {
                tile.Modulate = new Color(1, 1, 1, 0.55f);
                why.Add(_texts[blocked]);
            }
            var mode = option.Mode;
            tile.Pressed += () => Propose(MapSystem.With(topic, mode));
            row.AddChild(tile);
        }
        _cardBody.AddChild(row);
        if (_state.Players.Count(p => p.Connected) > 1) why.Add(T("map.card.together"));
        foreach (var line in why.Distinct())
        {
            var label = UiTheme.Label(line, UiTheme.HelpSize);
            label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            _cardBody.AddChild(label);
        }
    }

    private void HideBar()
    {
        var held = IsInsideTree() && GetViewport().GuiGetFocusOwner() is { } owner && _card.IsAncestorOf(owner);
        _card.Visible = false;
        _picked = null;
        if (held) GrabFocus();
        Arrange();
    }
}
