using Gde.Core;

namespace Gde.Places;

public enum AreaLevel { Province, Municipality, Town, District, Neighbourhood }

/// <summary>
/// A real area (province, municipality, village or town, district, neighbourhood) with its outline. Each polygon is
/// an outer ring followed by holes; a ring is x, y in whole metres of the world frame, and after the first point the
/// difference with the previous one (as in grenzen.json; unpacked here).
/// </summary>
public sealed class Area
{
    private readonly int[][][] _polygons;
    private readonly int _x0 = int.MaxValue, _y0 = int.MaxValue, _x1 = int.MinValue, _y1 = int.MinValue;

    public Area(string id, AreaLevel level, TextKey name, string? parent, double x, double y, int[][][] polygons)
    {
        (Id, Level, Name, Parent, X, Y, _polygons) = (id, level, name, parent, x, y, polygons);
        foreach (var polygon in polygons)
        {
            foreach (var ring in polygon)
                for (var i = 2; i < ring.Length; i++) ring[i] += ring[i - 2];
            for (var i = 0; i < polygon[0].Length; i += 2)
                (_x0, _y0, _x1, _y1) = (Math.Min(_x0, polygon[0][i]), Math.Min(_y0, polygon[0][i + 1]), Math.Max(_x1, polygon[0][i]), Math.Max(_y1, polygon[0][i + 1]));
        }
    }

    public string Id { get; }
    public AreaLevel Level { get; }
    public TextKey Name { get; }
    public string? Parent { get; }
    /// <summary>A point inside, for the label and the safehouse.</summary>
    public double X { get; }
    public double Y { get; }

    /// <summary>The outer rings (without holes), as x, y pairs; for drawing the border.</summary>
    public IEnumerable<IReadOnlyList<int>> Outlines => _polygons.Select(p => p[0]);

    public bool Contains(double x, double y)
    {
        if (x < _x0 || x > _x1 || y < _y0 || y > _y1) return false;
        foreach (var polygon in _polygons)
        {
            if (!InRing(x, y, polygon[0])) continue;
            var hole = false;
            for (var i = 1; i < polygon.Length && !hole; i++) hole = InRing(x, y, polygon[i]);
            if (!hole) return true;
        }
        return false;
    }

    private static bool InRing(double x, double y, int[] ring)
    {
        var inside = false;
        for (int i = 0, j = ring.Length - 2; i < ring.Length; j = i, i += 2)
        {
            double xi = ring[i], yi = ring[i + 1], xj = ring[j], yj = ring[j + 1];
            if (yi > y != yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
        }
        return inside;
    }
}

/// <summary>A village just outside the province: a label on the map and nothing more.</summary>
public sealed record NeighbourPlace(TextKey Name, bool Town, double X, double Y);
