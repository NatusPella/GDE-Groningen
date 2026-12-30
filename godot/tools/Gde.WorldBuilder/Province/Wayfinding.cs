namespace Gde.WorldBuilder.Province;

/// <summary>
/// The signposts (game/js/roadsigns/wayfinding.js buildWayfinding and encodeWayfinding), routed over the province's road
/// net: per destination a reverse Dijkstra in travel time, at each decision point the arm its fastest route starts on.
/// </summary>
internal static class Wayfinding
{
    private static readonly double[] Kmh = [0, 100, 60, 80, 70, 60, 45, 30];
    private const double Near = 12000, Town = 40000, City = 90000, MinAway = 1200, ArmProbe = 25, Pre = 200, Post = 150, Before = 18;
    private const int PerArm = 2, MaxLines = 4;
    private static readonly string[] Kinds = ["K7", "K6", "K-plattegrond", "K7-bevestiging", "K-fiets"];

    private sealed class Graph
    {
        public int N;
        public double[] Xs = [], Ys = [], El = [], Ew = [];
        public int[] Ek = [], Start = [], Nb = [], Ne = [];
        public bool[] Out = [], In = [];
    }

    private sealed record Arm(int K, int Node, bool Out, bool In, int Kind, double Width, double Dx, double Dy, List<int> Points, double Length);
    private sealed record Point(double X, double Y, int Node, int Ring, List<Arm> Arms, double Radius);
    private sealed record Ring(List<int> Nodes, double X, double Y, double Length);
    private sealed record Destination(string Name, string Kind, int Rank, double Pop, double X, double Y, int Node);
    private sealed record Way(Destination To, double Km, int From);
    private sealed record Spot(double X, double Y, double Ux, double Uy);
    private sealed record Line(string Name, double Km);
    private sealed record Panel(double Deg, int Arm, List<Line> Lines);
    private sealed record Board(string Kind, double Hx, double Hy, Spot At, double Off, List<Panel> Panels);

    // net rows as encodeRoadNet writes them: [kind, width in dm, flags, then steps in decimetres]
    private static Graph BuildGraph(IReadOnlyList<List<object?>> net)
    {
        var ids = new Dictionary<double, int>();
        var xs = new List<double>();
        var ys = new List<double>();
        int Node(double x, double y)
        {
            var key = JsMath.Round(x * 2) * 1048576 + JsMath.Round(y * 2);
            if (!ids.TryGetValue(key, out var i)) { ids[key] = i = xs.Count; xs.Add(x); ys.Add(y); }
            return i;
        }
        var ea = new List<int>();
        var eb = new List<int>();
        var ek = new List<int>();
        var el = new List<double>();
        var ew = new List<double>();
        var eo = new List<bool>();
        foreach (var e in net)
        {
            var count = (e.Count - 3) / 2;
            var kind = (int)(double)e[0]!;
            if (count < 2 || kind < 1 || kind > 7) continue;
            var width = (double)e[1]! / 10;
            var oneway = ((int)(double)e[2]! & 1) != 0;
            double sx = 0, sy = 0;
            var a = -1;
            for (var i = 3; i + 1 < e.Count; i += 2)
            {
                sx += (double)e[i]!;
                sy += (double)e[i + 1]!;
                var b = Node(sx / 10, sy / 10);
                if (a < 0) { a = b; continue; }
                if (a == b) continue;
                ea.Add(a); eb.Add(b); el.Add(JsMath.Hypot(xs[b] - xs[a], ys[b] - ys[a])); ek.Add(kind); eo.Add(oneway); ew.Add(width != 0 ? width : 6);
                a = b;
            }
        }
        int n = xs.Count, m = ea.Count;
        var degree = new int[n + 1];
        for (var e = 0; e < m; e++) { degree[ea[e] + 1]++; degree[eb[e] + 1]++; }
        for (var i = 0; i < n; i++) degree[i + 1] += degree[i];
        var fill = degree[..n];
        var g = new Graph
        {
            N = n, Xs = [.. xs], Ys = [.. ys], El = [.. el], Ek = [.. ek], Ew = [.. ew], Start = degree,
            Nb = new int[2 * m], Ne = new int[2 * m], Out = new bool[2 * m], In = new bool[2 * m],
        };
        for (var e = 0; e < m; e++)
        {
            var k = fill[ea[e]]++;
            g.Nb[k] = eb[e]; g.Ne[k] = e; g.Out[k] = true; g.In[k] = !eo[e];
            k = fill[eb[e]]++;
            g.Nb[k] = ea[e]; g.Ne[k] = e; g.Out[k] = !eo[e]; g.In[k] = true;
        }
        return g;
    }

