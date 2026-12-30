using Gde.WorldBuilder.Profile;
using Gde.WorldBuilder.Derive;
using Roads = Gde.WorldBuilder.Roads;

namespace Gde.WorldBuilder.City;

/// <summary>
/// The road geometry of the city before the height solvers, and what follows them (scripts/world/stad_wegen.mjs):
/// the cut to the city's cover, the widths of double carriageways, closing gaps, ribbons that lie over each other,
/// dry crossings and the handwork's points. Road rows carry pts as double[][].
/// </summary>
internal static class CityRoads
{
    private static bool IsCar(Row r) => r.Str("cat") is "major" or "normal" or "minor";
    private static double[][] Pts(Row r) => (double[][])r["pts"]!;
    private static double Width(Row r) => r.Dbl("width") ?? double.NaN;

    private static double Level(Row r) => r.Get("layer") is double l ? l : r.Has("tunnel") ? -1 : r.Has("bridge") ? 1 : 0;

    private static (double, double) Cm(double[] p) => (JsMath.Round(p[0] * 100) + 0.0, JsMath.Round(p[1] * 100) + 0.0);

    private static double[] Round2(double[] p) => [M.Round(p[0] * 100) / 100, M.Round(p[1] * 100) / 100];

    private static Row With(Row r, double[][] pts)
    {
        var copy = new Row(r, StringComparer.Ordinal);
        copy["pts"] = pts;
        return copy;
    }

    /// <summary>A way of the OSM build as a row of the city map: no village speed, no _ keys, no zero-length segment.</summary>
    public static Row CityRoadRow(Row row)
    {
        var res = new Row(StringComparer.Ordinal);
        foreach (var (key, value) in row)
            if (key.Length == 0 || key[0] != '_')
                res[key] = key == "pts" ? Pts(row).Select(p => (double[])p.Clone()).ToArray() : value;
        var pts = Pts(res);
        res["pts"] = pts.Where((p, i) => i == 0 || p[0] != pts[i - 1][0] || p[1] != pts[i - 1][1]).ToArray();
        if (row.Str("type") is { } type && Roads.Spec.TryGetValue(type, out var spec)) res["speed"] = spec.Speed;
        return res;
    }

    /// <summary>The parts of the ways inside the cover; a way is only cut where a segment crosses the edge.</summary>
    public static List<Row> CutToCover(IReadOnlyList<Row> roads, Func<double, double, bool> inside, double step = 10)
    {
        var res = new List<Row>();
        foreach (var r in roads)
        {
            var p = Pts(r);
            var ins = p.Select(q => inside(q[0], q[1])).ToArray();
            var allIn = true;
            for (var i = 0; i < p.Length - 1 && allIn; i++)
            {
                if (!ins[i] || !ins[i + 1]) { allIn = false; break; }
                double ax = p[i][0], ay = p[i][1], bx = p[i + 1][0], by = p[i + 1][1];
                var n = Math.Ceiling(JsMath.Hypot(bx - ax, by - ay) / step);
                for (var t = 1; t < n; t++)
                    if (!inside(ax + (bx - ax) * t / n, ay + (by - ay) * t / n)) { allIn = false; break; }
            }
            if (allIn) { res.Add(r); continue; }
            List<double[]>? run = null;
            void Flush()
            {
                if (run is { Count: > 1 }) res.Add(With(r, [.. run]));
                run = null;
            }
            // (never two equal points after each other: a change point can fall on a vertex)
            void Add(double[] q)
            {
                run ??= [];
                if (run.Count == 0 || run[^1][0] != q[0] || run[^1][1] != q[1]) run.Add(q);
            }
            for (var i = 0; i < p.Length; i++)
            {
                if (i > 0)
                {
                    double ax = p[i - 1][0], ay = p[i - 1][1], bx = p[i][0], by = p[i][1];
                    var n = Math.Ceiling(JsMath.Hypot(bx - ax, by - ay) / step);
                    var state = ins[i - 1];
                    for (var t = 1; t <= n; t++)
                    {
                        double x = ax + (bx - ax) * t / n, y = ay + (by - ay) * t / n;
                        var s = t == n ? ins[i] : inside(x, y);
                        if (s == state) continue;
                        var q = Round2([x, y]);
                        if (state)
                        {
                            if (run is null) Add(p[i - 1]);
                            Add(q);
                            Flush();
                        }
                        else
                        {
                            run = null;
                            Add(q);
                        }
                        state = s;
                    }
                    if (state)
                    {
                        if (run is null) Add(p[i - 1]);
                        Add(p[i]);
                    }
                    else run = null;
                }
                else if (ins[0]) Add(p[0]);
            }
            Flush();
        }
        return res;
    }

