using Gde.Core;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Map;

/// <summary>World (X east, Y south) to screen: centred on a point, scaled in pixels per metre, rotated.</summary>
public readonly record struct MapView(double X, double Y, Vector2 Centre, float Scale, float Rotation)
{
    public Vector2 ToScreen(double x, double y) => Centre + (new Vector2((float)(x - X), (float)(y - Y)) * Scale).Rotated(Rotation);

    public (double X, double Y) ToWorld(Vector2 screen)
    {
        var offset = (screen - Centre).Rotated(-Rotation) / Scale;
        return (X + offset.X, Y + offset.Y);
    }
}

/// <summary>Drawing shared by the minimap and the big map.</summary>
public static class MapPainter
{
    /// <summary>Below this scale the base map images say enough and vector tiles are left out.</summary>
    public const float TileScale = 0.08f, CountryScale = 0.3f;

    // drawn every frame: kept, and only used on the main thread. The draw calls copy what they are given.
    private static readonly List<(MapData.Tile Tile, Transform2D Transform)> _visible = [];
    private static readonly List<MapData.Tile> _candidates = [];
    private static readonly MapLayer[] _layers = Enum.GetValues<MapLayer>();

    /// <summary>Draws the tiles within reach (screen pixels) of the view centre; builds a few new meshes per call.</summary>
    public static bool Land(CanvasItem canvas, MapData map, in MapView view, float reach, bool buildings, bool paths, int newTiles = 6)
    {
        var metres = reach / view.Scale + 710;
        var built = 0;
        var complete = true;
        _visible.Clear();
        _candidates.Clear();
        _candidates.AddRange(map.Tiles);
        if (view.Scale >= CountryScale) complete = map.Countryside(view.X, view.Y, metres - 500, _candidates);
        foreach (var tile in _candidates)
        {
            if (Math.Abs(tile.X + 500 - view.X) > metres || Math.Abs(tile.Y + 500 - view.Y) > metres) continue;
            if (!tile.HasMeshes && built++ >= newTiles)
            {
                complete = false;
                continue;
            }
            _visible.Add((tile, new Transform2D(view.Rotation, new Vector2(view.Scale, view.Scale), 0, view.ToScreen(tile.X, tile.Y))));
        }
        // layer by layer over all tiles, so that roads of one tile are not covered by the next
        foreach (var layer in _layers)
        {
            // churches stay as landmarks when the houses are left out
            if (layer is MapLayer.Building or MapLayer.WaterEdge && !buildings) continue;
            if (layer == MapLayer.Path && !paths) continue;
            foreach (var (tile, transform) in _visible)
                if (tile.Mesh(layer) is { } mesh) canvas.DrawMesh(mesh, null, transform);
        }
        return complete;
    }

    /// <summary>A signpost: a small blue board.</summary>
    public static void Sign(CanvasItem canvas, Vector2 at)
    {
        var board = new Rect2(at - new Vector2(7, 5), new Vector2(14, 10));
        canvas.DrawRect(board, new Color("1f4e9a"));
        canvas.DrawRect(board, MapStyle.Cream, false, 1.5f);
    }

    /// <summary>
    /// The route in three layers (.r1-.r3): paper, ink and on it yellow for the story or purple dashes for your own
    /// goal. <paramref name="size"/> 1 is the big map.
    /// </summary>
    public static void Route(CanvasItem canvas, in MapView view, Gde.World.NavRoute route, int segment, Gde.World.Point at, bool own, float size = 1)
    {
        // only the runs of the route that cross the picture: a way through the province has thousands of points,
        // and drawing all of them every frame took milliseconds
        var seen = canvas is Control control ? new Rect2(Vector2.Zero, control.Size).Grow(30) : new Rect2(-1e7f, -1e7f, 2e7f, 2e7f);
        _runs.Clear();
        _run.Clear();
        var last = view.ToScreen(at.X, at.Y);
        var phase = 0f;
        _phases.Clear();
        for (var i = segment + 1; i < route.Points.Count; i++)
        {
            var next = KeptRight(view, route.Points, i);
            // points closer together than the eye can tell are one
            if (i + 1 < route.Points.Count && last.DistanceSquaredTo(next) < 4) continue;
            var shows = new Rect2(last, Vector2.Zero).Expand(next).Grow(1).Intersects(seen);
            if (shows)
            {
                if (_run.Count == 0)
                {
                    _run.Add(last);
                    _phases.Add(phase);
                }
                _run.Add(next);
            }
            else EndRun();
            phase = (phase + last.DistanceTo(next)) % (Dash + Gap);
            last = next;
        }
        EndRun();
        foreach (var line in _runs) Stroke(canvas, line, MapStyle.Paper, 22 * size);
        foreach (var line in _runs) Stroke(canvas, line, MapStyle.Ink, 16 * size);
        for (var r = 0; r < _runs.Count; r++)
        {
            var line = _runs[r];
            if (!own)
            {
                Stroke(canvas, line, UiTheme.Yellow, 9 * size);
                continue;
            }
            var start = _phases[r];
            for (var i = 0; i + 1 < line.Length; i++)
            {
                var (a, b) = (line[i], line[i + 1]);
                var length = a.DistanceTo(b);
                if (length < 0.01f) continue;
                var direction = (b - a) / length;
                // off-screen stretches can be very long when zoomed in; only the phase matters there
                if (length < 4000)
                    for (var s = -start; s < length; s += Dash + Gap)
                        if (s + Dash > 0) canvas.DrawLine(a + direction * Math.Max(s, 0), a + direction * Math.Min(s + Dash, length), MapStyle.OwnRoute, 9 * size);
                start = (start + length) % (Dash + Gap);
            }
        }
    }

