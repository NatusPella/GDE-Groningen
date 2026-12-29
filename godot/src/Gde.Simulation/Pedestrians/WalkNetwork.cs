using Gde.Core;
using Gde.World;

namespace Gde.Pedestrians;

/// <summary>
/// The part of the road graph people walk on, in flat arrays: every foot edge in both directions (one way
/// streets do not count), a grid for spawning near a player and an A* that does not allocate.
/// </summary>
public sealed class WalkNetwork
{
    private const double Cell = 32;
    private const double FastRoadKmh = 80;

    private readonly double[] _x, _y;
    private readonly int[] _first;          // edges are sorted by start node
    private readonly int[] _from, _to, _twin;
    private readonly float[] _length, _side;
    private readonly bool[] _usable;
    private readonly Dictionary<(int, int), (int Start, int Count)> _cells = [];
    private readonly Dictionary<(int, int), double> _cellLength = [];
    private readonly int[] _cellEdges;

    private readonly float[] _cost, _heapKey;
    private readonly int[] _came, _seen, _closed, _heap;
    private int _generation, _heapCount;

    public int NodeCount => _x.Length;
    public int EdgeCount => _from.Length;

    public double X(int node) => _x[node];
    public double Y(int node) => _y[node];
    public int From(int edge) => _from[edge];
    public int To(int edge) => _to[edge];
    public int Twin(int edge) => _twin[edge];
    public double Length(int edge) => _length[edge];
    /// <summary>How far right of the centre line people walk: the pavement of a car road, the middle of a path.</summary>
    public double Side(int edge) => _side[edge];
    public int FirstEdge(int node) => _first[node];
    public int EndEdge(int node) => _first[node + 1];

    private readonly NavGraph _graph;

    /// <summary>The node at this spot, or -1.</summary>
    public int NodeAt(double x, double y) => _graph.FindNode(x, y) is var n && n < NodeCount ? n : -1;

    /// <summary>The same way as an edge of another network, or -1.</summary>
    public int Find(WalkNetwork other, int edge)
    {
        var (a, b) = (NodeAt(other._x[other._from[edge]], other._y[other._from[edge]]), NodeAt(other._x[other._to[edge]], other._y[other._to[edge]]));
        if (a < 0 || b < 0) return -1;
        for (var e = _first[a]; e < _first[a + 1]; e++)
            if (_to[e] == b) return e;
        return -1;
    }

    public WalkNetwork(NavGraph graph)
    {
        _graph = graph;
        var nodes = graph.Nodes.Count;
        _x = new double[nodes];
        _y = new double[nodes];
        for (var n = 0; n < nodes; n++) (_x[n], _y[n]) = (graph.Nodes[n].X, graph.Nodes[n].Y);

        var seen = new HashSet<(int, int)>();
        var kept = new List<NavEdge>();
        foreach (var e in graph.Edges.OrderBy(e => e.From))
            if (e.Access.HasFlag(Access.Foot) && e.SpeedMps * 3.6 < FastRoadKmh && e.From != e.To && seen.Add((e.From, e.To)))
                kept.Add(e);

        var count = kept.Count;
        _from = new int[count];
        _to = new int[count];
        _twin = new int[count];
        _length = new float[count];
        _side = new float[count];
        _first = new int[nodes + 1];
        var index = new Dictionary<(int, int), int>(count);
        var parent = new int[nodes];
        for (var n = 0; n < nodes; n++) parent[n] = n;
        for (var i = 0; i < count; i++)
        {
            var e = kept[i];
            (_from[i], _to[i]) = (e.From, e.To);
            _length[i] = (float)Math.Max(0.05, Math.Sqrt(Sq(_x[e.To] - _x[e.From]) + Sq(_y[e.To] - _y[e.From])));
            var cars = (e.Access & (Access.Car | Access.Bus)) != 0;
            _side[i] = e.Bridge ? (cars ? 2.5f : 0.3f) : !cars ? 0.5f : e.SpeedMps * 3.6 >= 50 ? 4.5f : 3.2f;
            index[(e.From, e.To)] = i;
            _first[e.From + 1]++;
            parent[Root(parent, e.From)] = Root(parent, e.To);
        }
        for (var n = 0; n < nodes; n++) _first[n + 1] += _first[n];
        for (var i = 0; i < count; i++) _twin[i] = index.GetValueOrDefault((_to[i], _from[i]), -1);

        // nobody spawns on a loose scrap of path
        var size = new int[nodes];
        for (var n = 0; n < nodes; n++) size[Root(parent, n)]++;
        var enough = Math.Min(50, Math.Max(2, nodes / 2));
        _usable = new bool[nodes];
        for (var n = 0; n < nodes; n++) _usable[n] = _first[n + 1] > _first[n] && size[Root(parent, n)] >= enough;

        var buckets = new Dictionary<(int, int), List<int>>();
        for (var i = 0; i < count; i++)
        {
            if (!_usable[_from[i]]) continue;
            var key = Key((_x[_from[i]] + _x[_to[i]]) / 2, (_y[_from[i]] + _y[_to[i]]) / 2);
            if (!buckets.TryGetValue(key, out var list)) buckets[key] = list = [];
            list.Add(i);
            _cellLength[key] = _cellLength.GetValueOrDefault(key) + _length[i] / 2; // both directions count once
        }
        _cellEdges = new int[buckets.Values.Sum(l => l.Count)];
        var at = 0;
        foreach (var (key, list) in buckets)
        {
            list.CopyTo(_cellEdges, at);
            _cells[key] = (at, list.Count);
            at += list.Count;
        }

        _cost = new float[nodes];
        _came = new int[nodes];
        _seen = new int[nodes];
        _closed = new int[nodes];
        _heap = new int[count + 1];
        _heapKey = new float[count + 1];
    }

