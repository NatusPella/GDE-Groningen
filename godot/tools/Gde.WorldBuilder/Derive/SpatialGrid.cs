namespace Gde.WorldBuilder.Derive;

/// <summary>game/js/spatialgrid.js. The order of a query (cell by cell, then insertion) can decide an outcome, so it is kept.</summary>
internal sealed class SpatialGrid<T>(double cell) where T : class
{
    private readonly Dictionary<(int, int), List<T>> map = [];
    private readonly HashSet<T> seen = new(ReferenceEqualityComparer.Instance);

    private int C(double v) => (int)Math.Floor(v / cell);

    public void Insert(T item, double[] b)
    {
        for (var x = C(b[0]); x <= C(b[2]); x++)
            for (var y = C(b[1]); y <= C(b[3]); y++)
            {
                if (!map.TryGetValue((x, y), out var list)) map[(x, y)] = list = [];
                list.Add(item);
            }
    }

    public void Remove(T item, double[] b)
    {
        for (var x = C(b[0]); x <= C(b[2]); x++)
            for (var y = C(b[1]); y <= C(b[3]); y++)
            {
                if (!map.TryGetValue((x, y), out var list)) continue;
                var i = list.FindIndex(o => ReferenceEquals(o, item));
                if (i >= 0) list.RemoveAt(i);
                if (list.Count == 0) map.Remove((x, y));
            }
    }

    public List<T> Query(double minx, double miny, double maxx, double maxy)
    {
        int x0 = C(minx), y0 = C(miny), x1 = C(maxx), y1 = C(maxy);
        if (x0 == x1 && y0 == y1) return map.TryGetValue((x0, y0), out var one) ? [.. one] : [];
        var result = new List<T>();
        for (var x = x0; x <= x1; x++)
            for (var y = y0; y <= y1; y++)
                if (map.TryGetValue((x, y), out var list))
                    foreach (var item in list)
                        if (seen.Add(item)) result.Add(item);
        seen.Clear();
        return result;
    }
}
