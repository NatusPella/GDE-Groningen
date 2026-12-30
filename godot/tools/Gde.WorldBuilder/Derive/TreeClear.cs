namespace Gde.WorldBuilder.Derive;

/// <summary>The OSM trees of a pack set beside the roads (game/js/treeclear.js through scripts/world/tegel_schoon.mjs).</summary>
internal static class TreeClear
{
    private const double Kerb = 0.7, Search = 9, AboveGround = 0.5;

    private sealed record Item(Row Row, double[][] Pts, double[] B);

    

    private static void Put(SpatialGrid<Item> grid, Row row, double[][] pts)
    {
        var item = new Item(row, pts, Geo2.Bounds(pts));
        grid.Insert(item, item.B);
    }

    private static List<Item> Near(SpatialGrid<Item> grid, double x, double y, double r) => grid.Query(x - r, y - r, x + r, y + r);

    private static double ZAt(Row r, int i, double t)
    {
        var z = r.Get("z") switch { double[] d => d, List<object?> l => l.Select(v => (double)v!).ToArray(), _ => null };
        if (z is null || z.Length < i + 2) return 0;
        return z[i] + (z[i + 1] - z[i]) * t;
    }

    private static (double M, double Cx, double Cy, double D, double Hw)? NearestEdge(SpatialGrid<Item> roads, double x, double y)
    {
        (double M, double Cx, double Cy, double D, double Hw)? best = null;
        foreach (var item in Near(roads, x, y, Search))
        {
            var r = item.Row;
            if (r.Str("cat") is not ("major" or "normal" or "minor" or "service") || r.Has("tunnel") || item.Pts.Length <= 1) continue;
            var hw = (r.N("width") is { } w && w != 0 ? w : 5) / 2;
            var q = item.B;
            if (x < q[0] - hw - Search || x > q[2] + hw + Search || y < q[1] - hw - Search || y > q[3] + hw + Search) continue;
            var p = item.Pts;
            for (var i = 0; i < p.Length - 1; i++)
            {
                var cp = Geo2.Closest(x, y, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]);
                if (ZAt(r, i, cp.T) > AboveGround) continue;
                var d = Math.Sqrt(cp.Dist2);
                if (best is null || d - hw < best.Value.M) best = (d - hw, cp.X, cp.Y, d, hw);
            }
        }
        return best;
    }

    // where a tree at (x, y) ends up: the same spot, a spot beside the road, or null (it goes)
    private static (double X, double Y)? Beside(SpatialGrid<Item> roads, SpatialGrid<Item> buildings, SpatialGrid<Item> water, double x, double y,
        Func<double, double, bool>? onBridge)
    {
        if (NearestEdge(roads, x, y) is not { } e || e.M >= Kerb) return (x, y);
        if (e.D < 0.4) return null;
        var outward = e.Hw + Kerb + 0.05;
        double nx = x + (x - e.Cx) / e.D * (outward - e.D), ny = y + (y - e.Cy) / e.D * (outward - e.D);
        var again = NearestEdge(roads, nx, ny);
        (double, double)? stay = e.M >= 0.15 ? (x, y) : null;
        if (again is { } a && a.M < Kerb - 0.15) return stay;
        foreach (var b in Near(buildings, nx, ny, 1))
            if (Geo2.InRing(nx, ny, b.Pts)) return stay;
        foreach (var w in Near(water, nx, ny, 0.5))
            if (nx >= w.B[0] && nx <= w.B[2] && ny >= w.B[1] && ny <= w.B[3] && Geo2.InRing(nx, ny, w.Pts))
                return onBridge?.Invoke(nx, ny) == true ? (nx, ny) : stay;
        return (nx, ny);
    }

    /// <summary>
    /// clearPackTrees. roads, buildings and water are the rows of the pack, trees the points ([x, y], changed in place).
    /// -> per tree whether it stays, and the counts.
    /// </summary>
    /// <remarks>The city asks the map's own grids (cell 80) and reads a bridge over water as dry ground (onBridge).</remarks>
    public static (bool[] Kept, int Moved, int Removed) Run(IEnumerable<Row> roads, IEnumerable<Row> buildings, IEnumerable<Row> water, IReadOnlyList<double[]> trees,
        double cell = 64, Func<double, double, bool>? onBridge = null)
    {
        SpatialGrid<Item> rg = new(cell), bg = new(cell), wg = new(cell);
        foreach (var r in roads)
            if (r.Get("pts") is double[][] { Length: > 1 } p) Put(rg, r, p);
        foreach (var r in buildings)
            if (r.Get("pts") is double[][] { Length: > 1 } p) Put(bg, r, p);
        foreach (var r in water)
            if (r.Get("pts") is double[][] { Length: > 2 } p) Put(wg, r, p);
        var kept = new bool[trees.Count];
        int moved = 0, removed = 0;
        for (var i = 0; i < trees.Count; i++)
        {
            var t = trees[i];
            if (Beside(rg, bg, wg, t[0], t[1], onBridge) is not { } p) { removed++; continue; }
            if (p.X != t[0] || p.Y != t[1]) { t[0] = p.X; t[1] = p.Y; moved++; }
            kept[i] = true;
        }
        return (kept, moved, removed);
    }
}
