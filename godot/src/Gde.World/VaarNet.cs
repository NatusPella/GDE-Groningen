using System.Text.Json;

namespace Gde.World;

/// <summary>What a boat kind needs of the water: the class of its hull and its height above the water (waterlevels.js).</summary>
public readonly record struct BoatShape(int Class, double AirDraft)
{
    public static BoatShape Of(string spec) => spec switch
    {
        "kano" or "kajak" or "boot-sup" or "boot-supWit" => new(1, 1.0),
        "waterfiets" => new(1, 1.5),
        "bijboot" or "rubberboot" => new(2, 1.2),
        "boot-skiff" => new(2, 0.9),
        "politieboot" or "kajuitboot" => new(2, 1.75),
        "zeilboot" => new(2, 2.6),
        "rondvaartboot" => new(3, 1.6),
        "boot-acht" => new(3, 1.0),
        "boot-skutsje" => new(3, 2.6),
        "boot-spits" or "boot-kempenaar" => new(4, 4.2),
        _ when spec.StartsWith("boot-zee", StringComparison.Ordinal) => new(4, 4.2),
        _ => new(2, 1.3),
    };
}

/// <summary>A way over the water; Seconds includes Wait, the time at the locks and movable bridges.</summary>
public sealed record VaarRoute(IReadOnlyList<Point> Points, double LengthM, double Wait, double Seconds);

/// <summary>
/// The waterway network of the province (game/js/vaarnet.js, game/vaarnet.json): every boat kind sails only the
/// water that takes its class, passes a fixed bridge only when it fits under it and waits at a lock or a movable
/// bridge. Read only after loading, so it can be searched from any thread.
/// </summary>
public sealed class VaarNet
{
    public const double LockWait = 40, BridgeWait = 15, SnapM = 500, DefaultSpeed = 5;

    private sealed record Edge(int A, int B, double Length, int Class, double Clear, Point[] Points);

    private readonly Point[] _nodes;
    private readonly double[] _wait;
    private readonly Edge[] _edges;
    private readonly List<int>[] _at;

    private VaarNet(Point[] nodes, double[] wait, Edge[] edges)
    {
        (_nodes, _wait, _edges) = (nodes, wait, edges);
        _at = [.. nodes.Select(_ => new List<int>())];
        for (var i = 0; i < edges.Length; i++)
        {
            _at[edges[i].A].Add(i);
            _at[edges[i].B].Add(i);
        }
    }

    public static VaarNet Load(string path) => Parse(File.ReadAllText(path));

