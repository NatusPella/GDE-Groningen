using System.Text.Json;

namespace Gde.World;

[Flags]
public enum Access { None = 0, Foot = 1, Bike = 2, Car = 4, Bus = 8 }

public readonly record struct NavNode(double X, double Y);

/// <summary>One direction of a road segment. AgainstOneWay: closed to drivers and riders, open to people on foot.</summary>
public readonly record struct NavEdge(int From, int To, double Length, double SpeedKmh, Access Access, bool AgainstOneWay, bool Bridge);

/// <summary>Road graph of the built tiles (NAV section, type 13). Edges are directed.</summary>
public sealed class NavGraph
{
    private const int NavSection = 13;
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

    public void AddEdge(NavNode from, NavNode to, double length, double speedKmh, Access access, bool againstOneWay = false, bool bridge = false)
    {
        var (a, b) = (Node(from.X, from.Y), Node(to.X, to.Y));
        _outgoing[a].Add(_edges.Count);
        _edges.Add(new NavEdge(a, b, length, speedKmh, access, againstOneWay, bridge));
    }

    /// <summary>Loads the given tiles of a built world directory (index.json and .gdp packs).</summary>
    public static NavGraph Load(string worldDirectory, IEnumerable<string>? tileKeys = null)
    {
        using var index = JsonDocument.Parse(File.ReadAllText(Path.Combine(worldDirectory, "index.json")));
        var root = index.RootElement;
        var graph = new NavGraph();
        var seen = new HashSet<(long, long, long, long)>();
        foreach (var key in tileKeys ?? root.GetProperty("cityTiles").EnumerateArray().Select(k => k.GetString()!))
        {
            var tile = root.GetProperty("tiles").GetProperty(key);
            var pack = root.GetProperty("packs").GetProperty(tile.GetProperty("pack").GetString()!).GetProperty("file").GetString()!;
            var blob = new byte[tile.GetProperty("len").GetInt32()];
            using (var f = File.OpenRead(Path.Combine(worldDirectory, pack)))
            {
                f.Position = tile.GetProperty("off").GetInt64();
                f.ReadExactly(blob);
            }
            if (!Gdt.ReadTile(blob).TryGetValue(NavSection, out var nav)) continue;
            for (var r = 0; r < nav.Rows; r++)
            {
                var p = nav.Points("p", r);
                if (p.Length < 2) continue;
                var (a, b) = (new NavNode(p[0].X, p[0].Y), new NavNode(p[^1].X, p[^1].Y));
                // a segment on a tile border is written into both tiles
                if (!seen.Add(((long)(a.X * 10), (long)(a.Y * 10), (long)(b.X * 10), (long)(b.Y * 10)))) continue;
                var access = (Access)(int)nav.Number("acc", r, 0);
                var oneWay = nav.Number("ow", r, 0) != 0;
                var length = nav.Number("len", r, 0);
                var speed = nav.Number("spd", r, 30);
                var bridge = nav.Number("br", r, 0) != 0;
                graph.AddEdge(a, b, length, speed, access, false, bridge);
                graph.AddEdge(b, a, length, speed, access, oneWay, bridge);
            }
        }
        return graph;
    }
}
