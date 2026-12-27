using Gde.Game.Controls;
using Gde.Core;
using Gde.Game.Ui;
using Gde.Places;
using Gde.Transit;
using Gde.World;
using Godot;

namespace Gde.Game.Map;

/// <summary>
/// The full map (mapview.js): drag or left stick to pan, wheel or right stick to zoom, click or A for a place,
/// right click, Delete or X to remove the waypoint, Home or Y to go to yourself. North is up.
/// </summary>
public partial class MapScreen : Control
{
    private const float MinScale = 0.006f, MaxScale = 4, SnapPx = 22;

    private readonly MapState _state;
    /// <summary>Inside the menu: no title or close button, and the pad's stick stays on the map.</summary>
    private readonly bool _embedded;
    private readonly Texts _texts;
    private readonly MapCanvas _canvas;
    private readonly PanelContainer _bar;
    private readonly Label _barTitle, _barInfo;
    private readonly Button _barChoose;
    private readonly VBoxContainer _barRides = new();
    private readonly HBoxContainer _modes = new();
    private double _x, _y, _pressedX, _pressedY;
    private float _scale = 0.6f;
    private Vector2 _pressedAt;
    private bool _pressed, _dragged, _controller, _names = true, _fog = true;
    private string _travelTopic = "";
    private (double X, double Y)? _picked;
    private readonly List<Rect2> _labels = [], _pins = [];
    private int _words;
    /// <summary>Names on the map; with the buttons around it the screen stays under sixty words.</summary>
    private const int MaxNameWords = 24;
    private readonly List<(Vector2 At, string Text, int Size)> _pinNames = [];
    private readonly PanelContainer _legend = new() { Visible = false };
    private readonly int[] _sites = new int[4000];

    public event Action<double, double>? WaypointChosen;
    public event Action? WaypointCleared;
    public event Action? Closed;

    /// <summary>A vote topic: the group decides about the trip.</summary>
    public event Action<string>? TravelProposed;

    /// <summary>Chosen in the header; null follows how you travel now.</summary>
    public TravelMode? PreferredMode { get; private set; }

    public MapScreen() : this(new MapState(), Texts.Load()) { }

    public MapScreen(MapState state, Texts texts, bool embedded = false)
    {
        (_state, _texts, _embedded) = (state, texts, embedded);
        Visible = false;
        MouseFilter = MouseFilterEnum.Stop;
        ClipContents = true;
        SetAnchorsPreset(LayoutPreset.FullRect);
        _canvas = new MapCanvas(Paint);
        AddChild(_canvas);

        Theme = Ui.UiTheme.Theme;
        // the buttons wrap on a narrow window; in the menu the tab already says where you are
        var top = new HFlowContainer();
        top.AddThemeConstantOverride("h_separation", 8);
        top.AddThemeConstantOverride("v_separation", 8);
        if (!embedded)
        {
            top.AddChild(Ui.UiTheme.Title("map-trifold", T("map.title")));
        }
        var group = new ButtonGroup();
        foreach (var (mode, key) in new[] { (TravelMode.Foot, "map.mode.foot"), (TravelMode.Bike, "map.mode.bike"), (TravelMode.Car, "map.mode.car") })
        {
            var button = new Button { Text = T(key), ToggleMode = true, ButtonGroup = group };
            button.Pressed += () => PreferredMode = mode;
            _modes.AddChild(button);
        }
        top.AddChild(_modes);
        top.AddChild(Small("+", "map.zoom_in", () => Zoom(1.4f, Size / 2)));
        top.AddChild(Small("−", "map.zoom_out", () => Zoom(1 / 1.4f, Size / 2)));
        top.AddChild(IconButton("map-pin", "map.me", ToSelf));
        top.AddChild(IconButton("map-trifold", "map.province", ShowProvince));
        top.AddChild(Button("map.legend", () => _legend.Visible = !_legend.Visible));
        if (!embedded)
        {
            var close = Button("map.close", Close);
            close.Icon = Ui.Icons.Get("x", 24);
            top.AddChild(close);
        }
        var header = new PanelContainer();
        header.AddChild(top);
        AddChild(header);
        header.SetAnchorsAndOffsetsPreset(LayoutPreset.TopWide, LayoutPresetMode.Minsize, 12);
        if (embedded) FocusMode = FocusModeEnum.All;

        AddChild(_rail);
        _rail.SetAnchorsAndOffsetsPreset(LayoutPreset.CenterLeft, LayoutPresetMode.Minsize, 12);
        _rail.GrowVertical = GrowDirection.Both;

        var footer = new Label { Text = T("map.help"), AutowrapMode = TextServer.AutowrapMode.Off };
        footer.AddThemeFontSizeOverride("font_size", 18);
        var help = new PanelContainer();
        help.AddChild(footer);
        AddChild(help);
        help.SetAnchorsAndOffsetsPreset(LayoutPreset.BottomLeft, LayoutPresetMode.Minsize, 12);
        help.GrowVertical = GrowDirection.Begin;

        AddChild(_legend);
        _legend.SetAnchorsAndOffsetsPreset(LayoutPreset.CenterRight, LayoutPresetMode.Minsize, 16);
        _legend.GrowHorizontal = GrowDirection.Begin;
        _legend.GrowVertical = GrowDirection.Both;

        _bar = new PanelContainer { Visible = false };
        var box = new VBoxContainer { CustomMinimumSize = new Vector2(300, 0) };
        _barTitle = new Label();
        _barInfo = new Label();
        _barInfo.AddThemeFontSizeOverride("font_size", 18);
        _barChoose = new Button();
        _barChoose.Pressed += Choose;
        box.AddChild(_barTitle);
        box.AddChild(_barInfo);
        box.AddChild(_barChoose);
        box.AddChild(_barRides);
        box.AddChild(Button("map.cancel", HideBar));
        _bar.AddChild(box);
        AddChild(_bar);
    }

