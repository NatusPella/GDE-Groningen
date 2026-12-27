using Godot;

namespace Gde.Game.Map;

/// <summary>Who a pin belongs to; the shape of the ring says it too.</summary>
public enum PinTone { Plain, Own, Sale, Taken, Ready }

/// <summary>Something the game knows and the baked world does not: a parcel, a car, a job, a camera.</summary>
public readonly record struct MapPin(string Layer, double X, double Y, string? Label = null, PinTone Tone = PinTone.Plain);

/// <summary>A circle on the ground: the police search area or where the story waits.</summary>
public readonly record struct MapArea(double X, double Y, double Radius, bool Police);

/// <summary>The outline of an area in world metres, with its box.</summary>
public sealed record MapBorder(Gde.World.Point[] Ring, double X0, double Y0, double X1, double Y1)
{
    public bool Touches(double x0, double y0, double x1, double y1) => X1 >= x0 && X0 <= x1 && Y1 >= y0 && Y0 <= y1;
}

public static class MapOverlay
{
    /// <summary>A border as a thin line; the buffers are kept per length.</summary>
    public static void Border(CanvasItem canvas, in MapView view, MapBorder border, List<Vector2[]> buffers)
    {
        Vector2[]? line = null;
        foreach (var buffer in buffers)
            if (buffer.Length == border.Ring.Length + 1) line = buffer;
        if (line is null)
        {
            line = new Vector2[border.Ring.Length + 1];
            if (buffers.Count < 64) buffers.Add(line);
        }
        for (var i = 0; i < line.Length; i++) line[i] = view.ToScreen(border.Ring[i % border.Ring.Length].X, border.Ring[i % border.Ring.Length].Y);
        canvas.DrawPolyline(line, new Color(MapStyle.Ink, 0.22f), 1.5f);
    }

    /// <summary>The areas, under the route and the icons.</summary>
    public static void Areas(CanvasItem canvas, in MapView view, IReadOnlyList<MapArea> areas)
    {
        for (var i = 0; i < areas.Count; i++)
        {
            var area = areas[i];
            var at = view.ToScreen(area.X, area.Y);
            var radius = (float)area.Radius * view.Scale;
            var color = area.Police ? MapStyle.Danger : new Color("b88a00");
            canvas.DrawCircle(at, radius, new Color(color, 0.14f));
            canvas.DrawArc(at, radius, 0, MathF.Tau, 48, color, 2.5f);
        }
    }

    /// <summary>Police that is after somebody: pink with a siren; outside the frame it stays at its edge.</summary>
    public static void Units(CanvasItem canvas, in MapView view, IReadOnlyList<MapUnit> units, float size, Rect2? frame = null)
    {
        for (var i = 0; i < units.Count; i++)
        {
            var at = view.ToScreen(units[i].X, units[i].Y);
            if (frame is { } box) at = at.Clamp(box.Position, box.End);
            MapIcons.Disc(canvas, at, size, MapStyle.Police);
            MapIcons.Sign(canvas, at, "siren", size * 0.62f, MapStyle.Ink);
        }
    }

    /// <summary>What one unit can see, as a faint wedge.</summary>
    public static void Cone(CanvasItem canvas, in MapView view, MapUnit unit)
    {
        var (range, half) = PoliceCones.Of(unit.Kind);
        var shape = new Vector2[8];
        shape[0] = view.ToScreen(unit.X, unit.Y);
        for (var i = 1; i < shape.Length; i++)
        {
            var angle = unit.Heading - half + 2 * half * (i - 1) / (shape.Length - 2);
            shape[i] = view.ToScreen(unit.X + Math.Cos(angle) * range, unit.Y + Math.Sin(angle) * range);
        }
        canvas.DrawColoredPolygon(shape, new Color(MapStyle.Police, 0.22f));
    }

    /// <summary>An arrow in a corner that points where the wind blows to.</summary>
    public static void Wind(CanvasItem canvas, in MapView view, double x, double y, double from, Vector2 at)
    {
        var way = (view.ToScreen(x - Math.Cos(from) * 100, y - Math.Sin(from) * 100) - view.ToScreen(x, y)).Normalized();
        var side = way.Orthogonal();
        var tip = at + way * 34;
        canvas.DrawCircle(at, 44, new Color(MapStyle.Ink, 0.55f));
        canvas.DrawLine(at - way * 30, tip, Colors.White, 7, true);
        canvas.DrawColoredPolygon([tip + way * 6, tip - way * 16 + side * 13, tip - way * 16 - side * 13], Colors.White);
    }

    /// <summary>The lines and points of the mission stage that is running.</summary>
    public static void MissionLine(CanvasItem canvas, in MapView view, IReadOnlyList<Gde.World.Point> points, int from)
    {
        for (var i = from; i < points.Count; i++)
        {
            var at = view.ToScreen(points[i].X, points[i].Y);
            if (i > from) canvas.DrawDashedLine(view.ToScreen(points[i - 1].X, points[i - 1].Y), at, new Color("8a6d00"), 3, 9);
            canvas.DrawCircle(at, 7, MapStyle.Ink);
            canvas.DrawCircle(at, 5, new Color("f2c230"));
        }
    }
}
