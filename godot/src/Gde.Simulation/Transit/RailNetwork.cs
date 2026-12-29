using Gde.World;

namespace Gde.Transit;

/// <summary>
/// The track as a graph of polyline vertices. A train does not turn back between stations, so routes are searched over
/// directed edges with a largest turn per vertex. Of two parallel tracks the right-hand one is preferred.
/// </summary>
public sealed class RailNetwork
{
    private const double SnapGrid = 0.5, MaxTurnCos = 0.7, WrongTrack = 1.6, ServiceTrack = 3, Gap = 30, Cell = 32;

    private readonly List<Point> _nodes = [];
    private readonly Dictionary<(long, long), int> _lookup = [];
    private readonly List<(int From, int To, double Length, bool Service)> _edges = []; // directed; e ^ 1 is the way back
    private readonly List<List<int>> _outgoing = [];
    private double[] _cost = [];

    private readonly List<List<int>> _platforms = [];

    public int NodeCount => _nodes.Count;
    public double TrackLength { get; private set; }

    /// <summary>The track beside a stop, at most this far from its point.</summary>
    private const double PlatformReach = 40;

    public RailNetwork(IEnumerable<RailPiece> pieces, IReadOnlyList<Point>? stops = null)
    {
        stops ??= [];
        foreach (var _ in stops) _platforms.Add([]);
        var cuts = new List<(double T, Point At, int Stop)>();
        var joined = new HashSet<(int, int)>();
        foreach (var piece in pieces)
        {
            var previous = Node(piece.Points[0]);
            void Reach(int next)
            {
                if (next == previous) return;
                if (joined.Add((Math.Min(previous, next), Math.Max(previous, next)))) Join(previous, next, piece.Service);
                previous = next;
            }
            for (var i = 1; i < piece.Points.Length; i++)
            {
                var (a, b) = (piece.Points[i - 1], piece.Points[i]);
                // long straights run past a station without a vertex: cut one in beside it
                cuts.Clear();
                for (var s = 0; s < stops.Count; s++)
                {
                    var (at, d) = Nearest(stops[s], a, b);
                    if (d <= PlatformReach && !piece.Service) cuts.Add((Distance(a, at), at, s));
                }
                cuts.Sort(static (x, y) => x.T.CompareTo(y.T));
                foreach (var cut in cuts)
                {
                    var node = Node(cut.At);
                    Reach(node);
                    // only a real foot of the perpendicular, or a vertex: not the far end of a track that stops short
                    if (Math.Abs((cut.At.X - stops[cut.Stop].X) * (b.X - a.X) + (cut.At.Y - stops[cut.Stop].Y) * (b.Y - a.Y)) < 0.5 * Distance(a, b))
                        _platforms[cut.Stop].Add(node);
                }
                Reach(Node(b));
            }
        }
        BridgeGaps(joined);
        Weigh();
        for (var s = 0; s < stops.Count; s++)
            if (_platforms[s].Count == 0) _platforms[s] = Near(stops[s], 0);
    }

    /// <summary>Where a train can stand at the given stop.</summary>
    public IReadOnlyList<int> Platforms(int stop) => _platforms[stop];

    private int Node(Point p)
    {
        long x = (long)Math.Floor(p.X / SnapGrid), y = (long)Math.Floor(p.Y / SnapGrid);
        for (var dx = -1; dx <= 1; dx++)
        for (var dy = -1; dy <= 1; dy++)
            if (_lookup.TryGetValue((x + dx, y + dy), out var found) && Distance(_nodes[found], p) <= SnapGrid) return found;
        _lookup.TryAdd((x, y), _nodes.Count);
        _nodes.Add(p);
        _outgoing.Add([]);
        return _nodes.Count - 1;
    }

    private void Join(int a, int b, bool service)
    {
        var length = Distance(_nodes[a], _nodes[b]);
        TrackLength += length;
        _outgoing[a].Add(_edges.Count);
        _edges.Add((a, b, length, service));
        _outgoing[b].Add(_edges.Count);
        _edges.Add((b, a, length, service));
    }