    public static VaarNet Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        var raw = document.RootElement.GetProperty("nodes").EnumerateArray().ToArray();
        var nodes = raw.Select(n => new Point(n[0].GetDouble(), n[1].GetDouble())).ToArray();
        var wait = raw.Select(n => n[2].GetString() switch { "sluis" => LockWait, "brug" => BridgeWait, _ => 0 }).ToArray();
        var edges = new List<Edge>();
        foreach (var e in document.RootElement.GetProperty("edges").EnumerateArray())
        {
            var (a, b) = (e[0].GetInt32(), e[1].GetInt32());
            var points = new List<Point>();
            // the points are decimetre deltas from 0, 0
            double x = 0, y = 0;
            if (e.GetArrayLength() > 5 && e[5].ValueKind == JsonValueKind.Array)
                for (var i = 0; i + 1 < e[5].GetArrayLength(); i += 2)
                {
                    x += e[5][i].GetDouble();
                    y += e[5][i + 1].GetDouble();
                    points.Add(new Point(x / 10, y / 10));
                }
            if (points.Count < 2) points = [nodes[a], nodes[b]];
            var clear = e[4].GetDouble();
            edges.Add(new Edge(a, b, e[2].GetDouble(), e[3].GetInt32(), clear < 0 ? double.PositiveInfinity : clear / 10, [.. points]));
        }
        return new VaarNet(nodes, wait, [.. edges]);
    }

    private static bool Open(Edge e, BoatShape boat) => boat.Class <= e.Class && e.Clear >= boat.AirDraft + 0.05;

    private readonly record struct Snap(int Edge, int Segment, Point At, double Distance);

    // the water that hangs together for this boat: a number per node
    private int[] Parts(BoatShape boat)
    {
        var part = new int[_nodes.Length];
        Array.Fill(part, -1);
        var todo = new Stack<int>();
        for (var first = 0; first < part.Length; first++)
        {
            if (part[first] >= 0) continue;
            part[first] = first;
            todo.Push(first);
            while (todo.TryPop(out var u))
                foreach (var i in _at[u])
                {
                    var e = _edges[i];
                    var v = e.A == u ? e.B : e.A;
                    if (part[v] >= 0 || !Open(e, boat)) continue;
                    part[v] = first;
                    todo.Push(v);
                }
        }
        return part;
    }

    // the nearest point of every part of the water within reach: a ditch that leads nowhere must not win
    private Dictionary<int, Snap> Nearest(Point p, BoatShape boat, int[] part)
    {
        var best = new Dictionary<int, Snap>();
        for (var i = 0; i < _edges.Length; i++)
        {
            if (!Open(_edges[i], boat)) continue;
            var line = _edges[i].Points;
            for (var k = 0; k + 1 < line.Length; k++)
            {
                double dx = line[k + 1].X - line[k].X, dy = line[k + 1].Y - line[k].Y, l2 = dx * dx + dy * dy;
                var t = l2 > 1e-9 ? Math.Clamp(((p.X - line[k].X) * dx + (p.Y - line[k].Y) * dy) / l2, 0, 1) : 0;
                var on = new Point(line[k].X + dx * t, line[k].Y + dy * t);
                var d = Distance(on, p);
                var of = part[_edges[i].A];
                if (d <= SnapM && (!best.TryGetValue(of, out var now) || d < now.Distance)) best[of] = new Snap(i, k, on, d);
            }
        }
        return best;
    }

    private static double Distance(Point a, Point b) => Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y));

    private static double Length(IReadOnlyList<Point> line)
    {
        var total = 0.0;
        for (var i = 1; i < line.Count; i++) total += Distance(line[i - 1], line[i]);
        return total;
    }

    // the piece of an edge between the snapped point and one of its ends, sailing towards that end
    private Point[] Part(Snap s, bool toB)
    {
        var line = _edges[s.Edge].Points;
        return toB ? [s.At, .. line[(s.Segment + 1)..]] : [s.At, .. line[..(s.Segment + 1)].AsEnumerable().Reverse()];
    }

    /// <summary>The quickest way this boat can sail, or null when the net does not join the two.</summary>
    public VaarRoute? Route(Point from, Point to, BoatShape boat, double speed = DefaultSpeed)
    {
        var part = Parts(boat);
        var starts = Nearest(from, boat, part);
        Snap a = default, b = default;
        var off = double.PositiveInfinity;
        foreach (var (of, end2) in Nearest(to, boat, part))
            if (starts.TryGetValue(of, out var near) && near.Distance + end2.Distance < off) (a, b, off) = (near, end2, near.Distance + end2.Distance);
        if (double.IsPositiveInfinity(off)) return null;
        var direct = a.Edge == b.Edge;
        var count = _nodes.Length;
        var cost = new double[count];
        Array.Fill(cost, double.PositiveInfinity);
        var via = new int[count];
        Array.Fill(via, -1);
        var open = new PriorityQueue<int, double>();
        var start = _edges[a.Edge];
        foreach (var (node, toB) in new[] { (start.A, false), (start.B, true) })
        {
            var d = Length(Part(a, toB));
            if (d >= cost[node]) continue;
            cost[node] = d;
            open.Enqueue(node, d);
        }
        var goal = _edges[b.Edge];
        while (open.TryDequeue(out var u, out var at))
        {
            if (at > cost[u]) continue;
            foreach (var i in _at[u])
            {
                var e = _edges[i];
                if (!Open(e, boat)) continue;
                var v = e.A == u ? e.B : e.A;
                // waiting counts as the metres sailed in that time
                var next = at + e.Length + _wait[v] * 4;
                if (next >= cost[v]) continue;
                (cost[v], via[v]) = (next, i);
                open.Enqueue(v, next);
            }
        }
        var toA = cost[goal.A] + Length(Part(b, false));
        var toB2 = cost[goal.B] + Length(Part(b, true));
        var end = toA <= toB2 ? goal.A : goal.B;
        var points = new List<Point>();
        var wait = 0.0;
        if (direct && Distance(a.At, b.At) <= Math.Min(toA, toB2))
        {
            var forward = b.Segment > a.Segment || b.Segment == a.Segment && Distance(start.Points[a.Segment], b.At) > Distance(start.Points[a.Segment], a.At);
            points.Add(a.At);
            for (var k = a.Segment + 1; forward && k <= b.Segment; k++) points.Add(start.Points[k]);
            for (var k = a.Segment; !forward && k > b.Segment; k--) points.Add(start.Points[k]);
            points.Add(b.At);
        }
        else
        {
            if (double.IsPositiveInfinity(cost[end])) return null;
            var edges = new List<(Edge Edge, int Into)>();
            var node = end;
            while (via[node] >= 0)
            {
                var e = _edges[via[node]];
                edges.Add((e, node));
                wait += _wait[node];
                node = e.A == node ? e.B : e.A;
            }
            wait += _wait[node];
            points.AddRange(Part(a, node == start.B));
            for (var i = edges.Count - 1; i >= 0; i--)
                points.AddRange(edges[i].Into == edges[i].Edge.B ? edges[i].Edge.Points : edges[i].Edge.Points.AsEnumerable().Reverse());
            points.AddRange(Part(b, end == goal.B).AsEnumerable().Reverse());
        }
        var length = Length(points);
        return new VaarRoute(points, length, wait, length / speed + wait);
    }
}
