using Gde.World;

namespace Gde.Police;

/// <summary>A* over the road graph with all buffers preallocated, so routing inside a tick does not allocate.</summary>
public sealed class RoadRouter
{
    private const double Cell = 100;
    private const int MaxExpanded = 4000;

    private readonly NavGraph _graph;
    private readonly Dictionary<(int, int), List<int>> _cells = [];
    private readonly Access[] _nodeAccess;
    private readonly double[] _cost;
    private readonly int[] _parent, _seen, _closed, _heapNode, _path;
    private readonly double[] _heapKey;
    private int _heap, _stamp;

    public RoadRouter(NavGraph graph)
    {
        _graph = graph;
        var n = graph.Nodes.Count;
        _nodeAccess = new Access[n];
        // only legal ways out count: a car starts on no node it could only leave against the direction of the road
        foreach (var e in graph.Edges) _nodeAccess[e.From] |= Open(e);
        for (var i = 0; i < n; i++)
        {
            var key = CellOf(graph.Nodes[i].X, graph.Nodes[i].Y);
            if (!_cells.TryGetValue(key, out var list)) _cells[key] = list = [];
            list.Add(i);
        }
        _cost = new double[n];
        _parent = new int[n];
        _seen = new int[n];
        _closed = new int[n];
        _path = new int[n];
        _heapNode = new int[graph.Edges.Count + 1];
        _heapKey = new double[graph.Edges.Count + 1];
    }

    // a one way road is one way for everything on wheels, sirens or not; people on foot walk both ways
    private static Access Open(in NavEdge edge) => edge.AgainstOneWay ? edge.Access & Access.Foot : edge.Access;

    private static (int, int) CellOf(double x, double y) => ((int)Math.Floor(x / Cell), (int)Math.Floor(y / Cell));

    public NavNode Node(int index) => _graph.Nodes[index];

    /// <summary>The fastest road out of this node, m/s.</summary>
    public double SpeedAt(int node)
    {
        double best = 0;
        var leaving = _graph.Outgoing(node);
        for (var i = 0; i < leaving.Count; i++) best = Math.Max(best, _graph.Edges[leaving[i]].SpeedMps);
        return best;
    }

    /// <summary>The node at this spot, or -1.</summary>
    public int NodeAt(NavNode spot) => _graph.FindNode(spot.X, spot.Y);

    /// <summary>Closest node usable by this mode within 200 m, or -1.</summary>
    public int Nearest(double x, double y, Access mode)
    {
        var (cx, cy) = CellOf(x, y);
        var best = -1;
        var bestD = double.MaxValue;
        for (var ring = 0; ring <= 2; ring++)
        {
            for (var i = cx - ring; i <= cx + ring; i++)
            for (var j = cy - ring; j <= cy + ring; j++)
            {
                if (Math.Max(Math.Abs(i - cx), Math.Abs(j - cy)) != ring || !_cells.TryGetValue((i, j), out var list)) continue;
                for (var k = 0; k < list.Count; k++)
                {
                    var id = list[k];
                    if ((_nodeAccess[id] & mode) == 0) continue;
                    var d = Distance(id, x, y);
                    if (d < bestD) (best, bestD) = (id, d);
                }
            }
            if (best >= 0 && bestD <= ring * Cell) break;
        }
        return best;
    }

    private double Distance(int node, double x, double y)
    {
        var p = _graph.Nodes[node];
        return Math.Sqrt((p.X - x) * (p.X - x) + (p.Y - y) * (p.Y - y));
    }

    /// <summary>
    /// Writes the first nodes of the way from start to goal into route and returns how many.
    /// Without a full path within the budget it leads to the node that got closest.
    /// </summary>
    public int Route(int start, int goal, Access mode, int[] route)
    {
        _stamp++;
        _heap = 0;
        var target = _graph.Nodes[goal];
        _cost[start] = 0;
        _parent[start] = -1;
        _seen[start] = _stamp;
        Push(start, Distance(start, target.X, target.Y));
        var closest = start;
        var closestD = double.MaxValue;
        for (var expanded = 0; _heap > 0 && expanded < MaxExpanded;)
        {
            var node = Pop();
            if (_closed[node] == _stamp) continue;
            _closed[node] = _stamp;
            expanded++;
            var left = Distance(node, target.X, target.Y);
            if (left < closestD) (closest, closestD) = (node, left);
            if (node == goal) break;
            var outgoing = _graph.Outgoing(node);
            for (var i = 0; i < outgoing.Count; i++)
            {
                var edge = _graph.Edges[outgoing[i]];
                if ((Open(edge) & mode) == 0 || _closed[edge.To] == _stamp) continue;
                var cost = _cost[node] + edge.Length;
                if (_seen[edge.To] == _stamp && cost >= _cost[edge.To]) continue;
                if (_heap >= _heapNode.Length) continue;
                _cost[edge.To] = cost;
                _parent[edge.To] = node;
                _seen[edge.To] = _stamp;
                Push(edge.To, cost + Distance(edge.To, target.X, target.Y));
            }
        }
        var length = 0;
        for (var n = closest; n >= 0; n = _parent[n]) _path[length++] = n;
        var count = Math.Min(length, route.Length);
        for (var i = 0; i < count; i++) route[i] = _path[length - 1 - i];
        return count;
    }

    private void Push(int node, double key)
    {
        var i = _heap++;
        while (i > 0)
        {
            var up = (i - 1) / 2;
            if (_heapKey[up] <= key) break;
            (_heapNode[i], _heapKey[i]) = (_heapNode[up], _heapKey[up]);
            i = up;
        }
        (_heapNode[i], _heapKey[i]) = (node, key);
    }

    private int Pop()
    {
        var top = _heapNode[0];
        var (node, key) = (_heapNode[--_heap], _heapKey[_heap]);
        var i = 0;
        while (2 * i + 1 < _heap)
        {
            var child = 2 * i + 1;
            if (child + 1 < _heap && _heapKey[child + 1] < _heapKey[child]) child++;
            if (_heapKey[child] >= key) break;
            (_heapNode[i], _heapKey[i]) = (_heapNode[child], _heapKey[child]);
            i = child;
        }
        (_heapNode[i], _heapKey[i]) = (node, key);
        return top;
    }
}
