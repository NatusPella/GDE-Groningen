namespace Gde.World;

public enum TravelMode { Foot, Bike, Car, Bus }

/// <summary>A planned route: the line from where you stand to the goal, in world metres.</summary>
public sealed record NavRoute(IReadOnlyList<Point> Points, double LengthM, double Seconds);

public interface IRoutePlanner
{
    /// <summary>Fastest route, or null when there is no road near enough or no way through.</summary>
    NavRoute? Find(Point from, Point to, TravelMode mode);
}

/// <summary>A* over a <see cref="NavGraph"/>. One instance per thread; the graph must not change.</summary>
public sealed class Router : IRoutePlanner
{
    private const double CellM = 100, BikeSpeed = 5, DefaultKmh = 30;
    internal const double FootSpeed = 2.4;

    private readonly NavGraph _graph;
    private readonly Dictionary<(int, int), List<int>> _grid = [];
    private readonly Dictionary<TravelMode, Parts> _components = [];
    private readonly double[] _cost;
    private readonly int[] _via, _seen;
    private readonly PriorityQueue<int, double> _open = new();
    private readonly double _topSpeed = DefaultKmh / 3.6;
    private int _search;

    private readonly record struct Snap(int Edge, double T, Point At, double Distance);

    private readonly double _snapMaxM;

    /// <summary>Extra metres a car or bus pays for passing a point, for closed streets. Zero or more.</summary>
    public Func<double, double, double>? Closure { get; set; }

    // the extra metres of a closure as time, at town speed
    private double Penalty(int node, TravelMode mode) =>
        Closure is null || mode is TravelMode.Foot or TravelMode.Bike ? 0
            : Math.Max(0, Closure(_graph.Nodes[node].X, _graph.Nodes[node].Y)) / (DefaultKmh / 3.6);

    /// <param name="graph">The roads to route over.</param>
    /// <param name="snapMaxM">How far from a road a start or goal may lie.</param>
    public Router(NavGraph graph, double snapMaxM = 480)
    {
        _graph = graph;
        _snapMaxM = snapMaxM;
        _cost = new double[graph.Nodes.Count];
        _via = new int[graph.Nodes.Count];
        _seen = new int[graph.Nodes.Count];
        for (var e = 0; e < graph.Edges.Count; e++)
        {
            var edge = graph.Edges[e];
            var (a, b) = (graph.Nodes[edge.From], graph.Nodes[edge.To]);
            _topSpeed = Math.Max(_topSpeed, (edge.SpeedMps * 3.6) / 3.6);
            for (var x = Cell(Math.Min(a.X, b.X)); x <= Cell(Math.Max(a.X, b.X)); x++)
            for (var y = Cell(Math.Min(a.Y, b.Y)); y <= Cell(Math.Max(a.Y, b.Y)); y++)
            {
                if (!_grid.TryGetValue((x, y), out var list)) _grid[(x, y)] = list = [];
                list.Add(e);
            }
        }
    }

    private static int Cell(double v) => (int)Math.Floor(v / CellM);

    private static bool Usable(in NavEdge edge, TravelMode mode) => mode switch
    {
        TravelMode.Foot => (edge.Access & Access.Foot) != 0,
        TravelMode.Bike => (edge.Access & Access.Bike) != 0 && !edge.AgainstOneWay,
        TravelMode.Car => (edge.Access & Access.Car) != 0 && !edge.AgainstOneWay,
        _ => (edge.Access & Access.Bus) != 0 && !edge.AgainstOneWay,
    };

    private double Seconds(in NavEdge edge, double length, TravelMode mode) => mode switch
    {
        TravelMode.Foot => length / FootSpeed,
        TravelMode.Bike => length / BikeSpeed,
        _ => length / (((edge.SpeedMps * 3.6) > 0 ? (edge.SpeedMps * 3.6) : DefaultKmh) / 3.6),
    };

    private double Heuristic(int node, Point goal, TravelMode mode)
    {
        var n = _graph.Nodes[node];
        var speed = mode switch { TravelMode.Foot => FootSpeed, TravelMode.Bike => BikeSpeed, _ => _topSpeed };
        return Distance(new Point(n.X, n.Y), goal) / speed;
    }