    private string T(string key) => _texts[new TextKey(key)];

    private Button Small(string text, string tip, Action pressed)
    {
        var button = new Button { Text = text, TooltipText = T(tip), CustomMinimumSize = new Vector2(48, 0) };
        button.Pressed += pressed;
        return button;
    }

    private Button IconButton(string icon, string tip, Action pressed)
    {
        var button = Small("", tip, pressed);
        button.Icon = Ui.Icons.Get(icon, 26);
        return button;
    }

    private static readonly (string Key, string Icon, Color Fill, bool Round, MarkerCategory[] Categories)[] Groups =
    [
        ("map.group.shops", "storefront", MapStyle.Paper, false, [MarkerCategory.Shops, MarkerCategory.Eateries, MarkerCategory.Garages, MarkerCategory.Fuel]),
        ("map.group.transit", "bus", MapStyle.PinTransit, false, [MarkerCategory.Transit, MarkerCategory.Parking, MarkerCategory.Water]),
        ("map.group.care", "heart", MapStyle.PinCare, true, [MarkerCategory.Care, MarkerCategory.Emergency]),
        ("map.group.activity", "soccer-ball", MapStyle.PinActivity, true, [MarkerCategory.Sport, MarkerCategory.Landmarks]),
        ("map.group.property", "house-simple", MapStyle.Green, true, [MarkerCategory.Safehouses, MarkerCategory.Land]),
    ];

    private readonly VBoxContainer _rail = new();

    /// <summary>A filter in the shape and tint of its pins, so the rail is the legend as well.</summary>
    private Button Filter(string key, string icon, Color fill, bool round, bool on, Action<bool> toggled)
    {
        var ink = fill == MapStyle.Green ? MapStyle.Paper : MapStyle.Ink;
        var button = new Button
        {
            Text = T(key), Icon = Ui.Icons.Get(icon, 24, ink), CustomMinimumSize = new Vector2(96, 56),
            IconAlignment = HorizontalAlignment.Center, VerticalIconAlignment = VerticalAlignment.Top,
        };
        var box = new StyleBoxFlat { BgColor = fill, BorderColor = MapStyle.Ink };
        box.SetBorderWidthAll(2);
        box.SetCornerRadiusAll(round ? 26 : 6);
        foreach (var state in new[] { "normal", "hover", "pressed" }) button.AddThemeStyleboxOverride(state, box);
        foreach (var state in new[] { "font_color", "font_hover_color", "font_pressed_color", "font_focus_color" }) button.AddThemeColorOverride(state, ink);
        button.AddThemeFontSizeOverride("font_size", 16);
        // off is faded as a whole, so it does not depend on the colour
        void Show() => button.Modulate = new Color(1, 1, 1, on ? 1 : 0.4f);
        Show();
        button.Pressed += () =>
        {
            on = !on;
            Show();
            toggled(on);
        };
        return button;
    }

