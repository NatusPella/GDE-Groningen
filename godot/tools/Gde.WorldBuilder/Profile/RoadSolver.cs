namespace Gde.WorldBuilder.Profile;

internal sealed class RoadData
{
    public List<Way> Roads = [];
    public List<Way> Rails = [];
    public List<(double X, double Y)> LevelCrossings = [];
    public List<double[][]> Water = [];
    public List<(double X, double Y, double H, double Plateau, double Ramp)> RailLifts = [];
}

/// <summary>[x, y, reach] of a vertex that has to lie at least MinZ over the terrain.</summary>
internal readonly record struct Pin(Way Road, double X, double Y, double Reach, double MinZ);

internal sealed class SolveOptions
{
    public Func<double, double, double> Terrain = static (_, _) => 0;
    public int Iters = 600;
    public double PullPrior = 0.05;
    public bool Paths, CoupleAll, NoSink;
    public bool Couple = true, Clear = true;
    public HashSet<Way> Protect = [];
    public List<Pin> Pins = [];
}

internal sealed class Solution
{
    public readonly OrderedDictionary<Way, double[]> Roads = [];
    public readonly OrderedDictionary<Way, double[][]> Pts = [];
    public int Nodes, Free, Movers, Couples, Active;
}

/// <summary>The road height solver of scripts/world/profile.mjs; see solve() there for the model.</summary>
internal static partial class RoadSolver
{
    public const double Raised = 0.3;   // elevation.js
    private const double LcZone = 30;    // railprofile.js
    private const double MaxOverlap = 40;
    private const double Roof = 0.7, Cover = 0.5, TunnelDepth = 4.6 + Roof + Cover, UnderWater = -8.2;
    public const double Step = 8;
    private const double CoupleTol = 0.05, Small = 0.8;

    /// <summary>The rails as crossing items, at the height of their profile, else of the radial lifts.</summary>
    public static List<Way> RailItems(RoadData data)
    {
        var zAt = RailProfile.HeightFn(data.Rails, data.RailLifts);
        return data.Rails.Select(r =>
        {
            var row = new Row { ["pts"] = r.Pts, ["type"] = "rail", ["cat"] = "rail" };
            if (r.Ly is { } ly) row["ly"] = ly;
            return new Way(row, rail: true) { ZAt = zAt, Lcs = data.LevelCrossings };
        }).ToList();
    }

    private static bool AtLevelCrossing(Way rail, double x, double y) => rail.Lcs!.Any(l => M.Hypot(l.X - x, l.Y - y) < LcZone);

    private static double OverlapReach(double cx, double cy, Way a, int i, Way b, int j, Way other)
    {
        var half = other.Rail ? 3 : other.Width / 2;
        static (double, double) Seg(Way r, int k)
        {
            var p = r.Pts;
            return k + 1 < p.Length ? (p[k + 1][0] - p[k][0], p[k + 1][1] - p[k][1]) : (1, 0);
        }
        var (ax, ay) = Seg(a, i);
        var (bx, by) = Seg(b, j);
        var den = M.Hypot(ax, ay) * M.Hypot(bx, by);
        var sin = Math.Max(0.15, Math.Abs(ax * by - ay * bx) / (den != 0 && !double.IsNaN(den) ? den : 1));
        return Math.Min(MaxOverlap, half / sin) + 3;
    }

    private readonly record struct Separation(Way Up, Way Lo, double ZUp, double ZLo, double Need);

    private static Separation? Separate(in Crossing c)
    {
        var za = c.A.Rail ? c.A.ZAt!(c.X, c.Y) : RoadNet.ZAlong(c.A, c.I, c.T);
        var zb = c.B.Rail ? c.B.ZAt!(c.X, c.Y) : RoadNet.ZAlong(c.B, c.J, c.U);
        int oa = c.A.Rail ? (za > 3 ? 1 : 0) : RoadNet.GradeOrder(c.A), ob = c.B.Rail ? (zb > 3 ? 1 : 0) : RoadNet.GradeOrder(c.B);
        Way? rail = c.A.Rail ? c.A : c.B.Rail ? c.B : null;
        var road = rail == c.A ? c.B : c.A;
        if (rail is not null && !road.Rail && RoadNet.IsCar(road.Cat))
        {
            if (AtLevelCrossing(rail, c.X, c.Y)) return null;
            var up = RailProfile.OverAtRailCrossing(rail.Ly, rail == c.A ? c.I : c.J, road) == "road" ? road : rail;
            oa = c.A == up ? 1 : 0;
            ob = c.B == up ? 1 : 0;
        }
        if (Math.Abs(za - zb) > 1.5) { oa = za > zb ? 1 : -1; ob = -oa; }
        if (oa == ob) return null;
        return oa > ob
            ? new Separation(c.A, c.B, za, zb, RoadNet.ClearanceUnder(c.B))
            : new Separation(c.B, c.A, zb, za, RoadNet.ClearanceUnder(c.A));
    }

