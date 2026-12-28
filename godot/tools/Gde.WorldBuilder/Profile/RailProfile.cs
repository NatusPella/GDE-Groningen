namespace Gde.WorldBuilder.Profile;

internal sealed record Platform(double[][] Pts, int Layer, object? Ref = null);
internal sealed record RailStop(double S, bool Offmap);
internal sealed record RailRoute(double[][] Pts, List<RailStop> Stops);

internal sealed class RailData
{
    public List<Way> Rails = [];
    public List<Way> Roads = [];
    public List<(double X, double Y, double H, double Plateau, double Ramp)> RailLifts = [];
    public List<(double X, double Y)> LevelCrossings = [];
    public List<Platform> RailPlatforms = [];
    public List<RailRoute> RailRoutes = [];
}

internal sealed class RailSolution
{
    public readonly OrderedDictionary<Way, double[]> Rails = [];
    public readonly Dictionary<Way, (double[][] Pts, int[] Seg)> Pts = [];
    public readonly List<(double X, double Y, double Z, double Need)> Shortfall = [];
    public int Nodes, Networks, ExceptionalEdges, Lc, Platform, Under, Over;
}

/// <summary>The track profile: game/js/railprofile.js and the solver of scripts/world/railprofile.mjs.</summary>
internal static class RailProfile
{
    private const double Grade = 0.0125, GradeMax = 0.025, Radius = 5000, RadiusMin = 2000, LcPin = 8, LcZone = 30, PlatformHalf = 70;
    private const double Step = 10, TwinD = 6, ExceptReach = 900, PlatformTrack = 6;

    /// <summary>Who goes over where a road crosses segment i of the track: "road" or "rail".</summary>
    public static string OverAtRailCrossing(double[]? ly, int i, Way road)
    {
        var rl = ly is { Length: > 0 } ? M.Int(ly[Math.Min(i, ly.Length - 1)]) : 0;
        var ro = road.Layer != 0 ? road.Layer : (road.Bridge ? 1 : 0) - (road.Tunnel ? 1 : 0);
        return ro > rl ? "road" : "rail";
    }