    private void BuildRail()
    {
        foreach (var child in _rail.GetChildren())
        {
            _rail.RemoveChild(child);
            child.QueueFree();
        }
        foreach (var (key, icon, fill, round, categories) in Groups)
            _rail.AddChild(Filter(key, icon, fill, round, categories.Any(_state.Layers.Shows), on =>
            {
                foreach (var category in categories) _state.Layers.Set(category, on);
                BuildLegend(true);
            }));
        _rail.AddChild(Filter("map.layer.names", "map-trifold", MapStyle.Paper, false, _names, on => _names = on));
        _rail.AddChild(Filter("map.layer.fog", "eye", MapStyle.Outside, false, _fog, on => _fog = on));
    }

    /// <summary>One switch per category of places, each with its own icon.</summary>
    public void BuildLegend(bool again = false)
    {
        if (!again) BuildRail();
        if (again)
            foreach (var child in _legend.GetChildren())
            {
                _legend.RemoveChild(child);
                child.QueueFree();
            }
        if (_legend.GetChildCount() > 0) return;
        var rows = new VBoxContainer();
        _legend.AddChild(rows);
        foreach (var category in Enum.GetValues<MarkerCategory>())
        {
            if (category == MarkerCategory.Scenery) continue;
            var line = new HBoxContainer();
            var icon = new MapCanvas(c => MapIcons.Draw(c, c.GetThemeDefaultFont(), new Vector2(14, 14), category))
            {
                CustomMinimumSize = new Vector2(28, 28),
            };
            var toggle = new CheckBox { Text = _texts[PlaceCatalog.CategoryName(category)], ButtonPressed = _state.Layers.Shows(category) };
            toggle.AddThemeFontSizeOverride("font_size", 18);
            toggle.Toggled += on =>
            {
                _state.Layers.Set(category, on);
                BuildRail();
            };
            line.AddChild(icon);
            line.AddChild(toggle);
            rows.AddChild(line);
        }
    }

    private void PaintSites(MapCanvas canvas, Font font, in MapView view)
    {
        if (_state.Sites is not { } sites) return;
        var (x0, y0) = view.ToWorld(Vector2.Zero);
        var (x1, y1) = view.ToWorld(Size);
        var count = Markers.Query(sites, x0, y0, x1, y1, MapIcons.Tier(_scale), _state.Layers.Hidden, _sites);
        for (var i = 0; i < count; i++)
        {
            var site = sites[_sites[i]];
            if (Markers.Category(site.Kind) is not { } category || !Seen(site.X, site.Y)) continue;
            var at = view.ToScreen(site.X, site.Y);
            // the most important came first: what would crowd it is left out
            if (!Place(at)) continue;
            MapIcons.Draw(canvas, font, at, category);
            if (category == MarkerCategory.Landmarks && _scale > 0.9f && site.Name is { } name) _pinNames.Add((at + new Vector2(0, 26), _texts[name], 15));
        }
    }

    // pins keep their distance from each other and from you and your goal
    private bool Place(Vector2 at)
    {
        var area = new Rect2(at - new Vector2(17, 17), new Vector2(34, 34));
        if (_pins.Exists(taken => taken.Intersects(area))) return false;
        _pins.Add(area);
        return true;
    }

    // a name that would run through one already drawn is left out
    private void Label(CanvasItem canvas, Font font, Vector2 at, string text, int size)
    {
        var box = font.GetStringSize(text, HorizontalAlignment.Left, -1, size);
        var area = new Rect2(at - new Vector2(box.X / 2, size), new Vector2(box.X, size * 1.4f));
        var words = text.Count(c => c == ' ') + 1;
        if (_words + words > MaxNameWords || _labels.Exists(taken => taken.Intersects(area)) || _pins.Exists(taken => taken.Intersects(area))) return;
        _labels.Add(area);
        _words += words;
        MapPainter.Name(canvas, font, at, text, size, MapStyle.Ink, MapStyle.Paper);
    }

    private Button Button(string key, Action pressed)
    {
        var button = new Button { Text = T(key) };
        button.Pressed += pressed;
        return button;
    }