    private static bool CrossFilter(Way a, Way b)
    {
        if (a.Rail && b.Rail) return false;
        bool carA = a.Rail || RoadNet.IsCar(a.Cat), carB = b.Rail || RoadNet.IsCar(b.Cat);
        if (!carA && !carB) return false;
        return a.Z is not null || b.Z is not null || a.Rail || b.Rail;
    }

    private static int Rank(string type) => type switch
    {
        "motorway" => 0, "trunk" => 1, "primary" => 2, "secondary" => 3,
        "motorway_link" => 4, "trunk_link" => 5, "primary_link" => 6, "secondary_link" => 7, _ => 9,
    };

    private static double RoadLength(Way r)
    {
        var p = r.Pts;
        double a = 0;
        for (var i = 1; i < p.Length; i++) a += M.Hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
        return a;
    }

    /// <summary>Ribbons side by side whose surfaces overlap in plan: follower vertex to the nearest leader.</summary>
    private static List<(Way F, int J, Way Lead, int I, double T)> Overlaps(IReadOnlyList<Way> cand, double angle = 35, double margin = 0.5, bool carriageway = false)
    {
        double Half(Way r) => carriageway ? r.Width / 2 : RoadNet.RibbonHalf(r);
        var order = cand.ToDictionary(r => r, r => (Rank: (double)Rank(r.Type), Len: -RoadLength(r)));
        bool NotLess(Way a, Way b)
        {
            var (x, y) = (order[a], order[b]);
            var d = x.Rank - y.Rank;
            if (d == 0) d = x.Len - y.Len;
            return d >= 0;
        }
        var grid = new Cells<(Way R, int I)>(40);
        foreach (var r in cand)
        {
            var p = r.Pts;
            var hs = RoadNet.RibbonHalf(r);
            for (var i = 0; i < p.Length - 1; i++)
                grid.AddBox(Math.Min(p[i][0], p[i + 1][0]) - hs, Math.Min(p[i][1], p[i + 1][1]) - hs,
                    Math.Max(p[i][0], p[i + 1][0]) + hs, Math.Max(p[i][1], p[i + 1][1]) + hs, (r, i));
        }
        var cosMax = FdLibm.Cos(angle * Math.PI / 180);
        var hits = new List<(Way F, int J, Way Lead, int I, double T)>();
        foreach (var f in cand)
        {
            var p = f.Pts;
            var hf = Half(f);
            var own = p.Select(RoadNet.NodeKey).ToHashSet();
            for (var j = 0; j < p.Length; j++)
            {
                var q = p[j];
                double[] a = p[Math.Max(0, j - 1)], b = p[Math.Min(p.Length - 1, j + 1)];
                var fl = M.Hypot(b[0] - a[0], b[1] - a[1]);
                if (!(fl > 0)) fl = 1;
                double fx = (b[0] - a[0]) / fl, fy = (b[1] - a[1]) / fl;
                (Way Lead, int I, double T, double D)? best = null;
                foreach (var (l, i) in grid.At(q[0], q[1]) ?? [])
                {
                    if (l == f || NotLess(l, f)) continue;
                    double[] pa = l.Pts[i], pb = l.Pts[i + 1];
                    if (own.Contains(RoadNet.NodeKey(pa)) && own.Contains(RoadNet.NodeKey(pb))) continue;
                    double dx = pb[0] - pa[0], dy = pb[1] - pa[1], len = M.Hypot(dx, dy);
                    if (len < 1e-6 || Math.Abs((fx * dx + fy * dy) / len) < cosMax) continue;
                    var t = M.Clamp01(((q[0] - pa[0]) * dx + (q[1] - pa[1]) * dy) / (len * len));
                    var d = M.Hypot(pa[0] + dx * t - q[0], pa[1] + dy * t - q[1]);
                    if (d < hf + Half(l) - margin && (best is null || d < best.Value.D)) best = (l, i, t, d);
                }
                if (best is { } h) hits.Add((f, j, h.Lead, h.I, h.T));
            }
        }
        return hits;
    }

