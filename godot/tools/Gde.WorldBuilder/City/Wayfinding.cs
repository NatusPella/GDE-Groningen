using Gde.WorldBuilder.Profile;

namespace Gde.WorldBuilder.City;

/// <summary>
/// The signposts (game/js/roadsigns/wayfinding.js buildWayfinding, encodeWayfinding): which places a board names, with
/// which arrow and how many km, routed over the province's road net. Input and output are the world files
/// provincie-roads.json.gz (with the places of index-provincie.json) and wegwijzers.json.gz.
/// </summary>
internal static class Wayfinding
{
    private static readonly double[] Kmh = [0, 100, 60, 80, 70, 60, 45, 30];
    private static readonly string[] Kinds = ["K7", "K6", "K-plattegrond", "K7-bevestiging", "K-fiets"];
    private const double Near = 12000, Town = 40000, City = 90000, MinAway = 1200, ArmProbe = 25, Pre = 200, Post = 150, Before = 18, Cell = 250;
    private const int PerArm = 2, MaxLines = 4;

    private sealed class Graph
    {
        public int N;
        public readonly List<double> Xs = [], Ys = [], El = [], Ew = [];
        public readonly List<int> Ea = [], Eb = [], Ek = [];
        public readonly List<bool> Eo = [];
        public int[] Start = [], Nb = [], Ne = [];
        public bool[] Out = [], In = [];
        public int Degree(int n) => Start[n + 1] - Start[n];
    }

    private sealed record Arm(int K, int N, bool Out, bool In, int Kind, double W, double Dx, double Dy, List<int> Pts, double Len);
    private sealed record Point(double X, double Y, int Node, int Ring, List<Arm> Arms, double R);
    private sealed record Ring(List<int> Nodes, double X, double Y, double Len);
    private sealed record Dest(string Name, string Kind, int Rank, double Pop, double X, double Y, int Node);
    private sealed record Hit(Dest D, double Km, int From);
    private sealed record Line(string N, double Km);
    private sealed record Panel(double Deg, List<Line> Lines);
    private readonly record struct At(double X, double Y, double Ux, double Uy);
    private sealed record Board(string Kind, double Hx, double Hy, At At, double Off, List<Panel> Panels);

    private static Graph Build(IEnumerable<IReadOnlyList<double>> roads)
    {
        var g = new Graph();
        var ids = new Dictionary<double, int>();
        int Node(double x, double y)
        {
            var key = JsMath.Round(x * 2) * 1048576 + JsMath.Round(y * 2);
            if (ids.TryGetValue(key, out var i)) return i;
            i = g.Xs.Count;
            ids[key] = i;
            g.Xs.Add(x);
            g.Ys.Add(y);
            return i;
        }
        // decodeRoadNet: per road [kind, width in dm, flags, then steps in decimetres]
        foreach (var e in roads)
        {
            var kind = (int)e[0];
            if ((e.Count - 3) / 2 < 2 || kind is < 1 or > 7) continue;
            double sx = e[3], sy = e[4];
            var a = Node(sx / 10, sy / 10);
            for (var i = 5; i + 1 < e.Count; i += 2)
            {
                sx += e[i];
                sy += e[i + 1];
                var b = Node(sx / 10, sy / 10);
                if (a == b) continue;
                g.Ea.Add(a);
                g.Eb.Add(b);
                g.El.Add(JsMath.Hypot(g.Xs[b] - g.Xs[a], g.Ys[b] - g.Ys[a]));
                g.Ek.Add(kind);
                g.Eo.Add(((int)e[2] & 1) != 0);
                var w = e[1] / 10;
                g.Ew.Add(w != 0 ? w : 6);
                a = b;
            }
        }
        int n = g.N = g.Xs.Count, m = g.Ea.Count;
        var deg = new int[n + 1];
        for (var e = 0; e < m; e++) { deg[g.Ea[e] + 1]++; deg[g.Eb[e] + 1]++; }
        for (var i = 0; i < n; i++) deg[i + 1] += deg[i];
        g.Start = deg;
        var fill = deg.Take(n).ToArray();
        g.Nb = new int[2 * m];
        g.Ne = new int[2 * m];
        g.Out = new bool[2 * m];
        g.In = new bool[2 * m];
        for (var e = 0; e < m; e++)
        {
            var k = fill[g.Ea[e]]++;
            g.Nb[k] = g.Eb[e]; g.Ne[k] = e; g.Out[k] = true; g.In[k] = !g.Eo[e];
            k = fill[g.Eb[e]]++;
            g.Nb[k] = g.Ea[e]; g.Ne[k] = e; g.Out[k] = !g.Eo[e]; g.In[k] = true;
        }
        return g;
    }