    public static double Distance(Point a, Point b) => Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y));

    private const int IslandNodes = 100;

    private sealed record Parts(int[] Of, int[] Size, int Minimum);

    /// <summary>
    /// Strongly connected parts of the network for one mode (Tarjan), so that a start or goal is never snapped
    /// onto an island or a one way stub that cannot be left or reached.
    /// </summary>
    private Parts Components(TravelMode mode)
    {
        if (_components.TryGetValue(mode, out var cached)) return cached;
        var count = _graph.Nodes.Count;
        var (of, order, low, next) = (new int[count], new int[count], new int[count], new int[count]);
        Array.Fill(of, -1);
        var sizes = new List<int>();
        var (open, walk) = (new Stack<int>(), new Stack<int>());
        var visited = 0;
        void Visit(int n)
        {
            order[n] = low[n] = ++visited;
            open.Push(n);
            walk.Push(n);
        }
        for (var root = 0; root < count; root++)
        {
            if (order[root] != 0) continue;
            Visit(root);
            while (walk.TryPeek(out var node))
            {
                var outgoing = _graph.Outgoing(node);
                if (next[node] < outgoing.Count)
                {
                    var edge = _graph.Edges[outgoing[next[node]++]];
                    if (!Usable(edge, mode)) continue;
                    if (order[edge.To] == 0) Visit(edge.To);
                    else if (of[edge.To] < 0) low[node] = Math.Min(low[node], order[edge.To]);
                    continue;
                }
                walk.Pop();
                if (walk.TryPeek(out var parent)) low[parent] = Math.Min(low[parent], low[node]);
                if (low[node] != order[node]) continue;
                var size = 0;
                int member;
                do
                {
                    member = open.Pop();
                    of[member] = sizes.Count;
                    size++;
                } while (member != node);
                sizes.Add(size);
            }
        }
        var minimum = Math.Min(IslandNodes, sizes.Count > 0 ? sizes.Max() : 0);
        return _components[mode] = new Parts(of, sizes.ToArray(), minimum);
    }

    private Snap? Nearest(Point p, TravelMode mode, int component = -1)
    {
        var parts = Components(mode);
        Snap? best = null;
        var rings = (int)Math.Ceiling(_snapMaxM / CellM);
        for (var ring = 0; ring <= rings; ring++)
        {
            for (var x = Cell(p.X) - ring; x <= Cell(p.X) + ring; x++)
            for (var y = Cell(p.Y) - ring; y <= Cell(p.Y) + ring; y++)
            {
                if (Math.Max(Math.Abs(x - Cell(p.X)), Math.Abs(y - Cell(p.Y))) != ring) continue;
                if (!_grid.TryGetValue((x, y), out var list)) continue;
                foreach (var e in list)
                {
                    var edge = _graph.Edges[e];
                    if (!Usable(edge, mode)) continue;
                    var part = parts.Of[edge.From];
                    if (part != parts.Of[edge.To] || (component >= 0 ? part != component : parts.Size[part] < parts.Minimum)) continue;
                    var (a, b) = (_graph.Nodes[edge.From], _graph.Nodes[edge.To]);
                    var (t, at) = Project(p, new Point(a.X, a.Y), new Point(b.X, b.Y));
                    var d = Distance(p, at);
                    if (d <= _snapMaxM && (best is null || d < best.Value.Distance)) best = new Snap(e, t, at, d);
                }
            }
            if (best is { } found && found.Distance <= ring * CellM) break;
        }
        return best;
    }

    internal static (double T, Point At) Project(Point p, Point a, Point b)
    {
        var (dx, dy) = (b.X - a.X, b.Y - a.Y);
        var square = dx * dx + dy * dy;
        var t = square > 0 ? Math.Clamp(((p.X - a.X) * dx + (p.Y - a.Y) * dy) / square, 0, 1) : 0;
        return (t, new Point(a.X + dx * t, a.Y + dy * t));
    }

    /// <summary>The directed edges lying on the snapped segment, with the position along each.</summary>
    private IEnumerable<(int Edge, double T)> Directions(Snap snap, TravelMode mode)
    {
        var edge = _graph.Edges[snap.Edge];
        yield return (snap.Edge, snap.T);
        foreach (var back in _graph.Outgoing(edge.To))
            if (_graph.Edges[back].To == edge.From && back != snap.Edge && Usable(_graph.Edges[back], mode))
                yield return (back, 1 - snap.T);
    }

    public NavRoute? Find(Point from, Point to, TravelMode mode)
    {
        if (Nearest(from, mode) is not { } start) return null;
        var component = Components(mode).Of[_graph.Edges[start.Edge].From];
        if (Nearest(to, mode, component) is not { } goal) return null;

        _search++;
        _open.Clear();
        var best = double.PositiveInfinity;
        var (bestNode, bestGoalEdge, direct) = (-1, -1, -1);
        var goals = Directions(goal, mode).ToList();

        foreach (var (e, t) in Directions(start, mode))
        {
            var edge = _graph.Edges[e];
            foreach (var (g, goalT) in goals)
                if (g == e && goalT >= t && Seconds(edge, (goalT - t) * edge.Length, mode) is var along && along < best)
                    (best, bestNode, bestGoalEdge, direct) = (along, -1, g, e);
            Reach(edge.To, Seconds(edge, (1 - t) * edge.Length, mode), -2 - e, goal.At, mode);
        }

        while (_open.TryDequeue(out var node, out var priority))
        {
            if (priority >= best) break;
            if (priority > _cost[node] + Heuristic(node, goal.At, mode) + 1e-9) continue;
            foreach (var (g, goalT) in goals)
            {
                var last = _graph.Edges[g];
                if (last.From != node) continue;
                var total = _cost[node] + Seconds(last, goalT * last.Length, mode);
                if (total < best) (best, bestNode, bestGoalEdge, direct) = (total, node, g, -1);
            }
            foreach (var e in _graph.Outgoing(node))
            {
                var edge = _graph.Edges[e];
                if (Usable(edge, mode)) Reach(edge.To, _cost[node] + Seconds(edge, edge.Length, mode) + Penalty(edge.To, mode), e, goal.At, mode);
            }
        }
        if (bestGoalEdge < 0) return null;

        var points = new List<Point> { goal.At };
        var length = start.Distance;
        if (direct >= 0) length += Math.Abs(goal.T - start.T) * _graph.Edges[start.Edge].Length;
        else
        {
            length += _graph.Edges[bestGoalEdge].Length * goals.First(g => g.Edge == bestGoalEdge).T;
            var node = bestNode;
            while (true)
            {
                var n = _graph.Nodes[node];
                points.Add(new Point(n.X, n.Y));
                var via = _via[node];
                if (via < 0)
                {
                    var (e, t) = Directions(start, mode).First(d => d.Edge == -2 - via);
                    length += (1 - t) * _graph.Edges[e].Length;
                    break;
                }
                length += _graph.Edges[via].Length;
                node = _graph.Edges[via].From;
            }
        }
        points.Add(start.At);
        points.Add(from);
        points.Reverse();
        return new NavRoute(points, length, best + start.Distance / FootSpeed);
    }

    private void Reach(int node, double cost, int via, Point goal, TravelMode mode)
    {
        if (_seen[node] == _search && _cost[node] <= cost) return;
        (_seen[node], _cost[node], _via[node]) = (_search, cost, via);
        _open.Enqueue(node, cost + Heuristic(node, goal, mode));
    }
}

