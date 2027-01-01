using Gde.Core;
using Gde.Game.Ui;
using Gde.Ui;
using Gde.World;
using Godot;

namespace Gde.Game.Map;

/// <summary>
/// The rounded square at the bottom left (.mm): it turns with the camera and zooms out with speed. Above it the next
/// turn, or for a few seconds the name of where you have just come.
/// </summary>
public partial class Minimap : Control
{
    /// <summary>294 square, 48 from the left and the bottom of the screen.</summary>
    public const float Side = MapSpace.Side, Edge = MapSpace.Edge;
    private const int Corner = 24;
    private const float Ring = 225, AreaSeconds = 4;

    private readonly MapState _state;
    private readonly Texts _texts;
    private readonly MapCanvas _land, _frame;
    private readonly StyleBoxFlat _ring = new() { DrawCenter = false };
    private MapView _view;
    private float _scale, _rotation;
    private double _speed, _areaWait, _areaShown;
    private string _label = "";
    /// <summary>The neighbourhood the player is in, "" until the map is read.</summary>
    public string AreaName { get; private set; } = "";
    /// <summary>The city quarter at a spot, or null outside every quarter.</summary>
    public Func<double, double, string?>? Quarter;

    public Minimap() : this(new MapState(), Texts.Load()) { }

    public Minimap(MapState state, Texts texts)
    {
        (_state, _texts) = (state, texts);
        Ui.UiZones.Rank(this, HudRank.Map);
        MouseFilter = MouseFilterEnum.Pass;
        SetAnchorsPreset(LayoutPreset.BottomLeft);
        OffsetLeft = Edge;
        OffsetRight = Edge + Side;
        OffsetTop = -(Side + Edge);
        OffsetBottom = -Edge;

        var clip = new Panel { MouseFilter = MouseFilterEnum.Ignore, ClipChildren = ClipChildrenMode.Only };
        clip.SetAnchorsPreset(LayoutPreset.FullRect);
        var paper = new PrintBox { BgColor = MapStyle.Meadow };
        paper.SetCornerRadiusAll(Corner);
        UiTheme.Panel(clip, paper);
        _land = new MapCanvas(Paint);
        clip.AddChild(_land);
        AddChild(clip);
        _ring.SetCornerRadiusAll(Corner);
        _ring.SetBorderWidthAll(5);
        _frame = new MapCanvas(PaintFrame);
        AddChild(_frame);
    }

    /// <summary>The square and, while it says something, the line over it.</summary>
    public Rect2 Footprint
    {
        get
        {
            var at = GetGlobalRect();
            return _labelled ? at.GrowIndividual(0, MapSpace.Label, 0, 0) : at;
        }
    }

    private bool _labelled;

    public override void _Process(double delta)
    {
        if (!IsVisibleInTree()) return;
        // zoom and turn ease independently of the frame rate (minimapstyle.js)
        _speed += (Math.Abs(_state.Speed) - _speed) * (1 - Math.Exp(-delta * 2.2));
        var (slow, fast, top) = _state.Mode switch
        {
            TravelMode.Foot => (2.1, 1.7, 7.0),
            TravelMode.Bike => (1.7, 1.2, 9.0),
            _ => (1.55, 0.65, 30.0),
        };
        var target = (float)(slow - (slow - fast) * Math.Min(1, _speed / top)) * _state.MiniZoom;
        _scale = _scale <= 0 ? target : Mathf.Lerp(_scale, target, (float)(1 - Math.Exp(-delta * 1.8)));
        _rotation = Mathf.LerpAngle(_rotation, _state.NorthUp ? 0 : (float)_state.CameraYaw - MathF.PI, (float)(1 - Math.Exp(-delta * 9)));
        var centre = new Vector2(Side / 2, _state.Mode == TravelMode.Car ? Side * 0.64f : Side / 2);
        _view = new MapView(_state.At.X, _state.At.Y, centre, _scale, _rotation);
        if ((_areaWait -= delta) <= 0) (_areaWait, AreaName) = (0.5, Area());
        var label = _state.Street.Length == 0 ? AreaName : AreaName.Length == 0 ? _state.Street : string.Format(_texts[new TextKey("map.minimap_street")], _state.Street, AreaName);
        if (label != _label) (_label, _areaShown) = (label, AreaSeconds);
        else _areaShown -= delta;
        _land.QueueRedraw();
        _frame.QueueRedraw();
    }