    // reverse Dijkstra to node t: cost (s) and dist (m) from u to t, next the following node on that route
    private sealed class Towards(int n)
    {
        public readonly double[] Cost = Enumerable.Repeat(double.PositiveInfinity, n).ToArray();
        public readonly double[] Dist = new double[n];
        public readonly int[] Next = Enumerable.Repeat(-1, n).ToArray();
    }

    private static Towards Route(Graph g, int target, double maxCost)
    {
        var t = new Towards(g.N);
        var keys = new List<double>();
        var values = new List<int>();
        void Push(double d, int v)
        {
            var i = keys.Count;
            keys.Add(d);
            values.Add(v);
            while (i > 0)
            {
                var p = (i - 1) >> 1;
                if (keys[p] <= d) break;
                keys[i] = keys[p];
                values[i] = values[p];
                i = p;
            }
            keys[i] = d;
            values[i] = v;
        }
        (double, int) Pop()
        {
            double d = keys[0], last = keys[^1];
            int v = values[0], lastValue = values[^1];
            keys.RemoveAt(keys.Count - 1);
            values.RemoveAt(values.Count - 1);
            var n = keys.Count;
            if (n > 0)
            {
                var i = 0;
                for (; ; )
                {
                    var k = 2 * i + 1;
                    if (k >= n) break;
                    if (k + 1 < n && keys[k + 1] < keys[k]) k++;
                    if (keys[k] >= last) break;
                    keys[i] = keys[k];
                    values[i] = values[k];
                    i = k;
                }
                keys[i] = last;
                values[i] = lastValue;
            }
            return (d, v);
        }
        t.Cost[target] = 0;
        Push(0, target);
        while (keys.Count > 0)
        {
            var (d, v) = Pop();
            if (d > t.Cost[v]) continue;
            if (d > maxCost) break;
            for (var k = g.Start[v]; k < g.Start[v + 1]; k++)
            {
                if (!g.In[k]) continue;
                int u = g.Nb[k], e = g.Ne[k];
                var next = d + g.El[e] / (Kmh[g.Ek[e]] / 3.6);
                if (next >= t.Cost[u]) continue;
                t.Cost[u] = next;
                t.Dist[u] = t.Dist[v] + g.El[e];
                t.Next[u] = v;
                Push(next, u);
            }
        }
        return t;
    }

    // an arm of node n over neighbour k: the nodes along the road up to ~length m
    private static (List<int> Points, double Length) Walk(Graph g, int n, int k, double length)
    {
        var points = new List<int> { n };
        int previous = n, current = g.Nb[k];
        var acc = g.El[g.Ne[k]];
        points.Add(current);
        while (acc < length)
        {
            if (g.Start[current + 1] - g.Start[current] != 2) break;
            var k0 = g.Start[current];
            var first = g.Nb[k0] == previous;
            var next = first ? g.Nb[k0 + 1] : g.Nb[k0];
            if (next == previous) break;
            acc += g.El[g.Ne[first ? k0 + 1 : k0]];
            previous = current;
            current = next;
            points.Add(current);
        }
        return (points, acc);
    }

    private static Spot? PointAlong(Graph g, List<int> points, double s)
    {
        var acc = 0.0;
        for (var i = 1; i < points.Count; i++)
        {
            int a = points[i - 1], b = points[i];
            var length = JsMath.Hypot(g.Xs[b] - g.Xs[a], g.Ys[b] - g.Ys[a]);
            var divisor = length != 0 ? length : 1;
            if (acc + length >= s)
            {
                var t = (s - acc) / divisor;
                return new Spot(g.Xs[a] + (g.Xs[b] - g.Xs[a]) * t, g.Ys[a] + (g.Ys[b] - g.Ys[a]) * t, (g.Xs[b] - g.Xs[a]) / divisor, (g.Ys[b] - g.Ys[a]) / divisor);
            }
            acc += length;
        }
        return null;
    }