    /// <summary>The profile audit, as the counts province_profile.mjs keeps of it.</summary>
    public static Row Audit(RoadData data)
    {
        int rep = 0, steep = 0, radius = 0, joints = 0, clearance = 0, paths = 0, overlap = 0, crossings = 0;
        foreach (var r in data.Roads)
        {
            if (r.Z is null) continue;
            rep++;
            double g = RoadNet.GradeLimit(r) + RoadNet.GradeTol, rMin = RoadNet.RadiusMin(r);
            foreach (var q in RoadNet.ProfileStats(r))
            {
                if (Math.Abs(q.G) > g) steep++;
                if (q.R < rMin * 0.5 && q.Dg > 0.01) radius++;
            }
        }
        var net = RoadNet.Build(data.Roads);
        foreach (var n in net.Ids)
        {
            if (n.Roads.Count < 2) continue;
            double lo = double.PositiveInfinity, hi = double.NegativeInfinity;
            foreach (var (r, i) in n.Roads)
            {
                var z = r.Z is { } a ? a[i] : 0;
                lo = Math.Min(lo, z);
                hi = Math.Max(hi, z);
            }
            if (hi - lo > 0.02) joints++;
        }
        var items = data.Roads.Concat(RailItems(data)).ToList();
        foreach (var c in RoadNet.PlanCrossings(items, CrossFilter))
        {
            if (Separate(c) is not { } s) continue;
            crossings++;
            if (s.ZUp - s.ZLo >= s.Need - 0.05) continue;
            static bool Path(Way r) => r.Cat is "foot" or "cycle";
            if (Path(s.Up) || Path(s.Lo)) paths++; else clearance++;
        }
        foreach (var o in Overlaps(data.Roads.Where(r => RoadNet.IsCar(r.Cat) && r.Z is not null).ToList(), carriageway: true))
        {
            var d = Math.Abs(o.F.Z![o.J] - RoadNet.ZAlong(o.Lead, o.I, o.T));
            if (d > 0.15 && d < 3) overlap++;
        }
        return new Row
        {
            ["roads"] = (double)rep, ["steep"] = (double)steep, ["radius"] = (double)radius, ["joints"] = (double)joints,
            ["clearance"] = (double)clearance, ["paths"] = (double)paths, ["overlap"] = (double)overlap, ["crossings"] = (double)crossings,
        };
    }

    // a way whose height OSM says something about: its profile is a design height
    private static bool Tagged(Way r) => r.Bridge || r.Tunnel || r.LayerTruthy || r.Viaduct || r.Embankment || r.Cutting;

    // which side of a grade separation moves: 'u' up, 'l' lo, '\0' neither
    private static char Mover(in Separation s)
    {
        Way up = s.Up, lo = s.Lo;
        if (lo.Rail) return up.Rail ? '\0' : 'u';
        if (up.Rail) return 'l';
        bool tagUp = RoadNet.GradeOrder(up) > 0, tagDown = RoadNet.GradeOrder(lo) < 0;
        if (tagUp && !(tagDown && s.ZLo < -1)) return 'u';
        if (tagDown) return 'l';
        if (up.Z is not null && lo.Z is null) return 'u';
        if (lo.Z is not null && up.Z is null) return 'l';
        return 'u';
    }

    public static double[][] Densify(double[][] p, double step)
    {
        var dense = new List<double[]> { p[0] };
        for (var i = 0; i < p.Length - 1; i++)
        {
            double[] a = p[i], b = p[i + 1];
            double len = M.Hypot(b[0] - a[0], b[1] - a[1]), n = Math.Max(1, Math.Ceiling(len / step));
            for (var k = 1; k < n; k++)
                dense.Add([M.Round((a[0] + (b[0] - a[0]) * k / n) * 100) / 100, M.Round((a[1] + (b[1] - a[1]) * k / n) * 100) / 100]);
            dense.Add(b);
        }
        return dense.ToArray();
    }