    /// <summary>The neighbourhood in the city, else the nearest village or town.</summary>
    private string Area()
    {
        if (_state.Map is not { } map) return "";
        var (x, y) = (_state.At.X, _state.At.Y);
        return Quarter?.Invoke(x, y) ?? map.Province.Nearest(x, y)?.Name ?? "";
    }

    private bool Inside(Vector2 at) => at.X > 0 && at.Y > 0 && at.X < Side && at.Y < Side;

    private readonly Gde.Ui.FieldPlan _plan = new();

    // only the court, the pitch or the circuit, as large as the square allows
    private void PaintPlan(MapCanvas canvas)
    {
        canvas.DrawRect(new Rect2(0, 0, Side, Side), MapStyle.Paper);
        var scale = (Side / 2 - 12) / Math.Max(_plan.HalfWidth, _plan.HalfHeight);
        var middle = new Vector2(Side / 2, Side / 2);
        Vector2 At(float x, float y) => middle + new Vector2(x, y) * scale;
        foreach (var (x1, y1, x2, y2) in _plan.Lines) canvas.DrawLine(At(x1, y1), At(x2, y2), MapStyle.Ink, 3, true);
        if (_plan.Circle > 0) canvas.DrawArc(middle, _plan.Circle * scale, 0, MathF.Tau, 48, MapStyle.Ink, 3, true);
        foreach (var (x, y, kind) in _plan.Dots)
        {
            var at = At(x, y);
            var radius = kind == Gde.Ui.PlanDot.Ball ? 5f : kind == Gde.Ui.PlanDot.Me ? 10f : 8f;
            canvas.DrawCircle(at, radius + 2.5f, MapStyle.Ink, true, -1, true);
            canvas.DrawCircle(at, radius, kind switch
            {
                Gde.Ui.PlanDot.Me => UiTheme.Yellow,
                Gde.Ui.PlanDot.Other => MapStyle.Police,
                Gde.Ui.PlanDot.Ball => Colors.White,
                _ => MapStyle.Player,
            }, true, -1, true);
            if (kind == Gde.Ui.PlanDot.Keeper) canvas.DrawCircle(at, 3, MapStyle.Ink, true, -1, true);
        }
    }

    // below the street the map shows the level itself: its walls, not the town above
    private void PaintUnder(MapCanvas canvas)
    {
        canvas.DrawRect(new Rect2(0, 0, Side, Side), MapStyle.Paper);
        var walls = _state.Underground < 0 ? Gde.Forum.BikeStall.Solids : Gde.Forum.ForumGarage.Walls(_state.Underground);
        foreach (var w in walls)
        {
            var (ax, ay) = Gde.Forum.ForumPlan.ToWorld(w.Au, w.Av);
            var (bx, by) = Gde.Forum.ForumPlan.ToWorld(w.Bu, w.Bv);
            canvas.DrawLine(_view.ToScreen(ax, ay), _view.ToScreen(bx, by), MapStyle.Ink, Math.Max(3, (float)w.Radius * 2 * _view.Scale), true);
        }
        canvas.DrawCircle(_view.ToScreen(_state.At.X, _state.At.Y), 10, UiTheme.Yellow, true, -1, true);
    }