    // reverse Dijkstra to node t: cost (s) and distance (m) from a node to t, next the node after it on that route
    private static (double[] Cost, double[] Dist, int[] Next) Towards(Graph g, int t, double maxCost)
    {
        var cost = new double[g.N];
        var dist = new double[g.N];
        var next = new int[g.N];
        Array.Fill(cost, double.PositiveInfinity);
        Array.Fill(next, -1);
        var hk = new List<double>();
        var hv = new List<int>();
        void Push(double d, int v)
        {
            var i = hk.Count;
            hk.Add(d);
            hv.Add(v);
            while (i > 0)
            {
                var p = (i - 1) >> 1;
                if (hk[p] <= d) break;
                hk[i] = hk[p];
                hv[i] = hv[p];
                i = p;
            }
            hk[i] = d;
            hv[i] = v;
        }
        (double, int) Pop()
        {
            var d = hk[0];
            var v = hv[0];
            var ld = hk[^1];
            var lv = hv[^1];
            hk.RemoveAt(hk.Count - 1);
            hv.RemoveAt(hv.Count - 1);
            var n = hk.Count;
            if (n > 0)
            {
                var i = 0;
                for (;;)
                {
                    var k = 2 * i + 1;
                    if (k >= n) break;
                    if (k + 1 < n && hk[k + 1] < hk[k]) k++;
                    if (hk[k] >= ld) break;
                    hk[i] = hk[k];
                    hv[i] = hv[k];
                    i = k;
                }
                hk[i] = ld;
                hv[i] = lv;
            }
            return (d, v);
        }
        cost[t] = 0;
        Push(0, t);
        while (hk.Count > 0)
        {
            var (d, v) = Pop();
            if (d > cost[v]) continue;
            if (d > maxCost) break;
            for (var k = g.Start[v]; k < g.Start[v + 1]; k++)
            {
                if (!g.In[k]) continue;
                int u = g.Nb[k], e = g.Ne[k];
                var nd = d + g.El[e] / (Kmh[g.Ek[e]] / 3.6);
                if (nd >= cost[u]) continue;
                cost[u] = nd;
                dist[u] = dist[v] + g.El[e];
                next[u] = v;
                Push(nd, u);
            }
        }
        return (cost, dist, next);
    }

    // one branch of node n over neighbour slot k: the nodes along the road up to about len metres
    private static (List<int> Pts, double Len) WalkArm(Graph g, int n, int k, double len)
    {
        var pts = new List<int> { n };
        int prev = n, cur = g.Nb[k];
        var acc = g.El[g.Ne[k]];
        pts.Add(cur);
        while (acc < len)
        {
            if (g.Degree(cur) != 2) break;
            var k0 = g.Start[cur];
            var nx = g.Nb[k0] == prev ? g.Nb[k0 + 1] : g.Nb[k0];
            if (nx == prev) break;
            acc += g.El[g.Ne[g.Nb[k0] == prev ? k0 + 1 : k0]];
            prev = cur;
            cur = nx;
            pts.Add(cur);
        }
        return (pts, acc);
    }

