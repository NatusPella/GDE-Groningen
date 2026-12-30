using Gde.World;

namespace Gde.Terrain;

/// <summary>Immutable grid of item ids per 32 m cell (compressed rows), built once when a tile is loaded.</summary>
internal sealed class Grid
{
    public const double Cell = 32;
    public static readonly Grid Empty = new(0, 0, 0, 0, [0], []);

    private readonly int _x0, _y0, _width, _height;
    private readonly int[] _start, _items;

    private Grid(int x0, int y0, int width, int height, int[] start, int[] items) =>
        (_x0, _y0, _width, _height, _start, _items) = (x0, y0, width, height, start, items);

    public static int CellOf(double v) => (int)Math.Floor(v / Cell);

    public ReadOnlySpan<int> At(double x, double y) => InCell(CellOf(x), CellOf(y));

    public ReadOnlySpan<int> InCell(int cx, int cy)
    {
        int i = cx - _x0, j = cy - _y0;
        if ((uint)i >= (uint)_width || (uint)j >= (uint)_height) return default;
        var k = j * _width + i;
        return _items.AsSpan(_start[k], _start[k + 1] - _start[k]);
    }

    public static Grid Build(List<(int Cx, int Cy, int Item)> entries)
    {
        if (entries.Count == 0) return Empty;
        int x0 = int.MaxValue, y0 = int.MaxValue, x1 = int.MinValue, y1 = int.MinValue;
        foreach (var (cx, cy, _) in entries) (x0, y0, x1, y1) = (Math.Min(x0, cx), Math.Min(y0, cy), Math.Max(x1, cx), Math.Max(y1, cy));
        int width = x1 - x0 + 1, height = y1 - y0 + 1;
        var start = new int[width * height + 1];
        foreach (var (cx, cy, _) in entries) start[(cy - y0) * width + cx - x0 + 1]++;
        for (var k = 1; k < start.Length; k++) start[k] += start[k - 1];
        var items = new int[entries.Count];
        foreach (var (cx, cy, item) in entries) items[start[(cy - y0) * width + cx - x0]++] = item;
        ShiftBack(start);
        return new Grid(x0, y0, width, height, start, items);
    }

    /// <summary>Filling moved every offset to the end of its cell; this moves them back to the start.</summary>
    internal static void ShiftBack(int[] start)
    {
        Array.Copy(start, 0, start, 1, start.Length - 1);
        start[0] = 0;
    }

    public static void Box(List<(int, int, int)> entries, int item, double ax, double ay, double bx, double by, double margin = 0)
    {
        for (var x = CellOf(Math.Min(ax, bx) - margin); x <= CellOf(Math.Max(ax, bx) + margin); x++)
        for (var y = CellOf(Math.Min(ay, by) - margin); y <= CellOf(Math.Max(ay, by) + margin); y++)
            entries.Add((x, y, item));
    }
}

/// <summary>A polygon with its edges bucketed in 8 m rows, so a point test only looks at the edges at its height.</summary>
internal sealed class Shape
{
    private const double Row = 8;
    private readonly Point[] _ring;
    private readonly int _row0;
    private readonly int[] _start, _edges;
    public readonly double MinX, MinY, MaxX, MaxY;

    public Shape(Point[] ring)
    {
        _ring = ring;
        (MinX, MinY, MaxX, MaxY) = (ring[0].X, ring[0].Y, ring[0].X, ring[0].Y);
        foreach (var p in ring) (MinX, MinY, MaxX, MaxY) = (Math.Min(MinX, p.X), Math.Min(MinY, p.Y), Math.Max(MaxX, p.X), Math.Max(MaxY, p.Y));
        _row0 = (int)Math.Floor(MinY / Row);
        var rows = (int)Math.Floor(MaxY / Row) - _row0 + 1;
        _start = new int[rows + 1];
        for (var i = 0; i < ring.Length; i++)
        {
            var (from, to) = Rows(i);
            for (var r = from; r <= to; r++) _start[r + 1]++;
        }
        for (var r = 1; r <= rows; r++) _start[r] += _start[r - 1];
        _edges = new int[_start[rows]];
        for (var i = 0; i < ring.Length; i++)
        {
            var (from, to) = Rows(i);
            for (var r = from; r <= to; r++) _edges[_start[r]++] = i;
        }
        Grid.ShiftBack(_start);
    }

