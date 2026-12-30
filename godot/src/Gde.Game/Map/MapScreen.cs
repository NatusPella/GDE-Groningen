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
    private const float MinScale = 0.006f, MaxScale = 4, SnapPx = 36;

    private readonly MapState _state;
    /// <summary>Inside the menu: the map fills the sheet of the menu, and the pad's stick stays on the map.</summary>
    private readonly bool _embedded;
    private readonly Texts _texts;
    private readonly MapCanvas _canvas, _beat;
    private double _x, _y, _pressedX, _pressedY;
    private float _scale = 1.1f;
    private Vector2 _pressedAt;
    private bool _pressed, _dragged, _controller, _province;
    private long _drawn;
    private double _still;
    private string _travelTopic = "";
    private (double X, double Y)? _picked;
    private readonly List<Rect2> _labels = [], _claimed = [];
    /// <summary>Names on the map; with the chrome around it the screen stays under sixty words.</summary>
    private const int MaxNameWords = 16;
    private readonly List<(Vector2 At, string Text, int Size)> _pinNames = [];
    private readonly MapBadges _badges = new();
    private readonly List<(Player Player, Vector2 From, Vector2 At)> _mates = [];
    private const float MateSize = 48;
    private int _words;
    private readonly int[] _sites = new int[4000];

    public event Action<double, double>? WaypointChosen;
    public event Action? WaypointCleared;
    /// <summary>"Kaartsprong" is on: shift and click goes there at once.</summary>
    public bool ShiftJumps { get; set; }
    public event Action<double, double>? JumpAsked;
    public event Action? Closed;

    /// <summary>"Kaart delen" with the others in the game.</summary>
    public event Action? ShareAsked;

    /// <summary>A vote topic: the group decides about the trip.</summary>
    public event Action<string>? TravelProposed;

    /// <summary>Chosen on the place card; null follows how you travel now.</summary>
    public TravelMode? PreferredMode { get; private set; }

    public MapScreen() : this(new MapState(), Texts.Load()) { }

    public MapScreen(MapState state, Texts texts, bool embedded = false)
    {
        (_state, _texts, _embedded) = (state, texts, embedded);
        Visible = false;
        MouseFilter = MouseFilterEnum.Stop;
        FocusMode = FocusModeEnum.All;
        AccessibilityName = T("ui.a11y.map");
        AccessibilityDescription = T("ui.a11y.map.help");
        ClipContents = true;
        SetAnchorsPreset(LayoutPreset.FullRect);
        _canvas = new MapCanvas(Paint);
        AddChild(_canvas);
        // the beat around the goals is drawn every frame; the map under it only when something changes
        _beat = new MapCanvas(PaintBeat);
        AddChild(_beat);
        BuildChrome();
    }

    private string T(string key) => _texts[new TextKey(key)];

    private bool On(string layer) => _state.Layers.On(layer);

    private static readonly (string Key, double X, double Y)[] Regions =
    [
        ("map.region.friesland", -36354, 5967), ("map.region.drenthe", 4223, 32153),
        ("map.region.duitsland", 51508, 14414), ("map.region.waddenzee", -10086, -27728), ("map.region.noordzee", 8202, -44725),
    ];

    private void Offer(in MapView view, double x, double y, string layer, int zoom, PinTone tone = PinTone.Plain, string? label = null)
    {
        var at = view.ToScreen(x, y);
        if (at.X < -40 || at.Y < -40 || at.X > Size.X + 40 || at.Y > Size.Y + 40 || !Listed(layer, tone, zoom)) return;
        // your companion walks beside you: the arrow says enough
        if (layer == "companion" && at.DistanceTo(view.ToScreen(_state.At.X, _state.At.Y)) < 60) return;
        _badges.Add(at, layer, false, zoom, tone, label);
    }

    // everything that wants a badge, placed by rank: what the game knows first, then the places of the map
    private void PaintSites(MapCanvas canvas, MapData map, in MapView view)
    {
        // the borders of the land: yours in yellow, that of the others in blue
        foreach (var (ring, own) in _state.Parcels)
        {
            var points = new Vector2[ring.Length + 1];
            for (var i = 0; i < points.Length; i++) points[i] = view.ToScreen(ring[i % ring.Length].X, ring[i % ring.Length].Y);
            canvas.DrawPolyline(points, MapStyle.Ink, 5, true);
            canvas.DrawPolyline(points, own ? UiTheme.Yellow : new Color("4a8ee0"), 2.5f, true);
        }
        var zoom = MapIcons.Tier(_scale);
        _badges.Clear();
        _badges.Reserve(view.ToScreen(_state.At.X, _state.At.Y), 48);
        var goal = GoalSize(zoom);
        if (_state.Waypoint is { } wanted)
        {
            var spot = view.ToScreen(wanted.X, wanted.Y);
            _badges.ReserveGoal(spot - new Vector2(0, goal * 0.66f), goal * 0.9f);
            _badges.ReserveGoal(spot, goal * 1.1f);
        }
        if (_state.Objective is { } story) _badges.ReserveGoal(view.ToScreen(story.X, story.Y), goal);
        _mates.Clear();
        foreach (var other in _state.Players)
        {
            if (!other.Connected || other.Id == _state.Me) continue;
            var from = view.ToScreen(other.Position.X, other.Position.Y);
            _mates.Add((other, from, _badges.Spread(from, MateSize)));
        }
        foreach (var pin in _state.Pins) Offer(view, pin.X, pin.Y, pin.Layer, zoom, pin.Tone, pin.Label);
        foreach (var (where, label) in _state.Missions) Offer(view, where.X, where.Y, "zijmissie", zoom, label: label);
        foreach (var (where, label) in _state.Calls) Offer(view, where.X, where.Y, "seintje", zoom, label: label);
        if (_state.Home is { } home) Offer(view, home.X, home.Y, "home", zoom);
        foreach (var (where, label) in _state.Markers)
            Offer(view, where.X, where.Y, _state.Working ? "bijbaandoel" : "bijbaan", zoom,
                _state.Objective is { } asked && asked.DistanceTo(where) < 1 ? PinTone.Ready : PinTone.Plain, label);
        foreach (var station in map.Province.Destinations.Values)
            if (station.Station && _scale > 0.015f) Offer(view, station.X, station.Y, "trein", zoom);
        if (_state.Sites is { } sites)
        {
            var (x0, y0) = view.ToWorld(Vector2.Zero);
            var (x1, y1) = view.ToWorld(Size);
            var count = MapLegend.Query(sites, x0, y0, x1, y1, zoom, _state.Layers.Test, false, _sites);
            for (var i = 0; i < count; i++)
            {
                var site = sites[_sites[i]];
                if (MapLegend.LayerOf(site) is { } layer && Seen(site.X, site.Y))
                    Offer(view, site.X, site.Y, layer, zoom, label: layer == "landmark" && site.Name is { } name ? _texts[name] : null);
            }
        }
        else
            foreach (var place in map.Places)
                if (place.Kind != PlaceKind.Neighbourhood && Seen(place.X, place.Y))
                    Offer(view, place.X, place.Y, place.Kind == PlaceKind.Garage ? "garage" : "landmark", zoom);
        _badges.Draw(canvas);
        foreach (var sign in _badges.Shown)
        {
            _claimed.Add(new Rect2(sign.At - new Vector2(sign.Size, sign.Size) / 2, sign.Size, sign.Size));
            if (On("names") && _scale > 1.6f && sign.Label is { } label && sign.Count == 1)
                _pinNames.Add((sign.At + new Vector2(0, sign.Size / 2 + 18), label, 24));
        }
    }

    private bool Listed(string layer, PinTone tone, int zoom) =>
        On(MapIcons.Toggle(layer)) && MapRanks.Visible(layer, tone, zoom, On("alleenBelangrijk"))
        && (layer != "percelen" || !On("oogstklaarAlleen") || tone == PinTone.Ready);

    // names keep their distance from each other and from the badges; false when the spot is taken
    private bool Claim(Vector2 at, float side)
    {
        var area = new Rect2(at - new Vector2(side, side) / 2, new Vector2(side, side));
        var free = !_claimed.Exists(taken => taken.Intersects(area)) && !_labels.Exists(taken => taken.Intersects(area));
        if (free) _claimed.Add(area);
        return free;
    }

    // a name that would run through a pin or a name already drawn is left out
    private void Label(CanvasItem canvas, Font font, Vector2 at, string text, int size)
    {
        var box = font.GetStringSize(text, HorizontalAlignment.Left, -1, size);
        var area = new Rect2(at - new Vector2(box.X / 2, size * 0.7f), new Vector2(box.X, size * 1.2f));
        var words = text.AsSpan().Count(' ') + 1;
        if (_words + words > MaxNameWords || _labels.Exists(taken => taken.Intersects(area)) || _claimed.Exists(taken => taken.Intersects(area))) return;
        _labels.Add(area);
        _words += words;
        MapPainter.Name(canvas, font, at, text, size, MapStyle.Ink, MapStyle.Halo);
    }

    public void Open()
    {
        PreferredMode = null;
        ToSelf();
        ShowGoal();
        HideBar();
        CloseFlyout();
        CloseSearch();
        _legend.Visible = false;
        Visible = true;
    }

    public void Close()
    {
        if (!Visible) return;
        Visible = false;
        Closed?.Invoke();
    }

    /// <summary>Esc: first what lies open on the map, then the map.</summary>
    public void Back()
    {
        if (_near.Visible) CloseSearch();
        else if (_card.Visible) HideBar();
        else if (_open is not null) CloseFlyout();
        else if (_legend.Visible) ToggleLegend();
        else Close();
    }

    // before the menu hears B: first what lies open on the map
    public override void _Input(InputEvent happened)
    {
        if (!IsVisibleInTree() || happened is not InputEventJoypadButton || !(_near.Visible || _card.Visible || _legend.Visible || _open is not null)) return;
        if (!GameInput.Shared.Pressed(happened, "map_back")) return;
        Back();
        GrabFocus();
        GetViewport().SetInputAsHandled();
    }

    private void ToSelf()
    {
        (_x, _y, _province) = (_state.At.X, _state.At.Y, false);
        // far out, "naar mij" is also back to the street
        if (_scale < Stops[2]) _scale = Stops[1];
    }

    // the goal in the same picture, so it does not lie under the keys or off the screen
    private void ShowGoal()
    {
        if (Size.X <= 0 || (_state.Waypoint ?? _state.Objective) is not { } goal) return;
        if (Math.Abs(goal.X - _state.At.X) + Math.Abs(goal.Y - _state.At.Y) < 50) return;
        var (x, y, scale) = Gde.Ui.MapOpenView.Fit(_state.At.X, _state.At.Y, goal.X, goal.Y, Size.X, Size.Y, _scale, MinScale);
        (_x, _y, _scale) = (x, y, (float)scale);
    }

    /// <summary>Test pictures: the map at a chosen number of pixels per metre.</summary>
    public void ZoomTo(float scale) => Zoom(scale / _scale, Size / 2);

    public void ShowProvince()
    {
        // before the first layout the size is not known yet
        if (_state.Map?.Province.Pyramid is not { } pyramid || Size.X <= 0) { _province = true; return; }
        _province = false;
        (_x, _y) = (pyramid.X0 + pyramid.Width / 2, pyramid.Y0 + pyramid.Height / 2);
        _scale = ProvinceScale();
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

    // the view stays on the province: nothing to pan to beyond the edge of the drawn map
    private void Keep()
    {
        if (_state.Map?.Province.Pyramid is not { } frame || Size.X <= 0) return;
        _x = Within(_x, frame.X0, frame.Width, Size.X / 2 / _scale);
        _y = Within(_y, frame.Y0, frame.Height, Size.Y / 2 / _scale);
        static double Within(double at, double from, double length, double half) => length <= 2 * half ? from + length / 2 : Math.Clamp(at, from + half, from + length - half);
    }

    /// <summary>Shift+click: the streek that brings a player anywhere takes them there, when it is theirs (kaartteleport.js).</summary>
    public event Action<double, double>? TeleportChosen;

    private bool OnWaypoint(double x, double y) =>
        _state.Waypoint is { } w && Math.Sqrt((w.X - x) * (w.X - x) + (w.Y - y) * (w.Y - y)) <= Math.Max(30, SnapPx / _scale);

    private void Jump(Vector2 screen)
    {
        var (x, y) = View.ToWorld(screen);
        JumpAsked?.Invoke(x, y);
    }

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
        if (_state.Objective is { } goal && View.ToScreen(goal.X, goal.Y).DistanceTo(screen) <= SnapPx) (x, y) = (goal.X, goal.Y);
        _picked = (x, y);
        var waypoint = OnWaypoint(x, y);
        var title = pinned is { Label: { } pinName } ? pinName
            : pinned is { } unnamed ? T($"map.layer.{unnamed.Layer}")
            : destination is not null ? destination.Station ? string.Format(T("map.pick.station"), destination.Name) : destination.Name
            : waypoint ? T("map.pick.waypoint")
            : sign is not null ? T("map.pick.signpost")
            : place is null ? SiteName(x, y) ?? T("map.pick.spot")
            : place.Name.Length > 0 ? place.Name : T("map.pick.garage");
        _travelTopic = destination is not null ? MapSystem.TravelTopic(destination) : waypoint ? MapSystem.TravelToSpotTopic(x, y) : "";
        var signs = sign is null ? [] : sign.Panels.SelectMany(p => p.Lines)
            .Select(l => string.Format(T("map.signpost.line"), l.Name, MapText.Distance(_texts, l.Km * 1000))).Distinct().ToList();
        _rideLines = _travelTopic.Length > 0 ? RideLines?.Invoke(new WorldPos(_state.At.X, _state.At.Y), new WorldPos(x, y)) ?? [] : [];
        ShowCard(title, Router.Distance(_state.At, new Gde.World.Point(x, y)), signs);
    }

    /// <summary>Opens the card of a trip to a spot, as if it was the picked waypoint.</summary>
    public void OfferTripTo(double x, double y)
    {
        _picked = (x, y);
        _travelTopic = MapSystem.TravelToSpotTopic(x, y);
        ShowCard(T("map.pick.waypoint"), Router.Distance(_state.At, new Gde.World.Point(x, y)), []);
    }

    /// <summary>Where the train and the bus to a picked place would run (ovkaart.js).</summary>
    public Func<WorldPos, WorldPos, List<(RideMode Mode, (double X, double Y)[] Walk1, (double X, double Y)[] Ride, (double X, double Y)[] Walk2)>>? RideLines { get; set; }
    private List<(RideMode Mode, (double X, double Y)[] Walk1, (double X, double Y)[] Ride, (double X, double Y)[] Walk2)> _rideLines = [];

    private void DrawRideLines(CanvasItem canvas, in MapView view)
    {
        if (_picked is null) return;
        foreach (var line in _rideLines)
        {
            var colour = line.Mode == RideMode.Train ? UiTheme.Yellow : new Color("1f4e9a");
            foreach (var walk in (ReadOnlySpan<(double X, double Y)[]>)[line.Walk1, line.Walk2])
                canvas.DrawDashedLine(view.ToScreen(walk[0].X, walk[0].Y), view.ToScreen(walk[1].X, walk[1].Y), MapStyle.Ink, 3, 8);
            var points = new Vector2[line.Ride.Length];
            for (var i = 0; i < points.Length; i++) points[i] = view.ToScreen(line.Ride[i].X, line.Ride[i].Y);
            canvas.DrawPolyline(points, MapStyle.Ink, 10, true);
            canvas.DrawPolyline(points, colour, 6, true);
            canvas.DrawCircle(points[0], 8, colour);
            canvas.DrawCircle(points[^1], 8, colour);
        }
    }

    /// <summary>The ways from here to a place; null leaves the group trip without a price.</summary>
    public Func<WorldPos, WorldPos, IReadOnlyList<TravelOption>>? Rides { get; set; }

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
        MapPin? best = null;
        var score = double.MaxValue;
        foreach (var pin in _state.Pins)
        {
            var distance = View.ToScreen(pin.X, pin.Y).DistanceTo(screen);
            if (!Listed(pin.Layer, pin.Tone, tier) || distance > SnapPx) continue;
            // where signs overlap what is yours wins within a few pixels (mapiconhit.js pickIcon)
            var weighed = distance - (pin.Tone is PinTone.Own or PinTone.Ready ? 7 : pin.Layer is "car" or "companion" ? 4 : 0);
            if (weighed < score) (best, score) = (pin, weighed);
        }
        return best;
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

    public override void _Notification(int what)
    {
        if (what == NotificationAccessibilityUpdate && GetAccessibilityElement() is { IsValid: true } element)
            AccessibilityServer.UpdateSetRole(element, AccessibilityServer.AccessibilityRole.Region);
    }

    public override void _GuiInput(InputEvent happened)
    {
        if (happened is InputEventMouseButton { Pressed: true })
        {
            CloseSearch();
            CloseFlyout();
        }
        switch (happened)
        {
            // two fingers on a phone (project setting enable_pan_and_scale_gestures)
            case InputEventMagnifyGesture pinch:
                Zoom(pinch.Factor, pinch.Position);
                break;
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
                if (button.Pressed) GrabFocus();
                if (button.Pressed) (_pressed, _dragged, _pressedAt, _pressedX, _pressedY) = (true, false, button.Position, _x, _y);
                else if (_pressed)
                {
                    _pressed = false;
                    if (_dragged) break;
                    if (button.ShiftPressed && ShiftJumps) Jump(button.Position);
                    else if (button.ShiftPressed)
                    {
                        var (tx, ty) = View.ToWorld(button.Position);
                        TeleportChosen?.Invoke(tx, ty);
                    }
                    else Pick(button.Position);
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
        // A on a button of the map presses that button, it does not pick the spot under the crosshair
        if (input.Pressed(happened, "map_pick") && GetViewport().GuiGetFocusOwner() is Button) return;
        if (input.Pressed(happened, "map_pick")) Pick(Size / 2);
        else if (input.Pressed(happened, "map_back")) Back();
        else if (input.Pressed(happened, "map_clear"))
        {
            WaypointCleared?.Invoke();
            HideBar();
        }
        else if (input.Pressed(happened, "map_self")) ToSelf();
        else if (input.Pressed(happened, "map_zoom_in")) Zoom(1.6f, Size / 2);
        else if (input.Pressed(happened, "map_zoom_out")) Zoom(1 / 1.6f, Size / 2);
        else if (happened is InputEventJoypadButton { Pressed: true, ButtonIndex: JoyButton.LeftStick }) OpenNear();
        else return;
        GetViewport().SetInputAsHandled();
    }

    public override void _Process(double delta)
    {
        if (!Visible) return;
        if (_province) ShowProvince();
        // with a button focused the stick moves the focus, not the map
        if (GetViewport().GuiGetFocusOwner() is null || GetViewport().GuiGetFocusOwner() == this)
        {
            var (stickX, stickY) = GameInput.Shared.LeftStick();
            var stick = new Vector2((float)stickX, (float)stickY);
            if (stick.Length() > 0.2f && !_card.Visible)
            {
                _controller = true;
                (_x, _y) = (_x + stick.X * 900 * delta / _scale, _y + stick.Y * 900 * delta / _scale);
            }
        }
        var zoom = GameInput.Shared.RightStick().Y;
        if (Math.Abs(zoom) > 0.2f) Zoom((float)Math.Exp(-zoom * delta * 1.5), Size / 2);
        Keep();
        _beat.QueueRedraw();
        Redraw(delta);
    }

    // on the whole province a full-size goal covered a town and its name
    private static float GoalSize(int zoom) => MapRanks.Size(MapRank.Goal) * (zoom == 0 ? 0.55f : zoom == 1 ? 0.75f : 1);

    private void PaintBeat(MapCanvas canvas)
    {
        if (_state.Map is null) return;
        var size = GoalSize(MapIcons.Tier(_scale));
        if (_state.Objective is { } objective) MapIcons.Pulse(canvas, View.ToScreen(objective.X, objective.Y), size * 0.9f);
        if (_state.Waypoint is { } goal) MapIcons.Pulse(canvas, View.ToScreen(goal.X, goal.Y), size * 0.5f);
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
        ShowScale();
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
        var font = UiTheme.Condensed;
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
        // yellow is the road to the story, purple dashes the road to your own goal
        if (_state.Tracker?.Route is { } route) MapPainter.Route(canvas, view, route, _state.Tracker.Segment, _state.At, _state.Waypoint is not null);
        bool OnScreen(Vector2 at) => at.X > -100 && at.Y > -20 && at.X < Size.X + 100 && at.Y < Size.Y + 20;
        if (ShowSigns)
        {
            var (x0, y0) = view.ToWorld(Vector2.Zero);
            var (x1, y1) = view.ToWorld(Size);
            foreach (var sign in map.Signposts.In(x0, y0, x1, y1))
                if (Seen(sign.X, sign.Y)) MapPainter.Sign(canvas, view.ToScreen(sign.X, sign.Y));
        }
        // you and your goals claim their spot before any name does
        var me = view.ToScreen(_state.At.X, _state.At.Y);
        Claim(me, 48);
        if (_state.Waypoint is { } wanted) Claim(view.ToScreen(wanted.X, wanted.Y) - new Vector2(0, 50), 100);
        if (_state.Objective is { } story) Claim(view.ToScreen(story.X, story.Y), 110);
        if (On("borders")) PaintBorders(canvas, view);
        if (On("gebieden_stand")) PaintTerritory(canvas, view);
        if (On("land")) PaintFields(canvas, view);
        if (On("betreedbaar")) PaintDoors(canvas, view);
        PaintKart(canvas, view);
        var tier = MapIcons.Tier(_scale);
        // far out the names of the places come first: they help finding your way
        if (tier < 2 && On("names")) PaintSettlements(canvas, font, map.Province, view);
        // the regions around the province (mapedge.js)
        if (MapIcons.Tier(_scale) < 2 && On("names"))
            foreach (var (key, x, y) in Regions)
                if (view.ToScreen(x, y) is var spot && OnScreen(spot)) Label(canvas, font, spot, T(key), 30);
        PaintSites(canvas, map, view);
        // names after the pins, so that no name runs through one; biggest first
        if (tier >= 2 && On("names")) PaintSettlements(canvas, font, map.Province, view);
        if (On("wijken") && _scale is > 0.15f and < 2.4f)
            foreach (var place in map.Places)
                if (place.Kind == PlaceKind.Neighbourhood && view.ToScreen(place.X, place.Y) is var at && OnScreen(at))
                    Label(canvas, font, at, place.Name, 24);
        foreach (var (at, text, size) in _pinNames) Label(canvas, font, at, text, size);
        if (On("streets") && _scale > 1.4f) PaintStreets(canvas, UiTheme.BodyBold, map, view);
        MapOverlay.MissionLine(canvas, view, _state.MissionPoints, _state.MissionFrom);
        MapOverlay.Mission(canvas, view, _state.Mission, 48);
        MapOverlay.Units(canvas, view, _state.Units, 72);
        DrawRideLines(canvas, view);
        foreach (var (other, from, at) in _mates)
        {
            MapBadges.Leader(canvas, from, at, MateSize);
            MapIcons.Teammate(canvas, at, other.Id, other.Name, _state.ColourOf?.Invoke(other.Id) ?? MapStyle.OtherSeat(other.Id), MateSize);
            MapPainter.Name(canvas, font, at + new Vector2(0, 46), other.Name, 24, MapStyle.Ink, MapStyle.Halo);
        }
        var big = GoalSize(MapIcons.Tier(_scale));
        if (_state.Objective is { } objective) MapIcons.Objective(canvas, view.ToScreen(objective.X, objective.Y), big);
        if (_state.Waypoint is { } goal) MapIcons.Waypoint(canvas, view.ToScreen(goal.X, goal.Y), big * 0.85f);
        MapPainter.Arrow(canvas, me, _state.Heading, 0, MapStyle.Player, 57);
        if (_controller)
        {
            var middle = Size / 2;
            canvas.DrawArc(middle, 18, 0, MathF.Tau, 24, MapStyle.Ink, 4);
            canvas.DrawLine(middle - new Vector2(30, 0), middle + new Vector2(30, 0), MapStyle.Ink, 3);
            canvas.DrawLine(middle - new Vector2(0, 30), middle + new Vector2(0, 30), MapStyle.Ink, 3);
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
                var width = font.GetStringSize(street.Name, HorizontalAlignment.Left, -1, 21).X;
                // only where the street is long enough on screen to carry its name
                var words = street.Name.AsSpan().Count(' ') + 1;
                if (a.DistanceTo(b) < width * 0.7f || _words + words > MaxNameWords || _claimed.Exists(c => c.HasPoint((a + b) / 2)) || !_named.Add(street.Name)) continue;
                _words += words;
                var turn = (b - a).Angle();
                if (turn > MathF.PI / 2) turn -= MathF.PI;
                else if (turn < -MathF.PI / 2) turn += MathF.PI;
                canvas.DrawSetTransform((a + b) / 2, turn);
                MapPainter.Name(canvas, font, Vector2.Zero, street.Name, 21, MapStyle.Ink, MapStyle.Halo);
                canvas.DrawSetTransform(Vector2.Zero, 0);
            }
        }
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
            var size = settlement.Kind is SettlementKind.City ? 36 : settlement.Kind is SettlementKind.Town ? 30 : 24;
            // above the spot when a pin sits on it
            Label(canvas, font, _claimed.Exists(pin => pin.HasPoint(at)) ? at - new Vector2(0, 72) : at, settlement.Name, size);
        }
    }
}