    private static At? PointAlong(Graph g, List<int> pts, double s)
    {
        double acc = 0;
        for (var i = 1; i < pts.Count; i++)
        {
            int a = pts[i - 1], b = pts[i];
            var l = JsMath.Hypot(g.Xs[b] - g.Xs[a], g.Ys[b] - g.Ys[a]);
            if (acc + l >= s)
            {
                var d = l != 0 ? l : 1;
                var t = (s - acc) / d;
                return new At(g.Xs[a] + (g.Xs[b] - g.Xs[a]) * t, g.Ys[a] + (g.Ys[b] - g.Ys[a]) * t, (g.Xs[b] - g.Xs[a]) / d, (g.Ys[b] - g.Ys[a]) / d);
            }
            acc += l;
        }
        return null;
    }

    private static double TurnDeg(double hx, double hy, double ex, double ey) =>
        M.Round(FdLibm.Atan2(hx * ey - hy * ex, hx * ex + hy * ey) * 180 / Math.PI);

    // the roundabouts: short loops of one-way edges (at most 400 m round)
    private static (int[] RingOf, List<Ring> Rings) FindRings(Graph g)
    {
        var ringOf = new int[g.N];
        Array.Fill(ringOf, -1);
        var rings = new List<Ring>();
        (int Count, int K) OutOne(int u)
        {
            int count = 0, first = -1;
            for (var k = g.Start[u]; k < g.Start[u + 1]; k++)
                if (g.Out[k] && !g.In[k])
                {
                    if (count++ == 0) first = k;
                }
            return (count, first);
        }
        for (var s = 0; s < g.N; s++)
        {
            if (ringOf[s] >= 0) continue;
            var o = OutOne(s);
            if (o.Count != 1) continue;
            var path = new List<int> { s };
            var cur = g.Nb[o.K];
            var acc = g.El[g.Ne[o.K]];
            var ok = false;
            for (var step = 0; step < 80 && acc < 400; step++)
            {
                if (cur == s) { ok = true; break; }
                if (ringOf[cur] >= 0) break;
                var oc = OutOne(cur);
                if (oc.Count != 1) break;
                path.Add(cur);
                acc += g.El[g.Ne[oc.K]];
                cur = g.Nb[oc.K];
            }
            if (!ok || path.Count < 3 || acc < 40) continue;
            double cx = 0, cy = 0;
            foreach (var n in path) { cx += g.Xs[n]; cy += g.Ys[n]; }
            var id = rings.Count;
            rings.Add(new Ring(path, cx / path.Count, cy / path.Count, acc));
            foreach (var n in path) ringOf[n] = id;
        }
        return (ringOf, rings);
    }

    private static Arm? MakeArm(Graph g, int n, int k, double cx, double cy)
    {
        var w = WalkArm(g, n, k, 400);
        var p = PointAlong(g, w.Pts, ArmProbe) ?? PointAlong(g, w.Pts, w.Len * 0.9);
        if (p is not { } at) return null;
        var l = JsMath.Hypot(at.X - cx, at.Y - cy);
        if (l == 0) l = 1;
        return new Arm(k, n, g.Out[k], g.In[k], g.Ek[g.Ne[k]], g.Ew[g.Ne[k]], (at.X - cx) / l, (at.Y - cy) / l, w.Pts, w.Len);
    }