    /// <summary>Loose ends, left where the layers or cut ways do not quite meet, run on to the nearest track straight ahead.</summary>
    private void BridgeGaps(HashSet<(int, int)> joined)
    {
        var grid = new Dictionary<(int, int), List<int>>();
        for (var i = 0; i < _nodes.Count; i++)
        {
            var key = CellOf(_nodes[i]);
            if (!grid.TryGetValue(key, out var list)) grid[key] = list = [];
            list.Add(i);
        }
        var ends = Enumerable.Range(0, _nodes.Count).Where(i => _outgoing[i].Count == 1).ToList();
        foreach (var end in ends)
        {
            var (ux, uy) = Direction(_outgoing[end][0] ^ 1); // arriving at the loose end
            var (cx, cy) = CellOf(_nodes[end]);
            var best = -1;
            var bestDistance = Gap;
            for (var x = cx - 1; x <= cx + 1; x++)
            for (var y = cy - 1; y <= cy + 1; y++)
            {
                if (!grid.TryGetValue((x, y), out var list)) continue;
                foreach (var other in list)
                {
                    var d = Distance(_nodes[end], _nodes[other]);
                    if (other == end || d >= bestDistance) continue;
                    var ahead = ((_nodes[other].X - _nodes[end].X) * ux + (_nodes[other].Y - _nodes[end].Y) * uy) / d;
                    if (ahead > 0.9) (best, bestDistance) = (other, d);
                }
            }
            if (best >= 0 && joined.Add((Math.Min(end, best), Math.Max(end, best)))) Join(end, best, false);
        }
    }

    /// <summary>Cost per directed edge: service tracks and the left one of a pair are dearer.</summary>
    private void Weigh()
    {
        var grid = new Dictionary<(int, int), List<int>>();
        for (var e = 0; e < _edges.Count; e += 2)
        {
            var (a, b) = (_nodes[_edges[e].From], _nodes[_edges[e].To]);
            var (x0, y0) = CellOf(new Point(Math.Min(a.X, b.X) - 10, Math.Min(a.Y, b.Y) - 10));
            var (x1, y1) = CellOf(new Point(Math.Max(a.X, b.X) + 10, Math.Max(a.Y, b.Y) + 10));
            for (var x = x0; x <= x1; x++)
            for (var y = y0; y <= y1; y++)
            {
                if (!grid.TryGetValue((x, y), out var list)) grid[(x, y)] = list = [];
                list.Add(e);
            }
        }

        _cost = new double[_edges.Count];
        for (var e = 0; e < _edges.Count; e++)
        {
            var edge = _edges[e];
            var (ux, uy) = Direction(e);
            var mid = new Point((_nodes[edge.From].X + _nodes[edge.To].X) / 2, (_nodes[edge.From].Y + _nodes[edge.To].Y) / 2);
            var leftOfPair = false;
            foreach (var other in grid[CellOf(mid)])
            {
                if ((other | 1) == (e | 1)) continue;
                var (vx, vy) = Direction(other);
                if (Math.Abs(ux * vx + uy * vy) < 0.97) continue;
                var (at, d) = Nearest(mid, _nodes[_edges[other].From], _nodes[_edges[other].To]);
                // y runs south, so the right of (ux, uy) is (-uy, ux)
                if (d is > 2.5 and < 9 && (at.X - mid.X) * -uy + (at.Y - mid.Y) * ux > 0) leftOfPair = true;
            }
            _cost[e] = edge.Length * (leftOfPair ? WrongTrack : 1) * (edge.Service ? ServiceTrack : 1);
        }
    }