    private static bool Inside(double x, double y, double[][] p)
    {
        var c = false;
        for (int i = 0, j = p.Length - 1; i < p.Length; j = i++)
            if (p[i][1] > y != p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
        return c;
    }

    private static (double X0, double Y0, double X1, double Y1) Box(double[][] pts)
    {
        double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
        foreach (var p in pts) { x0 = Math.Min(x0, p[0]); y0 = Math.Min(y0, p[1]); x1 = Math.Max(x1, p[0]); y1 = Math.Max(y1, p[1]); }
        return (x0, y0, x1, y1);
    }

    private static Func<double, double, bool> WetTest(List<double[][]> water)
    {
        var boxes = water.Select(w =>
        {
            var (x0, y0, x1, y1) = Box(w);
            return (X0: x0 - 6, Y0: y0 - 6, X1: x1 + 6, Y1: y1 + 6, P: w);
        }).ToList();
        (double, double)[] offsets = [(0, 0), (6, 0), (-6, 0), (0, 6), (0, -6)];
        return (x, y) => boxes.Any(b => x >= b.X0 && x <= b.X1 && y >= b.Y0 && y <= b.Y1 && offsets.Any(o => Inside(x + o.Item1, y + o.Item2, b.P)));
    }

    private sealed class MoverAt
    {
        public required Crossing C;
        public char M;
        public Pin? Pin;
    }

    private sealed class Bind
    {
        public char M;
        public required List<int> Near, Keep;
        public (int A, int B, double T) Seg;
        public (int A, int B, double T)? Oseg;
        public double Zo, Need;
    }

    public static Solution Solve(RoadData data, SolveOptions o)
    {
        var terrain = o.Terrain;
        var roads = data.Roads;
        var rails = RailItems(data);
        // 1. who moves at each crossing that needs it; roads that get a new profile are densified
        var crossings = RoadNet.PlanCrossings(roads.Concat(rails).ToList(), CrossFilter);
        crossings.AddRange(RoadNet.BumpCrossings(RoadNet.Build(roads)));
        // (a set in insertion order: the order of the new points follows it)
        var active = new OrderedDictionary<Way, bool>();
        foreach (var r in roads) if (r.Z is not null) active.TryAdd(r, true);
        var movers = new List<MoverAt>();
        var railCross = crossings.Where(c => (c.A.Rail || c.B.Rail) && !(c.A.Rail && c.B.Rail) && Separate(c) is not null).ToList();
        var overRail = railCross.Select(c => c.A.Rail ? c.B : c.A).Where(r => !RoadNet.IsCar(r.Cat) && RoadNet.GradeOrder(r) != 0).ToHashSet();
        const double railPaths = 250;
        bool NearRail(Way r) => railCross.Any(c => r.Pts.Any(p => Math.Abs(p[0] - c.X) < railPaths && Math.Abs(p[1] - c.Y) < railPaths));
        var pathMay = new Dictionary<Way, bool>();
        bool May(Way r)
        {
            if (r.Rail) return false;
            if (RoadNet.IsCar(r.Cat) || o.Paths || r.Z is not null || overRail.Contains(r)) return true;
            if (!pathMay.TryGetValue(r, out var v)) pathMay[r] = v = NearRail(r);
            return v;
        }
        foreach (var c in crossings)
        {
            if (Separate(c) is not { } s) continue;
            var m = Mover(s);
            if (o.NoSink && m == 'l') m = s.Up.Rail || s.Lo.Rail ? '\0' : 'u';
            if (m == '\0') continue;
            var road = m == 'u' ? s.Up : s.Lo;
            if (!May(road)) continue;
            movers.Add(new MoverAt { C = c, M = m });
            active.TryAdd(road, true);
        }
        (Way Road, Way? Other, double Zo, double Need, double Reach) Info(MoverAt mv)
        {
            if (mv.Pin is { } pin) return (pin.Road, null, pin.MinZ, 0, pin.Reach);
            var s = Separate(mv.C)!.Value;
            Way road = mv.M == 'u' ? s.Up : s.Lo, other = mv.M == 'u' ? s.Lo : s.Up;
            var zo = mv.M == 'u' ? s.ZLo : s.ZUp;
            var c = mv.C;
            return (road, other, zo, s.Need, OverlapReach(c.X, c.Y, c.A, c.I, c.B, c.J, other));
        }
        var roadIndex = new Dictionary<Way, int>();
        for (var i = 0; i < roads.Count; i++) roadIndex.TryAdd(roads[i], i);
        foreach (var pin in o.Pins)
        {
            if (!roadIndex.ContainsKey(pin.Road)) continue;
            active.TryAdd(pin.Road, true);
            movers.Add(new MoverAt { C = new Crossing(pin.Road, 0, 0, pin.Road, 0, 0, pin.X, pin.Y), M = 'u', Pin = pin });
        }
        // a ramp may need more room than the road that moves has: the roads it runs on into join in
        for (var round = 0; round < 16; round++)
        {
            var g0 = RoadNet.Build(roads);
            var lo0 = Filled(g0.Ids.Count, double.NegativeInfinity);
            var hi0 = Filled(g0.Ids.Count, double.PositiveInfinity);
            foreach (var mv in movers)
            {
                var (road, _, zo, need, reach) = Info(mv);
                var a = g0.Of[road];
                var p = road.Pts;
                for (var i = 0; i < p.Length; i++)
                {
                    if (M.Hypot(p[i][0] - mv.C.X, p[i][1] - mv.C.Y) > reach + Step) continue;
                    if (mv.M == 'u') lo0[a[i]] = Math.Max(lo0[a[i]], zo + need);
                    else hi0[a[i]] = Math.Min(hi0[a[i]], zo - need);
                }
            }
            double[] envLo = Envelope(roads, g0, lo0, 1), envHi = Envelope(roads, g0, hi0, -1);
            var added = 0;
            for (var n = 0; n < g0.Ids.Count; n++)
            {
                var nd = g0.Ids[n];
                var t = terrain(nd.X, nd.Y);
                if (envLo[n] <= t + 0.02 && envHi[n] >= t - 0.02) continue;
                foreach (var (r, _) in nd.Roads)
                    if (!active.ContainsKey(r) && May(r)) { active.Add(r, true); added++; }
            }
            if (added == 0) break;
        }
        var sol = new Solution();
        var newPts = sol.Pts;
        foreach (var r in active.Keys)
        {
            if (r.Z is not null || o.Protect.Contains(r)) continue;
            var dense = Densify(r.Pts, Step);
            if (dense.Length != r.Pts.Length) newPts[r] = dense;
        }
        var view = new List<Way>(roads.Count);
        var back = new Dictionary<Way, Way>();
        var viewOf = new Dictionary<Way, Way>();
        foreach (var r in roads)
        {
            var v = r;
            if (newPts.TryGetValue(r, out var dense))
            {
                var copy = new Row();
                foreach (var (key, value) in r.Row!) copy[key] = value;
                copy["pts"] = dense;
                copy.Remove("z");
                v = new Way(copy);
            }
            view.Add(v);
            back[v] = r;
            viewOf[r] = v;
        }
        var net = RoadNet.Build(view);
        var count = net.Ids.Count;
        double[] z = new double[count], prior = new double[count], ter = new double[count];
        var lo = Filled(count, double.NegativeInfinity);
        var hi = Filled(count, double.PositiveInfinity);
        var free = new bool[count];
        for (var n = 0; n < count; n++) { ter[n] = terrain(net.Ids[n].X, net.Ids[n].Y); z[n] = prior[n] = ter[n]; }
        foreach (var v in view)
        {
            var r = back[v];
            var a = net.Of[v];
            if (!active.ContainsKey(r)) continue;
            if (r.Z is { } rz && !newPts.ContainsKey(r))
                for (var i = 0; i < a.Length; i++)
                {
                    var n = a[i];
                    z[n] = rz[i] + ter[n];
                    if (Tagged(r) || !(rz[i] < 0 && rz[i] > -Small)) prior[n] = z[n];
                }
            foreach (var n in a) free[n] = true;
        }
        // a vertex shared with a road that keeps to the terrain stays on it
        foreach (var v in view)
        {
            if (active.ContainsKey(back[v])) continue;
            foreach (var n in net.Of[v]) free[n] = false;
        }
        // tunnels: deep enough under the terrain (or the canal bed)
        var wet = WetTest(data.Water);
        foreach (var v in view)
        {
            var r = back[v];
            if (!active.ContainsKey(r) || !r.Tunnel || r.Bridge || !RoadNet.IsCar(r.Cat)) continue;
            var a = net.Of[v];
            var withPrior = r.Z is not null && !newPts.ContainsKey(r);
            for (var i = 0; i < a.Length; i++)
            {
                var n = a[i];
                var nd = net.Ids[n];
                var deep = ter[n] - (wet(nd.X, nd.Y) ? -UnderWater : TunnelDepth);
                if (!withPrior && (i == 0 || i == a.Length - 1)) continue;
                hi[n] = Math.Min(hi[n], withPrior ? Math.Max(deep, prior[n] + 0.2) : deep);
            }
        }
        // edges with their grade limits, and vertical curves
        var edges = new List<(int A, int B, double M)>();
        var pairs = new List<(int A, int B, int C, double La, double Lc, double K)>();
        foreach (var v in view)
        {
            var r = back[v];
            var a = net.Of[v];
            var p = v.Pts;
            if (!active.ContainsKey(r)) continue;
            double g = RoadNet.GradeLimit(r), k = 1 / RoadNet.RadiusMin(r);
            for (var i = 0; i < a.Length - 1; i++)
            {
                var len = M.Hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
                if (len < 1e-3 || a[i] == a[i + 1]) continue;
                edges.Add((a[i], a[i + 1], double.IsPositiveInfinity(g) ? 1e9 : g * len));
            }
            if (!RoadNet.IsCar(r.Cat)) continue;
            for (var i = 1; i < a.Length - 1; i++)
            {
                double la = M.Hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), lc = M.Hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
                if (la > 0.5 && lc > 0.5) pairs.Add((a[i - 1], a[i], a[i + 1], la, lc, k));
            }
        }
        // through a joint where exactly two road ends meet, the curve carries on
        for (var n = 0; n < count; n++)
        {
            var at = net.Ids[n].Roads;
            var ends = at.Where(e => e.I == 0 || e.I == e.R.Pts.Length - 1).ToList();
            if (at.Count != 2 || ends.Count != 2) continue;
            var nb = ends.Select(e =>
            {
                var a = net.Of[e.R];
                var p = e.R.Pts;
                var j = e.I == 0 ? 1 : p.Length - 2;
                return (N: a[j], L: M.Hypot(p[j][0] - p[e.I][0], p[j][1] - p[e.I][1]));
            }).ToList();
            var k = Math.Max(1 / RoadNet.RadiusMin(at[0].R), 1 / RoadNet.RadiusMin(at[1].R));
            if (nb[0].L > 0.5 && nb[1].L > 0.5 && at.All(e => RoadNet.IsCar(e.R.Cat))) pairs.Add((nb[0].N, n, nb[1].N, nb[0].L, nb[1].L, k));
        }
        // slip roads that follow their carriageway (on the solver's view)
        var couples = Overlaps(view.Where(v => active.ContainsKey(back[v]) && RoadNet.IsCar(v.Cat)).ToList(), carriageway: true)
            .Where(h => (o.CoupleAll || (h.F.Type.EndsWith("_link", StringComparison.Ordinal) && !h.Lead.Type.EndsWith("_link", StringComparison.Ordinal)))
                && h.F.Z is { Length: > 0 } fz && h.Lead.Z is not null && Math.Abs(fz[h.J] - RoadNet.ZAlong(h.Lead, h.I, h.T)) < 1.0);
        var cpl = !o.Couple ? [] : couples.Select(h => (F: net.Of[h.F][h.J], A: net.Of[h.Lead][h.I], B: net.Of[h.Lead][h.I + 1], h.T)).ToList();
        List<int> NearOf(Way road, double cx, double cy, double reach)
        {
            var v = viewOf[road];
            var p = v.Pts;
            var a = net.Of[v];
            var near = new List<int>();
            for (var i = 0; i < p.Length; i++) if (M.Hypot(p[i][0] - cx, p[i][1] - cy) <= reach) near.Add(a[i]);
            return near;
        }
        (int, int, double) SegAt(Way road, double cx, double cy)
        {
            var v = viewOf[road];
            var p = v.Pts;
            var a = net.Of[v];
            var bi = 0;
            double bd = double.PositiveInfinity, bt = 0;
            for (var i = 0; i < p.Length - 1; i++)
            {
                double dx = p[i + 1][0] - p[i][0], dy = p[i + 1][1] - p[i][1], l2 = dx * dx + dy * dy;
                if (!(l2 > 0)) l2 = 1;
                var t = M.Clamp01(((cx - p[i][0]) * dx + (cy - p[i][1]) * dy) / l2);
                var d = M.Hypot(p[i][0] + dx * t - cx, p[i][1] + dy * t - cy);
                if (d < bd) { bd = d; bi = i; bt = t; }
            }
            return (a[bi], a[Math.Min(bi + 1, a.Length - 1)], bt);
        }
        var binds = !o.Clear ? [] : movers.Select(mv =>
        {
            var c = mv.C;
            var (road, other, zo, need, reach) = Info(mv);
            var keep = other is null || other.Rail ? [] : NearOf(other, c.X, c.Y, OverlapReach(c.X, c.Y, c.A, c.I, c.B, c.J, road));
            return new Bind
            {
                M = mv.M, Near = NearOf(road, c.X, c.Y, reach), Keep = keep, Seg = SegAt(road, c.X, c.Y),
                Oseg = other is null || other.Rail ? null : SegAt(other, c.X, c.Y), Zo = zo, Need = need,
            };
        }).ToList();
        // the height at the crossing point itself: (1 - t) z_a + t z_b >= (or <=) target
        var lin = new List<(int A, int B, double T, double Sg, double Target)>();
        foreach (var b in binds)
        {
            double sg = b.M == 'u' ? 1 : -1;
            lin.Add((b.Seg.A, b.Seg.B, b.Seg.T, sg, b.Zo + sg * b.Need));
            if (b.Oseg is { } s) lin.Add((s.A, s.B, s.T, -sg, b.Zo));
        }
        (double[], double[]) Bounds()
        {
            double[] low = [.. lo], high = [.. hi];
            foreach (var b in binds)
            {
                foreach (var n in b.Near)
                {
                    if (b.M == 'u') low[n] = Math.Max(low[n], b.Zo + b.Need);
                    else high[n] = Math.Min(high[n], b.Zo - b.Need);
                }
                foreach (var n in b.Keep)
                {
                    if (b.M == 'u') high[n] = Math.Min(high[n], Math.Max(b.Zo, prior[n]));
                    else low[n] = Math.Max(low[n], Math.Min(b.Zo, prior[n]));
                }
            }
            return (low, high);
        }
        void Project(double[] low, double[] high, int sweeps = 4, bool curves = true)
        {
            for (var k = 0; k < sweeps; k++)
            {
                for (var n = 0; n < count; n++)
                {
                    if (!free[n]) { z[n] = ter[n]; continue; }
                    if (z[n] < low[n]) z[n] = low[n];
                    if (z[n] > high[n]) z[n] = high[n];
                }
                foreach (var (a, b, t, sg, target) in lin)
                {
                    double v = z[a] * (1 - t) + z[b] * t, ex = (target - v) * sg;
                    if (ex <= 0) continue;
                    double wa = free[a] ? 1 - t : 0, wb = free[b] ? t : 0, s2 = wa * wa + wb * wb;
                    if (s2 == 0 || double.IsNaN(s2)) continue;
                    z[a] += sg * ex * wa / s2;
                    z[b] += sg * ex * wb / s2;
                }
                if (curves)
                {
                    foreach (var (f, a, b, t) in cpl)
                    {
                        var zl = z[a] + (z[b] - z[a]) * t;
                        if (!free[f]) continue;
                        if (z[f] > zl + CoupleTol) z[f] = zl + CoupleTol;
                        else if (z[f] < zl - CoupleTol) z[f] = zl - CoupleTol;
                    }
                    foreach (var (a, b, c, la, lc, kk) in pairs)
                    {
                        double d = (z[c] - z[b]) / lc - (z[b] - z[a]) / la, lim = kk * (la + lc) / 2;
                        if (Math.Abs(d) <= lim) continue;
                        var ex = d - M.Sign(d) * lim;
                        double wa = free[a] ? 1 / la : 0, wb = free[b] ? -(1 / la + 1 / lc) : 0, wc = free[c] ? 1 / lc : 0;
                        var s2 = wa * wa + wb * wb + wc * wc;
                        if (s2 == 0 || double.IsNaN(s2)) continue;
                        z[a] -= ex * wa / s2;
                        z[b] -= ex * wb / s2;
                        z[c] -= ex * wc / s2;
                    }
                }
                foreach (var (a, b, m) in edges)
                {
                    var d = z[b] - z[a];
                    if (Math.Abs(d) <= m) continue;
                    var ex = (Math.Abs(d) - m) * M.Sign(d);
                    if (free[a] && free[b]) { z[a] += ex / 2; z[b] -= ex / 2; }
                    else if (free[a]) z[a] += ex;
                    else if (free[b]) z[b] -= ex;
                }
            }
        }
        var (boundLo, boundHi) = Bounds();
        for (var it = 0; it < o.Iters; it++)
        {
            var pull = o.PullPrior * (1 - (double)it / o.Iters);
            if (pull > 0)
                for (var n = 0; n < count; n++) if (free[n]) z[n] += (prior[n] - z[n]) * pull;
            if (it % 20 == 0) (boundLo, boundHi) = Bounds();
            Project(boundLo, boundHi);
        }
        (boundLo, boundHi) = Bounds();
        Project(boundLo, boundHi, 200, false);
        // out: z per road vertex, relative to the terrain
        foreach (var v in view)
        {
            var r = back[v];
            if (!active.ContainsKey(r)) continue;
            sol.Roads[r] = net.Of[v].Select(n => M.Round((z[n] - ter[n]) * 100) / 100).ToArray();
        }
        sol.Nodes = count;
        sol.Free = free.Count(f => f);
        sol.Movers = movers.Count;
        sol.Couples = cpl.Count;
        sol.Active = active.Count;
        return sol;
    }