    /// <summary>(x, y) to the track height: the solved profile when the rails carry one, else the radial lifts.</summary>
    public static Func<double, double, double> HeightFn(IReadOnlyList<Way> rails, IReadOnlyList<(double X, double Y, double H, double Plateau, double Ramp)> lifts)
    {
        var grid = new Cells<(double Ax, double Ay, double Bx, double By, double Za, double Zb)>(32);
        var any = false;
        foreach (var r in rails)
        {
            var p = r.Pts;
            var z = r.Z;
            if (z is null || z.Length != p.Length || !z.Any(q => Math.Abs(q) > 0.005)) continue;
            any = true;
            for (var i = 0; i < p.Length - 1; i++)
                grid.AddBox(Math.Min(p[i][0], p[i + 1][0]) - 4, Math.Min(p[i][1], p[i + 1][1]) - 4,
                    Math.Max(p[i][0], p[i + 1][0]) + 4, Math.Max(p[i][1], p[i + 1][1]) + 4,
                    (p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], z[i], z[i + 1]));
        }
        if (any)
            return (x, y) =>
            {
                double bd = 3.5 * 3.5, bz = 0;
                foreach (var g in grid.At(x, y) ?? [])
                {
                    double dx = g.Bx - g.Ax, dy = g.By - g.Ay, l2 = dx * dx + dy * dy;
                    if (!(l2 > 0)) l2 = 1e-9;
                    var t = M.Clamp01(((x - g.Ax) * dx + (y - g.Ay) * dy) / l2);
                    double ex = g.Ax + dx * t - x, ey = g.Ay + dy * t - y, d = ex * ex + ey * ey;
                    if (d < bd) { bd = d; bz = g.Za + (g.Zb - g.Za) * t; }
                }
                return bz;
            };
        return lifts.Count > 0 ? (x, y) => LiftZ(lifts, x, y) : static (_, _) => 0;
    }

    /// <summary>The radial rail lifts of a map without a profile (elevation.js railLiftZ).</summary>
    public static double LiftZ(IReadOnlyList<(double X, double Y, double H, double Plateau, double Ramp)> lifts, double x, double y)
    {
        double z = 0;
        foreach (var l in lifts)
        {
            var d = M.Hypot(l.X - x, l.Y - y);
            if (d >= l.Plateau + l.Ramp) continue;
            var t = Math.Max(0, (d - l.Plateau) / l.Ramp);
            var h = l.H * (1 - t * t * (3 - 2 * t));
            if (h > z) z = h;
        }
        return z;
    }

    // vertices every `step` m at most; seg[k]: the source segment of segment k
    private static (double[][] Pts, int[] Seg) Densify(double[][] p, double step)
    {
        var dense = new List<double[]> { p[0] };
        var seg = new List<int>();
        for (var i = 0; i < p.Length - 1; i++)
        {
            double[] a = p[i], b = p[i + 1];
            double len = M.Hypot(b[0] - a[0], b[1] - a[1]), n = Math.Max(1, Math.Ceiling(len / step));
            for (var k = 1; k < n; k++)
            {
                dense.Add([M.Round((a[0] + (b[0] - a[0]) * k / n) * 100) / 100, M.Round((a[1] + (b[1] - a[1]) * k / n) * 100) / 100]);
                seg.Add(i);
            }
            dense.Add(b);
            seg.Add(i);
        }
        return (dense.ToArray(), seg.ToArray());
    }

    private static bool NearPolygon(double[][] p, double x, double y, double d)
    {
        var inside = false;
        for (int i = 0, j = p.Length - 1; i < p.Length; j = i++)
            if (p[i][1] > y != p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
        if (inside) return true;
        for (var i = 0; i < p.Length; i++)
        {
            double[] a = p[i], b = p[(i + 1) % p.Length];
            double dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
            if (!(l2 > 0)) l2 = 1;
            var t = M.Clamp01(((x - a[0]) * dx + (y - a[1]) * dy) / l2);
            if (M.Hypot(a[0] + dx * t - x, a[1] + dy * t - y) < d) return true;
        }
        return false;
    }

    private static double[] World(Row geometry)
    {
        var (x, y) = RdNew.WgsToWorld((double)geometry["lat"]!, (double)geometry["lon"]!);
        return [x, y];
    }

    private static List<Row>? Geometry(Row e) => (e.Get("geometry") as List<object?>)?.Cast<Row>().ToList();

    private static int TagInt(string? v) => Js.ParseInt(v ?? "") is var n && double.IsFinite(n) ? (int)n : 0;

    /// <summary>The railway=platform areas of the OSM elements, in the world frame.</summary>
    public static List<Platform> PlatformsFrom(IEnumerable<Row> elements)
    {
        var platforms = new List<Platform>();
        foreach (var e in elements)
        {
            var tags = e.Get("tags") as Row;
            if (e.Str("type") != "way" || Geometry(e) is not { } g || tags.Str("railway") != "platform") continue;
            var pts = g.Select(q => World(q).Select(v => M.Round(v * 100) / 100).ToArray()).ToList();
            if (pts.Count > 2 && pts[0][0] == pts[^1][0] && pts[0][1] == pts[^1][1]) pts.RemoveAt(pts.Count - 1);
            var r = tags.Get("ref");
            platforms.Add(new Platform(pts.ToArray(), TagInt(tags.Str("layer")), Js.Truthy(r) ? r : null));
        }
        return platforms;
    }

    /// <summary>The OSM tags of each rail row, matched by geometry: ly, el. Returns how many matched.</summary>
    public static int MatchRailTags(IReadOnlyList<Row> rails, IEnumerable<Row> elements)
    {
        var ways = elements.Where(e => e.Str("type") == "way" && Geometry(e) is not null && (e.Get("tags") as Row).Str("railway") == "rail")
            .Select(e => (Tags: (Row)e["tags"]!, P: Geometry(e)!.Select(World).ToArray())).ToList();
        const double cell = 40;
        var grid = new Cells<(int W, int I)>(cell);
        for (var wi = 0; wi < ways.Count; wi++)
        {
            var p = ways[wi].P;
            for (var i = 0; i < p.Length - 1; i++)
                grid.AddBox(Math.Min(p[i][0], p[i + 1][0]), Math.Min(p[i][1], p[i + 1][1]),
                    Math.Max(p[i][0], p[i + 1][0]), Math.Max(p[i][1], p[i + 1][1]), (wi, i));
        }
        static double LayerOf(Row t)
        {
            var l = TagInt(t.Str("layer"));
            if (l != 0) return l;
            bool On(string k) => t.Str(k) is { Length: > 0 } v && v != "no";
            return (On("bridge") ? 1 : 0) - (On("tunnel") ? 1 : 0);
        }
        var matched = 0;
        foreach (var r in rails)
        {
            var votes = new OrderedDictionary<int, double>();
            var p = (double[][])r["pts"]!;
            var ly = new List<double>();
            for (var i = 0; i < p.Length - 1; i++)
            {
                var len = M.Hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
                double x = (p[i][0] + p[i + 1][0]) / 2, y = (p[i][1] + p[i + 1][1]) / 2;
                var best = -1;
                var bd = 1.5;
                foreach (var (w, j) in grid.At(x, y) ?? [])
                {
                    var q = ways[w].P;
                    double dx = q[j + 1][0] - q[j][0], dy = q[j + 1][1] - q[j][1], l2 = dx * dx + dy * dy;
                    if (!(l2 > 0)) l2 = 1;
                    var t = M.Clamp01(((x - q[j][0]) * dx + (y - q[j][1]) * dy) / l2);
                    var d = M.Hypot(q[j][0] + dx * t - x, q[j][1] + dy * t - y);
                    if (d < bd) { bd = d; best = w; }
                }
                if (best >= 0) votes[best] = votes.GetValueOrDefault(best) + len;
                ly.Add(best >= 0 ? LayerOf(ways[best].Tags) : 0);
            }
            if (votes.Count == 0) continue;
            var tags = ways[votes.OrderByDescending(v => v.Value).First().Key].Tags;
            if (ly.Any(q => q != 0)) r["ly"] = ly.ToArray(); else r.Remove("ly");
            r.Remove("layer");
            if (tags.Str("electrified") == "contact_line") r["el"] = 1.0; else r.Remove("el");
            matched++;
        }
        return matched;
    }

    private static (Func<double, double[]> At, double Len) Sampler(double[][] p)
    {
        var s = new double[p.Length];
        for (var i = 1; i < p.Length; i++) s[i] = s[i - 1] + M.Hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
        double[] At(double at)
        {
            if (at <= 0) return p[0];
            if (at >= s[^1]) return p[^1];
            int lo = 0, hi = s.Length - 1;
            while (hi - lo > 1) { var m = (lo + hi) >> 1; if (s[m] <= at) lo = m; else hi = m; }
            var t = (at - s[lo]) / (s[hi] - s[lo] != 0 ? s[hi] - s[lo] : 1);
            return [p[lo][0] + (p[hi][0] - p[lo][0]) * t, p[lo][1] + (p[hi][1] - p[lo][1]) * t];
        }
        return (At, s[^1]);
    }

    // the road surface height under (x, y): the nearest road whose ribbon covers it
    private static double RoadZNear(IEnumerable<Way> roads, double x, double y)
    {
        double bd = double.PositiveInfinity, bz = 0;
        foreach (var r in roads)
        {
            var p = r.Pts;
            for (var i = 0; i < p.Length - 1; i++)
            {
                double dx = p[i + 1][0] - p[i][0], dy = p[i + 1][1] - p[i][1], l2 = dx * dx + dy * dy;
                if (!(l2 > 0)) l2 = 1;
                var t = M.Clamp01(((x - p[i][0]) * dx + (y - p[i][1]) * dy) / l2);
                var d = M.Hypot(p[i][0] + dx * t - x, p[i][1] + dy * t - y);
                if (d < r.Width / 2 + 1 && d < bd) { bd = d; bz = RoadNet.ZAlong(r, i, t); }
            }
        }
        return bz;
    }

    public static RailSolution Solve(RailData data, Func<double, double, double>? terrain = null, int iters = 400)
    {
        terrain ??= static (_, _) => 0;
        var rails = data.Rails;
        var roads = data.Roads;
        var lifts = data.RailLifts;
        var lcs = data.LevelCrossings;
        var segs = new List<int[]>();
        var views = rails.Select(r =>
        {
            var (pts, seg) = Densify(r.Pts, Step);
            segs.Add(seg);
            var row = new Row { ["pts"] = pts };
            if (r.Ly is { } ly) row["ly"] = seg.Select(i => ly[i]).ToArray();
            return new Way(row, rail: true);
        }).ToList();
        // nodes
        var nodes = new Dictionary<double, int>();
        var ids = new List<(double X, double Y)>();
        var degrees = new List<int>();
        var of = views.Select(v => v.Pts.Select(p =>
        {
            var k = RoadNet.NodeKey(p);
            if (!nodes.TryGetValue(k, out var n)) { n = ids.Count; nodes[k] = n; ids.Add((p[0], p[1])); degrees.Add(0); }
            return n;
        }).ToArray()).ToList();
        var count = ids.Count;
        foreach (var a in of) foreach (var n in a) degrees[n]++;
        // networks (union-find)
        var parent = Enumerable.Range(0, count).ToArray();
        int Find(int i) { while (parent[i] != i) i = parent[i] = parent[parent[i]]; return i; }
        foreach (var a in of)
            for (var i = 1; i < a.Length; i++) { int x = Find(a[0]), y = Find(a[i]); if (x != y) parent[x] = y; }
        var ter = ids.Select(n => terrain(n.X, n.Y)).ToArray();
        var ngrid = new Cells<int>(25);
        for (var i = 0; i < count; i++) ngrid.Add(Math.Floor(ids[i].X / 25), Math.Floor(ids[i].Y / 25), i);
        List<int> NodesNear(double x, double y, double r)
        {
            var near = new List<int>();
            for (var gx = Math.Floor((x - r) / 25); gx <= Math.Floor((x + r) / 25); gx++)
                for (var gy = Math.Floor((y - r) / 25); gy <= Math.Floor((y + r) / 25); gy++)
                    if (ngrid.Map.TryGetValue((gx, gy), out var list))
                        foreach (var i in list) if (M.Hypot(ids[i].X - x, ids[i].Y - y) <= r) near.Add(i);
            return near;
        }
        double[] pin = Filled(count, double.NaN), lb = Filled(count, double.NegativeInfinity), ub = Filled(count, double.PositiveInfinity);
        var sol = new RailSolution();
        // level crossings: the road's height
        foreach (var c in lcs)
        {
            var near = roads.Where(r => r.Cat != "foot" && r.Pts.Any(p => M.Hypot(p[0] - c.X, p[1] - c.Y) < 60)).ToList();
            var h = RoadZNear(near, c.X, c.Y);
            foreach (var n in NodesNear(c.X, c.Y, LcPin)) { pin[n] = h + ter[n]; sol.Lc++; }
        }
        // platforms: the track along a platform is level
        var platforms = data.RailPlatforms;
        var groups = new List<(List<int> Members, bool Raised)>();
        foreach (var pl in platforms)
        {
            double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
            foreach (var p in pl.Pts) { x0 = Math.Min(x0, p[0]); y0 = Math.Min(y0, p[1]); x1 = Math.Max(x1, p[0]); y1 = Math.Max(y1, p[1]); }
            double cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, reach = M.Hypot(x1 - x0, y1 - y0) / 2 + PlatformTrack;
            var members = NodesNear(cx, cy, reach).Where(n => NearPolygon(pl.Pts, ids[n].X, ids[n].Y, PlatformTrack)).ToList();
            if (members.Count > 0) groups.Add((members, pl.Layer > 0));
        }
        // stops without a mapped platform: level on the terrain round the stop
        foreach (var route in data.RailRoutes)
        {
            var smp = Sampler(route.Pts);
            foreach (var st in route.Stops)
            {
                if (st.Offmap) continue;
                var at = smp.At(st.S);
                if (platforms.Any(pl => NearPolygon(pl.Pts, at[0], at[1], 60))) continue;
                var members = new List<int>();
                for (var s = st.S - PlatformHalf; s <= st.S + PlatformHalf; s += 5)
                {
                    var q = smp.At(s);
                    members.AddRange(NodesNear(q[0], q[1], 6));
                }
                groups.Add((members, false));
            }
        }
        // roads crossing the track away from a level crossing (found on the rails' own vertices)
        var srcItems = rails.Select(r =>
        {
            var row = new Row { ["pts"] = r.Pts };
            if (r.Ly is { } ly) row["ly"] = ly;
            return new Way(row, rail: true);
        }).ToList();
        var srcIndex = new Dictionary<Way, int>();
        for (var i = 0; i < srcItems.Count; i++) srcIndex[srcItems[i]] = i;
        var crossings = RoadNet.PlanCrossings(srcItems.Concat(roads).ToList(), (a, b) => a.Rail != b.Rail && (a.Rail ? b : a).Cat != "foot")
            .Select(c => c.A.Rail
                ? (Rail: c.A, I: c.I, Road: c.B, c.X, c.Y, ZRoad: RoadNet.ZAlong(c.B, c.J, c.U))
                : (Rail: c.B, I: c.J, Road: c.A, c.X, c.Y, ZRoad: RoadNet.ZAlong(c.A, c.I, c.T)))
            .Where(c => !lcs.Any(l => M.Hypot(l.X - c.X, l.Y - c.Y) < LcZone)).ToList();
        bool LiftAt(double x, double y) => lifts.Any(l => M.Hypot(l.X - x, l.Y - y) < Math.Max(20, l.Plateau + 8));
        var members_ = new Dictionary<int, HashSet<int>>();
        foreach (var c in crossings)
        {
            var r = c.Road;
            var vi = srcIndex[c.Rail];
            if (!members_.TryGetValue(vi, out var own)) members_[vi] = own = of[vi].ToHashSet();
            var near = NodesNear(c.X, c.Y, r.Width / 2 + 3).Where(own.Contains).ToList();
            if (c.ZRoad > 3 || OverAtRailCrossing(c.Rail.Ly, c.I, r) == "road" || RoadNet.GradeOrder(r) < 0)
            {
                var cap = c.ZRoad > 3 ? c.ZRoad - RoadNet.ClearanceUnder(c.Rail) : 0;
                foreach (var n in near) ub[n] = Math.Min(ub[n], cap + ter[n]);
                sol.Under++;
            }
            else if (RoadNet.IsCar(r.Cat) || LiftAt(c.X, c.Y))
            {
                var need = c.ZRoad + RoadNet.ClearanceUnder(r);
                if (need <= 0.05) continue;
                foreach (var n in near) lb[n] = Math.Max(lb[n], need + ter[n]);
                sol.Over++;
            }
        }
        // tracks side by side share one formation
        var viewOf = new int[count];
        Array.Fill(viewOf, -1);
        for (var vi = 0; vi < of.Count; vi++) foreach (var n in of[vi]) viewOf[n] = viewOf[n] == -1 ? vi : viewOf[n];
        var twins = new List<(int A, int B)>();
        for (var n = 0; n < count; n++)
            foreach (var m in NodesNear(ids[n].X, ids[n].Y, TwinD))
                if (m > n && viewOf[m] != viewOf[n]) twins.Add((n, m));
        for (var round = 0; round < 4; round++)
            foreach (var (a, b) in twins)
            {
                double l = Math.Max(lb[a], lb[b]), u = Math.Min(ub[a], ub[b]);
                lb[a] = lb[b] = l;
                ub[a] = ub[b] = u;
            }
        var z = new double[count];
        void PairTwins()
        {
            foreach (var (a, b) in twins)
            {
                bool pa = !double.IsNaN(pin[a]), pb = !double.IsNaN(pin[b]);
                if (pa && pb) continue;
                if (pa) z[b] = z[a]; else if (pb) z[a] = z[b]; else z[a] = z[b] = (z[a] + z[b]) / 2;
            }
        }
        foreach (var g in groups)
        {
            var lo = double.NegativeInfinity;
            foreach (var n in g.Members) lo = Math.Max(lo, lb[n] - ter[n]);
            var level = g.Raised && double.IsFinite(lo) ? lo : 0;
            foreach (var n in g.Members) if (double.IsNaN(pin[n])) { pin[n] = level + ter[n]; sol.Platform++; }
        }
        // edges and curve triples
        var edges = new List<(int A, int B, double L)>();
        var pairs = new List<(int A, int B, int C, double La, double Lc)>();
        for (var vi = 0; vi < views.Count; vi++)
        {
            var a = of[vi];
            var p = views[vi].Pts;
            for (var i = 0; i < a.Length - 1; i++)
            {
                var len = M.Hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
                if (len > 1e-3 && a[i] != a[i + 1]) edges.Add((a[i], a[i + 1], len));
            }
            for (var i = 1; i < a.Length - 1; i++)
            {
                double la = M.Hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), lc = M.Hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
                if (la > 0.5 && lc > 0.5) pairs.Add((a[i - 1], a[i], a[i + 1], la, lc));
            }
        }
        // through a joint of exactly two rail ends the curve carries on
        var endNb = new OrderedDictionary<int, List<(int N, double L)>>();
        for (var vi = 0; vi < views.Count; vi++)
        {
            var a = of[vi];
            var p = views[vi].Pts;
            foreach (var (i, j) in new[] { (0, 1), (a.Length - 1, a.Length - 2) })
            {
                if (j < 0 || j >= a.Length) continue;
                var len = M.Hypot(p[j][0] - p[i][0], p[j][1] - p[i][1]);
                if (!endNb.TryGetValue(a[i], out var list)) endNb[a[i]] = list = [];
                list.Add((a[j], len));
            }
        }
        foreach (var (n, nb) in endNb)
            if (nb.Count == 2 && degrees[n] == 2 && nb[0].L > 0.5 && nb[1].L > 0.5) pairs.Add((nb[0].N, n, nb[1].N, nb[0].L, nb[1].L));

        // grade per edge and curve limit per triple, exceptional near a shortfall
        var gEdge = Filled(edges.Count, Grade);
        var kPair = Filled(pairs.Count, 1 / Radius);
        var adj = new List<int>[count];
        for (var n = 0; n < count; n++) adj[n] = [];
        for (var e = 0; e < edges.Count; e++) { adj[edges[e].A].Add(e); adj[edges[e].B].Add(e); }

        double[] Envelope(double[] bound, double sign)
        {
            var val = Filled(count, double.NegativeInfinity);
            var heap = new MaxHeap<int>();
            for (var n = 0; n < count; n++)
                if (double.IsFinite(bound[n])) { val[n] = bound[n] * sign; heap.Push(val[n], n); }
            while (heap.Count > 0)
            {
                var (v, n) = heap.Pop();
                if (v < val[n] - 1e-9) continue;
                foreach (var e in adj[n])
                {
                    var (a, b, len) = edges[e];
                    var m = a == n ? b : a;
                    var w = v - gEdge[e] * len;
                    if (w > val[m] + 1e-9) { val[m] = w; heap.Push(w, m); }
                }
            }
            return val.Select(v => double.IsNegativeInfinity(v) ? sign * double.NegativeInfinity : v * sign).ToArray();
        }
        double[] Upper() { double[] u = [.. ub]; for (var n = 0; n < count; n++) if (!double.IsNaN(pin[n])) u[n] = Math.Min(u[n], pin[n]); return u; }
        double[] Lower() { double[] l = [.. lb]; for (var n = 0; n < count; n++) if (!double.IsNaN(pin[n])) l[n] = Math.Max(l[n], pin[n]); return l; }
        var shortfall = new List<int>();
        void Curves(bool hard)
        {
            for (var p = 0; p < pairs.Count; p++)
            {
                var (a, b, c, la, lc) = pairs[p];
                double d = (z[c] - z[b]) / lc - (z[b] - z[a]) / la, lim = kPair[p] * (la + lc) / 2;
                if (Math.Abs(d) <= lim) continue;
                var ex = d - M.Sign(d) * lim;
                if (!hard)
                {
                    double wa = 1 / la, wb = -(1 / la + 1 / lc), wc = 1 / lc, s2 = wa * wa + wb * wb + wc * wc;
                    z[a] -= ex * wa / s2;
                    z[b] -= ex * wb / s2;
                    z[c] -= ex * wc / s2;
                }
                else
                {
                    double fa = double.IsNaN(pin[a]) ? 1 : 0, fb = double.IsNaN(pin[b]) ? 1 : 0, fc = double.IsNaN(pin[c]) ? 1 : 0;
                    double wa = fa / la, wb = -fb * (1 / la + 1 / lc), wc = fc / lc, s2 = wa * wa + wb * wb + wc * wc;
                    if (s2 == 0 || double.IsNaN(s2)) continue;
                    var w = 1.7 * ex / s2;
                    z[a] -= w * wa;
                    z[b] -= w * wb;
                    z[c] -= w * wc;
                }
            }
        }
        void Grades(bool hard)
        {
            for (var e = 0; e < edges.Count; e++)
            {
                var (a, b, len) = edges[e];
                double m = gEdge[e] * len, d = z[b] - z[a];
                if (Math.Abs(d) <= m) continue;
                var ex = (Math.Abs(d) - m) * M.Sign(d);
                if (!hard) { z[a] += ex / 2; z[b] -= ex / 2; continue; }
                bool fa = double.IsNaN(pin[a]), fb = double.IsNaN(pin[b]);
                if (fa && fb) { z[a] += ex / 2; z[b] -= ex / 2; }
                else if (fa) z[a] += ex;
                else if (fb) z[b] -= ex;
            }
        }
        void SolveOnce()
        {
            double[] u = Envelope(Upper(), -1), lw = Envelope(Lower(), 1);
            for (var n = 0; n < count; n++) z[n] = Math.Min(u[n], Math.Max(lw[n], ter[n]));
            for (var it = 0; it < iters; it++)
            {
                Curves(false);
                Grades(false);
                PairTwins();
                for (var n = 0; n < count; n++)
                {
                    if (!double.IsNaN(pin[n])) { z[n] = pin[n]; continue; }
                    var l = Math.Min(u[n], Math.Max(lw[n], double.NegativeInfinity));
                    if (z[n] < l) z[n] = l;
                    if (z[n] > u[n]) z[n] = u[n];
                }
            }
            // a last pass that enforces the curves, the grade and the hard bounds only
            for (var it = 0; it < 1500; it++)
            {
                Curves(true);
                PairTwins();
                for (var n = 0; n < count; n++) if (double.IsNaN(pin[n]) && z[n] < Math.Min(lb[n], u[n])) z[n] = Math.Min(lb[n], u[n]);
                Grades(true);
                for (var n = 0; n < count; n++)
                    if (!double.IsNaN(pin[n])) z[n] = pin[n]; else if (z[n] > u[n]) z[n] = u[n];
            }
            // and the grade alone last
            for (var it = 0; it < 200; it++) Grades(true);
            shortfall.Clear();
            for (var n = 0; n < count; n++) if (double.IsFinite(lb[n]) && z[n] < lb[n] - 0.05) shortfall.Add(n);
        }
        SolveOnce();
        if (shortfall.Count > 0)
        {
            var at = shortfall.Select(n => ids[n]).ToList();
            bool NearShort(int n) => at.Any(q => M.Hypot(ids[n].X - q.X, ids[n].Y - q.Y) < ExceptReach);
            for (var e = 0; e < edges.Count; e++)
                if (NearShort(edges[e].A) || NearShort(edges[e].B)) { gEdge[e] = GradeMax; sol.ExceptionalEdges++; }
            for (var p = 0; p < pairs.Count; p++) if (NearShort(pairs[p].B)) kPair[p] = 1 / RadiusMin;
            SolveOnce();
        }
        for (var vi = 0; vi < views.Count; vi++)
        {
            var zs = of[vi].Select(n => M.Round((z[n] - ter[n]) * 100) / 100).ToArray();
            if (zs.All(q => Math.Abs(q) < 0.01)) continue;
            sol.Rails[rails[vi]] = zs;
            sol.Pts[rails[vi]] = (views[vi].Pts, segs[vi]);
        }
        var nets = new HashSet<int>();
        for (var n = 0; n < count; n++) nets.Add(Find(n));
        sol.Shortfall.AddRange(shortfall.Select(n => (M.Round(ids[n].X), M.Round(ids[n].Y), z[n] - ter[n], lb[n] - ter[n])));
        sol.Nodes = count;
        sol.Networks = nets.Count;
        return sol;
    }

    /// <summary>rail.z and the new points into the rows; a rail that ends up flat loses its z.</summary>
    public static int Apply(RailData data, RailSolution sol)
    {
        var changed = 0;
        foreach (var r in data.Rails)
        {
            if (!sol.Rails.TryGetValue(r, out var zs))
            {
                if (r.Z is not null) { r.Z = null; changed++; }
                continue;
            }
            var (pts, seg) = sol.Pts[r];
            if (r.Ly is { } ly) r.Ly = seg.Select(i => ly[i]).ToArray();
            r.Pts = [.. pts];
            r.Z = zs;
            changed++;
        }
        return changed;
    }

    private static double[] Filled(int n, double v)
    {
        var a = new double[n];
        Array.Fill(a, v);
        return a;
    }
}
