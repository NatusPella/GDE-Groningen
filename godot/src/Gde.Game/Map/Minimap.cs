using Gde.Core;
using Gde.Game.Ui;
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
    private double _speed;
    private string _area = "";

    public Minimap() : this(new MapState(), Texts.Load()) { }

    public Minimap(MapState state, Texts texts)
    {
        (_state, _texts) = (state, texts);
        MouseFilter = MouseFilterEnum.Ignore;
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
        _area = Area();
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
        MapPainter.Land(canvas, map, _view, Side, true, true, newTiles: 1);
        if (_state.Fog is { } fog) _state.Images?.Fog(canvas, _view, fog);
        if (_state.MiniRoute && _state.Tracker?.Route is { } route) MapPainter.Route(canvas, _view, route, _state.Tracker.Segment, _state.At, true);
        PaintSites(canvas);
        foreach (var place in map.Places)
        {
            if (_state.Sites is not null || place.Kind == PlaceKind.Neighbourhood) continue;
            var at = _view.ToScreen(place.X, place.Y);
            if (at.X > 0 && at.Y > 0 && at.X < Side && at.Y < Side) MapPainter.Badge(canvas, at, place.Kind);
        }
        foreach (var (where, _) in _state.Markers)
        {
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
        foreach (var other in MapPainter.Others(_state.Players, _state.Me))
            MapPainter.Arrow(canvas, _view.ToScreen(other.Position.X, other.Position.Y), other.Heading, _rotation, MapStyle.Water, 0.8f);
        MapPainter.Arrow(canvas, _view.Centre, _state.Heading, _rotation, MapStyle.LightGreen);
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

    private readonly int[] _sites = new int[256];

    // only the nearest few of each switch that is on in the legend
    private void PaintSites(MapCanvas canvas)
    {
        if (_state.Sites is not { } sites) return;
        var reach = Side / _view.Scale;
        var count = Gde.Places.Markers.Query(sites, _view.X - reach, _view.Y - reach, _view.X + reach, _view.Y + reach, 3, _state.Layers.Hidden, _sites);
        var font = UiTheme.BodyBold;
        for (var i = 0; i < count; i++)
        {
            var site = sites[_sites[i]];
            var at = _view.ToScreen(site.X, site.Y);
            if (at.X > 0 && at.Y > 0 && at.X < Side && at.Y < Side && Gde.Places.Markers.Category(site.Kind) is { } category)
                MapIcons.Draw(canvas, font, at, category, 7);
        }
    }

    private void PaintFrame(MapCanvas canvas)
    {
        var font = UiTheme.BodyBold;
        _ring.BorderColor = _state.Wanted ? MapStyle.Danger : MapStyle.Green;
        canvas.DrawStyleBox(_ring, new Rect2(0, 0, Side, Side));

        var north = new Vector2(0, -1).Rotated(_rotation);
        var badge = new Vector2(Side / 2, Side / 2) + north / Math.Max(Math.Abs(north.X), Math.Abs(north.Y)) * (Side / 2 - 17);
        canvas.DrawColoredPolygon([badge + north * 15, badge + north.Orthogonal() * 5 + north * 8, badge - north.Orthogonal() * 5 + north * 8], MapStyle.Ink);
        canvas.DrawCircle(badge, 10, MapStyle.Ink);
        canvas.DrawCircle(badge, 8.5f, MapStyle.Paper);
        MapPainter.Name(canvas, font, badge, _texts[new TextKey("map.north")], 16, MapStyle.Ink, MapStyle.Paper);

        var label = _state.Map is null ? _texts[new TextKey("map.loading")] : _area;
        if (_state.Tracker is { Target: not null } tracker) label = string.Format(_texts[new TextKey("map.minimap_goal")], label, MapText.Distance(_texts, tracker.RemainingM));
        if (label.Length == 0) return;
        var width = font.GetStringSize(label, HorizontalAlignment.Left, -1, 17).X + 20;
        canvas.DrawRect(new Rect2((Side - width) / 2, Side + 6, width, 28), MapStyle.Ink);
        canvas.DrawString(font, new Vector2((Side - width) / 2 + 10, Side + 26), label, HorizontalAlignment.Left, -1, 17, MapStyle.Cream);
    }
}

public static class MapText
{
    public static string Distance(Texts texts, double metres) => metres < 950
        ? string.Format(texts[new TextKey("map.metres")], (int)Math.Round(metres / 10) * 10)
        : string.Format(texts[new TextKey("map.kilometres")], (metres / 1000).ToString("0.0", System.Globalization.CultureInfo.GetCultureInfo("nl-NL")));
}