    private (int, int) Rows(int i)
    {
        double a = _ring[i].Y, b = _ring[(i + 1) % _ring.Length].Y;
        return ((int)Math.Floor(Math.Min(a, b) / Row) - _row0, (int)Math.Floor(Math.Max(a, b) / Row) - _row0);
    }

    /// <summary>The distance from a point to the outline, 0 on a wall; inside it counts to the nearest wall too.</summary>
    public double OutlineDistance(double x, double y)
    {
        var best = double.PositiveInfinity;
        for (var i = 0; i < _ring.Length; i++)
        {
            Point a = _ring[i], b = _ring[(i + 1) % _ring.Length];
            double dx = b.X - a.X, dy = b.Y - a.Y, length = dx * dx + dy * dy;
            var t = length > 0 ? Math.Clamp(((x - a.X) * dx + (y - a.Y) * dy) / length, 0, 1) : 0;
            double px = a.X + dx * t - x, py = a.Y + dy * t - y;
            best = Math.Min(best, px * px + py * py);
        }
        return Math.Sqrt(best);
    }

    public bool Contains(double x, double y)
    {
        if (x < MinX || x > MaxX || y < MinY || y > MaxY) return false;
        var row = (int)Math.Floor(y / Row) - _row0;
        var inside = false;
        for (var k = _start[row]; k < _start[row + 1]; k++)
        {
            var i = _edges[k];
            Point a = _ring[i], b = _ring[(i + 1) % _ring.Length];
            if (a.Y > y != b.Y > y && x < a.X + (b.X - a.X) * (y - a.Y) / (b.Y - a.Y)) inside = !inside;
        }
        return inside;
    }
}

/// <summary>Polygons in a grid. Cells that lie entirely inside a polygon answer without a point test.</summary>
internal sealed class ShapeLayer
{
    private readonly Shape[] _shapes;
    private readonly Grid _grid;

    // one per thread, so that building a tile does not grow new lists every time; held weakly, see TerrainTile
    [ThreadStatic] private static WeakReference<List<(int, int, int)>>? _entries, _cells;
    [ThreadStatic] private static WeakReference<HashSet<(int, int)>>? _edge;

    private static T Scratch<T>(ref WeakReference<T>? kept) where T : class, new()
    {
        if (kept is null || !kept.TryGetTarget(out var scratch)) kept = new(scratch = new T());
        return scratch;
    }

    public ShapeLayer(List<Point[]> rings)
    {
        _shapes = new Shape[rings.Count];
        var entries = Scratch(ref _entries);
        var edge = Scratch(ref _edge);
        var cells = Scratch(ref _cells);
        entries.Clear();
        for (var n = 0; n < rings.Count; n++)
        {
            var ring = rings[n];
            var shape = _shapes[n] = new Shape(ring);
            edge.Clear();
            cells.Clear();
            for (var i = 0; i < ring.Length; i++)
            {
                Point a = ring[i], b = ring[(i + 1) % ring.Length];
                Grid.Box(cells, n, a.X, a.Y, b.X, b.Y);
            }
            foreach (var (cx, cy, _) in cells) edge.Add((cx, cy));
            for (var x = Grid.CellOf(shape.MinX); x <= Grid.CellOf(shape.MaxX); x++)
            for (var y = Grid.CellOf(shape.MinY); y <= Grid.CellOf(shape.MaxY); y++)
            {
                if (edge.Contains((x, y))) entries.Add((x, y, n << 1));
                else if (shape.Contains((x + 0.5) * Grid.Cell, (y + 0.5) * Grid.Cell)) entries.Add((x, y, n << 1 | 1));
            }
        }
        _grid = Grid.Build(entries);
    }

    public Shape this[int index] => _shapes[index];

    /// <summary>Index of the first polygon that contains the point, or -1.</summary>
    public int Find(double x, double y)
    {
        foreach (var entry in _grid.At(x, y))
            if ((entry & 1) != 0 || _shapes[entry >> 1].Contains(x, y)) return entry >> 1;
        return -1;
    }
}