    private void Paint(MapCanvas canvas)
    {
        // the engine draws a minimap built during a film before its first _Process: there is no view yet
        if (_plan.Build(_state.Field, _state.At.X, _state.At.Y))
        {
            PaintPlan(canvas);
            return;
        }
        if (_state.Map is not { } map || _view.Scale <= 0) return;
        if (_state.Underground != 0)
        {
            PaintUnder(canvas);
            return;
        }
        // after a jump everything at once, else the map stays grey for seconds
        _state.Images?.Base(canvas, _view, Side, _state.Rush ? 8 : 1);
        // one new tile a frame in play: the minimap is drawn all the time
        MapPainter.Land(canvas, map, _view, Side, _state.Layers.On("buildings"), true, newTiles: _state.Rush ? 24 : 1);
        if (_state.Fog is { } fog && _state.Layers.On("fog")) _state.Images?.Fog(canvas, _view, fog);
        foreach (var area in _state.Areas)
            if (!area.Police) canvas.DrawArc(_view.ToScreen(area.X, area.Y), (float)area.Radius * _view.Scale, 0, MathF.Tau, 48, UiTheme.Yellow, 6, true);
        if (_state.MiniRoute && _state.Tracker?.Route is { } route)
            MapPainter.Route(canvas, _view, route, _state.Tracker.Segment, _state.At, _state.Waypoint is not null, 0.7f);
        if (_state.Wanted) PaintSearch(canvas);
        if (_state.Searching) PaintCones(canvas);
        PaintSites(canvas);
        if (_state.Layers.On("borders")) PaintBorders(canvas);
        MapOverlay.MissionLine(canvas, _view, _state.MissionPoints, _state.MissionFrom);
        MapOverlay.Mission(canvas, _view, _state.Mission, 32);
        MapOverlay.Units(canvas, _view, _state.Units, 44, new Rect2(26, 26, Side - 52, Side - 52));
        if (_state.SailWind is { } from) MapOverlay.Wind(canvas, _view, _state.At.X, _state.At.Y, from, new Vector2(70, 70));
        // team mates and goals last, on top; outside the frame they stay at its edge
        foreach (var (other, real, at) in _mates)
        {
            MapBadges.Leader(canvas, real, at, MateSize);
            MapIcons.Teammate(canvas, at, other.Id, other.Name, _state.ColourOf?.Invoke(other.Id) ?? MapStyle.OtherSeat(other.Id), MateSize);
        }
        var goalSize = MapRanks.Size(MapRank.Goal, true);
        if (_state.Objective is { } objective)
        {
            var at = InFrame(objective, 44);
            MapIcons.Pulse(canvas, at, goalSize * 0.9f);
            MapIcons.Objective(canvas, at, goalSize);
        }
        if (_state.Waypoint is { } goal)
        {
            // the drop stands on its point: keep its head inside the frame too
            var at = DropSpot(goal, goalSize);
            MapIcons.Pulse(canvas, at, goalSize * 0.5f);
            MapIcons.Waypoint(canvas, at, goalSize * 0.85f);
        }
        MapPainter.Arrow(canvas, _view.Centre, _state.Heading, _rotation, MapStyle.Player);
    }

    // the circle of the police: hatched around where they last saw you, dashed around where they look once they lost you
    private void PaintSearch(MapCanvas canvas)
    {
        foreach (var area in _state.Areas)
        {
            if (!area.Police) continue;
            var centre = _view.ToScreen(area.X, area.Y);
            var reach = Math.Min((float)area.Radius * _view.Scale, Ring / 2);
            canvas.DrawCircle(centre, reach, new Color(MapStyle.Paper, 0.35f));
            for (var i = 0; i < 16; i += 2)
                canvas.DrawArc(centre, reach, i * MathF.Tau / 16, (i + 1.2f) * MathF.Tau / 16, 8, MapStyle.Police, 6, true);
            return;
        }
        // it starts at the crime and only moves when the police spot the player again
        var (at, radius) = (_state.PoliceAt is var (x, y) ? _view.ToScreen(x, y) : _view.Centre, Ring / 2);
        canvas.DrawCircle(at, radius, new Color(MapStyle.Police, 0.16f));
        var along = new Vector2(1, -1).Normalized();
        var across = along.Orthogonal();
        for (var d = -radius + 8; d < radius; d += 15)
        {
            var half = MathF.Sqrt(radius * radius - d * d);
            canvas.DrawLine(at + across * d - along * half, at + across * d + along * half, new Color(MapStyle.Police, 0.4f), 6, true);
        }
        canvas.DrawArc(at, radius, 0, MathF.Tau, 64, MapStyle.Police, 6, true);
    }

    private readonly Gde.World.Point[] _cone = new Gde.World.Point[SightCones.Points];
    private readonly Vector2[] _coneScreen = new Vector2[SightCones.Points], _coneEdge = new Vector2[SightCones.Points + 1];