    private static double Sq(double v) => v * v;
    // tuple keys: a long made of two small numbers hashes to their xor and collides massively
    private static (int, int) Key(double x, double y) => (Column(x), Column(y));
    private static int Column(double v) => (int)Math.Floor(v / Cell);

    private static int Root(int[] parent, int n)
    {
        while (parent[n] != n) n = parent[n] = parent[parent[n]];
        return n;
    }

    /// <summary>Metres of walkable way in the 224 m square around a point: how built up the place is.</summary>
    public double LengthAround(double x, double y)
    {
        int cx = Column(x), cy = Column(y);
        var total = 0.0;
        for (var dx = -3; dx <= 3; dx++)
        for (var dy = -3; dy <= 3; dy++)
            total += _cellLength.GetValueOrDefault((cx + dx, cy + dy));
        return total;
    }

    /// <summary>A random point on a way between two distances from (x, y). False when the draw missed.</summary>
    public bool TryRandomPoint(double x, double y, double near, double far, DeterministicRandom random, out int edge, out double along)
    {
        var angle = random.NextDouble() * Math.PI * 2;
        var radius = Math.Sqrt(near * near + random.NextDouble() * (far * far - near * near));
        var fraction = random.NextDouble();
        var pick = random.Next();
        (edge, along) = (-1, 0);
        if (!_cells.TryGetValue(Key(x + Math.Cos(angle) * radius, y + Math.Sin(angle) * radius), out var cell)) return false;
        edge = _cellEdges[cell.Start + (int)(pick % (ulong)cell.Count)];
        along = fraction * _length[edge];
        var px = _x[_from[edge]] + (_x[_to[edge]] - _x[_from[edge]]) * fraction;
        var py = _y[_from[edge]] + (_y[_to[edge]] - _y[_from[edge]]) * fraction;
        var d = Sq(px - x) + Sq(py - y);
        return d >= near * near && d <= far * far;
    }

    /// <summary>Nearest usable node within range, or -1.</summary>
    public int NearestNode(double x, double y, double range = 96)
    {
        int cx = Column(x), cy = Column(y);
        var reach = (int)Math.Ceiling(range / Cell);
        var best = -1;
        var bestD = range * range;
        for (var dx = -reach; dx <= reach; dx++)
        for (var dy = -reach; dy <= reach; dy++)
        {
            if (!_cells.TryGetValue((cx + dx, cy + dy), out var cell)) continue;
            for (var i = cell.Start; i < cell.Start + cell.Count; i++)
            {
                var n = _from[_cellEdges[i]];
                var d = Sq(_x[n] - x) + Sq(_y[n] - y);
                if (d < bestD) (best, bestD) = (n, d);
            }
        }
        return best;
    }

    /// <summary>
    /// A* from start to goal. Writes the first edges of the route and returns how many. When the goal is out of
    /// reach within the search limit the route leads to the closest point found.
    /// </summary>
    public int FindPath(int start, int goal, Span<int> path, int maxExpanded = 2500)
    {
        if (start == goal) return 0;
        _generation++;
        _heapCount = 0;
        _seen[start] = _generation;
        _cost[start] = 0;
        _came[start] = -1;
        Push(start, (float)Distance(start, goal));
        var best = start;
        var bestH = Distance(start, goal);
        var expanded = 0;
        while (_heapCount > 0 && expanded < maxExpanded)
        {
            var node = Pop();
            if (_closed[node] == _generation) continue;
            _closed[node] = _generation;
            expanded++;
            var h = Distance(node, goal);
            if (h < bestH) (best, bestH) = (node, h);
            if (node == goal) break;
            for (var e = _first[node]; e < _first[node + 1]; e++)
            {
                var next = _to[e];
                var cost = _cost[node] + _length[e];
                if (_seen[next] == _generation && cost >= _cost[next]) continue;
                if (_closed[next] == _generation || _heapCount >= _heap.Length) continue;
                _seen[next] = _generation;
                _cost[next] = cost;
                _came[next] = e;
                Push(next, cost + (float)Distance(next, goal));
            }
        }
        var steps = 0;
        for (var n = best; _came[n] >= 0; n = _from[_came[n]]) steps++;
        var i = steps - 1;
        for (var n = best; _came[n] >= 0; n = _from[_came[n]], i--)
            if (i < path.Length) path[i] = _came[n];
        return Math.Min(steps, path.Length);
    }

    private double Distance(int a, int b) => Math.Sqrt(Sq(_x[a] - _x[b]) + Sq(_y[a] - _y[b]));

    private void Push(int node, float key)
    {
        var i = _heapCount++;
        while (i > 0)
        {
            var up = (i - 1) / 2;
            if (_heapKey[up] <= key) break;
            (_heap[i], _heapKey[i]) = (_heap[up], _heapKey[up]);
            i = up;
        }
        (_heap[i], _heapKey[i]) = (node, key);
    }

    private int Pop()
    {
        var top = _heap[0];
        var (node, key) = (_heap[--_heapCount], _heapKey[_heapCount]);
        var i = 0;
        while (2 * i + 1 < _heapCount)
        {
            var child = 2 * i + 1;
            if (child + 1 < _heapCount && _heapKey[child + 1] < _heapKey[child]) child++;
            if (_heapKey[child] >= key) break;
            (_heap[i], _heapKey[i]) = (_heap[child], _heapKey[child]);
            i = child;
        }
        (_heap[i], _heapKey[i]) = (node, key);
        return top;
    }
}
