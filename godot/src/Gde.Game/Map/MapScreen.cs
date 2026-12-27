using Gde.Game.Controls;
using Gde.Core;
using Gde.Game.Ui;
using Gde.Places;
using Gde.Ui;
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
    private bool _pressed, _dragged, _controller;
    private long _drawn;
    private double _still;
    private string _travelTopic = "";
    private (double X, double Y)? _picked;
    private readonly List<Rect2> _labels = [], _claimed = [];
    /// <summary>Names on the map; with the buttons around it the screen stays under sixty words.</summary>
    private const int MaxNameWords = 24;
    private readonly List<(Vector2 At, string Text, int Size)> _pinNames = [];
    private int _words;
    private readonly PanelContainer _legend = new() { Visible = false };
    private ScrollContainer? _legendScroll;
    private readonly Dictionary<string, CheckBox> _toggles = [];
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

        var safe = new Control { MouseFilter = MouseFilterEnum.Ignore };
        AddChild(safe);
        SafeArea.Keep(safe, Inset.Hud);
        // the buttons wrap on a narrow window; in the menu the tab already says where you are
        var top = new HFlowContainer();
        top.AddThemeConstantOverride("h_separation", 8);
        top.AddThemeConstantOverride("v_separation", 8);
        if (!embedded) top.AddChild(Ui.UiTheme.Title("map-trifold", T("map.title")));
        var group = new ButtonGroup();
        foreach (var (mode, key) in new[] { (TravelMode.Foot, "map.mode.foot"), (TravelMode.Bike, "map.mode.bike"), (TravelMode.Car, "map.mode.car") })
        {
            var button = new Button { Text = T(key), ToggleMode = true, ButtonGroup = group };
            button.Pressed += () => PreferredMode = mode;
            _modes.AddChild(button);
        }
        top.AddChild(_modes);
        top.AddChild(BuildSearch());
        top.AddChild(Small("+", "map.zoom_in", () => Zoom(1.4f, Size / 2)));
        top.AddChild(Small("−", "map.zoom_out", () => Zoom(1 / 1.4f, Size / 2)));
        top.AddChild(Button("map.me", ToSelf));
        top.AddChild(Button("map.province", ShowProvince));
        top.AddChild(Button("map.legend", ShowLegend));
        if (!embedded)
        {
            var close = Button("map.close", Close);
            close.Icon = Ui.Icons.Get("x", 24);
            top.AddChild(close);
        }
        var header = new PanelContainer();
        header.AddChild(top);
        safe.AddChild(header);
        header.SetAnchorsAndOffsetsPreset(LayoutPreset.TopWide, LayoutPresetMode.Minsize, 12);
        if (embedded) FocusMode = FocusModeEnum.All;

        var footer = new Label { Text = T("map.help"), AutowrapMode = TextServer.AutowrapMode.Off };
        footer.AddThemeFontSizeOverride("font_size", 18);
        var help = new PanelContainer();
        help.AddChild(footer);
        safe.AddChild(help);
        help.SetAnchorsAndOffsetsPreset(LayoutPreset.BottomLeft, LayoutPresetMode.Minsize, 12);
        help.GrowVertical = GrowDirection.Begin;

        safe.AddChild(_legend);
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
        AddChild(_resultPanel);
    }

    private string T(string key) => _texts[new TextKey(key)];

    private Button Small(string sign, string tip, Action pressed)
    {
        var button = new Button { Text = sign, TooltipText = T(tip), CustomMinimumSize = new Vector2(48, 0) };
        button.Pressed += pressed;
        return button;
    }

    /// <summary>One switch per layer in groups, each with its own icon (mapview.js LEGEND).</summary>
    public void BuildLegend()
    {
        if (_legend.GetChildCount() > 0) return;
        var scroll = new ScrollContainer { HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, FollowFocus = true };
        _legendScroll = scroll;
        var rows = new VBoxContainer { SizeFlagsHorizontal = SizeFlags.ExpandFill };
        scroll.AddChild(rows);
        _legend.AddChild(scroll);
        var all = new HBoxContainer();
        all.AddChild(Button("map.all_on", () => SetAll(true)));
        all.AddChild(Button("map.all_off", () => SetAll(false)));
        rows.AddChild(all);
        rows.AddChild(Heading("map.group.Always"));
        var always = new Label { Text = T("map.always"), AutowrapMode = TextServer.AutowrapMode.WordSmart, CustomMinimumSize = new Vector2(260, 0) };
        always.AddThemeFontSizeOverride("font_size", 16);
        rows.AddChild(always);
        foreach (var group in Enum.GetValues<LegendGroup>())
        {
            rows.AddChild(Heading($"map.group.{group}"));
            foreach (var layer in MapLegend.All)
            {
                if (layer.Group != group) continue;
                var line = new HBoxContainer();
                var id = layer.Id;
                if (group != LegendGroup.View)
                    line.AddChild(new MapCanvas(c => MapIcons.Draw(c, UiTheme.BodyBold, new Vector2(14, 14), id)) { CustomMinimumSize = new Vector2(28, 28) });
                var toggle = new CheckBox { Text = _texts[layer.Name], ButtonPressed = _state.Layers.On(id) };
                toggle.AddThemeFontSizeOverride("font_size", 18);
                toggle.Toggled += on => _state.Layers.Set(id, on);
                _toggles[id] = toggle;
                line.AddChild(toggle);
                rows.AddChild(line);
            }
        }
    }

    private Label Heading(string key)
    {
        var label = new Label { Text = T(key) };
        label.AddThemeFontSizeOverride("font_size", 22);
        return label;
    }

    private void SetAll(bool on)
    {
        foreach (var (_, toggle) in _toggles) toggle.ButtonPressed = on;
    }

    private void ShowLegend()
    {
        _legend.Visible = !_legend.Visible;
        if (_legendScroll is not null) _legendScroll.CustomMinimumSize = new Vector2(300, Math.Max(200, Size.Y - 180));
    }

    private bool On(string layer) => _state.Layers.On(layer);

    private void PaintSites(MapCanvas canvas, Font font, in MapView view)
    {
        if (_state.Sites is not { } sites) return;
        var (x0, y0) = view.ToWorld(Vector2.Zero);
        var (x1, y1) = view.ToWorld(Size);
        var tier = MapIcons.Tier(_scale);
        var count = MapLegend.Query(sites, x0, y0, x1, y1, tier, _state.Layers.Test, On("alleenBelangrijk"), _sites);
        // what the game knows goes first: it may not be covered by a shop
        PaintPins(canvas, font, view);
        for (var i = 0; i < count; i++)
        {
            var site = sites[_sites[i]];
            if (MapLegend.LayerOf(site) is not { } layer || !Seen(site.X, site.Y)) continue;
            var at = view.ToScreen(site.X, site.Y);
            // the most important came first: what would cover it is left out
            if (!Claim(at)) continue;
            MapIcons.Draw(canvas, font, at, layer);
            if (On("names") && _scale > 0.9f && layer == "landmark" && site.Name is { } name)
                _pinNames.Add((at + new Vector2(0, 26), _texts[name], 16));
        }
    }

    private void PaintPins(MapCanvas canvas, Font font, in MapView view)
    {
        var tier = MapIcons.Tier(_scale);
        foreach (var pin in _state.Pins)
        {
            if (!Listed(pin, tier)) continue;
            var at = view.ToScreen(pin.X, pin.Y);
            if (at.X < -20 || at.Y < -20 || at.X > Size.X + 20 || at.Y > Size.Y + 20) continue;
            // what is yours is always drawn; a plain pin on a taken spot (the stop across the road) is left out
            if (!Claim(at) && pin.Tone == PinTone.Plain) continue;
            MapIcons.Draw(canvas, font, at, pin.Layer, 9, MapOverlay.Colour(pin.Tone));
            if (On("names") && _scale > 0.9f && pin.Label is { } label)
                _pinNames.Add((at + new Vector2(0, 26), label, 16));
        }
    }

    private bool Listed(in MapPin pin, int tier) =>
        // zoomed out to the province only what is yours stays: hundreds of houses for sale bury the land and its names
        (tier >= 2 || pin.Tone is PinTone.Own or PinTone.Ready || pin.Layer is "car" or "companion")
        && On(pin.Layer) && (pin.Layer != "halte" || tier >= 3) && MapLegend.Shown(pin.Layer, tier, On("alleenBelangrijk"))
        && (pin.Layer != "percelen" || !On("oogstklaarAlleen") || pin.Tone == PinTone.Ready);


    // pins keep their distance from each other and from you and your goal; false when the spot is taken
    private bool Claim(Vector2 at)
    {
        var area = new Rect2(at - new Vector2(15, 15), new Vector2(30, 30));
        var free = !_claimed.Exists(taken => taken.Intersects(area));
        if (free) _claimed.Add(area);
        return free;
    }

    // a name that would run through a pin or a name already drawn is left out
    private void Label(CanvasItem canvas, Font font, Vector2 at, string text, int size)
    {
        var box = font.GetStringSize(text, HorizontalAlignment.Left, -1, size);
        var area = new Rect2(at - new Vector2(box.X / 2, size), new Vector2(box.X, size * 1.4f));
        var words = text.AsSpan().Count(' ') + 1;
        if (_words + words > MaxNameWords || _labels.Exists(taken => taken.Intersects(area)) || _claimed.Exists(taken => taken.Intersects(area))) return;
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
        CloseSearch();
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
        if (_resultPanel.Visible || _search.HasFocus()) CloseSearch();
        else if (_bar.Visible) HideBar();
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

    private bool Seen(double x, double y) => !On("fog") || _state.Fog is not { } fog || fog.IsRevealed(x, y);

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
        var pinned = PinAt(screen);
        if (pinned is { } hit) (x, y) = (hit.X, hit.Y);
        else if (place is not null) (x, y) = (place.X, place.Y);
        else if (destination is not null) (x, y) = (destination.X, destination.Y);
        _picked = (x, y);
        var waypoint = OnWaypoint(x, y);
        _barTitle.Text = pinned is { Label: { } pinName } ? pinName
            : pinned is { } unnamed ? T($"map.layer.{unnamed.Layer}")
            : destination is not null ? destination.Station ? string.Format(T("map.pick.station"), destination.Name) : destination.Name
            : waypoint ? T("map.pick.waypoint")
            : sign is not null ? T("map.pick.signpost")
            : place is null ? SiteName(x, y) ?? T("map.pick.spot")
            : place.Name.Length > 0 ? place.Name : T("map.pick.garage");
        _travelTopic = destination is not null ? MapSystem.TravelTopic(destination) : waypoint ? MapSystem.TravelToSpotTopic(x, y) : "";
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
            && MapLegend.LayerOf(sites[i]) is { } layer && On(layer)
            ? sites[i].Name is { } name ? _texts[name] : T($"map.layer.{layer}")
            : null;

    private bool Listed(PlaceKind kind) => On(kind == PlaceKind.Garage ? "garage" : "landmark");

    private bool ShowSigns => On("signposts") && _scale > 1.2f;

    private MapPin? PinAt(Vector2 screen)
    {
        var tier = MapIcons.Tier(_scale);
        foreach (var pin in _state.Pins)
            if (Listed(pin, tier) && View.ToScreen(pin.X, pin.Y).DistanceTo(screen) <= SnapPx) return pin;
        return null;
    }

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
        if (happened is InputEventMouseButton { Pressed: true }) CloseSearch();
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
        // typing a name is not moving the map
        if (!Visible || _search.HasFocus() && happened is InputEventKey) return;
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
        Redraw(delta);
    }

    // a map that stands still is drawn a few times a second (arrows of others, the fog), not every frame
    private void Redraw(double delta)
    {
        var view = HashCode.Combine(_x, _y, _scale, Size, _state.Layers.Version, _state.Version, _state.Waypoint, _controller);
        var now = HashCode.Combine(view, _state.Objective, _state.At, _state.Heading, _state.Map is null, _state.Tracker?.Route);
        _still += delta;
        if (now == _drawn && _still < 0.1) return;
        (_drawn, _still) = (now, 0);
        _canvas.QueueRedraw();
    }

    // the province is still being read: the sign of the loading screens in the middle of the empty map
    private void PaintWait(MapCanvas canvas)
    {
        var s = TitleArt.Scale(Size);
        var title = T("map.loading");
        var size = (int)(44 * s);
        var plate = new Vector2(UiTheme.Condensed.GetStringSize(title, HorizontalAlignment.Left, -1, size).X + 140 * s, 108 * s);
        var at = ((Size - plate) / 2).Round();
        canvas.DrawStyleBox(TitleArt.Box(UiTheme.Paper, (int)(7 * s)), new Rect2(at, plate));
        canvas.DrawStyleBox(TitleArt.Box(UiTheme.Yellow, 0, (int)(3 * s), (int)(12 * s)), new Rect2(at + new Vector2(18, 18) * s, new Vector2(72, 72) * s));
        var icon = (int)(48 * s);
        canvas.DrawTexture(TitleArt.Icon("kaart", icon), at + new Vector2(30, 30) * s);
        canvas.DrawString(UiTheme.Condensed, at + new Vector2(108 * s, 70 * s), title, HorizontalAlignment.Left, -1, size, UiTheme.Ink);
    }

    private void Paint(MapCanvas canvas)
    {
        var font = UiTheme.BodyBold;
        _labels.Clear();
        _claimed.Clear();
        _pinNames.Clear();
        _words = 0;
        canvas.DrawRect(new Rect2(Vector2.Zero, Size), MapStyle.Meadow);
        if (_state.Map is not { } map)
        {
            PaintWait(canvas);
            return;
        }
        var view = View;
        var reach = Size.Length() / 2;
        _state.Images?.Base(canvas, view, reach);
        var complete = true;
        if (_scale >= MapPainter.TileScale) complete = MapPainter.Land(canvas, map, view, reach, _scale > 0.35f && On("buildings"), _scale > 0.5f);
        // tiles that are still on their way ask for another frame
        if (!complete) _drawn = 0;
        if (On("fog") && _state.Fog is { } fog) _state.Images?.Fog(canvas, view, fog);
        MapOverlay.Areas(canvas, view, _state.Areas);
        if (_state.Tracker?.Route is { } route) MapPainter.Route(canvas, view, route, _state.Tracker.Segment, _state.At, false);
        bool OnScreen(Vector2 at) => at.X > -100 && at.Y > -20 && at.X < Size.X + 100 && at.Y < Size.Y + 20;
        if (ShowSigns)
        {
            var (x0, y0) = view.ToWorld(Vector2.Zero);
            var (x1, y1) = view.ToWorld(Size);
            foreach (var sign in map.Signposts.In(x0, y0, x1, y1))
                if (Seen(sign.X, sign.Y)) MapPainter.Sign(canvas, view.ToScreen(sign.X, sign.Y));
        }
        // you and your goals claim their spot before the pins do
        var me = view.ToScreen(_state.At.X, _state.At.Y);
        Claim(me);
        if (_state.Waypoint is { } wanted) Claim(view.ToScreen(wanted.X, wanted.Y) - new Vector2(0, 16));
        if (_state.Objective is { } story) Claim(view.ToScreen(story.X, story.Y));
        foreach (var place in map.Places)
        {
            var at = view.ToScreen(place.X, place.Y);
            if (!OnScreen(at)) continue;
            if (place.Kind == PlaceKind.Neighbourhood) continue;
            if (_state.Sites is null && Seen(place.X, place.Y) && (_scale > 0.4f || (place.Kind == PlaceKind.Landmark && _scale > 0.08f)))
            {
                MapPainter.Badge(canvas, at, place.Kind);
                Claim(at);
                if (On("names") && _scale > 0.9f && place.Name.Length > 0) _pinNames.Add((at + new Vector2(0, 26), place.Name, 16));
            }
        }
        if (On("borders")) PaintBorders(canvas, view);
        PaintSites(canvas, font, view);
        if (On("trein"))
            foreach (var station in map.Province.Destinations.Values)
                if (station.Station && view.ToScreen(station.X, station.Y) is var at && OnScreen(at) && _scale > 0.02f)
                    if (Claim(at)) MapIcons.Draw(canvas, font, at, "trein");
        // no name under the line about your goal or under the scale bar
        _labels.Add(new Rect2(Size.X / 2 - 160, Size.Y - 78, 320, 34));
        _labels.Add(new Rect2(Size.X - 250, Size.Y - 72, 250, 72));
        // names after the pins, so that no name runs through one; biggest first
        if (On("names")) PaintSettlements(canvas, font, map.Province, view);
        if (On("wijken") && _scale is > 0.15f and < 1.6f)
            foreach (var place in map.Places)
                if (place.Kind == PlaceKind.Neighbourhood && view.ToScreen(place.X, place.Y) is var at && OnScreen(at))
                    Label(canvas, font, at, place.Name, 17);
        foreach (var (at, text, size) in _pinNames) Label(canvas, font, at, text, size);
        if (On("streets") && _scale > 0.9f) PaintStreets(canvas, font, map, view);
        foreach (var (where, label) in _state.Markers)
        {
            var at = view.ToScreen(where.X, where.Y);
            if (!On("bijbaan")) break;
            if (MapIcons.Tier(_scale) < 2 || !Claim(at)) continue;
            MapPainter.Spot(canvas, at);
            if (On("names") && _scale > 0.35f) Label(canvas, font, at + new Vector2(0, 20), label, 16);
        }
        if (_state.Home is { } home) MapPainter.House(canvas, view.ToScreen(home.X, home.Y));
        if (_state.Objective is { } objective) MapPainter.Objective(canvas, view.ToScreen(objective.X, objective.Y));
        if (_state.Waypoint is { } goal) MapPainter.Pin(canvas, view.ToScreen(goal.X, goal.Y));
        MapOverlay.MissionLine(canvas, view, _state.MissionPoints, _state.MissionFrom);
        MapOverlay.Units(canvas, view, _state.Units, 0);
        foreach (var other in MapPainter.Others(_state.Players, _state.Me))
        {
            var at = view.ToScreen(other.Position.X, other.Position.Y);
            MapPainter.Arrow(canvas, at, other.Heading, 0, MapStyle.OtherPlayer);
            MapPainter.Name(canvas, font, at + new Vector2(0, 24), other.Name, 16, MapStyle.Ink, MapStyle.Paper);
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

    private readonly HashSet<string> _named = [];

    private void PaintStreets(MapCanvas canvas, Font font, MapData map, in MapView view)
    {
        _named.Clear();
        foreach (var tile in map.Tiles)
        {
            var corner = view.ToScreen(tile.X, tile.Y);
            var side = 1000 * _scale;
            if (corner.X > Size.X || corner.Y > Size.Y || corner.X + side < 0 || corner.Y + side < 0) continue;
            foreach (var street in tile.Labels)
            {
                var a = corner + street.A * _scale;
                var b = corner + street.B * _scale;
                var width = font.GetStringSize(street.Name, HorizontalAlignment.Left, -1, 14).X;
                // only where the street is long enough on screen to carry its name
                var words = street.Name.AsSpan().Count(' ') + 1;
                if (a.DistanceTo(b) < width * 0.7f || _words + words > MaxNameWords || _claimed.Exists(c => c.HasPoint((a + b) / 2)) || !_named.Add(street.Name)) continue;
                _words += words;
                var turn = (b - a).Angle();
                if (turn > MathF.PI / 2) turn -= MathF.PI;
                else if (turn < -MathF.PI / 2) turn += MathF.PI;
                canvas.DrawSetTransform((a + b) / 2, turn);
                MapPainter.Name(canvas, font, Vector2.Zero, street.Name, 14, MapStyle.Ink, MapStyle.Paper);
                canvas.DrawSetTransform(Vector2.Zero, 0);
            }
        }
    }

    private double _barMetres = -1;
    private string _barText = "", _credit = "";

    /// <summary>A scale bar and where the map data is from.</summary>
    private void PaintScale(MapCanvas canvas, Font font)
    {
        // 1, 2 or 5 times a power of ten, at least 60 pixels long
        var metres = Math.Pow(10, Math.Floor(Math.Log10(150 / _scale)));
        if (metres * _scale < 60) metres *= metres * _scale < 30 ? 5 : 2;
        if (metres != _barMetres) (_barMetres, _barText, _credit) = (metres, MapText.Distance(_texts, metres), T("map.attribution"));
        var corner = Size - new Vector2(24, 24);
        var from = corner - new Vector2((float)(metres * _scale), 0);
        canvas.DrawLine(from, corner, MapStyle.Ink, 4);
        canvas.DrawLine(from - new Vector2(0, 6), from + new Vector2(0, 6), MapStyle.Ink, 3);
        canvas.DrawLine(corner - new Vector2(0, 6), corner + new Vector2(0, 6), MapStyle.Ink, 3);
        MapPainter.Name(canvas, font, (from + corner) / 2 - new Vector2(0, 14), _barText, 15, MapStyle.Ink, MapStyle.Paper);
        MapPainter.Name(canvas, font, new Vector2(Size.X - 130, Size.Y - 58), _credit, 13, MapStyle.Ink, MapStyle.Paper);
    }

    /// <summary>The borders of neighbourhoods as the game hands them over.</summary>
    private void PaintBorders(MapCanvas canvas, in MapView view)
    {
        if (_scale < 0.12f) return;
        var (x0, y0) = view.ToWorld(Vector2.Zero);
        var (x1, y1) = view.ToWorld(Size);
        foreach (var border in _state.Borders)
            if (border.Touches(x0, y0, x1, y1)) MapOverlay.Border(canvas, view, border, _borderPoints);
    }

    private readonly List<Vector2[]> _borderPoints = [];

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
            var size = settlement.Kind switch { SettlementKind.City => 26, SettlementKind.Town => 20, SettlementKind.Village => 17, _ => 16 };
            // above the spot when a pin sits on it
            Label(canvas, font, _claimed.Exists(pin => pin.HasPoint(at)) ? at - new Vector2(0, 30) : at, settlement.Name, size);
        }
    }
}
