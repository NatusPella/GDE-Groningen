using Gde.Core;
using Gde.Game.Ui;
using Gde.Ui;
using Gde.World;
using Godot;

namespace Gde.Game.Map;

/// <summary>
/// Small rounded square at the bottom left that turns with the camera and zooms out with speed. It shows the
/// streets, the route, its end, north and you (route B); the HUD names the neighbourhood when it changes.
/// </summary>
public partial class Minimap : Control
{
    private const float Side = 196, Margin = 0, Below = 0, Corner = 16;

    private readonly MapState _state;
    private readonly Texts _texts;
    private readonly MapCanvas _land, _frame;
    private readonly StyleBoxFlat _ring = new() { DrawCenter = false, BorderColor = UiTheme.Ink };
    private MapView _view;
    private float _scale, _rotation;
    private double _speed, _areaWait;
    /// <summary>The neighbourhood the player is in, "" until the map is read.</summary>
    public string AreaName { get; private set; } = "";

    public Minimap() : this(new MapState(), Texts.Load()) { }

    public Minimap(MapState state, Texts texts)
    {
        (_state, _texts) = (state, texts);
        MouseFilter = MouseFilterEnum.Pass;
        SetAnchorsPreset(LayoutPreset.BottomLeft);
        OffsetLeft = Margin;
        OffsetRight = Margin + Side;
        OffsetTop = -(Side + Below);
        OffsetBottom = -Below;

        var clip = new Panel { MouseFilter = MouseFilterEnum.Ignore, ClipChildren = ClipChildrenMode.Only };
        clip.SetAnchorsPreset(LayoutPreset.FullRect);
        var paper = new StyleBoxFlat { BgColor = MapStyle.Meadow };
        paper.SetCornerRadiusAll((int)Corner);
        clip.AddThemeStyleboxOverride("panel", paper);
        _land = new MapCanvas(Paint);
        clip.AddChild(_land);
        AddChild(clip);
        _ring.SetCornerRadiusAll((int)Corner);
        _ring.SetBorderWidthAll(3);
        _frame = new MapCanvas(PaintFrame);
        AddChild(_frame);
    }

    public override void _Process(double delta)
    {
        if (!IsVisibleInTree()) return;
        // zoom and turn ease independently of the frame rate (minimapstyle.js)
        _speed += (Math.Abs(_state.Speed) - _speed) * (1 - Math.Exp(-delta * 2.2));
        var (slow, fast, top) = _state.Mode switch
        {
            TravelMode.Foot => (1.75, 1.45, 7.0),
            TravelMode.Bike => (1.45, 1.0, 9.0),
            _ => (1.3, 0.55, 30.0),
        };
        var target = (float)(slow - (slow - fast) * Math.Min(1, _speed / top)) * _state.MiniZoom;
        _scale = _scale <= 0 ? target : Mathf.Lerp(_scale, target, (float)(1 - Math.Exp(-delta * 1.8)));
        _rotation = Mathf.LerpAngle(_rotation, _state.NorthUp ? 0 : (float)_state.CameraYaw - MathF.PI, (float)(1 - Math.Exp(-delta * 9)));
        var centre = new Vector2(Side / 2, _state.Mode == TravelMode.Car ? Side * 0.64f : Side / 2);
        _view = new MapView(_state.At.X, _state.At.Y, centre, _scale, _rotation);
        if ((_areaWait -= delta) <= 0) (_areaWait, AreaName) = (0.5, Area());
        _land.QueueRedraw();
        _frame.QueueRedraw();
    }

    /// <summary>The neighbourhood in the city, else the nearest village or town.</summary>
    private string Area()
    {
        if (_state.Map is not { } map) return "";
        var (x, y) = (_state.At.X, _state.At.Y);
        Place? near = null;
        var best = 1200.0 * 1200;
        foreach (var p in map.Places)
        {
            var d = (p.X - x) * (p.X - x) + (p.Y - y) * (p.Y - y);
            if (p.Kind == PlaceKind.Neighbourhood && d < best) (near, best) = (p, d);
        }
        return near?.Name ?? map.Province.Nearest(x, y)?.Name ?? "";
    }