    // where the police look while they search: a soft patch per unit, stronger and outlined when it sees you
    private void PaintCones(MapCanvas canvas)
    {
        for (var i = 0; i < _state.Cones.Count; i++)
        {
            var unit = _state.Cones[i];
            if (unit.Range <= 0 || !SightCones.Outline(unit.X, unit.Y, unit.Heading, unit.Range, _cone)) continue;
            for (var k = 0; k < _cone.Length; k++) _coneScreen[k] = _coneEdge[k] = _view.ToScreen(_cone[k].X, _cone[k].Y);
            _coneEdge[^1] = _coneEdge[0];
            canvas.DrawColoredPolygon(_coneScreen, new Color(MapStyle.Police, unit.Sees ? 0.4f : 0.18f));
            if (unit.Sees) canvas.DrawPolyline(_coneEdge, new Color(MapStyle.Police, 0.9f), 3, true);
        }
    }

    // a goal or a friend outside the frame stays visible at the edge, in its direction
    private Vector2 InFrame(WorldPos goal, float inset)
    {
        var at = _view.ToScreen(goal.X, goal.Y);
        var offset = at - _view.Centre;
        var room = new Vector2(offset.X < 0 ? _view.Centre.X - inset : Side - _view.Centre.X - inset, offset.Y < 0 ? _view.Centre.Y - inset : Side - _view.Centre.Y - inset);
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

    private readonly MapBadges _badges = new();
    private readonly List<(Player Player, Vector2 From, Vector2 At)> _mates = [];
    private const float MateSize = 34;

    private Vector2 DropSpot(WorldPos goal, float size)
    {
        var at = InFrame(goal, 40);
        at.Y = Math.Max(at.Y, size * 1.35f);
        return at;
    }

    // by rank and zoom, none on top of a higher one, of you or of your goal; few of the small ones
    private void PaintSites(MapCanvas canvas)
    {
        foreach (var (ring, own) in _state.Parcels)
            for (var i = 0; i < ring.Length; i++)
            {
                Vector2 a = _view.ToScreen(ring[i].X, ring[i].Y), b = _view.ToScreen(ring[(i + 1) % ring.Length].X, ring[(i + 1) % ring.Length].Y);
                if (Inside(a) && Inside(b)) canvas.DrawLine(a, b, own ? UiTheme.Yellow : new Color("4a8ee0"), 2.5f, true);
            }
        _badges.Clear();
        _badges.Reserve(_view.Centre, 40);
        var big = MapRanks.Size(MapRank.Goal, true);
        if (_state.Objective is { } story) _badges.ReserveGoal(InFrame(story, 44), big);
        if (_state.Waypoint is { } wanted)
        {
            // the whole drop: its head above and its point on the spot
            var spot = DropSpot(wanted, big);
            _badges.ReserveGoal(spot - new Vector2(0, big * 0.66f), big * 0.9f);
            _badges.ReserveGoal(spot, big * 1.1f); // the pulsing ring
        }
        _mates.Clear();
        for (var i = 0; i < _state.Players.Count; i++)
            if (_state.Players[i] is { Connected: true } other && other.Id != _state.Me)
            {
                var from = InFrame(other.Position, 28);
                var edge = new Vector2(MateSize, MateSize) * 0.6f;
                _mates.Add((other, from, _badges.Spread(from, MateSize).Clamp(edge, new Vector2(Side, Side) - edge)));
            }
        var zoom = MapIcons.Tier(_view.Scale);
        var onlyImportant = _state.Layers.On("alleenBelangrijk");
        void Offer(double x, double y, string layer, PinTone tone = PinTone.Plain)
        {
            var at = _view.ToScreen(x, y);
            if (layer == "companion" && at.DistanceTo(_view.Centre) < 40) return;
            if (Inside(at) && _state.Layers.On(MapIcons.Toggle(layer)) && MapRanks.Visible(layer, tone, zoom, onlyImportant)) _badges.Add(at, layer, true, zoom, tone);
        }
        foreach (var (where, _) in _state.Missions) Offer(where.X, where.Y, "zijmissie");
        foreach (var (where, _) in _state.Calls) Offer(where.X, where.Y, "seintje");
        if (_state.Home is { } home) Offer(home.X, home.Y, "home");
        // the side job the story asks for lights up
        foreach (var (where, _) in _state.Markers)
            Offer(where.X, where.Y, _state.Working ? "bijbaandoel" : "bijbaan", _state.Objective is { } asked && asked.DistanceTo(where) < 1 ? PinTone.Ready : PinTone.Plain);
        foreach (var pin in _state.Pins) Offer(pin.X, pin.Y, pin.Layer, pin.Tone);
        if (_state.Sites is { } sites)
        {
            var reach = Side / _view.Scale;
            var count = MapLegend.Query(sites, _view.X - reach, _view.Y - reach, _view.X + reach, _view.Y + reach, Math.Max(3, zoom), _state.Layers.Test, false, _sites);
            for (var i = 0; i < count; i++)
                if (MapLegend.LayerOf(sites[_sites[i]]) is { } layer) Offer(sites[_sites[i]].X, sites[_sites[i]].Y, layer);
        }
        _badges.Draw(canvas, Most);
    }

    /// <summary>At most so many signs below the second rank (the design system: eight on foot).</summary>
    private const int Most = 8;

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

    // "Over 200 m rechtsaf · ± 3 min", or for a moment the name of the street and the neighbourhood
    private string Above()
    {
        if (_state.Map is null) return _texts[new TextKey("map.loading")];
        if (_state.Tracker is not { Route: { } } tracker || _state.TurnShownAbove || _state.Mode == TravelMode.Foot || _state.TurnCount == 0 || _state.Turns[0] is var turn && turn.Metres > 300)
            return _areaShown > 0 ? _label : "";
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
        return _turnText;
    }

    private double _turnMetres = -1;
    private string _turnKey = "", _turnText = "";
    private readonly StyleBoxFlat _plate = UiTheme.Sheet(UiTheme.Paper, 5);

    private void PaintFrame(MapCanvas canvas)
    {
        var font = UiTheme.Condensed;
        var wanted = _state.Wanted;
        // what the rim says (game/js/mapsignals.js): pink while they search, red and beating in a chase, yellow for a new region
        var rim = wanted ? _state.Searching ? new Color("e56aa6") : new Color("d8342c").Lerp(MapStyle.Ink, 0.25f + 0.25f * MathF.Sin(Time.GetTicksMsec() / 220f))
            : Time.GetTicksMsec() < _state.DiscoveredUntil ? UiTheme.Yellow : MapStyle.Ink;
        _ring.BorderColor = rim;
        (_ring.ShadowColor, _ring.ShadowSize, _ring.ShadowOffset) = (rim, 1, new Vector2(6, 6));
        canvas.DrawStyleBox(_ring, new Rect2(0, 0, Side, Side));

        var north = new Vector2(0, -1).Rotated(_rotation);
        var badge = new Vector2(Side / 2, Side / 2) + north / Math.Max(Math.Abs(north.X), Math.Abs(north.Y)) * (Side / 2 - 3);
        canvas.DrawCircle(badge, 15, MapStyle.Ink, true, -1, true);
        MapPainter.Name(canvas, font, badge, _texts[new TextKey("map.north")], 21, MapStyle.Paper, MapStyle.Ink);

        var label = Above();
        _labelled = label.Length > 0;
        if (!_labelled) return;
        var width = font.GetStringSize(label, HorizontalAlignment.Left, -1, 27).X + 30;
        canvas.DrawStyleBox(_plate, new Rect2(0, -66, width, 48));
        canvas.DrawString(font, new Vector2(15, -32), label, HorizontalAlignment.Left, -1, 27, MapStyle.Ink);
    }

    private readonly Vector2[] _north = new Vector2[3];
}

public static class MapText
{
    public static string Distance(Texts texts, double metres) => metres < 950
        ? string.Format(texts[new TextKey("map.metres")], (int)Math.Round(metres / 10) * 10)
        : string.Format(texts[new TextKey("map.kilometres")], (metres / 1000).ToString("0.0", Gde.Core.DutchCulture.Culture));
}
