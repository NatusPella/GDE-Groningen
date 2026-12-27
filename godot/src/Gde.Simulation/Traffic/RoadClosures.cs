using System.Text.Json;
using Gde.World;

namespace Gde.Traffic;

/// <summary>The red and white barrier across a closed road: its middle, the direction of the road and its width.</summary>
public readonly record struct ClosureBar(double X, double Y, double Angle, double Width);

/// <summary>A stretch of road that is shut, known by the two spots where it ends.</summary>
public sealed record RoadClosure(string Id, double Ax, double Ay, double Bx, double By, ClosureBar[] Bars);

/// <summary>
/// Roads a car cannot get along (game/js/roadclosures.js): a correction on top of the built world, the same for
/// every player. Closed to cars, bikes and buses; walking stays possible. Applied to a graph before anything
/// drives or routes over it.
/// </summary>
public sealed class RoadClosures
{
    /// <summary>How far an end of the road may lie from the listed spot.</summary>
    public const double Tolerance = 1.5;

    public static readonly RoadClosures None = new([]);

    public IReadOnlyList<RoadClosure> All { get; }

    public RoadClosures(IReadOnlyList<RoadClosure> closures) => All = closures;

    public static RoadClosures Load(string dataDirectory)
    {
        var path = Path.Combine(dataDirectory, "traffic", "closures.json");
        if (!File.Exists(path)) return None;
        using var document = JsonDocument.Parse(File.ReadAllText(path));
        var list = new List<RoadClosure>();
        foreach (var row in document.RootElement.EnumerateArray())
        {
            var (a, b) = (row.GetProperty("a"), row.GetProperty("b"));
            var bars = row.GetProperty("bars").EnumerateArray()
                .Select(v => new ClosureBar(v[0].GetDouble(), v[1].GetDouble(), v[2].GetDouble(), v[3].GetDouble())).ToArray();
            list.Add(new RoadClosure(row.GetProperty("id").GetString()!, a[0].GetDouble(), a[1].GetDouble(), b[0].GetDouble(), b[1].GetDouble(), bars));
        }
        return new RoadClosures(list);
    }

    /// <summary>Shuts the closed stretches that lie in this graph; returns how many of them were found.</summary>
    public int Apply(NavGraph graph)
    {
        if (All.Count == 0) return 0;
        var ends = Ends(graph);
        var found = 0;
        for (var i = 0; i < All.Count; i++)
        {
            if (ends[i * 2] < 0 || ends[i * 2 + 1] < 0) continue;
            var path = Stretch(graph, ends[i * 2], ends[i * 2 + 1], All[i]);
            if (path is null) continue;
            found++;
            foreach (var node in path)
                foreach (var edge in graph.Outgoing(node.From))
                    if (graph.Edges[edge].To == node.To) Shut(graph, edge);
            foreach (var node in path)
                foreach (var edge in graph.Outgoing(node.To))
                    if (graph.Edges[edge].To == node.From) Shut(graph, edge);
        }
        return found;
    }

    private static void Shut(NavGraph graph, int edge) => graph.Restrict(edge, Access.Car | Access.Bike | Access.Bus);

    /// <summary>The node nearest to each end, in one pass over the graph; -1 when it is not there.</summary>
    private int[] Ends(NavGraph graph)
    {
        const double cell = 8;
        var wanted = new Dictionary<(int, int), List<int>>();
        var best = new int[All.Count * 2];
        var distance = new double[All.Count * 2];
        Array.Fill(best, -1);
        Array.Fill(distance, Tolerance);
        for (var i = 0; i < All.Count * 2; i++)
        {
            var (x, y) = End(i);
            var key = ((int)Math.Floor(x / cell), (int)Math.Floor(y / cell));
            if (!wanted.TryGetValue(key, out var list)) wanted[key] = list = [];
            list.Add(i);
        }
        for (var n = 0; n < graph.Nodes.Count; n++)
        {
            var node = graph.Nodes[n];
            var (cx, cy) = ((int)Math.Floor(node.X / cell), (int)Math.Floor(node.Y / cell));
            for (var x = cx - 1; x <= cx + 1; x++)
            for (var y = cy - 1; y <= cy + 1; y++)
            {
                if (!wanted.TryGetValue((x, y), out var list)) continue;
                foreach (var i in list)
                {
                    var (ex, ey) = End(i);
                    var d = Math.Sqrt((node.X - ex) * (node.X - ex) + (node.Y - ey) * (node.Y - ey));
                    if (d <= distance[i]) (best[i], distance[i]) = (n, d);
                }
            }
        }
        return best;
    }

    private (double X, double Y) End(int i) => i % 2 == 0 ? (All[i / 2].Ax, All[i / 2].Ay) : (All[i / 2].Bx, All[i / 2].By);

    /// <summary>The segments of the road between its ends: the shortest way, no detour round another street.</summary>
    private static List<(int From, int To)>? Stretch(NavGraph graph, int from, int to, RoadClosure closure)
    {
        var straight = Math.Sqrt((closure.Bx - closure.Ax) * (closure.Bx - closure.Ax) + (closure.By - closure.Ay) * (closure.By - closure.Ay));
        var limit = straight * 1.3 + 8;
        var queue = new PriorityQueue<int, double>();
        var cost = new Dictionary<int, double> { [from] = 0 };
        var parent = new Dictionary<int, int>();
        queue.Enqueue(from, 0);
        while (queue.TryDequeue(out var node, out var at))
        {
            if (node == to) break;
            if (at > cost[node]) continue;
            foreach (var e in graph.Outgoing(node))
            {
                var edge = graph.Edges[e];
                var next = at + edge.Length;
                if (next > limit || (cost.TryGetValue(edge.To, out var known) && known <= next)) continue;
                cost[edge.To] = next;
                parent[edge.To] = node;
                queue.Enqueue(edge.To, next);
            }
        }
        if (!parent.ContainsKey(to)) return null;
        var path = new List<(int, int)>();
        for (var node = to; node != from; node = parent[node]) path.Add((parent[node], node));
        return path;
    }
}
