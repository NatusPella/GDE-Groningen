using Gde.World;

namespace Gde.Traffic;

/// <summary>
/// The road graph prepared for driving: per-edge geometry, usable parts, junctions, signals and a spawn grid. Immutable.
/// For a graph of a few tiles, leadsOut marks the nodes where the roads go on outside it.
/// </summary>
public sealed class TrafficNetwork
{
    public const double CellSize = 64;

    public sealed class Cell
    {
        public int[] CarEdges = [], BikeEdges = [];
        /// <summary>Metres of road (both directions counted once).</summary>
        public double CarMetres, BikeMetres;
    }

    internal readonly NavEdge[] Edges;
    internal readonly NavNode[] Nodes;
    internal readonly int[][] Outgoing;
    internal readonly double[] DirX, DirY;
    internal readonly int[] Reverse;
    internal readonly byte[] Rank;
    internal readonly ArmRule[] Rule;
    internal readonly float[] Stop;
    internal readonly bool[] CarEdge, BikeEdge, Junction;
    private readonly Dictionary<long, Cell> _cells = [];

    public TrafficSignals Signals { get; }
    public int EdgeCount => Edges.Length;
    public bool Drivable(int edge, VehicleKind kind) => kind == VehicleKind.Car ? CarEdge[edge] : BikeEdge[edge];
    public NavEdge Edge(int edge) => Edges[edge];
    public NavNode Node(int node) => Nodes[node];
    /// <summary>Metres from the end node of an edge back to its stop line.</summary>
    public double StopDistance(int edge) => Stop[edge];

    /// <summary>Class of the road of an edge: major 3, normal 2, minor 1, other 0.</summary>
    public int RoadRank(int edge) => Rank[edge];

    /// <summary>A part of at least this many nodes is driven on even when it does not reach the edge of the loaded area.</summary>
    private const int LooseNodes = 100;

    private readonly NavGraph _graph;
    private readonly bool[]? _leadsOut;
    private readonly RoadFit? _fit;

    /// <summary>The edge between two spots, or -1. Used to carry vehicles over to a new network.</summary>
    public int Find(NavNode from, NavNode to)
    {
        var (a, b) = (_graph.FindNode(from.X, from.Y), _graph.FindNode(to.X, to.Y));
        if (a < 0 || b < 0) return -1;
        foreach (var e in Outgoing[a])
            if (Edges[e].To == b) return e;
        return -1;
    }

    public TrafficNetwork(NavGraph graph, TrafficMap? map = null, Func<NavNode, bool>? leadsOut = null, RoadFit? fit = null)
    {
        _fit = fit;
        _graph = graph;
        Edges = [.. graph.Edges];
        Nodes = [.. graph.Nodes];
        var (nodes, edges) = (Nodes.Length, Edges.Length);
        Outgoing = new int[nodes][];
        for (var n = 0; n < nodes; n++) Outgoing[n] = [.. graph.Outgoing(n)];

        DirX = new double[edges];
        DirY = new double[edges];
        Reverse = new int[edges];
        Rank = new byte[edges];
        Rule = new ArmRule[edges];
        Stop = new float[edges];
        Junction = new bool[nodes];
        var neighbours = new HashSet<int>[nodes];
        for (var e = 0; e < edges; e++)
        {
            var edge = Edges[e];
            var (a, b) = (Nodes[edge.From], Nodes[edge.To]);
            var length = Math.Max(1e-6, Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y)));
            (DirX[e], DirY[e]) = ((b.X - a.X) / length, (b.Y - a.Y) / length);
            Reverse[e] = -1;
            foreach (var other in Outgoing[edge.To])
                if (Edges[other].To == edge.From) { Reverse[e] = other; break; }

            // the NAV speed column is in m/s, despite the name of the field
            byte fallback = edge.SpeedMps >= 17 ? (byte)3 : edge.SpeedMps >= 11 ? (byte)2 : edge.SpeedMps >= 7 ? (byte)1 : (byte)0;
            var (road, rank) = map?.Segment(a, b, fallback) ?? (-1, fallback);
            Rank[e] = rank;
            (Rule[e], Stop[e]) = map?.Arm(b, road) ?? (ArmRule.Unknown, 4f);

