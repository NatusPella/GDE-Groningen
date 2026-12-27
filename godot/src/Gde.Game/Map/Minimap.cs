using Gde.Core;
using Gde.Game.Ui;
using Gde.Ui;
using Gde.World;
using Godot;

namespace Gde.Game.Map;

/// <summary>
/// Rounded square at the bottom left that turns with the camera, zooms out with speed, and has the
/// neighbourhood name underneath (minimapstyle.js, DESIGN_SYSTEM "Minimap").
/// </summary>
public partial class Minimap : Control
{
    private const float Side = 250, Margin = 0, Below = 66;

    private readonly MapState _state;
    private readonly Texts _texts;
    private readonly MapCanvas _land, _frame;
    private readonly StyleBoxFlat _ring = new() { DrawCenter = false, BorderColor = MapStyle.Green };
    private MapView _view;
    private float _scale, _rotation;
    private double _speed, _areaWait;
    private string _area = "";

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
        paper.SetCornerRadiusAll(18);
        clip.AddThemeStyleboxOverride("panel", paper);
        _land = new MapCanvas(Paint);
        clip.AddChild(_land);
        AddChild(clip);
        _ring.SetCornerRadiusAll(18);
        _ring.SetBorderWidthAll(4);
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
        if ((_areaWait -= delta) <= 0) (_areaWait, _area) = (0.5, Area());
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
        if (_state.Map is not { } map) return;
        _state.Images?.Base(canvas, _view, Side);
        // one new tile a frame: the minimap is drawn during play
        MapPainter.Land(canvas, map, _view, Side, _state.Layers.On("buildings"), true, newTiles: 1);
        if (_state.Fog is { } fog && _state.Layers.On("fog")) _state.Images?.Fog(canvas, _view, fog);
        MapOverlay.Areas(canvas, _view, _state.Areas);
        if (_state.MiniRoute && _state.Tracker?.Route is { } route) MapPainter.Route(canvas, _view, route, _state.Tracker.Segment, _state.At, true);
        PaintSites(canvas);
        foreach (var place in map.Places)
        {
            if (_state.Sites is not null || place.Kind == PlaceKind.Neighbourhood) continue;
            var at = _view.ToScreen(place.X, place.Y);
            if (at.X > 0 && at.Y > 0 && at.X < Side && at.Y < Side) MapPainter.Badge(canvas, at, place.Kind);
        }
        if (_state.Layers.On("borders")) PaintBorders(canvas);
        MapOverlay.MissionLine(canvas, _view, _state.MissionPoints, _state.MissionFrom);
        MapOverlay.Units(canvas, _view, _state.Units, _rotation);
        foreach (var (where, _) in _state.Markers)
        {
            if (!_state.Layers.On("bijbaan")) break;
            var at = _view.ToScreen(where.X, where.Y);
            if (at.X > 0 && at.Y > 0 && at.X < Side && at.Y < Side) MapPainter.Spot(canvas, at);
        }
        if (_state.Home is { } home)
        {
            var at = _view.ToScreen(home.X, home.Y);
            if (at.X > 0 && at.Y > 0 && at.X < Side && at.Y < Side) MapPainter.House(canvas, at);
        }
        if (_state.Objective is { } objective) MapPainter.Objective(canvas, InFrame(objective));
        if (_state.Waypoint is { } goal) MapPainter.Pin(canvas, InFrame(goal));
        // not MapPainter.Others: its iterator is one more object every frame
        for (var i = 0; i < _state.Players.Count; i++)
            if (_state.Players[i] is { Connected: true } other && other.Id != _state.Me)
                MapPainter.Arrow(canvas, _view.ToScreen(other.Position.X, other.Position.Y), other.Heading, _rotation, MapStyle.OtherPlayer, 0.8f);
        MapPainter.Arrow(canvas, _view.Centre, _state.Heading, _rotation, MapStyle.Player);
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

    private readonly int[] _sites = new int[512];
    private readonly List<Vector2[]> _borderPoints = [];

    private void PaintBorders(MapCanvas canvas)
    {
        var reach = Side / _view.Scale;
        foreach (var border in _state.Borders)
            if (border.Touches(_view.X - reach, _view.Y - reach, _view.X + reach, _view.Y + reach))
                MapOverlay.Border(canvas, _view, border, _borderPoints);
    }