    private void Paint(MapCanvas canvas)
    {
        // the engine draws a minimap built during a film before its first _Process: there is no view yet
        if (_state.Map is not { } map || _view.Scale <= 0) return;
        _state.Images?.Base(canvas, _view, Side);
        // one new tile a frame: the minimap is drawn during play
        MapPainter.Land(canvas, map, _view, Side, _state.Layers.On("buildings"), true, newTiles: 1);
        if (_state.Fog is { } fog && _state.Layers.On("fog")) _state.Images?.Fog(canvas, _view, fog);
        MapOverlay.Areas(canvas, _view, _state.Areas);
        if (_state.MiniRoute && _state.Tracker?.Route is { } route) MapPainter.Route(canvas, _view, route, _state.Tracker.Segment, _state.At, true);
        MapOverlay.MissionLine(canvas, _view, _state.MissionPoints, _state.MissionFrom);
        MapOverlay.Units(canvas, _view, _state.Units, _rotation);
        foreach (var (where, _) in _state.Markers)
        {
            if (!_state.Layers.On("bijbaan")) break;
            var at = _view.ToScreen(where.X, where.Y);
            if (at.X > 0 && at.Y > 0 && at.X < Side && at.Y < Side) MapPainter.Spot(canvas, at);
        }
        if ((_state.Waypoint ?? _state.Objective) is { } goal) Flag(canvas, InFrame(goal));
        // not MapPainter.Others: its iterator is one more object every frame
        for (var i = 0; i < _state.Players.Count; i++)
            if (_state.Players[i] is { Connected: true } other && other.Id != _state.Me)
                MapPainter.Arrow(canvas, _view.ToScreen(other.Position.X, other.Position.Y), other.Heading, _rotation, MapStyle.OtherPlayer, 0.8f);
        MapPainter.Arrow(canvas, _view.Centre, _state.Heading, _rotation, MapStyle.Player);
    }

    // the end of the route: a yellow dot with the flag
    private static void Flag(CanvasItem canvas, Vector2 at)
    {
        canvas.DrawCircle(at, 13, UiTheme.Yellow);
        canvas.DrawArc(at, 13, 0, Mathf.Tau, 24, UiTheme.Ink, 2.5f, true);
        HudIcons.Draw(canvas, HudIcon.Flag, at, 17, UiTheme.Ink);
    }

    // a goal outside the frame stays visible at the edge, in its direction
    private Vector2 InFrame(WorldPos goal)
    {
        var at = _view.ToScreen(goal.X, goal.Y);
        var offset = at - _view.Centre;
        var room = new Vector2(offset.X < 0 ? _view.Centre.X - 14 : Side - _view.Centre.X - 14, offset.Y < 0 ? _view.Centre.Y - 30 : Side - _view.Centre.Y - 14);
        var factor = Math.Max(Math.Abs(offset.X) / room.X, Math.Abs(offset.Y) / room.Y);
        return factor > 1 ? _view.Centre + offset / factor : at;
    }

    /// <summary>A touch on the minimap asks for the big map (minimaptap.js).</summary>
    public event Action? Tapped;

    public override bool _HasPoint(Vector2 point) => new Rect2(0, 0, Side, Side).HasPoint(point);

    public override void _GuiInput(InputEvent happened)
    {
        if (happened is InputEventScreenTouch { Pressed: true } or InputEventMouseButton { ButtonIndex: MouseButton.Left, Pressed: true })
        {
            Tapped?.Invoke();
            AcceptEvent();
        }
    }

    private void PaintFrame(MapCanvas canvas)
    {
        var font = UiTheme.BodyBold;
        _ring.BorderColor = _state.Wanted ? UiTheme.Alert : UiTheme.Ink;
        canvas.DrawStyleBox(_ring, new Rect2(0, 0, Side, Side));

        var north = new Vector2(0, -1).Rotated(_rotation);
        var badge = new Vector2(Side / 2, Side / 2) + north / Math.Max(Math.Abs(north.X), Math.Abs(north.Y)) * (Side / 2 - 17);
        (_north[0], _north[1], _north[2]) = (badge + north * 15, badge + north.Orthogonal() * 5 + north * 8, badge - north.Orthogonal() * 5 + north * 8);
        canvas.DrawColoredPolygon(_north, MapStyle.Ink);
        canvas.DrawCircle(badge, 10, MapStyle.Ink);
        canvas.DrawCircle(badge, 8.5f, MapStyle.Paper);
        MapPainter.Name(canvas, font, badge, _texts[new TextKey("map.north")], 16, MapStyle.Ink, MapStyle.Paper);
    }

    private readonly Vector2[] _north = new Vector2[3];
}

public static class MapText
{
    public static string Distance(Texts texts, double metres) => metres < 950
        ? string.Format(texts[new TextKey("map.metres")], (int)Math.Round(metres / 10) * 10)
        : string.Format(texts[new TextKey("map.kilometres")], (metres / 1000).ToString("0.0", System.Globalization.CultureInfo.GetCultureInfo("nl-NL")));
}
