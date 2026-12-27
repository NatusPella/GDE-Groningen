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

    /// <summary>The route to your own goal: paper halo, ink casing, purple dashes and, if asked, chevrons.</summary>
    public static void Route(CanvasItem canvas, in MapView view, Gde.World.NavRoute route, int segment, Gde.World.Point at, bool chevrons)
    {
        var points = new List<Vector2> { view.ToScreen(at.X, at.Y) };
        for (var i = segment + 1; i < route.Points.Count; i++) points.Add(view.ToScreen(route.Points[i].X, route.Points[i].Y));
        if (points.Count < 2) return;
        var line = points.ToArray();
        canvas.DrawPolyline(line, MapStyle.Paper, 11, true);
        canvas.DrawPolyline(line, MapStyle.Ink, 8, true);
        var (dash, gap, step) = (11f, 4f, 26f);
        float phase = 0, chevron = step;
        for (var i = 0; i + 1 < line.Length; i++)
        {
            var (a, b) = (line[i], line[i + 1]);
            var length = a.DistanceTo(b);
            if (length < 0.01f) continue;
            var direction = (b - a) / length;
            // off-screen stretches can be very long when zoomed in; only the phase matters there
            if (length < 4000)
                for (var s = -phase; s < length; s += dash + gap)
                    if (s + dash > 0) canvas.DrawLine(a + direction * Math.Max(s, 0), a + direction * Math.Min(s + dash, length), MapStyle.OwnRoute, 5);
            phase = (phase + length) % (dash + gap);
            if (!chevrons) continue;
            for (; chevron < Math.Min(length, 4000); chevron += step)
            {
                var tip = a + direction * chevron;
                var side = direction.Orthogonal() * 3;
                canvas.DrawPolyline([tip - direction * 3 + side, tip, tip - direction * 3 - side], MapStyle.Ink, 1.6f, true);
            }
            chevron = Math.Max(0, chevron - length);
        }
    }

    /// <summary>Player arrow; heading as in the game (0 is south, the angle of (sin, cos)).</summary>
    public static void Arrow(CanvasItem canvas, Vector2 at, double heading, float mapRotation, Color fill, float size = 1)
    {
        var angle = new Vector2((float)Math.Sin(heading), (float)Math.Cos(heading)).Angle() + mapRotation;
        for (var i = 0; i < _arrow.Length; i++)
        {
            _outline[i] = at + (_arrow[i] * size * 1.3f).Rotated(angle);
            _shadow[i] = _outline[i] + new Vector2(1.4f, 1.4f);
            _body[i] = _outline[i];
        }
        _outline[^1] = _outline[0];
        canvas.DrawColoredPolygon(_shadow, MapStyle.Ink);
        canvas.DrawColoredPolygon(_body, fill);
        canvas.DrawPolyline(_outline, MapStyle.Cream, 2, true);
    }

    private static readonly Vector2[] _arrow = [new(9, 0), new(-6.5f, 6.2f), new(-3.2f, 0), new(-6.5f, -6.2f)];
    private static readonly Vector2[] _shadow = new Vector2[4], _body = new Vector2[4], _outline = new Vector2[5];

    /// <summary>The waypoint: a purple pin, its point on the spot.</summary>
    public static void Pin(CanvasItem canvas, Vector2 at)
    {
        var head = at + new Vector2(0, -18);
        canvas.DrawColoredPolygon([at, head + new Vector2(-8, 4), head + new Vector2(8, 4)], MapStyle.Ink);
        canvas.DrawCircle(head, 11, MapStyle.Ink);
        canvas.DrawCircle(head, 9, MapStyle.Cream);
        canvas.DrawCircle(head, 7, MapStyle.OwnRoute);
        canvas.DrawCircle(head, 2.5f, MapStyle.Cream);
    }

    /// <summary>The goal of the story: a yellow diamond.</summary>
    public static void Objective(CanvasItem canvas, Vector2 at)
    {
        Diamond(canvas, at, 13, MapStyle.Ink);
        Diamond(canvas, at, 9, UiTheme.Yellow);
    }

    private static readonly Vector2[] _diamond = new Vector2[4];

    private static void Diamond(CanvasItem canvas, Vector2 at, float r, Color color)
    {
        (_diamond[0], _diamond[1], _diamond[2], _diamond[3]) =
            (at + new Vector2(0, -r), at + new Vector2(r, 0), at + new Vector2(0, r), at + new Vector2(-r, 0));
        canvas.DrawColoredPolygon(_diamond, color);
    }

    private static readonly Vector2[] _roof = new Vector2[3];

    /// <summary>The own home: a little house.</summary>
    public static void House(CanvasItem canvas, Vector2 at)
    {
        canvas.DrawCircle(at, 12, MapStyle.Ink);
        (_roof[0], _roof[1], _roof[2]) = (at + new Vector2(0, -8), at + new Vector2(8, -1), at + new Vector2(-8, -1));
        canvas.DrawColoredPolygon(_roof, MapStyle.Cream);
        canvas.DrawRect(new Rect2(at + new Vector2(-6, -1), new Vector2(12, 8)), MapStyle.Cream);
        canvas.DrawRect(new Rect2(at + new Vector2(-2, 2), new Vector2(4, 5)), MapStyle.Ink);
    }

    /// <summary>A place of another system, such as where a side job starts.</summary>
    public static void Spot(CanvasItem canvas, Vector2 at)
    {
        canvas.DrawCircle(at, 8, MapStyle.Ink);
        canvas.DrawCircle(at, 6, MapStyle.LightGreen);
        canvas.DrawCircle(at, 2, MapStyle.Ink);
    }

    /// <summary>Landmark: cream disc with a star. Garage: blue hexagon.</summary>
    public static void Badge(CanvasItem canvas, Vector2 at, PlaceKind kind)
    {
        if (kind == PlaceKind.Garage)
        {
            Vector2[] hexagon = Enumerable.Range(0, 6).Select(i => at + Vector2.FromAngle(i * MathF.Tau / 6) * 10).ToArray();
            canvas.DrawColoredPolygon(hexagon, new Color("1f4e7a"));
            canvas.DrawPolyline([.. hexagon, hexagon[0]], MapStyle.Cream, 2, true);
            canvas.DrawRect(new Rect2(at - new Vector2(5, 2), new Vector2(10, 5)), MapStyle.Cream);
            return;
        }
        canvas.DrawCircle(at, 11, MapStyle.Ink);
        canvas.DrawCircle(at, 9.5f, MapStyle.Cream);
        for (var i = 0; i < _star.Length; i++) _star[i] = at + Vector2.FromAngle(i * MathF.Tau / 10 - MathF.PI / 2) * (i % 2 == 0 ? 7 : 3);
        canvas.DrawColoredPolygon(_star, MapStyle.Ink);
    }

    private static readonly Vector2[] _star = new Vector2[10];

    /// <summary>Centred text with a halo, for names on the land.</summary>
    public static void Name(CanvasItem canvas, Font font, Vector2 at, string text, int size, Color color, Color halo)
    {
        var width = font.GetStringSize(text, HorizontalAlignment.Left, -1, size).X;
        var origin = at - new Vector2(width / 2, -size / 3f);
        canvas.DrawStringOutline(font, origin, text, HorizontalAlignment.Left, -1, size, 5, halo);
        canvas.DrawString(font, origin, text, HorizontalAlignment.Left, -1, size, color);
    }

    public static IEnumerable<Player> Others(IReadOnlyList<Player> players, PlayerId me) => players.Where(p => p.Connected && p.Id != me);
}