    // stad_wegen.mjs LANE_W comes from worldbuilder.js; a lane is 3 m where the type has no width
    private static readonly Dictionary<string, double> LaneW = new(StringComparer.Ordinal)
    {
        ["motorway"] = 3.5, ["motorway_link"] = 3.5, ["trunk"] = 3.25, ["trunk_link"] = 3.25, ["primary"] = 3.25, ["primary_link"] = 3.0,
        ["secondary"] = 3.0, ["secondary_link"] = 3.0, ["tertiary"] = 3.0, ["tertiary_link"] = 2.75, ["unclassified"] = 2.75,
        ["residential"] = 2.75, ["living_street"] = 2.75, ["service"] = 2.75, ["track"] = 2.75, ["busway"] = 3.25,
    };

    private static double ModelledWidth(Row r)
    {
        var type = r.Str("type")!;
        var lane = r.Get("laneW") is double given ? given : LaneW.GetValueOrDefault(type, 3.0);
        return M.Round(((r.Dbl("lanesFwd") ?? 0) * lane + 2.0) * 100) / 100;
    }

    /// <summary>A secondary or tertiary one-way piece that joins a piece of the same street with the modelled width gets it too.</summary>
    public static int ChainDuals(IReadOnlyList<Row> roads)
    {
        var cand = roads.Where(r => r.Has("oneway") && !r.Has("roundabout") && IsCar(r) && r.Str("type") is "secondary" or "tertiary"
            && r.Has("name") && r.Has("lanesFwd")).ToList();
        var ends = new OrderedDictionary<(double, double), List<int>>();
        for (var i = 0; i < cand.Count; i++)
            foreach (var p in new[] { Pts(cand[i])[0], Pts(cand[i])[^1] })
            {
                var key = Cm(p);
                if (!ends.TryGetValue(key, out var list)) ends[key] = list = [];
                list.Add(i);
            }
        var parent = Enumerable.Range(0, cand.Count).ToArray();
        int Find(int a)
        {
            while (parent[a] != a) { parent[a] = parent[parent[a]]; a = parent[a]; }
            return a;
        }
        foreach (var ids in ends.Values)
            if (ids.Count == 2 && ids[0] != ids[1] && cand[ids[0]].Str("name") == cand[ids[1]].Str("name")) parent[Find(ids[0])] = Find(ids[1]);
        var model = new Dictionary<int, HashSet<int>>();
        for (var i = 0; i < cand.Count; i++)
            if (cand[i].Str("widthSrc") == "lanes" && Math.Abs(Width(cand[i]) - ModelledWidth(cand[i])) < 0.01)
            {
                var g = Find(i);
                if (!model.TryGetValue(g, out var set)) model[g] = set = [];
                set.Add(i);
            }
        var n = 0;
        for (var i = 0; i < cand.Count; i++)
        {
            var r = cand[i];
            if (!model.TryGetValue(Find(i), out var set) || set.Contains(i) || r.Str("widthSrc") == "tag") continue;
            var w = ModelledWidth(r);
            if (Math.Abs(Width(r) - w) > 0.01)
            {
                r["width"] = w;
                r["widthSrc"] = "lanes";
                n++;
            }
        }
        return n;
    }

    private const double GapMax = 4, GapMin = 0.3;