            if ((edge.Access & (Access.Car | Access.Bike)) == 0) continue;
            (neighbours[edge.From] ??= []).Add(edge.To);
            (neighbours[edge.To] ??= []).Add(edge.From);
        }
        for (var n = 0; n < nodes; n++) Junction[n] = neighbours[n] is { Count: >= 3 };

        if (leadsOut is not null)
        {
            _leadsOut = new bool[nodes];
            for (var n = 0; n < nodes; n++) _leadsOut[n] = leadsOut(Nodes[n]);
        }

        CarEdge = LargestComponent(Access.Car);
        BikeEdge = LargestComponent(Access.Bike);
        BuildGrid();
        if (map is { FromTiles: true }) LoneLights(map);
        Signals = new TrafficSignals(this);
    }

    private const double LoneReach = 12;

    // lights on their own, mostly signalled crossings: the junction tables only know the junctions. The road
    // gets a stop line on both sides of the mapped spot (game/js/trafficlights.js approachesFromSignal)
    private void LoneLights(TrafficMap map)
    {
        const double cell = 64;
        static (int, int) Cell(double x, double y) => ((int)Math.Floor(x / cell), (int)Math.Floor(y / cell));
        var signalled = new Dictionary<(int, int), List<NavNode>>();
        void Mark(NavNode n) => (signalled.TryGetValue(Cell(n.X, n.Y), out var list) ? list : signalled[Cell(n.X, n.Y)] = []).Add(n);
        var incoming = new Dictionary<(int, int), List<int>>();
        for (var e = 0; e < Edges.Length; e++)
        {
            var end = Nodes[Edges[e].To];
            if (Rule[e] == ArmRule.Signal) Mark(end);
            if ((Edges[e].Access & Access.Car) != 0) (incoming.TryGetValue(Cell(end.X, end.Y), out var list) ? list : incoming[Cell(end.X, end.Y)] = []).Add(e);
        }
        static double Square(NavNode n, double x, double y) => (n.X - x) * (n.X - x) + (n.Y - y) * (n.Y - y);
        IEnumerable<T> Around<T>(Dictionary<(int, int), List<T>> grid, double x, double y)
        {
            var (i, j) = Cell(x, y);
            for (var a = i - 1; a <= i + 1; a++)
            for (var b = j - 1; b <= j + 1; b++)
                if (grid.TryGetValue((a, b), out var list))
                    foreach (var item in list) yield return item;
        }
        foreach (var spot in map.MappedLights)
        {
            if (Around(signalled, spot.X, spot.Y).Any(n => Square(n, spot.X, spot.Y) <= TrafficMap.RealSignalReach * TrafficMap.RealSignalReach)) continue;
            var node = -1;
            var best = LoneReach * LoneReach;
            foreach (var e in Around(incoming, spot.X, spot.Y))
                if (Square(Nodes[Edges[e].To], spot.X, spot.Y) is var d && d < best) (best, node) = (d, Edges[e].To);
            if (node < 0) continue;
            foreach (var e in Around(incoming, spot.X, spot.Y))
                if (Edges[e].To == node) (Rule[e], Stop[e]) = (ArmRule.Signal, 4f);
            Mark(Nodes[node]);
        }
    }

    /// <summary>
    /// Edges of the largest strongly connected part, so nobody drives into a trap or a lone stub. In a loaded
    /// area the world outside is one extra node that joins every road leading out, so that players far apart
    /// all have traffic and a one way street cut by the border stays in use.
    /// </summary>
    private bool[] LargestComponent(Access access)
    {
        var exits = new int[Nodes.Count()];
        foreach (var edge in Edges) exits[edge.From]++;
        bool Open(int e) => (Edges[e].Access & access) != 0 && !Edges[e].AgainstOneWay && !(access == Access.Car && (InMonument(e) || !FitsCar(e)));
        bool FitsCar(int e)
        {
            var (a, b) = (Nodes[Edges[e].From], Nodes[Edges[e].To]);
            return _fit is null || Edges[e].Bridge || _fit.Fits(a.X, a.Y, b.X, b.Y, Edges[e].SpeedMps)
                // one way out of the far node: a dead end, and not one to turn around at next to the water
                && !(exits[Edges[e].To] == 1 && _fit.WetEnd(b.X, b.Y, Edges[e].SpeedMps));
        }
        // cars stay out of the monument areas (bikes may come)
        bool InMonument(int e)
        {
            var (a, b) = (Nodes[Edges[e].From], Nodes[Edges[e].To]);
            return Monuments.At((a.X + b.X) / 2, (a.Y + b.Y) / 2) is not null;
        }
        var nodes = Nodes.Length;
        var outside = _leadsOut is null ? -1 : nodes;
        var count = _leadsOut is null ? nodes : nodes + 1;
        // the ways out of a node: its open edges, plus the world outside where the node leads there
        int[] doors = _leadsOut is null ? [] : [.. Enumerable.Range(0, nodes).Where(n => _leadsOut[n] && Outgoing[n].Any(Open))];
        var door = new bool[count];
        foreach (var n in doors) door[n] = true;
        int Degree(int n) => n == outside ? doors.Length : Outgoing[n].Length + (door[n] ? 1 : 0);
        int Target(int n, int k)
        {
            if (n == outside) return doors[k];
            if (k == Outgoing[n].Length) return outside;
            var e = Outgoing[n][k];
            return Open(e) ? Edges[e].To : -1;
        }

        int[] index = new int[count], low = new int[count], component = new int[count], next = new int[count];
        var onStack = new bool[count];
        var stack = new Stack<int>();
        var calls = new Stack<int>();
        var sizes = new List<int>();
        var counter = 0;
        Array.Fill(component, -1);
        for (var start = 0; start < count; start++)
        {
            if (index[start] != 0) continue;
            calls.Push(start);
            index[start] = low[start] = ++counter;
            stack.Push(start);
            onStack[start] = true;
            while (calls.Count > 0)
            {
                var n = calls.Peek();
                if (next[n] < Degree(n))
                {
                    var m = Target(n, next[n]++);
                    if (m < 0) continue;
                    if (index[m] == 0)
                    {
                        index[m] = low[m] = ++counter;
                        stack.Push(m);
                        onStack[m] = true;
                        calls.Push(m);
                    }
                    else if (onStack[m]) low[n] = Math.Min(low[n], index[m]);
                    continue;
                }
                calls.Pop();
                if (calls.Count > 0) low[calls.Peek()] = Math.Min(low[calls.Peek()], low[n]);
                if (low[n] != index[n]) continue;
                var size = 0;
                int popped;
                do
                {
                    popped = stack.Pop();
                    onStack[popped] = false;
                    component[popped] = sizes.Count;
                    size++;
                } while (popped != n);
                sizes.Add(size);
            }
        }
        var best = 0;
        for (var c = 1; c < sizes.Count; c++)
            if (sizes[c] > sizes[best]) best = c;
        if (outside >= 0) best = component[outside];
        var result = new bool[Edges.Length];
        for (var e = 0; e < Edges.Length; e++)
        {
            if (!Open(e) || Edges[e].From == Edges[e].To) continue;
            var c = component[Edges[e].From];
            result[e] = c == component[Edges[e].To] && (c == best || (outside >= 0 && sizes[c] >= LooseNodes));
        }
        return result;
    }

    internal static long CellKey(int i, int j) => ((long)i << 32) | (uint)j;

    public Cell? CellAt(int i, int j) => _cells.GetValueOrDefault(CellKey(i, j));

    private void BuildGrid()
    {
        var lists = new Dictionary<long, (List<int> Car, List<int> Bike, double[] Metres)>();
        for (var e = 0; e < Edges.Length; e++)
        {
            if (!CarEdge[e] && !BikeEdge[e]) continue;
            var (a, b) = (Nodes[Edges[e].From], Nodes[Edges[e].To]);
            var key = CellKey((int)Math.Floor((a.X + b.X) / 2 / CellSize), (int)Math.Floor((a.Y + b.Y) / 2 / CellSize));
            if (!lists.TryGetValue(key, out var cell)) lists[key] = cell = ([], [], new double[2]);
            var back = Reverse[e];
            if (CarEdge[e])
            {
                cell.Car.Add(e);
                cell.Metres[0] += back >= 0 && CarEdge[back] ? Edges[e].Length / 2 : Edges[e].Length;
            }
            if (BikeEdge[e])
            {
                cell.Bike.Add(e);
                cell.Metres[1] += back >= 0 && BikeEdge[back] ? Edges[e].Length / 2 : Edges[e].Length;
            }
        }
        foreach (var (key, c) in lists)
            _cells[key] = new Cell { CarEdges = [.. c.Car], BikeEdges = [.. c.Bike], CarMetres = c.Metres[0], BikeMetres = c.Metres[1] };
    }
}