    public void Open()
    {
        PreferredMode = null;
        ((Button)_modes.GetChild((int)(_state.Mode == TravelMode.Bus ? TravelMode.Car : _state.Mode))).SetPressedNoSignal(true);
        ToSelf();
        HideBar();
        Visible = true;
    }

    public void Close()
    {
        if (!Visible) return;
        Visible = false;
        Closed?.Invoke();
    }

    /// <summary>Esc: first the bar, then the map.</summary>
    public void Back()
    {
        if (_bar.Visible) HideBar();
        else Close();
    }

    private void ToSelf() => (_x, _y) = (_state.At.X, _state.At.Y);

    public void ShowProvince()
    {
        if (_state.Map?.Province.Pyramid is not { } pyramid) return;
        (_x, _y) = (pyramid.X0 + pyramid.Width / 2, pyramid.Y0 + pyramid.Height / 2);
        _scale = Math.Clamp((float)Math.Min(Size.X / pyramid.Width, Size.Y / pyramid.Height), MinScale, MaxScale);
        HideBar();
    }

    private bool Seen(double x, double y) => !_fog || _state.Fog is not { } fog || fog.IsRevealed(x, y);

    private MapView View => new(_x, _y, Size / 2, _scale, 0);

    private void Zoom(float factor, Vector2 around)
    {
        var (bx, by) = View.ToWorld(around);
        _scale = Math.Clamp(_scale * factor, MinScale, MaxScale);
        var (ax, ay) = View.ToWorld(around);
        (_x, _y) = (_x + bx - ax, _y + by - ay);
        HideBar();
    }

    private bool OnWaypoint(double x, double y) =>
        _state.Waypoint is { } w && Math.Sqrt((w.X - x) * (w.X - x) + (w.Y - y) * (w.Y - y)) <= Math.Max(30, SnapPx / _scale);

    private void Pick(Vector2 screen)
    {
        var (x, y) = View.ToWorld(screen);
        bool Near(double px, double py) => View.ToScreen(px, py).DistanceTo(screen) <= SnapPx;
        var place = _state.Map?.Places.Where(p => p.Kind != PlaceKind.Neighbourhood && Seen(p.X, p.Y) && Listed(p.Kind))
            .FirstOrDefault(p => Near(p.X, p.Y));
        var destination = place is null ? _state.Map?.Province.Destinations.Values.FirstOrDefault(d => Near(d.X, d.Y)) : null;
        var sign = place is null && destination is null && ShowSigns ? SignAt(x, y) : null;
        if (place is not null) (x, y) = (place.X, place.Y);
        else if (destination is not null) (x, y) = (destination.X, destination.Y);
        _picked = (x, y);
        var waypoint = OnWaypoint(x, y);
        _barTitle.Text = destination is not null ? destination.Station ? string.Format(T("map.pick.station"), destination.Name) : destination.Name
            : waypoint ? T("map.pick.waypoint")
            : sign is not null ? T("map.pick.signpost")
            : place is null ? SiteName(x, y) ?? T("map.pick.spot")
            : place.Name.Length > 0 ? place.Name : T("map.pick.garage");
        _travelTopic = destination is not null ? MapSystem.TravelTopic(destination) : waypoint ? MapSystem.TravelToWaypointTopic : "";
        var metres = Router.Distance(_state.At, new Gde.World.Point(x, y));
        _barInfo.Text = string.Format(T("map.pick.distance"), MapText.Distance(_texts, metres));
        if (sign is not null) _barInfo.Text += "\n" + string.Join("\n", sign.Panels.SelectMany(p => p.Lines)
            .Select(l => string.Format(T("map.signpost.line"), l.Name, MapText.Distance(_texts, l.Km * 1000))).Distinct());
        ShowRides(x, y);
        _barChoose.Text = T(waypoint ? "map.waypoint.remove" : "map.waypoint.set");
        _bar.Visible = true;
        _bar.ResetSize();
        _bar.Position = (screen + new Vector2(18, 18)).Clamp(Vector2.Zero, (Size - _bar.GetCombinedMinimumSize()).Max(Vector2.Zero));
        if (_controller) _barChoose.GrabFocus();
    }