    private static double[] Filled(int n, double v)
    {
        var a = new double[n];
        Array.Fill(a, v);
        return a;
    }

    /// <summary>Grade envelope over the network from per-node bounds: sign 1 the lowest the lower bounds allow, -1 the highest.</summary>
    private static double[] Envelope(IReadOnlyList<Way> roads, Network net, double[] bound, double sign)
    {
        var count = net.Ids.Count;
        var val = Filled(count, double.NegativeInfinity);
        var heap = new MaxHeap<int>();
        for (var n = 0; n < count; n++)
            if (double.IsFinite(bound[n])) { val[n] = bound[n] * sign; heap.Push(val[n], n); }
        var adj = new List<(int To, double Drop)>[count];
        for (var n = 0; n < count; n++) adj[n] = [];
        foreach (var r in roads)
        {
            var a = net.Of[r];
            var p = r.Pts;
            var g = Math.Min(0.1, RoadNet.GradeLimit(r));
            for (var i = 0; i < a.Length - 1; i++)
            {
                var len = M.Hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
                adj[a[i]].Add((a[i + 1], g * len));
                adj[a[i + 1]].Add((a[i], g * len));
            }
        }
        while (heap.Count > 0)
        {
            var (v, n) = heap.Pop();
            if (v < val[n] - 1e-9) continue;
            foreach (var (to, drop) in adj[n])
            {
                var w = v - drop;
                if (w > val[to] + 1e-9 && w > -20) { val[to] = w; heap.Push(w, to); }
            }
        }
        return val.Select(v => double.IsNegativeInfinity(v) ? (sign > 0 ? double.NegativeInfinity : double.PositiveInfinity) : v * sign).ToArray();
    }

    /// <summary>Puts a solution into the rows: z and the new points; a road that ends up flat loses its z.</summary>
    public static (int Changed, int Cleared) Apply(Solution sol)
    {
        int changed = 0, cleared = 0;
        foreach (var (r, zs) in sol.Roads)
        {
            if (sol.Pts.TryGetValue(r, out var p)) r.Pts = p;
            if (zs.All(q => Math.Abs(q) < 0.02))
            {
                if (r.Z is not null) { r.Z = null; cleared++; }
                continue;
            }
            var old = r.Z;
            if (old is null || old.Where((q, i) => Math.Abs(q - zs[i]) > 0.005).Any()) changed++;
            r.Z = zs;
        }
        return (changed, cleared);
    }
}
