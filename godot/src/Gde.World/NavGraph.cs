namespace Gde.World;

[Flags]
public enum Access { None = 0, Foot = 1, Bike = 2, Car = 4, Bus = 8 }

public readonly record struct NavNode(double X, double Y);

/// <summary>One direction of a road segment. AgainstOneWay: closed to drivers and riders, open to people on foot.</summary>
public readonly record struct NavEdge(int From, int To, double Length, double SpeedMps, Access Access, bool AgainstOneWay, bool Bridge, float KeepRight = 0);

/// <summary>Road graph of built tiles (NAV section, type 13). Edges are directed.</summary>
public sealed class NavGraph
{
    private readonly Dictionary<(long, long), int> _lookup = [];
    private readonly List<NavNode> _nodes = [];
    private readonly List<NavEdge> _edges = [];
    private readonly List<List<int>> _outgoing = [];

    public IReadOnlyList<NavNode> Nodes => _nodes;
    public IReadOnlyList<NavEdge> Edges => _edges;

    /// <summary>Indices into <see cref="Edges"/> leaving a node.</summary>
    public IReadOnlyList<int> Outgoing(int node) => _outgoing[node];

    private int Node(double x, double y)
    {
        var key = ((long)Math.Round(x * 10), (long)Math.Round(y * 10));
        if (_lookup.TryGetValue(key, out var id)) return id;
        _lookup[key] = id = _nodes.Count;
        _nodes.Add(new NavNode(x, y));
        _outgoing.Add([]);
        return id;
    }

    /// <summary>The node at this spot, or -1.</summary>
    public int FindNode(double x, double y) => _lookup.TryGetValue(((long)Math.Round(x * 10), (long)Math.Round(y * 10)), out var id) ? id : -1;

    public void AddEdge(NavNode from, NavNode to, double length, double speedMps, Access access, bool againstOneWay = false, bool bridge = false, float keepRight = 0)
    {
        var (a, b) = (Node(from.X, from.Y), Node(to.X, to.Y));
        _outgoing[a].Add(_edges.Count);
        _edges.Add(new NavEdge(a, b, length, speedMps, access, againstOneWay, bridge, keepRight));
    }

    /// <summary>Takes modes away from one edge: a road closed by a correction on top of the built tiles.</summary>
    public void Restrict(int edge, Access removed) => _edges[edge] = _edges[edge] with { Access = _edges[edge].Access & ~removed };

    internal static (long, long, long, long) SegmentKey(NavNode a, NavNode b) => ((long)(a.X * 10), (long)(a.Y * 10), (long)(b.X * 10), (long)(b.Y * 10));

    /// <summary>Adds both directions of every row; a segment on a tile border is written into both tiles and added once.</summary>
    public void Add(IReadOnlyList<NavRow> rows, HashSet<(long, long, long, long)> seen)
    {
        foreach (var row in rows)
        {
            if (!seen.Add(SegmentKey(row.A, row.B))) continue;
            AddEdge(row.A, row.B, row.Length, row.SpeedMps, row.Access, false, row.Bridge, row.KeepRight);
            AddEdge(row.B, row.A, row.Length, row.SpeedMps, row.Access, row.OneWay, row.Bridge);
        }
    }

    /// <summary>Loads the given tiles of a world directory; without keys those round the middle (<see cref="WorldIndex.CoreM"/>).</summary>
    public static NavGraph Load(string worldDirectory, IEnumerable<string>? tileKeys = null)
    {
        var index = WorldIndex.Open(worldDirectory);
        var keys = tileKeys?.ToHashSet();
        var tiles = keys is null ? index.Core : index.Tiles.Values.Where(t => keys.Contains(t.Key));
        var graph = new NavGraph();
        var seen = new HashSet<(long, long, long, long)>();
        foreach (var tile in WorldIndex.Read(tiles.OrderBy(t => (t.I, t.J)))) graph.Add(tile.Roads, seen);
        return graph;
    }
}
