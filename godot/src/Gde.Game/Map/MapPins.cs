using Godot;

namespace Gde.Game.Map;

/// <summary>Who a pin belongs to; the shape of the ring says it too.</summary>
public enum PinTone { Plain, Own, Sale, Taken, Ready }

/// <summary>Something the game knows and the baked world does not: a parcel, a car, a job, a camera.</summary>
public readonly record struct MapPin(string Layer, double X, double Y, string? Label = null, PinTone Tone = PinTone.Plain);

/// <summary>A circle on the ground: the police search area or where the story waits.</summary>
public readonly record struct MapArea(double X, double Y, double Radius, bool Police);

/// <summary>A police unit that is after somebody.</summary>
public readonly record struct MapUnit(double X, double Y, double Heading);

/// <summary>The outline of an area in world metres, with its box.</summary>
public sealed record MapBorder(Gde.World.Point[] Ring, double X0, double Y0, double X1, double Y1)
{
    public bool Touches(double x0, double y0, double x1, double y1) => X1 >= x0 && X0 <= x1 && Y1 >= y0 && Y0 <= y1;
}

public static class MapOverlay
{
    public static Color? Colour(PinTone tone) => tone switch
    {
        PinTone.Own => MapStyle.Green,
        PinTone.Sale => new Color("2a63c4"),
        PinTone.Taken => new Color("6d655a"),
        PinTone.Ready => new Color("8a6d00"),
        _ => null,
    };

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
        canvas.DrawPolyline(line, new Color(MapStyle.Ink, 0.45f), 1.5f);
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

    public static void Units(CanvasItem canvas, in MapView view, IReadOnlyList<MapUnit> units, float rotation)
    {
        for (var i = 0; i < units.Count; i++)
        {
            var unit = units[i];
            var at = view.ToScreen(unit.X, unit.Y);
            var front = Vector2.FromAngle((float)unit.Heading + rotation);
            canvas.DrawCircle(at, 8, MapStyle.Cream);
            canvas.DrawCircle(at, 6, new Color("1f4e9a"));
            canvas.DrawLine(at, at + front * 11, new Color("1f4e9a"), 3);
        }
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
