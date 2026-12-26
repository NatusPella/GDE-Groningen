using Gde.World;

namespace Gde.Traffic;

/// <summary>The road graph prepared for driving: per-edge geometry, usable parts, junctions, signals and a spawn grid. Immutable.</summary>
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

    public TrafficNetwork(NavGraph graph, TrafficMap? map = null)
    {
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
            byte fallback = edge.SpeedKmh >= 17 ? (byte)3 : edge.SpeedKmh >= 11 ? (byte)2 : edge.SpeedKmh >= 7 ? (byte)1 : (byte)0;
            var (road, rank) = map?.Segment(a, b, fallback) ?? (-1, fallback);
            Rank[e] = rank;
            (Rule[e], Stop[e]) = map?.Arm(b, road) ?? (ArmRule.Unknown, 4f);

            if ((edge.Access & (Access.Car | Access.Bike)) == 0) continue;
            (neighbours[edge.From] ??= []).Add(edge.To);
            (neighbours[edge.To] ??= []).Add(edge.From);
        }
        for (var n = 0; n < nodes; n++) Junction[n] = neighbours[n] is { Count: >= 3 };

        CarEdge = LargestComponent(Access.Car);
        BikeEdge = LargestComponent(Access.Bike);
        BuildGrid();
        Signals = new TrafficSignals(this);
    }

    /// <summary>Edges of the largest strongly connected part, so nobody drives into a trap or a lone stub.</summary>
    private bool[] LargestComponent(Access access)
    {
        bool Open(int e) => (Edges[e].Access & access) != 0 && !Edges[e].AgainstOneWay;
        var nodes = Nodes.Length;
        int[] index = new int[nodes], low = new int[nodes], component = new int[nodes], next = new int[nodes];
        var onStack = new bool[nodes];
        var stack = new Stack<int>();
        var calls = new Stack<int>();
        var sizes = new List<int>();
        var counter = 0;
        Array.Fill(component, -1);
        for (var start = 0; start < nodes; start++)
        {
            if (index[start] != 0) continue;
            calls.Push(start);
            index[start] = low[start] = ++counter;
            stack.Push(start);
            onStack[start] = true;
            while (calls.Count > 0)
            {
                var n = calls.Peek();
                if (next[n] < Outgoing[n].Length)
                {
                    var e = Outgoing[n][next[n]++];
                    if (!Open(e)) continue;
                    var m = Edges[e].To;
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
        var result = new bool[Edges.Length];
        for (var e = 0; e < Edges.Length; e++)
            result[e] = Open(e) && Edges[e].From != Edges[e].To && component[Edges[e].From] == best && component[Edges[e].To] == best;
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
