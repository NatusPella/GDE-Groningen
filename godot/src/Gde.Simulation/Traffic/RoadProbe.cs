using Gde.Core;
using Gde.World;

namespace Gde.Traffic;

/// <summary>The road under somebody, seen in the direction they travel.</summary>
public readonly record struct RoadUnder(Access Access, bool AgainstOneWay, double LimitKmh, bool CyclePathOnly);

/// <summary>
/// Finds the road segment under a spot, footways and cycle paths included, for the traffic rules. Immutable and
/// free of allocations; built next to the other networks of the loaded tiles.
/// </summary>
public sealed class RoadProbe
{
    private const double Cell = 64, Reach = 6, MinLimitKmh = 15;
    private readonly NavGraph _graph;
    private readonly Dictionary<(int, int), int[]> _cells = [];

    public RoadProbe(NavGraph graph)
    {
        _graph = graph;
        var lists = new Dictionary<(int, int), List<int>>();
        for (var e = 0; e < graph.Edges.Count; e++)
        {
            var (a, b) = (graph.Nodes[graph.Edges[e].From], graph.Nodes[graph.Edges[e].To]);
            for (var x = At(Math.Min(a.X, b.X) - Reach); x <= At(Math.Max(a.X, b.X) + Reach); x++)
            for (var y = At(Math.Min(a.Y, b.Y) - Reach); y <= At(Math.Max(a.Y, b.Y) + Reach); y++)
            {
                if (!lists.TryGetValue((x, y), out var list)) lists[(x, y)] = list = [];
                list.Add(e);
            }
        }
        foreach (var (cell, list) in lists) _cells[cell] = [.. list];
    }

    private static int At(double v) => (int)Math.Floor(v / Cell);

    /// <summary>
    /// The nearest segment within reach, preferring the direction that runs along the heading (atan2(dy, dx)).
    /// </summary>
    public bool TryFind(WorldPos where, double heading, out RoadUnder road)
    {
        road = default;
        if (!_cells.TryGetValue((At(where.X), At(where.Y)), out var edges)) return false;
        var (hx, hy) = (Math.Cos(heading), Math.Sin(heading));
        var best = -1;
        var bestScore = Reach;
        foreach (var e in edges)
        {
            var edge = _graph.Edges[e];
            var (a, b) = (_graph.Nodes[edge.From], _graph.Nodes[edge.To]);
            var (dx, dy) = (b.X - a.X, b.Y - a.Y);
            var length = dx * dx + dy * dy;
            var t = length < 1e-9 ? 0 : Math.Clamp(((where.X - a.X) * dx + (where.Y - a.Y) * dy) / length, 0, 1);
            var (px, py) = (where.X - a.X - dx * t, where.Y - a.Y - dy * t);
            var d = Math.Sqrt(px * px + py * py);
            if (d >= Reach) continue;
            // both directions lie on top of each other: the one you travel along wins
            var score = d + (dx * hx + dy * hy < 0 ? 0.01 : 0);
            if (score < bestScore) (best, bestScore) = (e, score);
        }
        if (best < 0) return false;
        var found = _graph.Edges[best];
        var limit = (found.Access & Access.Car) != 0 ? Math.Round(found.SpeedMps * 3.6 / 5) * 5 : 0;
        road = new RoadUnder(found.Access, found.AgainstOneWay, limit >= MinLimitKmh ? limit : 0,
            (found.Access & (Access.Car | Access.Bike)) == Access.Bike);
        return true;
    }
}