    // decision points: a plain crossing (node) or a roundabout (ring), with their branches
    private static List<Point> DecisionPoints(Graph g, int[] ringOf, List<Ring> rings)
    {
        var found = new List<Point>();
        for (var n = 0; n < g.N; n++)
        {
            if (ringOf[n] >= 0 || g.Degree(n) < 3) continue;
            var arms = new List<Arm>();
            for (var k = g.Start[n]; k < g.Start[n + 1]; k++)
                if (MakeArm(g, n, k, g.Xs[n], g.Ys[n]) is { } arm) arms.Add(arm);
            int big = arms.Count(a => a.Kind is >= 1 and <= 4 && a.Kind != 2), mid = arms.Count(a => a.Kind == 5);
            if (big < 2 && !(big >= 1 && mid >= 1)) continue;
            if (arms.Any(a => a.Kind == 1)) continue; // a node on the motorway itself: its portals
            found.Add(new Point(g.Xs[n], g.Ys[n], n, -1, arms, 0));
        }
        for (var id = 0; id < rings.Count; id++)
        {
            var ring = rings[id];
            var arms = new List<Arm>();
            foreach (var n in ring.Nodes)
                for (var k = g.Start[n]; k < g.Start[n + 1]; k++)
                {
                    if (ringOf[g.Nb[k]] == id) continue;
                    if (MakeArm(g, n, k, ring.X, ring.Y) is { } arm) arms.Add(arm);
                }
            if (arms.Count < 3 || !arms.Any(a => a.Kind is >= 1 and <= 5)) continue;
            found.Add(new Point(ring.X, ring.Y, ring.Nodes[0], id, arms, ring.Len / (2 * Math.PI)));
        }
        return found;
    }

    // which branch of the point a route takes when it enters over `from`
    private static Arm? ExitArm(Graph g, int[] ringOf, Point p, int[] next, Arm? from)
    {
        if (p.Ring < 0)
        {
            var n = next[p.Node];
            return p.Arms.FirstOrDefault(a => g.Nb[a.K] == n && a.Out);
        }
        var cur = from!.N;
        for (var step = 0; step < 100; step++)
        {
            var nx = next[cur];
            if (nx < 0) return null;
            if (ringOf[nx] != p.Ring) return p.Arms.FirstOrDefault(a => a.N == cur && g.Nb[a.K] == nx && a.Out);
            cur = nx;
        }
        return null;
    }

    private static List<Hit> Pick(List<Hit> list)
    {
        // the nearest first, then the biggest destination further on (the city, a town, the biggest village)
        var byKm = list.OrderBy(h => h.Km).ThenBy(h => h.D.Name, StringComparer.Ordinal).ToList();
        var chosen = new List<Hit>();
        if (byKm.Count > 0) chosen.Add(byKm[0]);
        var far = list.Where(h => byKm.Count == 0 || !ReferenceEquals(h, byKm[0])).OrderBy(h => h.D.Rank).ThenByDescending(h => h.D.Pop).ThenBy(h => h.Km);
        foreach (var f in far)
        {
            if (chosen.Count >= PerArm) break;
            if (!chosen.Any(o => o.D.Name == f.D.Name)) chosen.Add(f);
        }
        return chosen.OrderBy(h => h.Km).ToList();
    }

