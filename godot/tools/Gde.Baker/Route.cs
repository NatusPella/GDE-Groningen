using Gde.World;

namespace Gde.Baker;

/// <summary>A repeatable drive over the car roads: always the straightest way on that was used least.</summary>
internal sealed class Route
{
    private readonly Dictionary<(long, long), List<(long, long)>> _graph = [];

    public void Add(Point[] points)
    {
        for (var i = 1; i < points.Length; i++)
        {
            var (a, b) = (Key(points[i - 1]), Key(points[i]));
            if (a == b) continue;
            Link(a, b);
            Link(b, a);
        }
    }

    private static (long, long) Key(Point p) => ((long)Math.Round(p.X * 2), (long)Math.Round(p.Y * 2));

    private void Link((long, long) from, (long, long) to)
    {
        if (!_graph.TryGetValue(from, out var list)) _graph[from] = list = [];
        list.Add(to);
    }

    /// <summary>The drive, or two points in the middle of a tile: the game cannot start on an empty route.</summary>
    public List<double[]> DriveOrStand(double length, int i, int j)
    {
        var route = Drive(length);
        if (route.Count > 1) return route;
        double x = 330 + 1000.0 * i + 500, y = 75 + 1000.0 * j + 500;
        return [[x, y], [x + 10, y]];
    }

    public List<double[]> Drive(double length)
    {
        var used = new Dictionary<((long, long), (long, long)), int>();
        // a bake of a few tiles out in the country has no road to start on
        if (_graph.Count == 0) return [];
        var here = _graph.Keys.Where(k => _graph[k].Count > 1).OrderBy(k => (double)k.Item1 * k.Item1 + (double)k.Item2 * k.Item2).DefaultIfEmpty(_graph.Keys.First()).First();
        var previous = here;
        var route = new List<double[]> { new[] { here.Item1 / 2.0, here.Item2 / 2.0 } };
        var driven = 0.0;
        while (driven < length)
        {
            var next = _graph[here]
                .OrderBy(n => used.GetValueOrDefault((here, n)) + used.GetValueOrDefault((n, here)))
                .ThenBy(n => n == previous ? 1 : 0)
                .ThenBy(n => Turn(previous, here, n))
                .First();
            used[(here, next)] = used.GetValueOrDefault((here, next)) + 1;
            driven += Math.Sqrt(Math.Pow(next.Item1 - here.Item1, 2) + Math.Pow(next.Item2 - here.Item2, 2)) / 2;
            (previous, here) = (here, next);
            route.Add([here.Item1 / 2.0, here.Item2 / 2.0]);
        }
        return route;
    }

    private static double Turn((long, long) a, (long, long) b, (long, long) c)
    {
        var x = Math.Atan2(b.Item2 - a.Item2, b.Item1 - a.Item1);
        var y = Math.Atan2(c.Item2 - b.Item2, c.Item1 - b.Item1);
        return Math.Abs(Math.IEEERemainder(y - x, Math.Tau));
    }
}
