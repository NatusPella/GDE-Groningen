namespace Gde.Places;

/// <summary>Strips of ground where nobody walks, like the kart track (clearzone.js): a line with a width.</summary>
public sealed class ClearZones
{
    private readonly List<((double X, double Y)[] Line, double Radius)> _zones = [];

    /// <summary>A closed loop of points, clear for this far to each side.</summary>
    public void Add(IReadOnlyList<(double X, double Y)> loop, double radius) => _zones.Add(([.. loop], radius));

    public bool Contains(double x, double y)
    {
        foreach (var (line, radius) in _zones)
            for (var i = 0; i < line.Length; i++)
            {
                var (ax, ay) = line[i];
                var (bx, by) = line[(i + 1) % line.Length];
                double dx = bx - ax, dy = by - ay, length = dx * dx + dy * dy;
                var t = length > 0 ? Math.Clamp(((x - ax) * dx + (y - ay) * dy) / length, 0, 1) : 0;
                double ox = x - ax - dx * t, oy = y - ay - dy * t;
                if (ox * ox + oy * oy < radius * radius) return true;
            }
        return false;
    }
}