    private static double TurnDegrees(double hx, double hy, double ex, double ey) =>
        JsMath.Round(FdLibm.Atan2(hx * ey - hy * ex, hx * ex + hy * ey) * 180 / Math.PI);

    // roundabouts: short loops of one-way edges (at most 400 m round)
    private static (int[] RingOf, List<Ring> Rings) FindRings(Graph g)
    {
        var ringOf = Enumerable.Repeat(-1, g.N).ToArray();
        var rings = new List<Ring>();
        List<int> OutOne(int u)
        {
            var result = new List<int>();
            for (var k = g.Start[u]; k < g.Start[u + 1]; k++)
                if (g.Out[k] && !g.In[k]) result.Add(k);
            return result;
        }
        for (var s = 0; s < g.N; s++)
        {
            if (ringOf[s] >= 0) continue;
            var o = OutOne(s);
            if (o.Count != 1) continue;
            var path = new List<int> { s };
            var current = g.Nb[o[0]];
            var acc = g.El[g.Ne[o[0]]];
            var closed = false;
            for (var step = 0; step < 80 && acc < 400; step++)
            {
                if (current == s) { closed = true; break; }
                if (ringOf[current] >= 0) break;
                var next = OutOne(current);
                if (next.Count != 1) break;
                path.Add(current);
                acc += g.El[g.Ne[next[0]]];
                current = g.Nb[next[0]];
            }
            if (!closed || path.Count < 3 || acc < 40) continue;
            double cx = 0, cy = 0;
            foreach (var n in path) { cx += g.Xs[n]; cy += g.Ys[n]; }
            var id = rings.Count;
            rings.Add(new Ring(path, cx / path.Count, cy / path.Count, acc));
            foreach (var n in path) ringOf[n] = id;
        }
        return (ringOf, rings);
    }

    private static Arm? ArmAt(Graph g, int n, int k, double cx, double cy)
    {
        var (points, length) = Walk(g, n, k, 400);
        if ((PointAlong(g, points, ArmProbe) ?? PointAlong(g, points, length * 0.9)) is not { } p) return null;
        var d = JsMath.Hypot(p.X - cx, p.Y - cy);
        if (d == 0) d = 1;
        return new Arm(k, n, g.Out[k], g.In[k], g.Ek[g.Ne[k]], g.Ew[g.Ne[k]], (p.X - cx) / d, (p.Y - cy) / d, points, length);
    }

    private static List<Point> DecisionPoints(Graph g, int[] ringOf, List<Ring> rings)
    {
        var result = new List<Point>();
        for (var n = 0; n < g.N; n++)
        {
            if (ringOf[n] >= 0 || g.Start[n + 1] - g.Start[n] < 3) continue;
            var arms = new List<Arm>();
            for (var k = g.Start[n]; k < g.Start[n + 1]; k++)
                if (ArmAt(g, n, k, g.Xs[n], g.Ys[n]) is { } arm) arms.Add(arm);
            // two arms of a distributor road (secondary or higher), or one of those with a tertiary road
            var big = arms.Count(a => a.Kind >= 1 && a.Kind <= 4 && a.Kind != 2);
            var mid = arms.Count(a => a.Kind == 5);
            if (big < 2 && !(big >= 1 && mid >= 1)) continue;
            if (arms.Any(a => a.Kind == 1)) continue; // on the motorway itself: the portals sign that
            result.Add(new Point(g.Xs[n], g.Ys[n], n, -1, arms, 0));
        }
        for (var id = 0; id < rings.Count; id++)
        {
            var ring = rings[id];
            var arms = new List<Arm>();
            foreach (var n in ring.Nodes)
                for (var k = g.Start[n]; k < g.Start[n + 1]; k++)
                {
                    if (ringOf[g.Nb[k]] == id) continue;
                    if (ArmAt(g, n, k, ring.X, ring.Y) is { } arm) arms.Add(arm);
                }
            if (arms.Count < 3 || !arms.Any(a => a.Kind >= 1 && a.Kind <= 5)) continue;
            result.Add(new Point(ring.X, ring.Y, ring.Nodes[0], id, arms, ring.Length / (2 * Math.PI)));
        }
        return result;
    }

