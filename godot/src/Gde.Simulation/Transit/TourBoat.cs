using System.Text.Json;

namespace Gde.Transit;

/// <summary>
/// The tour boat round the city canals: a scheduled line along the water network (game/vaarnet.json) past the
/// sights of game/js/rondvaartlines.js.
/// </summary>
public static class TourBoat
{
    public const double Speed = 3, Dwell = 6, Interval = 480;

    // the sights in sailing order (rondvaartlines.js TOUR_STOPS)
    private static readonly (double X, double Y)[] Sights =
    [
        (24, -266), (114, -334), (223, -284), (261, -210), (214, 10), (507, 84), (564, 209), (606, 275), (687, 333), (751, 381),
        (721, 484), (601, 645), (387, 752), (263, 801), (115, 838), (-45, 955), (-197, 782), (-314, 766), (-365, 523), (-195, 365),
        (-380, 327), (-374, 258), (-460, 111), (-534, 58), (-411, -65), (-344, -145), (-274, -139), (-145, -30), (-150, -196),
    ];

    public static ServiceLine Load(string vaarnetPath) => Parse(File.ReadAllText(vaarnetPath));

    public static ServiceLine Parse(string json)
    {
        var (nodes, edges) = Graph(json);

        var waypoints = Sights.Select(s => Nearest(nodes, edges, s)).ToList();
        waypoints.Add(waypoints[0]);
        var path = new List<(double, double)>();
        var stops = new List<(double X, double Y)>();
        for (var i = 0; i + 1 < waypoints.Count; i++)
        {
            stops.Add(nodes[waypoints[i]]);
            Append(path, nodes, edges, waypoints[i], waypoints[i + 1]);
        }
        var route = new Route(path);
        // each stop is looked for further along than the one before: the ring passes places twice
        var along = new List<double> { 0 };
        double walked = 0;
        var k = 1;
        for (var i = 1; i < path.Count && k < stops.Count; i++)
        {
            walked += Math.Sqrt(Math.Pow(path[i].Item1 - path[i - 1].Item1, 2) + Math.Pow(path[i].Item2 - path[i - 1].Item2, 2));
            while (k < stops.Count && Math.Abs(path[i].Item1 - stops[k].X) < 0.01 && Math.Abs(path[i].Item2 - stops[k].Y) < 0.01)
            {
                along.Add(Math.Min(walked, route.Length));
                k++;
            }
        }
        along.Add(route.Length);
        return new ServiceLine("rondvaart", "R", route, along, Speed, Dwell, Interval);
    }

    /// <summary>The water network: the nodes and, per node, the ways out with their points.</summary>
    internal static ((double X, double Y)[] Nodes, List<(int To, double Length, List<(double, double)> Points)>[] Edges) Graph(string json)
    {
        using var document = JsonDocument.Parse(json);
        var nodes = document.RootElement.GetProperty("nodes").EnumerateArray().Select(n => (X: n[0].GetDouble(), Y: n[1].GetDouble())).ToArray();
        var edges = new List<(int To, double Length, List<(double, double)> Points)>[nodes.Length];
        for (var i = 0; i < nodes.Length; i++) edges[i] = [];
        foreach (var e in document.RootElement.GetProperty("edges").EnumerateArray())
        {
            int a = e[0].GetInt32(), b = e[1].GetInt32();
            var points = new List<(double, double)>();
            if (e.GetArrayLength() > 5 && e[5].ValueKind == JsonValueKind.Array)
            {
                double x = 0, y = 0;
                for (var i = 0; i + 1 < e[5].GetArrayLength(); i += 2)
                {
                    x += e[5][i].GetDouble();
                    y += e[5][i + 1].GetDouble();
                    points.Add((x / 10, y / 10)); // delta encoded decimetres
                }
            }
            var length = e[2].GetDouble();
            edges[a].Add((b, length, points));
            var back = Enumerable.Reverse(points).ToList();
            edges[b].Add((a, length, back));
        }
        return (nodes, edges);
    }

    internal static int Nearest((double X, double Y)[] nodes, List<(int, double, List<(double, double)>)>[] edges, (double X, double Y) p)
    {
        var best = -1;
        var bestDistance = double.MaxValue;
        for (var i = 0; i < nodes.Length; i++)
        {
            if (edges[i].Count == 0) continue;
            var d = (nodes[i].X - p.X) * (nodes[i].X - p.X) + (nodes[i].Y - p.Y) * (nodes[i].Y - p.Y);
            if (d < bestDistance) (best, bestDistance) = (i, d);
        }
        return best;
    }

    internal static void Append(List<(double, double)> path, (double X, double Y)[] nodes, List<(int To, double Length, List<(double, double)> Points)>[] edges, int from, int to)
    {
        if (path.Count == 0) path.Add(nodes[from]);
        var cost = new Dictionary<int, double> { [from] = 0 };
        var came = new Dictionary<int, (int From, List<(double, double)> Points)>();
        var open = new PriorityQueue<int, double>();
        open.Enqueue(from, 0);
        while (open.TryDequeue(out var node, out var at) && node != to)
        {
            if (at > cost[node]) continue;
            foreach (var (next, length, points) in edges[node])
            {
                var total = at + length;
                if (cost.TryGetValue(next, out var known) && known <= total) continue;
                cost[next] = total;
                came[next] = (node, points);
                open.Enqueue(next, total);
            }
        }
        if (from != to && !came.ContainsKey(to)) throw new InvalidDataException($"no water route from node {from} to {to}");
        var legs = new List<(int Node, List<(double, double)> Points)>();
        for (var n = to; n != from; n = came[n].From) legs.Add((n, came[n].Points));
        for (var i = legs.Count - 1; i >= 0; i--)
        {
            path.AddRange(legs[i].Points);
            path.Add(nodes[legs[i].Node]);
        }
    }
}