    private const float Dash = 18, Gap = 9;
    private const float LaneMetres = 2.2f;

    // traffic keeps right, and so does the drawn route (pathlane.js); only where the zoom can show the difference
    private static Vector2 KeptRight(in MapView view, IReadOnlyList<Gde.World.Point> points, int i)
    {
        var at = view.ToScreen(points[i].X, points[i].Y);
        var lane = view.ToScreen(points[i].X + LaneMetres, points[i].Y).DistanceTo(at);
        if (lane < 3 || i + 1 >= points.Count) return at;
        var (a, b) = (points[Math.Max(0, i - 1)], points[i + 1]);
        var along = view.ToScreen(b.X, b.Y) - view.ToScreen(a.X, a.Y);
        return along.LengthSquared() < 1 ? at : at + new Vector2(-along.Y, along.X).Normalized() * lane;
    }
    private static readonly List<Vector2[]> _runs = [];
    private static readonly List<Vector2> _run = [];
    private static readonly List<float> _phases = [];

    private static void EndRun()
    {
        if (_run.Count > 1) _runs.Add([.. _run]);
        _run.Clear();
    }

    // round joins: a wide polyline has gaps and spikes at sharp bends
    private static void Stroke(CanvasItem canvas, Vector2[] line, Color color, float width)
    {
        canvas.DrawPolyline(line, color, width, true);
        foreach (var point in line) canvas.DrawCircle(point, width / 2, color);
    }

    /// <summary>Player arrow; heading of the simulation (<see cref="MapHeading"/>). Size in design units.</summary>
    public static void Arrow(CanvasItem canvas, Vector2 at, double heading, float mapRotation, Color fill, float size = 51)
    {
        var angle = MapHeading.Screen(heading, mapRotation);
        for (var i = 0; i < _arrow.Length; i++)
        {
            _body[i] = at + (_arrow[i] * (size / 16)).Rotated(angle);
            _shadow[i] = _body[i] + new Vector2(3, 3);
            _outline[i] = _body[i];
        }
        _outline[^1] = _outline[0];
        canvas.DrawColoredPolygon(_shadow, MapStyle.Ink);
        canvas.DrawColoredPolygon(_body, fill);
        canvas.DrawPolyline(_outline, MapStyle.Ink, size / 14, true);
    }

    /// <summary>Another player: the shape and colour of their seat, with a person on it.</summary>
    public static void Seat(CanvasItem canvas, Vector2 at, int seat, float size = 63)
    {
        var (shape, colour) = MapStyle.Seat(seat);
        var half = size / 2;
        Vector2[] ring = shape switch
        {
            'w' => [new(0, -half), new(half, 0), new(0, half), new(-half, 0)],
            'h' => [.. Enumerable.Range(0, 9).Select(i => Vector2.FromAngle(MathF.PI + i * MathF.PI / 8) * half), new(half, half * 0.85f), new(-half, half * 0.85f)],
            _ => [],
        };
        if (ring.Length == 0) MapIcons.Disc(canvas, at, size, colour, shape == 'r');
        else
        {
            var points = ring.Select(p => at + p).ToArray();
            canvas.DrawColoredPolygon(points.Select(p => p + new Vector2(3, 3)).ToArray(), MapStyle.Ink);
            canvas.DrawColoredPolygon(points, colour);
            canvas.DrawPolyline([.. points, points[0]], MapStyle.Ink, size / 14, true);
        }
        MapIcons.Sign(canvas, at, "user", size * 0.5f, MapStyle.Ink);
    }

    private static readonly Vector2[] _arrow = [new(9, 0), new(-6.5f, 6.2f), new(-3.2f, 0), new(-6.5f, -6.2f)];
    private static readonly Vector2[] _shadow = new Vector2[4], _body = new Vector2[4], _outline = new Vector2[5];

    /// <summary>The waypoint: a purple pin, its point on the spot.</summary>
    public static void Pin(CanvasItem canvas, Vector2 at, float size = 63)
    {
        var head = at + new Vector2(0, -size * 0.8f);
        canvas.DrawColoredPolygon([at, head + new Vector2(-size / 4, size / 4), head + new Vector2(size / 4, size / 4)], MapStyle.Ink);
        MapIcons.Disc(canvas, head, size, MapStyle.OwnRoute);
        MapIcons.Sign(canvas, head, "map-pin", size * 0.56f, MapStyle.Ink);
    }

    /// <summary>The goal of the story: the big yellow pin with the finish flag (90 on the map).</summary>
    public static void Objective(CanvasItem canvas, Vector2 at, float size = 90)
    {
        MapIcons.Disc(canvas, at, size, UiTheme.Yellow);
        MapIcons.Sign(canvas, at, "flag-checkered", size * 0.58f, MapStyle.Ink);
    }

    /// <summary>Centred text with a halo, for names on the land.</summary>
    public static void Name(CanvasItem canvas, Font font, Vector2 at, string text, int size, Color color, Color halo)
    {
        var width = font.GetStringSize(text, HorizontalAlignment.Left, -1, size).X;
        var origin = at - new Vector2(width / 2, -size / 3f);
        canvas.DrawStringOutline(font, origin, text, HorizontalAlignment.Left, -1, size, 6, halo);
        canvas.DrawString(font, origin, text, HorizontalAlignment.Left, -1, size, color);
    }

    public static IEnumerable<Player> Others(IReadOnlyList<Player> players, PlayerId me) => players.Where(p => p.Connected && p.Id != me);
}
