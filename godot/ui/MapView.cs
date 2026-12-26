using System.Collections.Generic;
using System.Text.Json;
using Godot;

// Draws the exported city (data/city.json) flat: the round-cornered minimap and the big map are the same control.
public partial class MapView : Control
{
    private record Line(float[][] pts, float w, string cat);
    private record Area(float[][] pts);
    private record City(List<Area> buildings, List<Line> roads, List<Line> water, List<Area> green, List<Place> places);
    private record Place(string name, float[] at);

    private static City _city;

    public Vector2 Centre;      // world metres shown in the middle
    public float Zoom = 1.2f;  // pixels per metre
    public Vector2 Player;
    public float Heading;       // radians, 0 = north, clockwise
    public bool Draggable;

    public override void _Ready()
    {
        ClipContents = true;
        if (_city == null)
        {
            _city = FileAccess.FileExists("res://data/city.json")
                ? JsonSerializer.Deserialize<City>(FileAccess.GetFileAsString("res://data/city.json"))
                : new City(new(), new(), new(), new(), new());
            Route.Build(_city.roads.ConvertAll(r => r.pts));
        }
        MouseFilter = Draggable ? MouseFilterEnum.Stop : MouseFilterEnum.Ignore;
    }

    public override void _GuiInput(InputEvent @event)
    {
        if (!Draggable) return;
        if (@event is InputEventMouseMotion motion && motion.ButtonMask.HasFlag(MouseButtonMask.Left)) Centre -= motion.Relative / Zoom;
        else if (@event is InputEventMouseButton { Pressed: true } button && button.ButtonIndex is MouseButton.WheelUp or MouseButton.WheelDown)
            Zoom = Mathf.Clamp(Zoom * (button.ButtonIndex == MouseButton.WheelUp ? 1.2f : 1 / 1.2f), 0.3f, 6f);
        else if (@event is InputEventMouseButton { Pressed: true, ButtonIndex: MouseButton.Right } set)
        {
            if (Route.Goal != null) Route.Clear();
            else if (!Route.Set(Player, Centre + (set.Position - Size / 2) / Zoom)) GameState.Say("Daar is geen weg heen");
        }
        else return;
        QueueRedraw();
        AcceptEvent();
    }

    private Vector2 ToScreen(float x, float y) => Size / 2 + (new Vector2(x, y) - Centre) * Zoom;

    private Vector2[] Points(float[][] pts)
    {
        var count = pts.Length;
        if (count > 1 && pts[0][0] == pts[count - 1][0] && pts[0][1] == pts[count - 1][1]) count--;
        var result = new Vector2[count];
        for (var i = 0; i < count; i++) result[i] = ToScreen(pts[i][0], pts[i][1]);
        return result;
    }

    private bool OnScreen(float[][] pts)
    {
        var half = Size / (2 * Zoom) + new Vector2(60, 60);
        foreach (var p in pts)
            if (Mathf.Abs(p[0] - Centre.X) < half.X && Mathf.Abs(p[1] - Centre.Y) < half.Y) return true;
        return false;
    }

    private void Fill(float[][] pts, Color color)
    {
        if (!OnScreen(pts)) return;
        var ring = Points(pts);
        if (ring.Length >= 3 && Geometry2D.TriangulatePolygon(ring).Length > 0) DrawColoredPolygon(ring, color);
    }

    public override void _Draw()
    {
        DrawRect(new Rect2(Vector2.Zero, Size), UiTheme.Paper);
        foreach (var g in _city.green) Fill(g.pts, new Color("b9cf8e"));
        foreach (var w in _city.water)
            if (w.w > 0 && OnScreen(w.pts)) DrawPolyline(Points(w.pts), new Color("7fb2c9"), w.w * Zoom);
            else if (w.w <= 0) Fill(w.pts, new Color("7fb2c9"));
        foreach (var b in _city.buildings) Fill(b.pts, new Color("d5c8a8"));
        foreach (var r in _city.roads)
            if (r.pts.Length >= 2 && OnScreen(r.pts))
            {
                var points = new Vector2[r.pts.Length];
                for (var i = 0; i < points.Length; i++) points[i] = ToScreen(r.pts[i][0], r.pts[i][1]);
                DrawPolyline(points, r.cat == "cycle" ? new Color("c98b74") : new Color("8a857a"), Mathf.Max(1.5f, r.w * Zoom * 0.8f));
            }
        if (Route.Path.Length > 1)
        {
            var line = System.Array.ConvertAll(Route.Path, p => ToScreen(p.X, p.Y));
            DrawPolyline(line, UiTheme.Ink, 7);
            DrawPolyline(line, UiTheme.Yellow, 4);
        }
        if (Route.Goal is { } goal)
        {
            DrawCircle(ToScreen(goal.X, goal.Y), 8, UiTheme.Ink);
            DrawCircle(ToScreen(goal.X, goal.Y), 5, UiTheme.Yellow);
        }
        if (Draggable)
        {
            foreach (var place in _city.places)
            {
                var spot = ToScreen(place.at[0], place.at[1]);
                DrawCircle(spot, 4, UiTheme.Green);
                DrawStringOutline(UiTheme.Condensed, spot + new Vector2(7, 5), place.name, fontSize: 16, size: 5, modulate: UiTheme.Paper);
                DrawString(UiTheme.Condensed, spot + new Vector2(7, 5), place.name, fontSize: 16, modulate: UiTheme.Ink);
            }
            DrawString(UiTheme.Body, new Vector2(10, Size.Y - 10), "Rechtsklik: bestemming kiezen of wissen. Slepen en scrollen: verschuiven en zoomen.", fontSize: 14, modulate: UiTheme.Ink);
        }
        var at = ToScreen(Player.X, Player.Y);
        var forward = Vector2.Up.Rotated(Heading);
        var side = forward.Orthogonal();
        DrawColoredPolygon(new[] { at + forward * 11, at - forward * 7 + side * 7, at - forward * 3, at - forward * 7 - side * 7 }, UiTheme.Pink);
        DrawRect(new Rect2(Vector2.Zero, Size), UiTheme.Ink, false, 3);
    }
}