    private static Arm? ExitArm(Graph g, int[] ringOf, Point p, Towards t, Arm? from)
    {
        if (p.Ring < 0)
        {
            var next = t.Next[p.Node];
            return p.Arms.FirstOrDefault(a => g.Nb[a.K] == next && a.Out);
        }
        var current = from!.Node;
        for (var step = 0; step < 100; step++)
        {
            var next = t.Next[current];
            if (next < 0) return null;
            if (ringOf[next] != p.Ring) return p.Arms.FirstOrDefault(a => a.Node == current && g.Nb[a.K] == next && a.Out);
            current = next;
        }
        return null;
    }

    // nearest first (the closest village), then the biggest destination further on
    private static List<Way> Pick(List<Way> list)
    {
        var byKm = list.OrderBy(a => a.Km).ThenBy(a => a.To.Name, StringComparer.Ordinal).ToList();
        var result = new List<Way>();
        if (byKm.Count > 0) result.Add(byKm[0]);
        foreach (var f in list.Where(x => !ReferenceEquals(x, byKm.FirstOrDefault())).OrderBy(a => a.To.Rank).ThenByDescending(a => a.To.Pop).ThenBy(a => a.Km))
        {
            if (result.Count >= PerArm) break;
            if (!result.Any(o => o.To.Name == f.To.Name)) result.Add(f);
        }
        return result.OrderBy(a => a.Km).ToList();
    }

