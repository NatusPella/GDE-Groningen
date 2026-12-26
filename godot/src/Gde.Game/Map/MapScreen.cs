using Gde.Core;
using Gde.Game.Ui;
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
    private readonly Texts _texts;
    private readonly MapCanvas _canvas;
    private readonly PanelContainer _bar;
    private readonly Label _barTitle, _barInfo;
    private readonly Button _barChoose, _barTravel;
    private readonly HBoxContainer _modes = new();
    private double _x, _y, _pressedX, _pressedY;
    private float _scale = 0.6f;
    private Vector2 _pressedAt;
    private bool _pressed, _dragged, _controller, _names = true, _places = true, _fog = true;
    private string _travelTopic = "";
    private (double X, double Y)? _picked;
    private readonly List<Rect2> _labels = [];

    public event Action<double, double>? WaypointChosen;
    public event Action? WaypointCleared;
    public event Action? Closed;

    /// <summary>A vote topic: the group decides about the trip.</summary>
    public event Action<string>? TravelProposed;

    /// <summary>Chosen in the header; null follows how you travel now.</summary>
    public TravelMode? PreferredMode { get; private set; }

    public MapScreen() : this(new MapState(), Texts.Load()) { }

    public MapScreen(MapState state, Texts texts)
    {
        (_state, _texts) = (state, texts);
        Visible = false;
        MouseFilter = MouseFilterEnum.Stop;
        ClipContents = true;
        SetAnchorsPreset(LayoutPreset.FullRect);
        _canvas = new MapCanvas(Paint);
        AddChild(_canvas);

        var top = new HBoxContainer { Position = new Vector2(24, 20) };
        top.AddThemeConstantOverride("separation", 12);
        var title = new Label { Text = T("map.title") };
        title.AddThemeFontSizeOverride("font_size", 36);
        title.AddThemeColorOverride("font_color", MapStyle.Ink);
        top.AddChild(title);
        var group = new ButtonGroup();
        foreach (var (mode, key) in new[] { (TravelMode.Foot, "map.mode.foot"), (TravelMode.Bike, "map.mode.bike"), (TravelMode.Car, "map.mode.car") })
        {
            var button = new Button { Text = T(key), ToggleMode = true, ButtonGroup = group };
            button.Pressed += () => PreferredMode = mode;
            _modes.AddChild(button);
        }
        top.AddChild(_modes);
        top.AddChild(Button("map.zoom_in", () => Zoom(1.4f, Size / 2)));
        top.AddChild(Button("map.zoom_out", () => Zoom(1 / 1.4f, Size / 2)));
        top.AddChild(Button("map.me", ToSelf));
        top.AddChild(Button("map.province", ShowProvince));
        top.AddChild(Toggle("map.layer.names", on => _names = on));
        top.AddChild(Toggle("map.layer.places", on => _places = on));
        top.AddChild(Toggle("map.layer.fog", on => _fog = on));
        top.AddChild(Button("map.close", Close));
        AddChild(top);

        var footer = new Label { Text = T("map.help") };
        footer.AddThemeFontSizeOverride("font_size", 18);
        footer.AddThemeColorOverride("font_color", MapStyle.Cream);
        footer.AddThemeColorOverride("font_outline_color", MapStyle.Ink);
        footer.AddThemeConstantOverride("outline_size", 8);
        AddChild(footer);
        footer.SetAnchorsAndOffsetsPreset(LayoutPreset.BottomLeft, LayoutPresetMode.Minsize, 16);
        footer.GrowVertical = GrowDirection.Begin;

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
        _barTravel = new Button { Text = T("map.travel.propose") };
        _barTravel.Pressed += () =>
        {
            TravelProposed?.Invoke(_travelTopic);
            HideBar();
        };
        box.AddChild(_barTravel);
        box.AddChild(Button("map.cancel", HideBar));
        _bar.AddChild(box);
        AddChild(_bar);
    }

    private string T(string key) => _texts[new TextKey(key)];

    private Button Button(string key, Action pressed)
    {
        var button = new Button { Text = T(key) };
        button.Pressed += pressed;
        return button;
    }

    private Button Toggle(string key, Action<bool> toggled)
    {
        var button = new Button { Text = T(key), ToggleMode = true, ButtonPressed = true };
        button.Toggled += on => toggled(on);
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

    private void ShowProvince()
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
        var place = _state.Map?.Places.Where(p => p.Kind != PlaceKind.Neighbourhood && _places && Seen(p.X, p.Y))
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
            : place is null ? T("map.pick.spot")
            : place.Name.Length > 0 ? place.Name : T("map.pick.garage");
        _travelTopic = destination is not null ? MapSystem.TravelTopic(destination) : waypoint ? MapSystem.TravelToWaypointTopic : "";
        _barTravel.Visible = _travelTopic.Length > 0;
        var metres = Router.Distance(_state.At, new Gde.World.Point(x, y));
        _barInfo.Text = string.Format(T("map.pick.distance"), MapText.Distance(_texts, metres));
        if (sign is not null) _barInfo.Text += "\n" + string.Join("\n", sign.Panels.SelectMany(p => p.Lines)
            .Select(l => string.Format(T("map.signpost.line"), l.Name, MapText.Distance(_texts, l.Km * 1000))).Distinct());
        _barChoose.Text = T(waypoint ? "map.waypoint.remove" : "map.waypoint.set");
        _bar.Visible = true;
        _bar.ResetSize();
        _bar.Position = (screen + new Vector2(18, 18)).Clamp(Vector2.Zero, (Size - _bar.GetCombinedMinimumSize()).Max(Vector2.Zero));
        if (_controller) _barChoose.GrabFocus();
    }

    private bool ShowSigns => _places && _scale > 1.2f;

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
        AcceptEvent();
    }

    public override void _UnhandledInput(InputEvent happened)
    {
        if (!Visible) return;
        switch (happened)
        {
            case InputEventJoypadButton { Pressed: true } pad:
                _controller = true;
                if (pad.ButtonIndex == JoyButton.A) Pick(Size / 2);
                else if (pad.ButtonIndex == JoyButton.B) Back();
                else if (pad.ButtonIndex == JoyButton.X) WaypointCleared?.Invoke();
                else if (pad.ButtonIndex == JoyButton.Y) ToSelf();
                else return;
                break;
            case InputEventKey { Pressed: true, PhysicalKeycode: Key.Delete or Key.Backspace }:
                WaypointCleared?.Invoke();
                HideBar();
                break;
            case InputEventKey { Pressed: true, PhysicalKeycode: Key.Home }:
                ToSelf();
                break;
            default:
                return;
        }
        GetViewport().SetInputAsHandled();
    }

    public override void _Process(double delta)
    {
        if (!Visible) return;
        var stick = new Vector2(Input.GetJoyAxis(0, JoyAxis.LeftX), Input.GetJoyAxis(0, JoyAxis.LeftY));
        if (stick.Length() > 0.2f && !_bar.Visible)
        {
            _controller = true;
            (_x, _y) = (_x + stick.X * 600 * delta / _scale, _y + stick.Y * 600 * delta / _scale);
        }
        var zoom = Input.GetJoyAxis(0, JoyAxis.RightY);
        if (Math.Abs(zoom) > 0.2f) Zoom((float)Math.Exp(-zoom * delta * 1.5), Size / 2);
        _canvas.QueueRedraw();
    }

    private void Paint(MapCanvas canvas)
    {
        var font = canvas.GetThemeDefaultFont();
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
        foreach (var place in map.Places)
        {
            var at = view.ToScreen(place.X, place.Y);
            if (!OnScreen(at)) continue;
            if (place.Kind == PlaceKind.Neighbourhood)
            {
                if (_names && _scale is > 0.15f and < 1.6f) MapPainter.Name(canvas, font, at, place.Name, 17, MapStyle.Ink, MapStyle.Paper);
            }
            else if (_places && Seen(place.X, place.Y) && (_scale > 0.4f || (place.Kind == PlaceKind.Landmark && _scale > 0.08f)))
            {
                MapPainter.Badge(canvas, at, place.Kind);
                if (_names && _scale > 0.9f && place.Name.Length > 0) MapPainter.Name(canvas, font, at + new Vector2(0, 22), place.Name, 15, MapStyle.Ink, MapStyle.Paper);
            }
        }
        if (_places)
            foreach (var station in map.Province.Destinations.Values)
                if (station.Station && view.ToScreen(station.X, station.Y) is var at && OnScreen(at) && _scale > 0.02f)
                    canvas.DrawCircle(at, 5, MapStyle.Ink);
        if (_names) PaintSettlements(canvas, font, map.Province, view);
        if (_state.Waypoint is { } goal) MapPainter.Pin(canvas, view.ToScreen(goal.X, goal.Y));
        foreach (var other in MapPainter.Others(_state.Players, _state.Me))
        {
            var at = view.ToScreen(other.Position.X, other.Position.Y);
            MapPainter.Arrow(canvas, at, other.Heading, 0, MapStyle.Water);
            MapPainter.Name(canvas, font, at + new Vector2(0, 24), other.Name, 15, MapStyle.Ink, MapStyle.Paper);
        }
        MapPainter.Arrow(canvas, view.ToScreen(_state.At.X, _state.At.Y), _state.Heading, 0, MapStyle.LightGreen, 1.2f);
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

    /// <summary>Biggest first; a name that would cover an earlier one is left out.</summary>
    private void PaintSettlements(MapCanvas canvas, Font font, ProvinceData province, in MapView view)
    {
        _labels.Clear();
        foreach (var settlement in province.Settlements)
        {
            if (!ProvinceData.Labelled(settlement.Kind, _scale)) continue;
            // towns help finding your way; smaller places appear once you have been there
            if (settlement.Kind is SettlementKind.Village or SettlementKind.Hamlet && !Seen(settlement.X, settlement.Y)) continue;
            var at = view.ToScreen(settlement.X, settlement.Y);
            if (at.X < 0 || at.Y < 0 || at.X > Size.X || at.Y > Size.Y) continue;
            var size = settlement.Kind switch { SettlementKind.City => 26, SettlementKind.Town => 20, SettlementKind.Village => 17, _ => 15 };
            var width = font.GetStringSize(settlement.Name, HorizontalAlignment.Left, -1, size).X;
            var box = new Rect2(at - new Vector2(width / 2 + 4, size * 0.7f), new Vector2(width + 8, size * 1.3f));
            if (_labels.Any(other => box.Intersects(other))) continue;
            _labels.Add(box);
            MapPainter.Name(canvas, font, at, settlement.Name, size, MapStyle.Ink, MapStyle.Paper);
        }
    }
}