    /// <summary>The content of wegwijzers.json.gz.</summary>
    /// <param name="roads">"roads" of provincie-roads.json.gz.</param>
    /// <param name="places">global.places of index-provincie.json: kind, name, x, y, pop.</param>
    public static Row Run(IEnumerable<IReadOnlyList<double>> roads, IReadOnlyList<Row> places)
    {
        var g = Build(roads);
        var (ringOf, rings) = FindRings(g);
        var points = DecisionPoints(g, ringOf, rings);
        // the destinations, each on the nearest node of a road (no motorway or slip road)
        var cells = new Dictionary<double, List<int>>();
        for (var n = 0; n < g.N; n++)
        {
            var ok = false;
            for (var k = g.Start[n]; k < g.Start[n + 1]; k++)
                if (g.Ek[g.Ne[k]] >= 3) { ok = true; break; }
            if (!ok) continue;
            var key = Math.Floor(g.Xs[n] / Cell) * 100003 + Math.Floor(g.Ys[n] / Cell);
            if (!cells.TryGetValue(key, out var list)) cells[key] = list = [];
            list.Add(n);
        }
        int Snap(double x, double y)
        {
            var best = -1;
            var bd = double.PositiveInfinity;
            for (var r = 0; r <= 6 && best < 0; r++)
                for (var i = -r; i <= r; i++)
                    for (var j = -r; j <= r; j++)
                    {
                        if (Math.Max(Math.Abs(i), Math.Abs(j)) != r) continue;
                        if (!cells.TryGetValue((Math.Floor(x / Cell) + i) * 100003 + Math.Floor(y / Cell) + j, out var list)) continue;
                        foreach (var n in list)
                        {
                            var d = JsMath.Hypot(g.Xs[n] - x, g.Ys[n] - y);
                            if (d < bd) { bd = d; best = n; }
                        }
                    }
            return bd < 1500 ? best : -1;
        }
        var dests = new List<Dest>();
        foreach (var p in places)
        {
            var kind = p.Str("kind");
            var rank = kind switch { "city" => 0, "town" => 1, "village" => 2, _ => -1 };
            var name = p.Str("name");
            if (rank < 0 || string.IsNullOrEmpty(name)) continue;
            double x = p.Dbl("x") ?? 0, y = p.Dbl("y") ?? 0;
            var n = Snap(x, y);
            if (n < 0) continue;
            dests.Add(new Dest(kind == "city" ? "Groningen" : name, kind!, rank, p.Dbl("pop") ?? 0, x, y, n));
        }
        var perPoint = points.Select(p => p.Arms.Select(_ => new List<Hit>()).ToArray()).ToArray();
        var index = new Dictionary<double, List<int>>();
        for (var i = 0; i < points.Count; i++)
        {
            var key = Math.Floor(points[i].X / 5000) * 1009 + Math.Floor(points[i].Y / 5000);
            if (!index.TryGetValue(key, out var list)) index[key] = list = [];
            list.Add(i);
        }
        foreach (var d in dests)
        {
            var reach = d.Rank == 0 ? City : d.Rank == 1 ? Town : Near;
            double c = Math.Ceiling(reach / 5000), cx = Math.Floor(d.X / 5000), cy = Math.Floor(d.Y / 5000);
            var candidates = new List<int>();
            for (var i = -c; i <= c; i++)
                for (var j = -c; j <= c; j++)
                {
                    if (!index.TryGetValue((cx + i) * 1009 + cy + j, out var list)) continue;
                    foreach (var pi in list)
                    {
                        var dd = JsMath.Hypot(points[pi].X - d.X, points[pi].Y - d.Y);
                        if (dd <= reach && dd >= MinAway) candidates.Add(pi);
                    }
                }
            if (candidates.Count == 0) continue;
            var t = Towards(g, d.Node, reach * 1.8 / (40 / 3.6));
            foreach (var pi in candidates)
            {
                var p = points[pi];
                if (p.Ring < 0)
                {
                    if (!double.IsFinite(t.Cost[p.Node])) continue;
                    if (ExitArm(g, ringOf, p, t.Next, null) is { } a) perPoint[pi][p.Arms.IndexOf(a)].Add(new Hit(d, t.Dist[p.Node] / 1000, -1));
                }
                else
                {
                    foreach (var entry in p.Arms)
                    {
                        if (!entry.In || !double.IsFinite(t.Cost[entry.N])) continue;
                        if (ExitArm(g, ringOf, p, t.Next, entry) is { } a) perPoint[pi][p.Arms.IndexOf(a)].Add(new Hit(d, t.Dist[entry.N] / 1000, entry.K));
                    }
                }
            }
        }
        // an advance board and a confirmation board only stand outside the built-up area
        static double Built(string? kind) => kind switch { "city" => 2600, "town" => 900, "village" => 420, _ => 0 };
        var built = places.Where(p => Built(p.Str("kind")) > 0).ToList();
        bool InBuilt(double x, double y) => built.Any(p =>
        {
            var r = Built(p.Str("kind"));
            double px = p.Dbl("x") ?? 0, py = p.Dbl("y") ?? 0;
            return Math.Abs(px - x) < r && Math.Abs(py - y) < r && JsMath.Hypot(px - x, py - y) < r;
        });

        var boards = new List<Board>();
        for (var pi = 0; pi < points.Count; pi++)
        {
            var p = points[pi];
            foreach (var entry in p.Arms)
            {
                if (!entry.In || entry.Kind == 7 || entry.Len < 30) continue;
                double hx = -entry.Dx, hy = -entry.Dy;
                var panels = new List<Panel>();
                var used = new HashSet<string>();
                for (var ai = 0; ai < p.Arms.Count; ai++)
                {
                    var a = p.Arms[ai];
                    if (ReferenceEquals(a, entry) || !a.Out) continue;
                    var list = perPoint[pi][ai].Where(h => h.From == -1 || h.From == entry.K).ToList();
                    if (list.Count == 0) continue;
                    var deg = TurnDeg(hx, hy, a.Dx, a.Dy);
                    if (Math.Abs(deg) > 165 && p.Ring < 0) continue; // back where you came from
                    var lines = Pick(list).Where(h => !used.Contains(h.D.Name)).ToList();
                    foreach (var l in lines) used.Add(l.D.Name);
                    if (lines.Count > 0) panels.Add(new Panel(deg, lines.Select(l => new Line(l.D.Name, JsMath.Round(l.Km * 10) / 10)).ToList()));
                }
                if (panels.Count == 0) continue;
                // straight on first, then left, then right
                static int Side(double deg) => Math.Abs(deg) < 30 ? 0 : deg < 0 ? 1 : 2;
                panels = panels.OrderBy(q => Side(q.Deg)).ThenBy(q => q.Deg).ToList();
                // one line per branch first, then the second lines while there is room
                var shown = panels.Select(q => q with { Lines = q.Lines.Take(1).ToList() }).Take(MaxLines).ToList();
                var room = MaxLines - shown.Count;
                for (var i = 0; i < shown.Count && room > 0; i++)
                    if (panels[i].Lines.Count > 1) { shown[i].Lines.Add(panels[i].Lines[1]); room--; }
                var kind = p.Ring >= 0 ? "K-plattegrond" : "K7";
                var before = p.Ring >= 0 ? (p.R != 0 ? p.R : 15) + 30 : Before + entry.W / 2;
                if (PointAlong(g, entry.Pts, Math.Min(before, entry.Len - 5)) is not { } at) continue;
                var off = entry.W / 2 + 1.6;
                boards.Add(new Board(kind, hx, hy, at, off, shown));
                if (entry.Kind <= 4 && entry.Len >= Pre + 20
                    && PointAlong(g, entry.Pts, Pre) is { } pre && !InBuilt(pre.X, pre.Y))
                    boards.Add(new Board(p.Ring >= 0 ? "K-plattegrond" : "K6", hx, hy, pre, off, shown.Select(q => q with { Lines = q.Lines.Take(2).ToList() }).ToList()));
            }
            // confirmation boards: 150 m past the crossing on every main branch, with the places that way
            for (var ai = 0; ai < p.Arms.Count; ai++)
            {
                var a = p.Arms[ai];
                if (!a.Out || a.Kind > 4 || a.Len < Post + 20) continue;
                var list = perPoint[pi][ai].Where(h => h.From == -1).ToList();
                if (list.Count == 0) continue;
                var seen = new HashSet<string>();
                var lines = list.OrderBy(h => h.Km).Where(h => seen.Add(h.D.Name)).Take(3).ToList();
                if (PointAlong(g, a.Pts, Post) is not { } at || InBuilt(at.X, at.Y)) continue;
                boards.Add(new Board("K7-bevestiging", at.Ux, at.Uy, at, a.W / 2 + 1.6,
                    [new Panel(0, lines.Select(l => new Line(l.D.Name, JsMath.Round((l.Km - Post / 1000) * 10) / 10)).ToList())]));
            }
        }

        var names = new List<object?>();
        var nameIndex = new Dictionary<string, int>(StringComparer.Ordinal);
        double Name(string n)
        {
            if (!nameIndex.TryGetValue(n, out var i)) { i = names.Count; nameIndex[n] = i; names.Add(n); }
            return i;
        }
        var encoded = new List<object?>();
        foreach (var b in boards)
        {
            // right of the direction of travel h is (-hy, hx)
            var x = JsMath.Round((b.At.X - b.Hy * b.Off) * 10) / 10;
            var y = JsMath.Round((b.At.Y + b.Hx * b.Off) * 10) / 10;
            var a = M.Round(FdLibm.Atan2(b.Hy, b.Hx) * 1000) / 1000;
            var panels = new List<object?>();
            foreach (var q in b.Panels)
            {
                var row = new List<object?> { q.Deg };
                foreach (var l in q.Lines)
                {
                    row.Add(Name(l.N));
                    row.Add(M.Round(l.Km * 10));
                }
                panels.Add(row);
            }
            encoded.Add(new List<object?> { (double)Array.IndexOf(Kinds, b.Kind), M.Round(x * 10), M.Round(y * 10), M.Round(a * 1000), panels });
        }
        return new Row { ["v"] = 1.0, ["names"] = names, ["boards"] = encoded };
    }