    /// <summary>The ways from here to a place; null leaves the group trip without a price.</summary>
    public Func<WorldPos, WorldPos, IReadOnlyList<TravelOption>>? Rides { get; set; }

    private void ShowRides(double x, double y)
    {
        foreach (var child in _barRides.GetChildren())
        {
            _barRides.RemoveChild(child);
            child.QueueFree();
        }
        if (_travelTopic.Length == 0) return;
        var topic = _travelTopic;
        void Add(string text, string vote, bool blocked)
        {
            var button = new Button { Text = text, Disabled = blocked };
            button.Pressed += () =>
            {
                TravelProposed?.Invoke(vote);
                HideBar();
            };
            _barRides.AddChild(button);
        }
        if (Rides is null)
        {
            Add(T("map.travel.propose"), topic, false);
            return;
        }
        foreach (var option in Rides(new WorldPos(_state.At.X, _state.At.Y), new WorldPos(x, y)))
        {
            var label = string.Format(T($"map.travel.{option.Mode}"), option.Line);
            var text = string.Format(T("map.travel.option"), label, option.Price, Math.Max(1, (int)Math.Round(option.Seconds / 60)));
            if (_state.Players.Count(p => p.Connected) > 1) text += " " + T("map.travel.together");
            if (option.Blocked is { } why) text = $"{label} · {_texts[why]}";
            Add(text, MapSystem.With(topic, option.Mode), option.Blocked is not null);
        }
    }

    private string? SiteName(double x, double y) =>
        _state.Sites is { } sites && sites.Nearest(SiteSet.All, x, y, SnapPx / _scale) is var i and >= 0
            && Markers.Category(sites[i].Kind) is { } category && _state.Layers.Shows(category)
            ? sites[i].Name is { } name ? _texts[name] : _texts[PlaceCatalog.CategoryName(category)]
            : null;

    private bool Listed(PlaceKind kind) =>
        _state.Layers.Shows(kind == PlaceKind.Garage ? MarkerCategory.Garages : MarkerCategory.Landmarks);

    private bool ShowSigns => _scale > 1.2f;

    private Signpost? SignAt(double x, double y)
    {
        var reach = SnapPx / _scale;
        return _state.Map?.Signposts.In(x - reach, y - reach, x + reach, y + reach)
            .MinBy(s => (s.X - x) * (s.X - x) + (s.Y - y) * (s.Y - y));
    }

    private void Choose()
    {
        if (_picked is not var (x, y)) return;
        if (OnWaypoint(x, y)) WaypointCleared?.Invoke();
        else WaypointChosen?.Invoke(x, y);
        HideBar();
    }

    private void HideBar()
    {
        _bar.Visible = false;
        _picked = null;
    }

    public override void _GuiInput(InputEvent happened)
    {
        switch (happened)
        {
            case InputEventMouseButton { ButtonIndex: MouseButton.WheelUp, Pressed: true } wheel:
                Zoom(1.2f, wheel.Position);
                break;
            case InputEventMouseButton { ButtonIndex: MouseButton.WheelDown, Pressed: true } wheel:
                Zoom(1 / 1.2f, wheel.Position);
                break;
            case InputEventMouseButton { ButtonIndex: MouseButton.Right, Pressed: true }:
                WaypointCleared?.Invoke();
                HideBar();
                break;
            case InputEventMouseButton { ButtonIndex: MouseButton.Left } button:
                if (button.Pressed) (_pressed, _dragged, _pressedAt, _pressedX, _pressedY) = (true, false, button.Position, _x, _y);
                else if (_pressed)
                {
                    _pressed = false;
                    if (!_dragged) Pick(button.Position);
                }
                break;
            case InputEventMouseMotion motion when _pressed:
                _controller = false;
                if (!_dragged && motion.Position.DistanceTo(_pressedAt) < 6) break;
                _dragged = true;
                HideBar();
                (_x, _y) = (_pressedX - (motion.Position.X - _pressedAt.X) / _scale, _pressedY - (motion.Position.Y - _pressedAt.Y) / _scale);
                break;
        }
        // keys and pad buttons go on to the map actions; only the mouse and the stick stop here
        if (happened is InputEventMouse or InputEventJoypadMotion) AcceptEvent();
    }