    /// <summary>-> { v, names, boards } as wegwijzers.json.gz holds it.</summary>
    public static Row Build(IReadOnlyList<List<object?>> net, IReadOnlyList<Row> places)
    {
        var g = BuildGraph(net);
        var (ringOf, rings) = FindRings(g);
        var points = DecisionPoints(g, ringOf, rings);
        // the destinations: the city, the towns and the villages, each at the nearest node of a road (no motorway or slip)
        var cellOf = new Dictionary<double, List<int>>();
        const double c = 250;
        for (var n = 0; n < g.N; n++)
        {
            var ok = false;
            for (var k = g.Start[n]; k < g.Start[n + 1] && !ok; k++) ok = g.Ek[g.Ne[k]] >= 3;
            if (!ok) continue;
            var key = Math.Floor(g.Xs[n] / c) * 100003 + Math.Floor(g.Ys[n] / c);
            if (!cellOf.TryGetValue(key, out var list)) cellOf[key] = list = [];
            list.Add(n);
        }
        int Snap(double x, double y)
        {
            var best = -1;
            var nearest = double.PositiveInfinity;
            for (var r = 0; r <= 6 && best < 0; r++)
                for (var i = -r; i <= r; i++)
                    for (var j = -r; j <= r; j++)
                    {
                        if (Math.Max(Math.Abs(i), Math.Abs(j)) != r) continue;
                        if (!cellOf.TryGetValue((Math.Floor(x / c) + i) * 100003 + Math.Floor(y / c) + j, out var list)) continue;
                        foreach (var n in list)
                        {
                            var d = JsMath.Hypot(g.Xs[n] - x, g.Ys[n] - y);
                            if (d < nearest) { nearest = d; best = n; }
                        }
                    }
            return nearest < 1500 ? best : -1;
        }
        var destinations = new List<Destination>();
        foreach (var p in places)
        {
            var kind = p.Str("kind");
            var rank = kind switch { "city" => 0, "town" => 1, "village" => 2, _ => -1 };
            if (rank < 0 || p.Str("name") is not { Length: > 0 } name) continue;
            double x = (double)p["x"]!, y = (double)p["y"]!;
            var n = Snap(x, y);
            if (n < 0) continue;
            destinations.Add(new Destination(kind == "city" ? "Groningen" : name, kind!, rank, p.Dbl("pop") ?? 0, x, y, n));
        }
        var perPoint = points.Select(p => p.Arms.Select(_ => new List<Way>()).ToArray()).ToArray();
        var index = new Dictionary<double, List<int>>();
        for (var i = 0; i < points.Count; i++)
        {
            var key = Math.Floor(points[i].X / 5000) * 1009 + Math.Floor(points[i].Y / 5000);
            if (!index.TryGetValue(key, out var list)) index[key] = list = [];
            list.Add(i);
        }
        foreach (var d in destinations)
        {
            var reach = d.Kind == "city" ? City : d.Kind == "town" ? Town : Near;
            var cells = (int)Math.Ceiling(reach / 5000);
            double cx = Math.Floor(d.X / 5000), cy = Math.Floor(d.Y / 5000);
            var candidates = new List<int>();
            for (var i = -cells; i <= cells; i++)
                for (var j = -cells; j <= cells; j++)
                    foreach (var at in index.GetValueOrDefault((cx + i) * 1009 + cy + j) ?? [])
                    {
                        var distance = JsMath.Hypot(points[at].X - d.X, points[at].Y - d.Y);
                        if (distance <= reach && distance >= MinAway) candidates.Add(at);
                    }
            if (candidates.Count == 0) continue;
            var t = Route(g, d.Node, reach * 1.8 / (40 / 3.6));
            foreach (var at in candidates)
            {
                var p = points[at];
                // a roundabout: the route from every entry (the exit may differ per entry); a junction: one arm for all
                if (p.Ring < 0)
                {
                    if (!double.IsFinite(t.Cost[p.Node])) continue;
                    if (ExitArm(g, ringOf, p, t, null) is { } a) perPoint[at][p.Arms.IndexOf(a)].Add(new Way(d, t.Dist[p.Node] / 1000, -1));
                }
                else
                    foreach (var entry in p.Arms)
                    {
                        if (!entry.In || !double.IsFinite(t.Cost[entry.Node])) continue;
                        if (ExitArm(g, ringOf, p, t, entry) is { } a) perPoint[at][p.Arms.IndexOf(a)].Add(new Way(d, t.Dist[entry.Node] / 1000, entry.K));
                    }
            }
        }
        // the built-up circles of placesigns.js ENTRY: an advance sign and a confirmation stand only outside them
        static double Built(string? kind) => kind switch { "city" => 2600, "town" => 900, "village" => 420, _ => 0 };
        var builtPlaces = places.Where(p => Built(p.Str("kind")) > 0).Select(p => (X: (double)p["x"]!, Y: (double)p["y"]!, R: Built(p.Str("kind")))).ToList();
        bool InTown(double x, double y) => builtPlaces.Any(p => Math.Abs(p.X - x) < p.R && Math.Abs(p.Y - y) < p.R && JsMath.Hypot(p.X - x, p.Y - y) < p.R);

        var boards = new List<Board>();
        for (var at = 0; at < points.Count; at++)
        {
            var p = points[at];
            foreach (var entry in p.Arms)
            {
                if (!entry.In || entry.Kind == 7) continue; // out of a residential street: no sign
                if (entry.Length < 30) continue;
                double hx = -entry.Dx, hy = -entry.Dy;
                var panels = new List<Panel>();
                var used = new HashSet<string>(StringComparer.Ordinal);
                for (var ai = 0; ai < p.Arms.Count; ai++)
                {
                    var a = p.Arms[ai];
                    if (ReferenceEquals(a, entry) || !a.Out) continue;
                    var list = perPoint[at][ai].Where(x => x.From == -1 || x.From == entry.K).ToList();
                    if (list.Count == 0) continue;
                    var deg = TurnDegrees(hx, hy, a.Dx, a.Dy);
                    if (Math.Abs(deg) > 165 && p.Ring < 0) continue; // back where you came from
                    var lines = Pick(list).Where(x => !used.Contains(x.To.Name)).ToList();
                    foreach (var l in lines) used.Add(l.To.Name);
                    if (lines.Count > 0) panels.Add(new Panel(deg, ai, lines.Select(l => new Line(l.To.Name, JsMath.Round(l.Km * 10) / 10)).ToList()));
                }
                if (panels.Count == 0) continue;
                // straight on first, then left, then right; at most four lines
                panels = panels.OrderBy(q => Math.Abs(q.Deg) < 30 ? 0 : q.Deg < 0 ? 1 : 2).ThenBy(q => q.Deg).ToList();
                var shown = panels.Take(MaxLines).Select(q => q with { Lines = q.Lines.Take(1).ToList() }).ToList();
                var room = MaxLines - shown.Count;
                for (var i = 0; i < shown.Count && room > 0; i++)
                    if (panels[i].Lines.Count > 1) { shown[i].Lines.Add(panels[i].Lines[1]); room--; }
                var kind = p.Ring >= 0 ? "K-plattegrond" : "K7";
                var before = p.Ring >= 0 ? (p.Radius != 0 ? p.Radius : 15) + 30 : Before + entry.Width / 2;
                if (PointAlong(g, entry.Points, Math.Min(before, entry.Length - 5)) is not { } spot) continue;
                var off = entry.Width / 2 + 1.6;
                boards.Add(new Board(kind, hx, hy, spot, off, shown));
                // an advance sign 200 m before the junction on a main road
                if (entry.Kind <= 4 && entry.Length >= Pre + 20 && PointAlong(g, entry.Points, Pre) is { } early && !InTown(early.X, early.Y))
                    boards.Add(new Board(p.Ring >= 0 ? "K-plattegrond" : "K6", hx, hy, early, off, shown.Select(q => q with { Lines = q.Lines.Take(2).ToList() }).ToList()));
            }
            // confirmation signs 150 m past the junction on every main-road arm, with the distances
            for (var ai = 0; ai < p.Arms.Count; ai++)
            {
                var a = p.Arms[ai];
                if (!a.Out || a.Kind > 4 || a.Length < Post + 20) continue;
                var list = perPoint[at][ai].Where(x => x.From == -1).ToList();
                if (list.Count == 0) continue;
                var seen = new HashSet<string>(StringComparer.Ordinal);
                var lines = list.OrderBy(x => x.Km).Where(x => seen.Add(x.To.Name)).Take(3).ToList();
                if (PointAlong(g, a.Points, Post) is not { } spot || InTown(spot.X, spot.Y)) continue;
                boards.Add(new Board("K7-bevestiging", spot.Ux, spot.Uy, spot, a.Width / 2 + 1.6,
                    [new Panel(0, -1, lines.Select(l => new Line(l.To.Name, JsMath.Round((l.Km - Post / 1000) * 10) / 10)).ToList())]));
            }
        }

        var names = new List<object?>();
        var nameIndex = new Dictionary<string, int>(StringComparer.Ordinal);
        double NameOf(string name)
        {
            if (!nameIndex.TryGetValue(name, out var i)) { nameIndex[name] = i = names.Count; names.Add(name); }
            return i;
        }
        // right of the direction of travel h is (-hy, hx); a = that direction (the board faces against it)
        var rows = boards.Select(b =>
        {
            var x = JsMath.Round((b.At.X - b.Hy * b.Off) * 10) / 10;
            var y = JsMath.Round((b.At.Y + b.Hx * b.Off) * 10) / 10;
            var angle = JsMath.Round(FdLibm.Atan2(b.Hy, b.Hx) * 1000) / 1000;
            var panels = b.Panels.Select(p =>
            {
                var panel = new List<object?> { p.Deg };
                foreach (var l in p.Lines) { panel.Add(NameOf(l.Name)); panel.Add(JsMath.Round(l.Km * 10)); }
                return (object?)panel;
            }).ToList();
            return (object?)new List<object?>
            {
                (double)Array.IndexOf(Kinds, b.Kind), JsMath.Round(x * 10), JsMath.Round(y * 10), JsMath.Round(angle * 1000), panels,
            };
        }).ToList();
        return new Row { ["v"] = 1.0, ["names"] = names, ["boards"] = rows };
    }
}
