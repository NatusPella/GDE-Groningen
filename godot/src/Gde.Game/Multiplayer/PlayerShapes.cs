using Gde.Core;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Multiplayer;

/// <summary>Draws the <see cref="PlayerMark"/> of a player; also for the minimap and the map.</summary>
public static class PlayerShapes
{
    public static Color Colour(Gde.Moves.ColourSystem colours, PlayerId player) => new((uint)(Gde.Moves.ColourSystem.Colours[colours.Of(player)] << 8 | 0xff));

    /// <summary>The shape around <paramref name="centre"/>, <paramref name="size"/> wide; without a fill it is raster: not there yet.</summary>
    public static void Draw(CanvasItem canvas, PlayerShape shape, Vector2 centre, float size, Color? fill, float edge = UiTheme.Edge)
    {
        var points = Outline(shape, centre, size - edge);
        canvas.DrawColoredPolygon(points, fill ?? UiTheme.Paper2);
        if (fill is null && !UiTheme.Calm)
            for (var x = centre.X - size / 2; x < centre.X + size / 2; x += 9)
            for (var y = centre.Y - size / 2; y < centre.Y + size / 2; y += 9)
                if (Geometry2D.IsPointInPolygon(new Vector2(x, y), points)) canvas.DrawCircle(new Vector2(x, y), 1.65f, new Color(UiTheme.Ink, 0.55f));
        canvas.DrawPolyline([.. points, points[0]], UiTheme.Ink, edge, true);
    }

    private static Vector2[] Outline(PlayerShape shape, Vector2 c, float size)
    {
        var half = size / 2;
        var points = new List<Vector2>();
        void Arc(Vector2 at, float radius, float from, float to)
        {
            const int steps = 10;
            for (var i = 0; i <= steps; i++)
            {
                var a = Mathf.Lerp(from, to, i / (float)steps);
                var point = at + new Vector2(Mathf.Cos(a), Mathf.Sin(a)) * radius;
                if (points.Count == 0 || points[^1].DistanceSquaredTo(point) > 0.5f) points.Add(point);
            }
        }
        // corners clockwise from the top left, each with its own radius
        void Box(float wide, float top, float bottom)
        {
            Arc(c + new Vector2(-wide + top, -wide + top), top, Mathf.Pi, Mathf.Pi * 1.5f);
            Arc(c + new Vector2(wide - top, -wide + top), top, Mathf.Pi * 1.5f, Mathf.Tau);
            Arc(c + new Vector2(wide - bottom, wide - bottom), bottom, 0, Mathf.Pi / 2);
            Arc(c + new Vector2(-wide + bottom, wide - bottom), bottom, Mathf.Pi / 2, Mathf.Pi);
        }
        switch (shape)
        {
            case PlayerShape.Circle:
                for (var i = 0; i < 40; i++) points.Add(c + Vector2.FromAngle(Mathf.Tau * i / 40) * half);
                break;
            case PlayerShape.Square: Box(half, size * 0.12f, size * 0.12f); break;
            case PlayerShape.Diamond:
                Box(half * 0.84f, size * 0.1f, size * 0.1f);
                var turn = new Transform2D(Mathf.Pi / 4, Vector2.Zero);
                for (var i = 0; i < points.Count; i++) points[i] = c + turn * (points[i] - c);
                break;
            default: Box(half, half - 0.5f, size * 0.1f); break;
        }
        return [.. points];
    }

    /// <summary>A shape with a sign in it, as on the cards (.vorm).</summary>
    public static Control Badge(PlayerShape shape, Color? fill, string icon, int size = 126)
    {
        var badge = new Control
        {
            CustomMinimumSize = new Vector2(size, size), MouseFilter = Control.MouseFilterEnum.Ignore,
            SizeFlagsHorizontal = Control.SizeFlags.ShrinkCenter, SizeFlagsVertical = Control.SizeFlags.ShrinkCenter,
        };
        badge.AddToGroup(UiKit.PrintGroup);
        badge.Draw += () => Draw(badge, shape, badge.Size / 2, size, fill, size < 40 ? 3 : UiTheme.Edge);
        if (icon.Length == 0) return badge;
        var sign = UiKit.Picture(icon, size * 11 / 21, UiTheme.Ink);
        sign.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        sign.StretchMode = TextureRect.StretchModeEnum.KeepCentered;
        sign.ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize;
        badge.AddChild(sign);
        return badge;
    }
}