    private static List<IReadOnlyList<double>> Roads(Row net) => ((List<object?>)net["roads"]!)
        .Select(e => e as IReadOnlyList<double> ?? ((List<object?>)e!).Select(v => (double)v!).ToArray()).ToList();

    private static Row Compute(string world)
    {
        var net = (Row)Json.ReadGzip(Path.Combine(world, "provincie-roads.json.gz"))!;
        var index = (Row)Json.Parse(File.ReadAllBytes(Path.Combine(world, "index-provincie.json")))!;
        var places = ((List<object?>)((Row)index["global"]!)["places"]!).Cast<Row>().ToList();
        return Run(Roads(net), places);
    }

    /// <summary>`wayfinding &lt;world&gt;`: writes wegwijzers.json.gz into the world.</summary>
    public static int Write(string world, string output)
    {
        var data = Compute(world);
        using var file = File.Create(Path.Combine(output, "wegwijzers.json.gz"));
        using var gzip = new System.IO.Compression.GZipStream(file, System.IO.Compression.CompressionLevel.SmallestSize);
        gzip.Write(System.Text.Encoding.UTF8.GetBytes(Js.Stringify(data)));
        Console.WriteLine($"wegwijzers: {((List<object?>)data["boards"]!).Count} borden");
        return 0;
    }

    /// <summary>Against the wegwijzers.json.gz that build_wegwijzers.mjs writes for the same world.</summary>
    public static int Verify(string world, string reference)
    {
        var mine = Js.Stringify(Compute(world));
        using var gzip = new System.IO.Compression.GZipStream(File.OpenRead(reference), System.IO.Compression.CompressionMode.Decompress);
        var theirs = new StreamReader(gzip).ReadToEnd();
        var boards = ((List<object?>)((Row)Json.ReadGzip(reference)!)["boards"]!).Count;
        if (mine == theirs && boards > 0)
        {
            Console.WriteLine($"wayfinding: {boards} boards, identical");
            return 0;
        }
        var at = 0;
        while (at < Math.Min(mine.Length, theirs.Length) && mine[at] == theirs[at]) at++;
        var from = Math.Max(0, at - 100);
        Console.WriteLine($"wayfinding differs at {at} ({mine.Length} against {theirs.Length})\n c#: {mine[from..Math.Min(mine.Length, at + 100)]}\n js: {theirs[from..Math.Min(theirs.Length, at + 100)]}");
        return 1;
    }
}