    // only the nearest few of each switch that is on in the legend
    private void PaintSites(MapCanvas canvas)
    {
        var font = UiTheme.BodyBold;
        foreach (var pin in _state.Pins)
        {
            if (!_state.Layers.On(pin.Layer)) continue;
            var at = _view.ToScreen(pin.X, pin.Y);
            if (at.X > 0 && at.Y > 0 && at.X < Side && at.Y < Side) MapIcons.Draw(canvas, font, at, pin.Layer, 7, MapOverlay.Colour(pin.Tone));
        }
        if (_state.Sites is not { } sites) return;
        var reach = Side / _view.Scale;
        var count = MapLegend.Query(sites, _view.X - reach, _view.Y - reach, _view.X + reach, _view.Y + reach, 3, _state.Layers.Test, false, _sites);
        for (var i = 0; i < count; i++)
        {
            var site = sites[_sites[i]];
            var at = _view.ToScreen(site.X, site.Y);
            if (at.X > 0 && at.Y > 0 && at.X < Side && at.Y < Side && MapLegend.LayerOf(site) is { } layer)
                MapIcons.Draw(canvas, font, at, layer, 7);
        }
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

    // "Over 200 m rechtsaf · ± 3 min" above the minimap (hudgps.js)
    private void PaintTurn(MapCanvas canvas, Font font)
    {
        if (_state.Tracker is not { Route: { } } tracker || _state.TurnCount == 0) return;
        var turn = _state.Turns[0];
        var key = turn.Kind switch { TurnKind.Left => "map.turn.left", TurnKind.Right => "map.turn.right", TurnKind.SharpLeft => "map.turn.sharp_left", _ => "map.turn.sharp_right" };
        if (turn.Metres != _turnMetres || key != _turnKey)
        {
            (_turnMetres, _turnKey) = (turn.Metres, key);
            var side = _texts[new TextKey(key)];
            var usual = _state.Mode switch { TravelMode.Foot => 1.6, TravelMode.Bike => 5, TravelMode.Bus => 9, _ => 11 };
            var text = turn.Metres < TurnGuide.Now ? string.Format(_texts[new TextKey("map.turn.now")], side)
                : string.Format(_texts[new TextKey("map.turn.over")], TurnGuide.Rounded(turn.Metres), side);
            _turnText = string.Format(_texts[new TextKey("map.turn.eta")], text, TurnGuide.Minutes(tracker.RemainingM, _state.Speed, usual));
        }
        var width = font.GetStringSize(_turnText, HorizontalAlignment.Left, -1, 17).X + 50;
        var card = new Rect2(0, -38, Math.Max(width, 120), 32);
        canvas.DrawRect(card, MapStyle.Ink);
        var at = new Vector2(20, -22);
        var sharp = turn.Kind is TurnKind.SharpLeft or TurnKind.SharpRight;
        var way = turn.Kind is TurnKind.Left or TurnKind.SharpLeft ? -1 : 1;
        // up, then to the side; a sharp turn comes back down
        var tip = at + new Vector2(way * 10, sharp ? 6 : -4);
        canvas.DrawLine(at + new Vector2(0, 10), at + new Vector2(0, -4), MapStyle.Cream, 3);
        canvas.DrawLine(at + new Vector2(0, -4), tip, MapStyle.Cream, 3);
        var head = (tip - (at + new Vector2(0, -4))).Normalized();
        canvas.DrawColoredPolygon([tip + head * 6, tip + head.Orthogonal() * 5, tip - head.Orthogonal() * 5], MapStyle.Cream);
        canvas.DrawString(font, new Vector2(40, -16), _turnText, HorizontalAlignment.Left, -1, 17, MapStyle.Cream);
    }

    private double _turnMetres = -1;
    private string _turnKey = "", _turnText = "";

    private void PaintFrame(MapCanvas canvas)
    {
        var font = UiTheme.BodyBold;
        _ring.BorderColor = _state.Wanted ? MapStyle.Danger : MapStyle.Green;
        canvas.DrawStyleBox(_ring, new Rect2(0, 0, Side, Side));

        var north = new Vector2(0, -1).Rotated(_rotation);
        var badge = new Vector2(Side / 2, Side / 2) + north / Math.Max(Math.Abs(north.X), Math.Abs(north.Y)) * (Side / 2 - 17);
        (_north[0], _north[1], _north[2]) = (badge + north * 15, badge + north.Orthogonal() * 5 + north * 8, badge - north.Orthogonal() * 5 + north * 8);
        canvas.DrawColoredPolygon(_north, MapStyle.Ink);
        canvas.DrawCircle(badge, 10, MapStyle.Ink);
        canvas.DrawCircle(badge, 8.5f, MapStyle.Paper);
        MapPainter.Name(canvas, font, badge, _texts[new TextKey("map.north")], 16, MapStyle.Ink, MapStyle.Paper);

        PaintTurn(canvas, font);
        var label = Label();
        if (label.Length == 0) return;
        var width = _labelWidth;
        var left = Gde.Ui.ScreenLayout.UnderMapLeft(Side, width);
        canvas.DrawRect(new Rect2(left, Side + 6, width, 28), MapStyle.Ink);
        canvas.DrawString(font, new Vector2(left + 10, Side + 26), label, HorizontalAlignment.Left, -1, 17, MapStyle.Cream);
    }

    private readonly Vector2[] _north = new Vector2[3];
    private (bool Loading, string Street, string Area, int Metres) _labelFor = (false, "", "", int.MinValue);
    private string _label = "";
    private float _labelWidth;

    // the text under the map, only made anew when something in it changes
    private string Label()
    {
        var target = _state.Tracker is { Target: not null } tracker ? (int)Math.Round(tracker.RemainingM / 10) : -1;
        var now = (_state.Map is null, _state.Street, _area, target);
        if (now == _labelFor) return _label;
        _labelFor = now;
        _label = _state.Map is null ? _texts[new TextKey("map.loading")]
            : _state.Street.Length == 0 ? _area : _area.Length == 0 ? _state.Street : string.Format(_texts[new TextKey("map.minimap_street")], _state.Street, _area);
        if (_state.Tracker is { Target: not null } goal) _label = string.Format(_texts[new TextKey("map.minimap_goal")], _label, MapText.Distance(_texts, goal.RemainingM));
        _labelWidth = UiTheme.BodyBold.GetStringSize(_label, HorizontalAlignment.Left, -1, 17).X + 20;
        return _label;
    }
}

public static class MapText
{
    public static string Distance(Texts texts, double metres) => metres < 950
        ? string.Format(texts[new TextKey("map.metres")], (int)Math.Round(metres / 10) * 10)
        : string.Format(texts[new TextKey("map.kilometres")], (metres / 1000).ToString("0.0", System.Globalization.CultureInfo.GetCultureInfo("nl-NL")));
}