/// <summary>
/// Keeps one player's route up to date: replans after leaving it (distances per mode as in routing.js)
/// and reports arrival. Times are seconds from any steadily rising clock.
/// With <paramref name="background"/> the planning runs on a background thread and the old route stays until the
/// new one is there; use that for a planner over the whole province.
/// </summary>
public sealed class RouteTracker(IRoutePlanner router, bool background = false)
{
    private Task<NavRoute?>? _planning;

    public const double ReachM = 8, MinRecomputeS = 2;

    private Point? _target;
    private TravelMode _mode;
    private double _plannedAt;
    private int _segment;

    public NavRoute? Route { get; private set; }
    public Point? Target => _target;

    /// <summary>Index of the route point at the start of the segment the player is on.</summary>
    public int Segment => _segment;

    public double RemainingM { get; private set; }

    public static double StrayM(TravelMode mode) => mode switch { TravelMode.Foot => 20, TravelMode.Bike => 22, TravelMode.Car => 25, _ => 60 };

    public void Clear() => (_target, Route, RemainingM, _segment, _planning) = (null, null, 0, 0, null);

    public void Head(Point target)
    {
        if (_target == target) return;
        Clear();
        _target = target;
        _plannedAt = double.NegativeInfinity;
    }

    /// <summary>Returns true in the update in which the player arrives; the target is then cleared.</summary>
    public bool Update(Point at, TravelMode mode, double now)
    {
        if (_target is not { } target) return false;
        if (Router.Distance(at, target) <= ReachM)
        {
            Clear();
            return true;
        }
        if (_planning is { IsCompleted: true })
        {
            (Route, _segment, _planning) = (_planning.GetAwaiter().GetResult(), 0, null);
        }
        var stray = Route is null ? double.PositiveInfinity : Follow(at);
        if (_planning is null && (mode != _mode || stray > StrayM(mode)) && (now - _plannedAt >= MinRecomputeS || mode != _mode))
        {
            (_mode, _plannedAt, _segment) = (mode, now, 0);
            if (background) _planning = Task.Run(() => router.Find(at, target, mode));
            else
            {
                Route = router.Find(at, target, mode);
                if (Route is not null) Follow(at);
            }
        }
        if (Route is null) RemainingM = Router.Distance(at, target);
        return false;
    }

    /// <summary>Moves along the route, sets the remaining length and returns how far off it the player is.</summary>
    private double Follow(Point at)
    {
        var points = Route!.Points;
        var (best, nearest, on) = (double.PositiveInfinity, _segment, at);
        // never backwards: a route that runs past itself must not skip back
        for (var i = _segment; i < points.Count - 1; i++)
        {
            var (_, p) = Router.Project(at, points[i], points[i + 1]);
            var d = Router.Distance(at, p);
            if (d < best) (best, nearest, on) = (d, i, p);
        }
        _segment = nearest;
        var remaining = Router.Distance(on, points[Math.Min(nearest + 1, points.Count - 1)]);
        for (var i = nearest + 1; i < points.Count - 1; i++) remaining += Router.Distance(points[i], points[i + 1]);
        RemainingM = remaining;
        return best;
    }
}
