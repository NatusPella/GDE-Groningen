using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The continuous viaduct (<see cref="RailValleys"/>): the track of all tiles is one network, so the heights are worked out
/// before the tiles are baked. The pillars and decks of detail_export.mjs come from the game's own map, which does the same.
/// </summary>
internal sealed class Viaducts
{
    private const double Cell = 32;
    private readonly Dictionary<(Point, Point, int), double[]> _heights = [];
    private readonly Dictionary<(int, int), List<(Point A, Point B, double Half)>> _roads = [];
    private readonly Dictionary<(int, int), List<Point[]>> _buildings = [];

    public int Filled { get; private set; }

    public double[]? Of(Point[] points) => points.Length > 1 ? _heights.GetValueOrDefault((points[0], points[^1], points.Length)) : null;

    public static Viaducts Fill(Source source, IReadOnlyDictionary<long, Profile> heights)
    {
        const int railSection = 6;
        var result = new Viaducts();
        var rows = new List<RailRow>();
        var seen = new HashSet<(Point, Point, int)>();
        foreach (var tile in source.Tiles)
        {
            var tables = source.Read(tile, out _);
            if (!tables.TryGetValue(railSection, out var t)) continue;
            for (var r = 0; r < t.Rows; r++)
            {
                var points = t.Points("pts", r);
                if (points.Length < 2) continue;
                // a row without a profile lies at street level: that is where the dips are
                var z = t.Get("z", r) is double[] own && own.Length == points.Length ? own : new double[points.Length];
                var key = (points[0], points[^1], points.Length);
                if (seen.Add(key)) rows.Add(new RailRow(points, z));
            }
            result.Obstacles(tables, heights);
        }
        result.Filled = RailValleys.Fill(rows, result.Blocked);
        // a row that was never raised and had no profile keeps following the terrain
        foreach (var row in rows)
            if (row.Heights.Any(z => z != 0)) result._heights[(row.Points[0], row.Points[^1], row.Points.Length)] = row.Heights;
        return result;
    }

    private static int Of(double v) => (int)Math.Floor(v / Cell);

    private void Obstacles(Dictionary<int, Table> tables, IReadOnlyDictionary<long, Profile> heights)
    {
        void Add<T>(Dictionary<(int, int), List<T>> grid, T item, double x0, double y0, double x1, double y1)
        {
            for (var i = Of(x0); i <= Of(x1); i++)
            for (var j = Of(y0); j <= Of(y1); j++)
            {
                if (!grid.TryGetValue((i, j), out var list)) grid[(i, j)] = list = [];
                list.Add(item);
            }
        }
        if (tables.TryGetValue(Gdt.Roads, out var roads))
            for (var r = 0; r < roads.Rows; r++)
            {
                if (roads.Get("tunnel", r) is true) continue;
                if (heights.TryGetValue((long)roads.Number("gid", r, -1), out var profile) && profile.Z.Any(z => Math.Abs(z) > 0.5)) continue;
                var points = roads.Points("pts", r);
                var half = roads.Number("width", r, 4) / 2 + 0.5;
                for (var i = 1; i < points.Length; i++)
                {
                    Point a = points[i - 1], b = points[i];
                    Add(_roads, (a, b, half), Math.Min(a.X, b.X) - half, Math.Min(a.Y, b.Y) - half, Math.Max(a.X, b.X) + half, Math.Max(a.Y, b.Y) + half);
                }
            }
        if (tables.TryGetValue(Gdt.Buildings, out var buildings))
            for (var r = 0; r < buildings.Rows; r++)
            {
                var ring = buildings.Points("pts", r);
                if (ring.Length >= 3) Add(_buildings, ring, ring.Min(p => p.X), ring.Min(p => p.Y), ring.Max(p => p.X), ring.Max(p => p.Y));
            }
    }

    private bool Blocked(double x, double y)
    {
        if (_roads.TryGetValue((Of(x), Of(y)), out var roads))
            foreach (var (a, b, half) in roads)
            {
                double dx = b.X - a.X, dy = b.Y - a.Y, length = dx * dx + dy * dy;
                var t = length > 0 ? Math.Clamp(((x - a.X) * dx + (y - a.Y) * dy) / length, 0, 1) : 0;
                if (Math.Pow(a.X + dx * t - x, 2) + Math.Pow(a.Y + dy * t - y, 2) <= half * half) return true;
            }
        if (_buildings.TryGetValue((Of(x), Of(y)), out var buildings))
            foreach (var ring in buildings)
            {
                var inside = false;
                for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
                    if (ring[i].Y > y != ring[j].Y > y && x < (ring[j].X - ring[i].X) * (y - ring[i].Y) / (ring[j].Y - ring[i].Y) + ring[i].X) inside = !inside;
                if (inside) return true;
            }
        return false;
    }
}