    public override void _UnhandledInput(InputEvent happened)
    {
        if (!Visible) return;
        var input = GameInput.Shared;
        if (happened is InputEventJoypadButton { Pressed: true }) _controller = true;
        if (input.Pressed(happened, "map_pick")) Pick(Size / 2);
        else if (input.Pressed(happened, "map_back")) Back();
        else if (input.Pressed(happened, "map_clear"))
        {
            WaypointCleared?.Invoke();
            HideBar();
        }
        else if (input.Pressed(happened, "map_self")) ToSelf();
        else return;
        GetViewport().SetInputAsHandled();
    }

    public override void _Process(double delta)
    {
        if (!Visible) return;
        var (stickX, stickY) = GameInput.Shared.LeftStick();
        var stick = new Vector2((float)stickX, (float)stickY);
        if (stick.Length() > 0.2f && !_bar.Visible)
        {
            _controller = true;
            (_x, _y) = (_x + stick.X * 600 * delta / _scale, _y + stick.Y * 600 * delta / _scale);
        }
        var zoom = GameInput.Shared.RightStick().Y;
        if (Math.Abs(zoom) > 0.2f) Zoom((float)Math.Exp(-zoom * delta * 1.5), Size / 2);
        _canvas.QueueRedraw();
    }

    private void Paint(MapCanvas canvas)
    {
        var font = canvas.GetThemeDefaultFont();
        _labels.Clear();
        _pins.Clear();
        _pinNames.Clear();
        _words = 0;
        canvas.DrawRect(new Rect2(Vector2.Zero, Size), MapStyle.Meadow);
        if (_state.Map is not { } map)
        {
            MapPainter.Name(canvas, font, Size / 2, T("map.loading"), 30, MapStyle.Ink, MapStyle.Paper);
            return;
        }
        var view = View;
        var reach = Size.Length() / 2;
        _state.Images?.Base(canvas, view, reach);
        if (_scale >= MapPainter.TileScale) MapPainter.Land(canvas, map, view, reach, _scale > 0.35f, _scale > 0.5f);
        if (_fog && _state.Fog is { } fog) _state.Images?.Fog(canvas, view, fog);
        if (_state.Tracker?.Route is { } route) MapPainter.Route(canvas, view, route, _state.Tracker.Segment, _state.At, false);
        bool OnScreen(Vector2 at) => at.X > -100 && at.Y > -20 && at.X < Size.X + 100 && at.Y < Size.Y + 20;
        if (ShowSigns)
        {
            var (x0, y0) = view.ToWorld(Vector2.Zero);
            var (x1, y1) = view.ToWorld(Size);
            foreach (var sign in map.Signposts.In(x0, y0, x1, y1))
                if (Seen(sign.X, sign.Y)) MapPainter.Sign(canvas, view.ToScreen(sign.X, sign.Y));
        }
        // you and your goal claim their spot before the pins do
        var me = view.ToScreen(_state.At.X, _state.At.Y);
        Place(me);
        if (_state.Waypoint is { } wanted) Place(view.ToScreen(wanted.X, wanted.Y) + new Vector2(0, -14));
        foreach (var place in map.Places)
        {
            var at = view.ToScreen(place.X, place.Y);
            if (!OnScreen(at) || place.Kind == PlaceKind.Neighbourhood) continue;
            if (_state.Sites is not null || !Seen(place.X, place.Y) || !Listed(place.Kind)) continue;
            if ((_scale > 0.4f || (place.Kind == PlaceKind.Landmark && _scale > 0.08f)) && Place(at))
            {
                MapPainter.Badge(canvas, at, place.Kind);
                if (_scale > 0.9f && place.Name.Length > 0) _pinNames.Add((at + new Vector2(0, 26), place.Name, 15));
            }
        }
        if (_state.Layers.Shows(MarkerCategory.Transit))
            foreach (var station in map.Province.Destinations.Values)
                if (station.Station && view.ToScreen(station.X, station.Y) is var at && OnScreen(at) && _scale > 0.02f && Place(at))
                    MapIcons.Draw(canvas, font, at, MarkerCategory.Transit, 9);
        PaintSites(canvas, font, view);
        // names after the pins, so that no name runs through one
        if (_names)
        {
            PaintSettlements(canvas, font, map.Province, view);
            if (_scale is > 0.15f and < 1.6f)
                foreach (var place in map.Places)
                    if (place.Kind == PlaceKind.Neighbourhood && view.ToScreen(place.X, place.Y) is var at && OnScreen(at))
                        Label(canvas, font, at, place.Name, 17);
            foreach (var (at, text, size) in _pinNames) Label(canvas, font, at, text, size);
        }
        foreach (var (where, label) in _state.Markers)
        {
            var at = view.ToScreen(where.X, where.Y);
            MapPainter.Spot(canvas, at);
            if (_names && _scale > 0.35f) Label(canvas, font, at + new Vector2(0, 20), label, 15);
        }
        if (_state.Waypoint is { } goal) MapPainter.Pin(canvas, view.ToScreen(goal.X, goal.Y));
        foreach (var other in MapPainter.Others(_state.Players, _state.Me))
        {
            var at = view.ToScreen(other.Position.X, other.Position.Y);
            MapPainter.Arrow(canvas, at, other.Heading, 0, MapStyle.OtherPlayer);
            MapPainter.Name(canvas, font, at + new Vector2(0, 24), other.Name, 15, MapStyle.Ink, MapStyle.Paper);
        }
        MapPainter.Arrow(canvas, me, _state.Heading, 0, MapStyle.Player, 1.2f);
        PaintScale(canvas, font);
        if (_controller)
        {
            var middle = Size / 2;
            canvas.DrawArc(middle, 12, 0, MathF.Tau, 24, MapStyle.Ink, 3);
            canvas.DrawLine(middle - new Vector2(20, 0), middle + new Vector2(20, 0), MapStyle.Ink, 2);
            canvas.DrawLine(middle - new Vector2(0, 20), middle + new Vector2(0, 20), MapStyle.Ink, 2);
        }
        if (_state.Tracker is { Target: not null } tracker)
        {
            var text = string.Format(T(tracker.Route is null ? "map.no_route" : "map.route"), MapText.Distance(_texts, tracker.RemainingM));
            MapPainter.Name(canvas, font, new Vector2(Size.X / 2, Size.Y - 60), text, 22, MapStyle.Ink, MapStyle.Paper);
        }
    }

