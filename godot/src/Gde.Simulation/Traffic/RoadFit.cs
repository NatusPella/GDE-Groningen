using Gde.World;

namespace Gde.Traffic;

/// <summary>
/// Whether traffic fits between the buildings and the water along a stretch of road (game/js/vehicle/roadfit.js): some
/// narrow streets and service ways run within a metre of a facade or straight through a ditch, and a car would scrape or
/// drive in every time.
/// </summary>
public sealed class RoadFit
{
    private const double Cell = 32, Clearance = 1.1, Step = 2.5;
    // fast roads have lanes of their own and room beside them
    private const double WideFrom = 13;
    private readonly Dictionary<(int, int), List<(Point A, Point B)>> _walls = [];

    private readonly Dictionary<(int, int), List<Point[]>> _water = [];

    public RoadFit(IEnumerable<Point[]> buildings, IEnumerable<Point[]>? water = null)
    {
        foreach (var ring in water ?? [])
        {
            if (ring.Length < 3) continue;
            double west = ring[0].X, east = west, south = ring[0].Y, north = south;
            foreach (var p in ring) (west, east, south, north) = (Math.Min(west, p.X), Math.Max(east, p.X), Math.Min(south, p.Y), Math.Max(north, p.Y));
            for (var x = At(west); x <= At(east); x++)
            for (var y = At(south); y <= At(north); y++)
            {
                if (!_water.TryGetValue((x, y), out var list)) _water[(x, y)] = list = [];
                list.Add(ring);
            }
        }
        foreach (var ring in buildings)
            for (var i = 0; i < ring.Length && ring.Length >= 3; i++)
            {
                Point a = ring[i], b = ring[(i + 1) % ring.Length];
                for (var x = At(Math.Min(a.X, b.X) - Clearance); x <= At(Math.Max(a.X, b.X) + Clearance); x++)
                for (var y = At(Math.Min(a.Y, b.Y) - Clearance); y <= At(Math.Max(a.Y, b.Y) + Clearance); y++)
                {
                    if (!_walls.TryGetValue((x, y), out var list)) _walls[(x, y)] = list = [];
                    list.Add((a, b));
                }
            }
    }

    private static int At(double v) => (int)Math.Floor(v / Cell);

    public bool Fits(double ax, double ay, double bx, double by, double speedLimit)
    {
        if (speedLimit >= WideFrom) return true;
        var steps = (int)Math.Ceiling(Math.Sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay)) / Step);
        for (var s = 0; s <= steps; s++)
        {
            var t = steps == 0 ? 0 : (double)s / steps;
            double x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
            if (Wet(x, y)) return false;
            if (!_walls.TryGetValue((At(x), At(y)), out var near)) continue;
            foreach (var (a, b) in near)
            {
                double ex = b.X - a.X, ey = b.Y - a.Y, l2 = ex * ex + ey * ey;
                var u = l2 > 0 ? Math.Clamp(((x - a.X) * ex + (y - a.Y) * ey) / l2, 0, 1) : 0;
                double dx = a.X + ex * u - x, dy = a.Y + ey * u - y;
                if (dx * dx + dy * dy < Clearance * Clearance) return false;
            }
        }
        return true;
    }

    /// <summary>A dead end this close to the water: a car turning there swings its nose into it.</summary>
    public bool WetEnd(double x, double y, double speedLimit)
    {
        if (speedLimit >= WideFrom) return false;
        for (var k = 0; k < 8; k++)
            if (Wet(x + 3 * Math.Cos(k * Math.PI / 4), y + 3 * Math.Sin(k * Math.PI / 4))) return true;
        return false;
    }

    private bool Wet(double x, double y)
    {
        if (!_water.TryGetValue((At(x), At(y)), out var near)) return false;
        foreach (var ring in near)
        {
            var inside = false;
            for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
                if (ring[i].Y > y != ring[j].Y > y && x < (ring[j].X - ring[i].X) * (y - ring[i].Y) / (ring[j].Y - ring[i].Y) + ring[i].X)
                    inside = !inside;
            if (inside) return true;
        }
        return false;
    }
}