    private static (Point At, double Distance) Nearest(Point p, Point a, Point b)
    {
        double vx = b.X - a.X, vy = b.Y - a.Y, l2 = vx * vx + vy * vy;
        var t = l2 > 0 ? Math.Clamp(((p.X - a.X) * vx + (p.Y - a.Y) * vy) / l2, 0, 1) : 0;
        var at = new Point(a.X + vx * t, a.Y + vy * t);
        return (at, Distance(p, at));
    }

    private static (int, int) CellOf(Point p) => ((int)Math.Floor(p.X / Cell), (int)Math.Floor(p.Y / Cell));

    private static double Distance(Point a, Point b) => Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y));

    private (double X, double Y) Direction(int edge)
    {
        var (a, b) = (_nodes[_edges[edge].From], _nodes[_edges[edge].To]);
        var l = Distance(a, b);
        return ((b.X - a.X) / l, (b.Y - a.Y) / l);
    }

    public Point At(int node) => _nodes[node];

    /// <summary>The track vertices within reach of a point; the nearest one if none is.</summary>
    public List<int> Near(Point p, double reach)
    {
        var result = new List<int>();
        var (best, bestDistance) = (0, double.MaxValue);
        for (var i = 0; i < _nodes.Count; i++)
        {
            var d = Distance(p, _nodes[i]);
            if (d <= reach) result.Add(i);
            if (d < bestDistance) (best, bestDistance) = (i, d);
        }
        if (result.Count == 0 && _nodes.Count > 0) result.Add(best);
        return result;
    }

    /// <summary>The cheapest way a train can drive from one of the start nodes to one of the targets, or null.</summary>
    public List<Point>? Find(IReadOnlyList<int> from, IReadOnlyList<int> to)
    {
        var goal = to.ToHashSet();
        var best = new double[_edges.Count];
        var parent = new int[_edges.Count];
        Array.Fill(best, double.MaxValue);
        Array.Fill(parent, -1);
        var queue = new PriorityQueue<int, double>();
        foreach (var node in from)
            foreach (var e in _outgoing[node])
                if (_cost[e] < best[e]) queue.Enqueue(e, best[e] = _cost[e]);
        while (queue.TryDequeue(out var e, out var cost))
        {
            if (cost > best[e]) continue;
            if (goal.Contains(_edges[e].To)) return Trace(e, parent);
            var (ux, uy) = Direction(e);
            foreach (var next in _outgoing[_edges[e].To])
            {
                var (vx, vy) = Direction(next);
                if (ux * vx + uy * vy < MaxTurnCos || cost + _cost[next] >= best[next]) continue;
                (best[next], parent[next]) = (cost + _cost[next], e);
                queue.Enqueue(next, best[next]);
            }
        }
        return null;
    }

    private List<Point> Trace(int last, int[] parent)
    {
        var points = new List<Point> { _nodes[_edges[last].To] };
        for (var e = last; e >= 0; e = parent[e]) points.Add(_nodes[_edges[e].From]);
        points.Reverse();
        return points;
    }

    /// <summary>The track vertex furthest in a direction that can be driven to from a point: where trains leave the map.</summary>
    public int Furthest(IReadOnlyList<int> from, double dx, double dy)
    {
        var seen = new bool[_edges.Count];
        var stack = new Stack<int>();
        foreach (var node in from)
            foreach (var e in _outgoing[node])
                (seen[e], _) = (true, Push(stack, e));
        var (best, score) = (from[0], double.MinValue);
        while (stack.TryPop(out var e))
        {
            var p = _nodes[_edges[e].To];
            if (p.X * dx + p.Y * dy > score) (best, score) = (_edges[e].To, p.X * dx + p.Y * dy);
            var (ux, uy) = Direction(e);
            foreach (var next in _outgoing[_edges[e].To])
            {
                var (vx, vy) = Direction(next);
                if (!seen[next] && ux * vx + uy * vy >= MaxTurnCos) (seen[next], _) = (true, Push(stack, next));
            }
        }
        return best;

        static bool Push(Stack<int> s, int e)
        {
            s.Push(e);
            return true;
        }
    }
}