    /// <summary>A scale bar and where the map data is from.</summary>
    private void PaintScale(MapCanvas canvas, Font font)
    {
        var metres = Math.Pow(10, Math.Floor(Math.Log10(150 / _scale)));
        if (metres * _scale < 60) metres *= metres * _scale < 30 ? 5 : 2;
        var (width, corner) = ((float)(metres * _scale), Size - new Vector2(20, 24));
        var from = corner - new Vector2(width, 0);
        canvas.DrawLine(from, corner, MapStyle.Ink, 4);
        canvas.DrawLine(from - new Vector2(0, 6), from + new Vector2(0, 6), MapStyle.Ink, 3);
        canvas.DrawLine(corner - new Vector2(0, 6), corner + new Vector2(0, 6), MapStyle.Ink, 3);
        MapPainter.Name(canvas, font, from + new Vector2(width / 2, -14), MapText.Distance(_texts, metres), 15, MapStyle.Ink, MapStyle.Paper);
        MapPainter.Name(canvas, font, new Vector2(Size.X - 130, Size.Y - 58), T("map.attribution"), 13, MapStyle.Ink, MapStyle.Paper);
    }

    /// <summary>Biggest first; a name that would cover an earlier one is left out.</summary>
    private void PaintSettlements(MapCanvas canvas, Font font, ProvinceData province, in MapView view)
    {
        foreach (var settlement in province.Settlements)
        {
            if (!ProvinceData.Labelled(settlement.Kind, _scale)) continue;
            // towns help finding your way; smaller places appear once you have been there
            if (settlement.Kind is SettlementKind.Village or SettlementKind.Hamlet && !Seen(settlement.X, settlement.Y)) continue;
            var at = view.ToScreen(settlement.X, settlement.Y);
            if (at.X < 0 || at.Y < 0 || at.X > Size.X || at.Y > Size.Y) continue;
            var size = settlement.Kind switch { SettlementKind.City => 26, SettlementKind.Town => 20, SettlementKind.Village => 17, _ => 15 };
            // above or below the spot when a pin sits on it
            Label(canvas, font, _pins.Exists(pin => pin.HasPoint(at)) ? at - new Vector2(0, 30) : at, settlement.Name, size);
        }
    }
}