    /// <summary>A way end 0.3 to 4 m beside another way of the same level goes on to it and they share a vertex.</summary>
    public static int CloseGaps(IReadOnlyList<Row> roads)
    {
        var car = roads.Where(r => IsCar(r) && Pts(r).Length > 1).ToList();
        var nodes = new Dictionary<(double, double), HashSet<Row>>();
        void Note(Row r, double[] p)
        {
            var key = Cm(p);
            if (!nodes.TryGetValue(key, out var set)) nodes[key] = set = new HashSet<Row>(ReferenceEqualityComparer.Instance);
            set.Add(r);
        }
        foreach (var r in car) foreach (var p in Pts(r)) Note(r, p);
        const double g = 16;
        var grid = new Dictionary<double, List<Row>>();
        foreach (var r in car)
        {
            var p = Pts(r);
            for (var i = 0; i < p.Length - 1; i++)
            {
                double[] a = p[i], b = p[i + 1];
                for (var gx = Math.Floor((Math.Min(a[0], b[0]) - GapMax) / g); gx <= Math.Floor((Math.Max(a[0], b[0]) + GapMax) / g); gx++)
                    for (var gy = Math.Floor((Math.Min(a[1], b[1]) - GapMax) / g); gy <= Math.Floor((Math.Max(a[1], b[1]) + GapMax) / g); gy++)
                    {
                        var cell = gx * 100003 + gy;
                        if (!grid.TryGetValue(cell, out var list)) grid[cell] = list = [];
                        list.Add(r);
                    }
            }
        }
        var closed = 0;
        foreach (var r in car)
            foreach (var atEnd in new[] { false, true })
            {
                var rp = Pts(r);
                var p = atEnd ? rp[^1] : rp[0];
                if (nodes.TryGetValue(Cm(p), out var shared) && shared.Any(o => !ReferenceEquals(o, r))) continue;
                (double[] Q, double D, Row O, int J)? best = null;
                // (the way carries on: the extension turns at most 60 degrees away from the direction of the end)
                var nb = atEnd ? rp[^2] : rp[1];
                var hl = JsMath.Hypot(p[0] - nb[0], p[1] - nb[1]);
                if (!(hl > 0)) hl = 1;
                double hx = (p[0] - nb[0]) / hl, hy = (p[1] - nb[1]) / hl;
                if (grid.TryGetValue(Math.Floor(p[0] / g) * 100003 + Math.Floor(p[1] / g), out var near))
                    foreach (var o in near)
                    {
                        if (ReferenceEquals(o, r) || Level(o) != Level(r)) continue;
                        var op = Pts(o);
                        for (var j = 0; j < op.Length - 1; j++)
                        {
                            double[] a = op[j], b = op[j + 1];
                            double dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
                            if (l2 == 0) l2 = 1e-9;
                            var t = Math.Max(0, Math.Min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
                            double qx = a[0] + dx * t, qy = a[1] + dy * t;
                            var d = JsMath.Hypot(qx - p[0], qy - p[1]);
                            if (d > GapMin && d < GapMax && d > Width(o) / 2 + 0.01 - 0.3 && (best is null || d < best.Value.D)
                                && ((qx - p[0]) * hx + (qy - p[1]) * hy) / d >= 0.5)
                                best = ([qx, qy], d, o, j);
                        }
                    }
                if (best is not { } found) continue;
                var (q, _, other, at) = found;
                var pts = Pts(other);
                // (an existing vertex of the other way within half a metre)
                foreach (var v in new[] { pts[at], pts[at + 1] })
                    if (JsMath.Hypot(v[0] - q[0], v[1] - q[1]) < 0.5) { q = v; break; }
                q = Round2(q);
                if (Cm(q) != Cm(pts[at]) && Cm(q) != Cm(pts[at + 1])) other["pts"] = (double[][])[.. pts.Take(at + 1), q, .. pts.Skip(at + 1)];
                r["pts"] = atEnd ? [.. Pts(r), (double[])q.Clone()] : (double[][])[(double[])q.Clone(), .. Pts(r)];
                Note(r, q);
                Note(other, q);
                closed++;
            }
        return closed;
    }

    // m the ribbons may overlap (road_seams.mjs takes off the same margin)
    private const double RibbonMargin = 1;
    private const double MinLaneW = 2.75, HardLaneW = 2.6, MinWidth = 2.5, SepMin = 2, StepMax = 1.4;

    private static double Lanes(Row r, string key) => r.Dbl(key) ?? 0;
    private static double LaneCount(Row r) => Math.Max(1, Lanes(r, "lanesFwd") + Lanes(r, "lanesBwd") + Lanes(r, "lanesBoth"));
    private static double LaneFloor(Row r, double lane) => Math.Min(Width(r), Math.Max(MinWidth, LaneCount(r) * lane + 0.4));

    // a width tag stays as long as it can (soft), a lane is never narrower than the hard floor
    private static double FloorWidth(Row r, bool hard) => hard ? LaneFloor(r, HardLaneW) : r.Str("widthSrc") == "tag" ? Width(r) : LaneFloor(r, MinLaneW);

    private static (double, double) Allocate(Row a, Row b, double total, bool hard)
    {
        double roomA = Math.Max(0, Width(a) - FloorWidth(a, hard)), roomB = Math.Max(0, Width(b) - FloorWidth(b, hard));
        double ca = Math.Min(roomA, total / 2), cb = Math.Min(roomB, total / 2);
        if (ca < total / 2) cb = Math.Min(roomB, total - ca);
        else if (cb < total / 2) ca = Math.Min(roomA, total - cb);
        return (ca, cb);
    }

    private sealed class Pair(Row a, Row b, int ra, int rb)
    {
        public readonly Row A = a, B = b;
        public readonly int Ra = ra, Rb = rb;
        public double Dmin = double.PositiveInfinity;
        public readonly HashSet<(double, double)> Seen = [];
    }

    /// <summary>Ribbons of two roads on one level that lie over each other are narrowed until they just touch.</summary>
    public static (int Pairs, int Narrowed, int Left, int Smoothed) SeparateRibbons(IReadOnlyList<Row> roads)
    {
        var car = roads.Where(r => IsCar(r) && Pts(r).Length > 1).ToList();
        var nodes = new OrderedDictionary<(double, double), List<int>>();
        for (var ri = 0; ri < car.Count; ri++)
            foreach (var p in Pts(car[ri]))
            {
                var key = Cm(p);
                if (!nodes.TryGetValue(key, out var set)) nodes[key] = set = [];
                if (!set.Contains(ri)) set.Add(ri);
            }
        const double g = 30;
        var grid = new OrderedDictionary<(double, double), List<(int R, int I)>>();
        for (var ri = 0; ri < car.Count; ri++)
        {
            var p = Pts(car[ri]);
            for (var i = 0; i < p.Length - 1; i++)
            {
                double[] a = p[i], b = p[i + 1];
                for (var gx = Math.Floor((Math.Min(a[0], b[0]) - 8) / g); gx <= Math.Floor((Math.Max(a[0], b[0]) + 8) / g); gx++)
                    for (var gy = Math.Floor((Math.Min(a[1], b[1]) - 8) / g); gy <= Math.Floor((Math.Max(a[1], b[1]) + 8) / g); gy++)
                    {
                        if (!grid.TryGetValue((gx + 0.0, gy + 0.0), out var list)) grid[(gx + 0.0, gy + 0.0)] = list = [];
                        list.Add((ri, i));
                    }
            }
        }
        // a way road_facades.mjs cut counts as one: its parts and its joins are not narrowed against each other
        var way = Seams.WholeWay(car);
        var index = new Dictionary<Row, int>(ReferenceEqualityComparer.Instance);
        for (var i = 0; i < car.Count; i++) index[car[i]] = i;
        bool Shares(int ra, int rb)
        {
            List<Row> a = way(car[ra]), b = way(car[rb]);
            return (ReferenceEquals(a, b) && a.Count > 1)
                || a.Any(x => Pts(x).Any(p => b.Any(y => nodes[Cm(p)].Contains(index[y]))));
        }
        var pairs = new OrderedDictionary<(int, int), Pair>();
        foreach (var bucket in grid.Values)
            for (var x = 0; x < bucket.Count; x++)
                for (var y = x + 1; y < bucket.Count; y++)
                {
                    var (ra, ia) = bucket[x];
                    var (rb, ib) = bucket[y];
                    if (ra == rb) continue;
                    Row a = car[ra], b = car[rb];
                    if (Level(a) != Level(b)) continue;
                    double[] a0 = Pts(a)[ia], a1 = Pts(a)[ia + 1], b0 = Pts(b)[ib], b1 = Pts(b)[ib + 1];
                    var len = JsMath.Hypot(a1[0] - a0[0], a1[1] - a0[1]);
                    var per = len != 0 ? len : 1;
                    double dax = (a1[0] - a0[0]) / per, day = (a1[1] - a0[1]) / per;
                    var lb = JsMath.Hypot(b1[0] - b0[0], b1[1] - b0[1]);
                    if (!(lb > 0)) lb = 1;
                    if (Math.Abs(dax * (b1[0] - b0[0]) / lb + day * (b1[1] - b0[1]) / lb) < 0.9) continue;
                    var lim = (Width(a) + Width(b)) / 2 - RibbonMargin;
                    var key = ra < rb ? (ra, rb) : (rb, ra);
                    for (double t = 0; t <= len; t += 1)
                    {
                        double px = a0[0] + dax * t, py = a0[1] + day * t;
                        double dx = b1[0] - b0[0], dy = b1[1] - b0[1], l2 = dx * dx + dy * dy;
                        if (l2 == 0) l2 = 1e-9;
                        var u = Math.Max(0, Math.Min(1, ((px - b0[0]) * dx + (py - b0[1]) * dy) / l2));
                        var d = JsMath.Hypot(b0[0] + dx * u - px, b0[1] + dy * u - py);
                        if (d >= lim) continue;
                        if (!pairs.TryGetValue(key, out var pair)) pairs[key] = pair = new Pair(a, b, ra, rb);
                        pair.Dmin = Math.Min(pair.Dmin, d);
                        pair.Seen.Add((JsMath.Round(px) + 0.0, JsMath.Round(py) + 0.0));
                    }
                }
        int narrowed, left = 0, smoothed = 0;
        var todo = pairs.Values.Where(p => p.Seen.Count >= 6 && !Shares(p.Ra, p.Rb)).ToList();
        double Need(Pair p) => (Width(p.A) + Width(p.B)) / 2 - (p.Dmin + RibbonMargin - 0.05);
        // (stable, and the need is worked out on the widths before any narrowing, as the comparer of a sort sees them)
        todo = todo.OrderByDescending(Need).ToList();
        var touched = new HashSet<Row>(ReferenceEqualityComparer.Instance);
        foreach (var st in todo)
        {
            var e = Need(st);
            if (e <= 0) continue;
            if (st.Dmin < SepMin) { left++; continue; }
            var (ca, cb) = Allocate(st.A, st.B, 2 * e, false);
            if (ca + cb < 2 * e - 0.01)
            {
                double wa = Width(st.A), wb = Width(st.B);
                st.A["width"] = wa - ca;
                st.B["width"] = wb - cb;
                var (da, db) = Allocate(st.A, st.B, 2 * e - ca - cb, true);
                st.A["width"] = wa;
                st.B["width"] = wb;
                ca += da;
                cb += db;
            }
            if (ca < 0.005 && cb < 0.005) { left++; continue; }
            st.A["width"] = M.Round((Width(st.A) - ca) * 100) / 100;
            st.B["width"] = M.Round((Width(st.B) - cb) * 100) / 100;
            touched.Add(st.A);
            touched.Add(st.B);
            if (ca + cb < 2 * e - 0.01) left++;
        }
        narrowed = touched.Count;
        // a narrower piece leaves a step in the kerb where it joins its neighbour: the wider one comes down to StepMax over it
        (double, double) Dir(Row r, bool atStart)
        {
            var p = Pts(r);
            double[] a = atStart ? p[0] : p[^1], b = atStart ? p[1] : p[^2];
            var l = JsMath.Hypot(b[0] - a[0], b[1] - a[1]);
            if (l == 0) l = 1;
            return ((b[0] - a[0]) / l, (b[1] - a[1]) / l);
        }
        var joints = new List<(Row A, Row B)>();
        foreach (var set in nodes.Values)
        {
            if (set.Count != 2) continue;
            Row a = car[set[0]], b = car[set[1]];
            foreach (var aStart in new[] { true, false })
                foreach (var bStart in new[] { true, false })
                {
                    var pa = aStart ? Pts(a)[0] : Pts(a)[^1];
                    var pb = bStart ? Pts(b)[0] : Pts(b)[^1];
                    if (Cm(pa) != Cm(pb)) continue;
                    var (ax, ay) = Dir(a, aStart);
                    var (bx, by) = Dir(b, bStart);
                    if (ax * bx + ay * by > -0.8) continue;
                    if (a.Str("cat") != b.Str("cat") || Level(a) != Level(b) || a.Has("roundabout") || b.Has("roundabout") || LaneCount(a) != LaneCount(b)) continue;
                    joints.Add((a, b));
                }
        }
        for (var pass = 0; pass < 10; pass++)
        {
            var changed = 0;
            foreach (var (a, b) in joints)
            {
                var (lo, hi) = Width(a) <= Width(b) ? (a, b) : (b, a);
                if (Width(hi) - Width(lo) <= StepMax || hi.Str("widthSrc") == "tag") continue;
                // a lane or street widened to the fronts (road_streetspace.mjs) has no lanes that force the step
                var w = Math.Max(M.Round((Width(lo) + StepMax) * 100) / 100, hi.Str("widthSrc") == "gevels" ? MinWidth : FloorWidth(hi, true));
                if (w < Width(hi) - 0.005)
                {
                    hi["width"] = w;
                    changed++;
                    smoothed++;
                }
            }
            if (changed == 0) break;
        }
        return (todo.Count, narrowed, left, smoothed);
    }

    private const double DryTol = 0.1, BankM = 3;

    /// <summary>A car road through water without a bridge tag or profile is a culvert under a dike: a dry deck.</summary>
    public static int MarkDryRoads(IReadOnlyList<Row> roads, IEnumerable<Row> water)
    {
        var grid = new SpatialGrid<Row>(80);
        foreach (var w in water)
        {
            if (w.Get("pts") is not double[][] p || p.Length < 4) continue;
            grid.Insert(w, Geo2.Bounds(p));
        }
        var bridgeEnds = new HashSet<(double, double)>();
        foreach (var r in roads)
            if (r.Has("bridge") && !r.Has("tunnel") && Pts(r).Length > 1)
            {
                bridgeEnds.Add(Cm(Pts(r)[0]));
                bridgeEnds.Add(Cm(Pts(r)[^1]));
            }
        var n = 0;
        (double, double)[] offsets = [(0, 0), (DryTol, 0), (-DryTol, 0), (0, DryTol), (0, -DryTol)];
        foreach (var r in roads)
        {
            if (r.Has("bridge") || r.Has("z") || r.Str("cat") is not ("major" or "normal" or "minor" or "service")) continue;
            var p = Pts(r);
            var b = Geo2.Bounds(p);
            var polys = grid.Query(b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1);
            if (polys.Count == 0) continue;
            double total = 0;
            for (var i = 1; i < p.Length; i++) total += JsMath.Hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
            bool bank0 = bridgeEnds.Contains(Cm(p[0])), bank1 = bridgeEnds.Contains(Cm(p[^1])), wet = false;
            double at = 0;
            for (var i = 0; i < p.Length - 1 && !wet; i++)
            {
                double ax = p[i][0], ay = p[i][1], bx = p[i + 1][0], by = p[i + 1][1];
                var len = JsMath.Hypot(bx - ax, by - ay);
                var steps = Math.Max(1, Math.Ceiling(len / 2));
                for (var k = 0; k <= steps && !wet; k++)
                {
                    double x = ax + (bx - ax) * k / steps, y = ay + (by - ay) * k / steps;
                    var s = at + len * k / steps;
                    var hit = false;
                    foreach (var (dx, dy) in offsets)
                        if (Geo2.WaterPolyIn(polys, x + dx, y + dy) is not null) { hit = true; break; }
                    if (!hit) continue;
                    if (!((bank0 && s < BankM) || (bank1 && total - s < BankM))) wet = true;
                }
                at += len;
            }
            if (!wet) continue;
            r["bridge"] = true;
            r["dryCrossing"] = true;
            n++;
        }
        return n;
    }

    private const double Snap = 0.15, StationSnap = 120;

    /// <summary>The points of the handwork (bus lanes and roads, roadZ) onto the nearest road vertex within 15 cm.</summary>
    public static (int Moved, int Total) SnapExtras(Row extras, IReadOnlyList<Row> roads)
    {
        const double cell = 2;
        var grid = new Dictionary<(double, double), List<double[]>>();
        foreach (var r in roads)
            foreach (var p in Pts(r))
            {
                var key = (Math.Floor(p[0] / cell) + 0.0, Math.Floor(p[1] / cell) + 0.0);
                if (!grid.TryGetValue(key, out var list)) grid[key] = list = [];
                list.Add(p);
            }
        double[]? Near(double[] p)
        {
            double[]? best = null;
            var bd = Snap;
            double cx = Math.Floor(p[0] / cell), cy = Math.Floor(p[1] / cell);
            for (var i = -1; i <= 1; i++)
                for (var j = -1; j <= 1; j++)
                    if (grid.TryGetValue((cx + i + 0.0, cy + j + 0.0), out var list))
                        foreach (var q in list)
                        {
                            var d = JsMath.Hypot(q[0] - p[0], q[1] - p[1]);
                            if (d <= bd) { bd = d; best = q; }
                        }
            return best;
        }
        int moved = 0, total = 0;
        foreach (var key in new[] { "busRoads", "busLanes" })
            foreach (var b in (extras.Get(key) as List<object?> ?? []).Cast<Row>())
            {
                if (b.Get("pts") is not double[][] pts) continue;
                for (var i = 0; i < pts.Length; i++)
                {
                    total++;
                    if (Near(pts[i]) is not { } q || (q[0] == pts[i][0] && q[1] == pts[i][1])) continue;
                    pts[i] = [q[0], q[1]];
                    moved++;
                }
            }
        foreach (var z in (extras.Get("roadZ") as List<object?> ?? []).Cast<Row>())
        {
            if (z.Get("at") is not double[] at) continue;
            total++;
            if (Near(at) is not { } q) continue;
            z["at"] = new[] { q[0], q[1] };
            moved++;
        }
        return (moved, total);
    }

    /// <summary>A station within 120 m of the station building of the handwork takes its place.</summary>
    public static int AnchorStations(IEnumerable<Row> stations, IEnumerable<Row> landmarks)
    {
        var buildings = landmarks.Where(l => l.Str("kind") == "station").ToList();
        var moved = 0;
        foreach (var st in stations)
        {
            Row? best = null;
            var bd = StationSnap;
            foreach (var l in buildings)
            {
                var d = JsMath.Hypot((double)l["x"]! - (double)st["x"]!, (double)l["y"]! - (double)st["y"]!);
                if (d < bd) { bd = d; best = l; }
            }
            if (best is null || bd <= 0) continue;
            st["x"] = best["x"];
            st["y"] = best["y"];
            moved++;
        }
        return moved;
    }
}
