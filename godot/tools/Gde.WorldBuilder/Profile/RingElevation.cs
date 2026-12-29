namespace Gde.WorldBuilder.Profile;

/// <summary>scripts/world/ring_elevation.mjs: the first heights of the ring road and its grade separations, from the OSM tags.</summary>
internal static class RingElevation
{
    private const double Lift = 6.0, Sunk = -6.5, Clear = 5.6, MaxGrade = 0.05, Step = 8.0, SmoothGrade = 0.058, UnderWater = -8.2;
    private const double Shoulder = 1.8, CoupleTol = 0.1, CoupleAngle = 35.0, CoupleOverlap = 0.5;
    private const int SmoothIters = 6, CoupleRounds = 3, KuilMax = 4;

    public sealed record Report(int Roads, int Crossings, int Fallbacks, int LowClearance, int Filled);

    // a point on a 10 cm grid; G separates the levels at a crossing that is no junction
    private readonly record struct Key(double X, double Y, int G = int.MinValue);
    private static Key KeyOf(double[] p) => new(M.Round(p[0] * 10), M.Round(p[1] * 10));

    private static bool IsRing(Way r) => r.Type is "motorway" or "motorway_link" or "trunk" or "trunk_link" or "primary" or "primary_link";
    private static bool IsDown(Way r) => r.Tunnel || r.Layer < 0;
    private static bool IsUp(Way r) => r.Bridge || r.Layer > 0;
    private static bool IsPath(Way r) => r.Cat is "cycle" or "foot";
    private static double W(Way r) => double.IsNaN(r.Width) ? 6 : r.Width;
    private static int Rank(string type) => type switch
    {
        "motorway" => 0, "trunk" => 1, "primary" => 2, "motorway_link" => 3, "trunk_link" => 4, "primary_link" => 5, _ => 9,
    };

    /// <summary>The railway lines of the OSM elements as crossing items; a bridge without a layer is layer 1.</summary>
    public static List<Way> RailItemsFrom(IEnumerable<Row> elements, Func<double, double, double[]> project)
    {
        var items = new List<Way>();
        foreach (var w in elements)
        {
            var t = w.Get("tags") as Row;
            if (w.Str("type") != "way" || t.Str("railway") != "rail") continue;
            var g = w.Get("g") switch
            {
                double[][] points => points.Select(q => (q[0], q[1])).ToList(),
                List<object?> pairs => pairs.Cast<List<object?>>().Select(q => ((double)q[0]!, (double)q[1]!)).ToList(),
                _ => (w.Get("geometry") as List<object?> ?? []).Cast<Row>().Select(q => ((double)q["lat"]!, (double)q["lon"]!)).ToList(),
            };
            if (g.Count < 2) continue;
            var parsed = Js.ParseInt(t.Str("layer") is { Length: > 0 } l ? l : "0");
            var layer = double.IsFinite(parsed) ? parsed : 0;
            if (t.Str("bridge") is "yes" or "viaduct" && layer == 0) layer = 1;
            items.Add(new Way(new Row { ["pts"] = g.Select(q => project(q.Item1, q.Item2)).ToArray(), ["layer"] = layer, ["type"] = "rail", ["cat"] = "rail" }, rail: true));
        }
        return items;
    }

    private static (double T, double U)? Intersect(double[] a, double[] b, double[] c, double[] d)
    {
        double rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1];
        var den = rx * sy - ry * sx;
        if (Math.Abs(den) < 1e-9) return null;
        double qx = c[0] - a[0], qy = c[1] - a[1];
        double t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den;
        return t > 0 && t < 1 && u > 0 && u < 1 ? (t, u) : null;
    }

    private static List<(Way Up, Way Lo, double X, double Y)> Crossings(List<Way> roads, List<Way> rails)
    {
        var grid = new Cells<(int Item, int Seg)>(60.0);
        var items = roads.Where(r => RoadNet.IsCar(r.Cat) || IsPath(r)).Concat(rails).ToList();
        for (var idx = 0; idx < items.Count; idx++)
        {
            var p = items[idx].Pts;
            for (var i = 0; i < p.Length - 1; i++)
                grid.AddBox(Math.Min(p[i][0], p[i + 1][0]), Math.Min(p[i][1], p[i + 1][1]),
                    Math.Max(p[i][0], p[i + 1][0]), Math.Max(p[i][1], p[i + 1][1]), (idx, i));
        }
        var seen = new HashSet<(int, int, int, int)>();
        var found = new List<(Way, Way, double, double)>();
        foreach (var cell in grid.Map.Values)
            for (var a = 0; a < cell.Count; a++)
            {
                var (ia, sa) = cell[a];
                var ra = items[ia];
                for (var b = a + 1; b < cell.Count; b++)
                {
                    var (ib, sb) = cell[b];
                    if (ia == ib) continue;
                    var rb = items[ib];
                    if (!(IsRing(ra) || IsRing(rb))) continue;
                    if (ra.Rail && rb.Rail) continue;
                    // foot and cycle ways never set ring heights; only a path on a bridge over a ring road rises with it
                    if ((IsPath(ra) || IsPath(rb)) && !((IsPath(ra) && IsUp(ra) && !IsUp(rb) && IsRing(rb)) || (IsPath(rb) && IsUp(rb) && !IsUp(ra) && IsRing(ra)))) continue;
                    if (!seen.Add((Math.Min(ia, ib), Math.Max(ia, ib), ia < ib ? sa : sb, ia < ib ? sb : sa))) continue;
                    double[] pa = ra.Pts[sa], pb = ra.Pts[sa + 1], pc = rb.Pts[sb], pd = rb.Pts[sb + 1];
                    Key kA = KeyOf(pa), kB = KeyOf(pb), kC = KeyOf(pc), kD = KeyOf(pd);
                    if (kA == kC || kA == kD || kB == kC || kB == kD) continue;
                    if (Intersect(pa, pb, pc, pd) is not { } hit) continue;
                    double la = ra.Layer, lb = rb.Layer;
                    if (la == lb)
                    {
                        int ua = (IsUp(ra) ? 1 : 0) - (IsDown(ra) ? 1 : 0), ub = (IsUp(rb) ? 1 : 0) - (IsDown(rb) ? 1 : 0);
                        if (ua == ub) continue;
                        la = ua;
                        lb = ub;
                    }
                    double x = pa[0] + (pb[0] - pa[0]) * hit.T, y = pa[1] + (pb[1] - pa[1]) * hit.T;
                    var (up, lo) = la > lb ? (ra, rb) : (rb, ra);
                    found.Add((up, lo, x, y));
                }
            }
        return found;
    }

    private static Dictionary<Way, Key[]> VertexKeys(List<Way> roads)
    {
        var at = new OrderedDictionary<Key, List<(Way R, int I)>>();
        foreach (var r in roads)
        {
            var p = r.Pts;
            for (var i = 0; i < p.Length; i++)
            {
                var k = KeyOf(p[i]);
                if (!at.TryGetValue(k, out var l)) at[k] = l = [];
                l.Add((r, i));
            }
        }
        var split = new Dictionary<(Way, int), Key>();
        foreach (var (k, list) in at)
        {
            var g = list.Select(e => RoadNet.GradeOrder(e.R)).ToList();
            int top = g.Max(), bottom = g.Min();
            if (!(top > 0 && top > bottom)) continue;
            if (!list.Where((e, q) => g[q] == top && e.I > 0 && e.I < e.R.Pts.Length - 1 && e.R.Layer > 0).Any()) continue;
            for (var q = 0; q < list.Count; q++) if (g[q] < top) split[(list[q].R, list[q].I)] = k with { G = g[q] };
        }
        return roads.ToDictionary(r => r, r => r.Pts.Select((p, i) => split.TryGetValue((r, i), out var k) ? k : KeyOf(p)).ToArray());
    }

    private static bool PointInPoly(double x, double y, double[][] pts)
    {
        var inside = false;
        for (int i = 0, j = pts.Length - 1; i < pts.Length; j = i++)
        {
            double xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
            if (yi > y != yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
        }
        return inside;
    }

    private static double Get(OrderedDictionary<Key, double> m, Key k, double d) => m.TryGetValue(k, out var v) ? v : d;

    private static (OrderedDictionary<Key, double> Lo, OrderedDictionary<Key, double> Hi) BasePlateaus(List<Way> roads, List<double[][]> water, Dictionary<Way, Key[]> keys)
    {
        var lo = new OrderedDictionary<Key, double>();
        var hi = new OrderedDictionary<Key, double>();
        var boxes = water.Select(w =>
        {
            double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
            foreach (var p in w)
            {
                if (p[0] < x0) x0 = p[0];
                if (p[0] > x1) x1 = p[0];
                if (p[1] < y0) y0 = p[1];
                if (p[1] > y1) y1 = p[1];
            }
            return (X0: x0 - 6, Y0: y0 - 6, X1: x1 + 6, Y1: y1 + 6, P: w);
        }).ToList();
        (double, double)[] offsets = [(0, 0), (6, 0), (-6, 0), (0, 6), (0, -6)];
        bool Wet(double x, double y) => boxes.Any(b => x >= b.X0 && x <= b.X1 && y >= b.Y0 && y <= b.Y1
            && offsets.Any(o => PointInPoly(x + o.Item1, y + o.Item2, b.P)));
        foreach (var r in roads)
        {
            if (!IsRing(r) || !RoadNet.IsCar(r.Cat)) continue;
            var k = keys[r];
            var p = r.Pts;
            if (IsDown(r) && !r.Bridge)
                for (var i = 0; i < p.Length; i++) hi[k[i]] = Math.Min(Get(hi, k[i], 1e9), Wet(p[i][0], p[i][1]) ? UnderWater : Sunk);
            else if (r.Viaduct)
                for (var i = 0; i < p.Length; i++) lo[k[i]] = Math.Max(Get(lo, k[i], -1e9), Lift);
        }
        return (lo, hi);
    }

    private static Dictionary<Key, List<(Key To, double L)>> Graph(List<Way> roads, Dictionary<Way, Key[]> keys)
    {
        var adj = new Dictionary<Key, List<(Key, double)>>();
        void Add(Key a, Key b, double len)
        {
            if (!adj.TryGetValue(a, out var l)) adj[a] = l = [];
            l.Add((b, len));
        }
        foreach (var r in roads)
        {
            var p = r.Pts;
            var k = keys[r];
            for (var i = 0; i < p.Length - 1; i++)
            {
                var len = M.Hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
                Add(k[i], k[i + 1], len);
                Add(k[i + 1], k[i], len);
            }
        }
        return adj;
    }

    // sign 1: the lowest height the lower bounds allow; -1: the highest the upper bounds allow
    private static OrderedDictionary<Key, double> Propagate(Dictionary<Key, List<(Key To, double L)>> adj, OrderedDictionary<Key, double> bound, double sign, double reach = 14.0)
    {
        var val = new OrderedDictionary<Key, double>();
        var heap = new MaxHeap<Key>();
        foreach (var (k, b) in bound) { val[k] = b * sign; heap.Push(b * sign, k); }
        while (heap.Count > 0)
        {
            var (v, u) = heap.Pop();
            if (v < Get(val, u, -1e9) - 1e-9 || !adj.TryGetValue(u, out var next)) continue;
            foreach (var (w, len) in next)
            {
                var nw = v - MaxGrade * len;
                if (nw > -reach && nw > Get(val, w, -1e9) + 1e-9) { val[w] = nw; heap.Push(nw, w); }
            }
        }
        var signed = new OrderedDictionary<Key, double>();
        foreach (var (k, v) in val) signed.Add(k, v * sign);
        return signed;
    }

    private static double[][] Densify(double[][] pts, double step)
    {
        var dense = new List<double[]> { pts[0] };
        for (var q = 0; q < pts.Length - 1; q++)
        {
            double[] a = pts[q], b = pts[q + 1];
            var n = Math.Max(1, Math.Ceiling(M.Hypot(b[0] - a[0], b[1] - a[1]) / step));
            // the original vertices stay as they are: a node two ways share must not come apart
            for (var i = 1; i <= n; i++)
                dense.Add(i == n ? b : [M.Round((a[0] + (b[0] - a[0]) * i / n) * 10) / 10, M.Round((a[1] + (b[1] - a[1]) * i / n) * 10) / 10]);
        }
        var unique = new List<double[]> { dense[0] };
        foreach (var p in dense.Skip(1))
            if (p[0] != unique[^1][0] || p[1] != unique[^1][1]) unique.Add(p);
        return unique.ToArray();
    }

    private static OrderedDictionary<Key, double> SolveField(Dictionary<Key, List<(Key To, double L)>> adj, OrderedDictionary<Key, double> loB, OrderedDictionary<Key, double> hiB)
    {
        OrderedDictionary<Key, double> lo = Propagate(adj, loB, 1), hi = Propagate(adj, hiB, -1);
        var z = new OrderedDictionary<Key, double>();
        foreach (var k in lo.Keys.Concat(hi.Keys))
        {
            double a = Get(lo, k, -1e9), b = Get(hi, k, 1e9);
            var v = a <= b ? Math.Min(Math.Max(0.0, a), b) : (a + b) / 2;
            if (Math.Abs(v) > 1e-3) z[k] = v;
        }
        return z;
    }

    private static double ZOn(Way r, OrderedDictionary<Key, double> zmap, double x, double y, Dictionary<Way, Key[]> keys)
    {
        if (r.Rail) return 0; // RAIL_Z
        var p = r.Pts;
        var k = keys[r];
        double best = 1e18, bz = 0.0;
        for (var i = 0; i < p.Length - 1; i++)
        {
            double ax = p[i][0], ay = p[i][1], dx = p[i + 1][0] - ax, dy = p[i + 1][1] - ay, l2 = dx * dx + dy * dy;
            if (!(l2 > 0)) l2 = 1;
            var t = M.Clamp01(((x - ax) * dx + (y - ay) * dy) / l2);
            double ex = ax + dx * t - x, ey = ay + dy * t - y, d = ex * ex + ey * ey;
            if (d < best) { best = d; bz = Get(zmap, k[i], 0) * (1 - t) + Get(zmap, k[i + 1], 0) * t; }
        }
        return bz;
    }

    // ring roads side by side with overlapping surfaces: the lesser one keeps within CoupleTol of the other
    private sealed class Coupler
    {
        private readonly Dictionary<Way, Key[]> keys;
        private readonly OrderedDictionary<Key, (Way L, int I, double T)> links = [];

        public Coupler(List<Way> all, Dictionary<Way, Key[]> vertexKeys)
        {
            keys = vertexKeys;
            var roads = all.Where(r => IsRing(r) && RoadNet.IsCar(r.Cat)).ToList();
            var order = new Dictionary<Way, (double Rank, double Len)>();
            foreach (var r in roads)
            {
                var p = r.Pts;
                double s = 0;
                for (var i = 0; i < p.Length - 1; i++) s += M.Hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
                order[r] = (Rank(r.Type), -s);
            }
            const double g = 40.0;
            var grid = new Cells<(Way R, int I)>(g);
            foreach (var r in roads)
            {
                var p = r.Pts;
                var hs = W(r) / 2 + Shoulder;
                for (var i = 0; i < p.Length - 1; i++)
                    grid.AddBox(Math.Min(p[i][0], p[i + 1][0]) - hs, Math.Min(p[i][1], p[i + 1][1]) - hs,
                        Math.Max(p[i][0], p[i + 1][0]) + hs, Math.Max(p[i][1], p[i + 1][1]) + hs, (r, i));
            }
            var cosMax = FdLibm.Cos(CoupleAngle * Math.PI / 180);
            foreach (var f in roads)
            {
                var p = f.Pts;
                double hf = W(f) / 2 + Shoulder;
                var of = order[f];
                var k = keys[f];
                var own = k.ToHashSet();
                for (var j = 0; j < p.Length; j++)
                {
                    var q = p[j];
                    double[] a = p[Math.Max(0, j - 1)], b = p[Math.Min(p.Length - 1, j + 1)];
                    var fl = M.Hypot(b[0] - a[0], b[1] - a[1]);
                    if (!(fl > 0)) fl = 1;
                    double fx = (b[0] - a[0]) / fl, fy = (b[1] - a[1]) / fl;
                    (double D, Way L, int I, double T)? best = null;
                    foreach (var (l, i) in grid.At(q[0], q[1]) ?? [])
                    {
                        if (l == f) continue;
                        var ol = order[l];
                        var cmp = ol.Rank - of.Rank;
                        if (cmp == 0) cmp = ol.Len - of.Len;
                        if (cmp >= 0) continue;
                        double[] pa = l.Pts[i], pb = l.Pts[i + 1];
                        var lk = keys[l];
                        if (own.Contains(lk[i]) && own.Contains(lk[i + 1])) continue;
                        double dx = pb[0] - pa[0], dy = pb[1] - pa[1], len = M.Hypot(dx, dy);
                        if (len < 1e-6 || Math.Abs((fx * dx + fy * dy) / len) < cosMax) continue;
                        var t = Math.Max(0.0, Math.Min(1.0, ((q[0] - pa[0]) * dx + (q[1] - pa[1]) * dy) / (len * len)));
                        var d = M.Hypot(pa[0] + dx * t - q[0], pa[1] + dy * t - q[1]);
                        if (d < hf + W(l) / 2 + Shoulder - CoupleOverlap && (best is null || d < best.Value.D)) best = (d, l, i, t);
                    }
                    if (best is { } h) links.TryAdd(k[j], (h.L, h.I, h.T));
                }
            }
        }

        // follower point to the height of the leader there, where either is off street level
        public OrderedDictionary<Key, double> Bands(OrderedDictionary<Key, double> zmap)
        {
            var bands = new OrderedDictionary<Key, double>();
            foreach (var (k, (l, i, t)) in links)
            {
                var lk = keys[l];
                var zc = Get(zmap, lk[i], 0) * (1 - t) + Get(zmap, lk[i + 1], 0) * t;
                if (Math.Abs(zc) > 0.05 || Math.Abs(Get(zmap, k, 0)) > 0.05) bands[k] = zc;
            }
            return bands;
        }

        public List<Key> Leaders(IEnumerable<Key> ks)
        {
            var leaders = new OrderedDictionary<Key, bool>();
            foreach (var k in ks)
            {
                var (l, i, _) = links[k];
                var lk = keys[l];
                leaders.TryAdd(lk[i], true);
                leaders.TryAdd(lk[i + 1], true);
            }
            return leaders.Keys.ToList();
        }
    }

    // which side of a crossing moves: 'u', 'l' or '\0'
    private static char Mover(Way up, Way lo, double zl)
    {
        if (lo.Rail) return !up.Rail && IsRing(up) && IsUp(up) ? 'u' : '\0';
        if (up.Rail) return IsRing(lo) && IsDown(lo) ? 'l' : '\0';
        if (IsUp(up) && !(IsDown(lo) && zl < -1)) return 'u';
        if (IsDown(lo)) return 'l';
        return IsRing(up) ? 'u' : 'l';
    }

    /// <summary>Sets z (and denser pts) on the ring roads and what they cross.</summary>
    public static Report RingHeights(List<Way> roads, List<double[][]> water, List<Way>? rails = null)
    {
        rails ??= [];
        foreach (var r in roads) r.Z = null;
        var cross = Crossings(roads, rails);
        var involved = new HashSet<Way>();
        foreach (var c in cross)
        {
            if (!c.Up.Rail) involved.Add(c.Up);
            if (!c.Lo.Rail) involved.Add(c.Lo);
        }
        var originals = new Dictionary<Way, HashSet<Key>>();
        foreach (var r in roads)
            if (IsRing(r) || involved.Contains(r)) { originals[r] = r.Pts.Select(KeyOf).ToHashSet(); r.Pts = Densify(r.Pts, Step); }
        cross = Crossings(roads, rails);
        var keys = VertexKeys(roads);
        var adj = Graph(roads, keys);
        var (loB, hiB) = BasePlateaus(roads, water, keys);
        var zmap = new OrderedDictionary<Key, double>();
        var fallbacks = 0;
        for (var it = 0; it < 24; it++)
        {
            zmap = SolveField(adj, loB, hiB);
            var changed = 0;
            foreach (var (up, lo, x, y) in cross)
            {
                double zu = ZOn(up, zmap, x, y, keys), zl = ZOn(lo, zmap, x, y, keys);
                if (zu - zl >= Clear - 0.05) continue;
                var m = Mover(up, lo, zl);
                if (m == '\0') continue;
                var (road, other) = m == 'u' ? (up, lo) : (lo, up);
                var reach = (!other.Rail ? W(other) / 2 : 3.0) + 3.0;
                var need = m == 'u' ? zl + Clear : zu - Clear;
                var hit = 0;
                var rk = keys[road];
                var p = road.Pts;
                for (var i = 0; i < p.Length; i++)
                {
                    if (M.Hypot(p[i][0] - x, p[i][1] - y) > reach) continue;
                    var k = rk[i];
                    if (m == 'u' && Get(loB, k, -1e9) < need - 0.01) { loB[k] = need; hit++; }
                    else if (m == 'l' && Get(hiB, k, 1e9) > need + 0.01) { hiB[k] = need; hit++; }
                }
                changed += hit;
                if (hit > 0 || other.Rail || zu - zl > Clear - 0.3) continue;
                // the mover cannot get there within MaxGrade: the other road gives way
                var oReach = W(road) / 2 + 3.0;
                var oNeed = m == 'u' ? zu - Clear : zl + Clear;
                var ok = keys[other];
                var o = other.Pts;
                for (var i = 0; i < o.Length; i++)
                {
                    if (M.Hypot(o[i][0] - x, o[i][1] - y) > oReach) continue;
                    var k = ok[i];
                    if (m == 'u' && Get(hiB, k, 1e9) > oNeed + 0.01) { hiB[k] = oNeed; changed++; fallbacks++; }
                    else if (m == 'l' && Get(loB, k, -1e9) < oNeed - 0.01) { loB[k] = oNeed; changed++; fallbacks++; }
                }
            }
            if (changed == 0) break;
        }

        // ring roads side by side: the lesser one follows as long as their surfaces overlap
        var coupler = new Coupler(roads, keys);
        var band = new OrderedDictionary<Key, double>();
        var frozen = new OrderedDictionary<Key, double>();
        var lockLo = new OrderedDictionary<Key, double>(loB);
        var lockHi = new OrderedDictionary<Key, double>(hiB);
        foreach (var (up, lo, x, y) in cross)
        {
            if (Mover(up, lo, 0) == '\0') continue;
            foreach (var (road, sign) in new[] { (up, 1), (lo, -1) })
            {
                if (road.Rail) continue;
                var other = sign > 0 ? lo : up;
                var reach = (!other.Rail ? W(other) / 2 : 3.0) + 3.0;
                var rk = keys[road];
                var p = road.Pts;
                for (var i = 0; i < p.Length; i++)
                {
                    if (M.Hypot(p[i][0] - x, p[i][1] - y) > reach) continue;
                    var k = rk[i];
                    var z = Get(zmap, k, 0.0);
                    if (sign > 0) lockLo[k] = Math.Max(Get(lockLo, k, -1e9), z);
                    else lockHi[k] = Math.Min(Get(lockHi, k, 1e9), z);
                }
            }
        }
        OrderedDictionary<Key, double> envLo = Propagate(adj, lockLo, 1), envHi = Propagate(adj, lockHi, -1);
        double ClampEnv(Key k, double z) => Math.Min(Math.Max(z, Get(envLo, k, -1e9)), Get(envHi, k, 1e9));
        for (var round = 0; round < CoupleRounds; round++)
        {
            var nb = coupler.Bands(zmap);
            var pull = new Dictionary<Key, List<double>>();
            foreach (var (k, zc) in nb)
            {
                if (Get(envLo, k, -1e9) > Get(envHi, k, 1e9)) continue;
                var t = ClampEnv(k, zc);
                band[k] = t;
                if (Math.Abs(t - zc) > CoupleTol)
                    foreach (var lk in coupler.Leaders([k]))
                    {
                        if (!pull.TryGetValue(lk, out var l)) pull[lk] = l = [];
                        l.Add(t);
                    }
            }
            foreach (var lk in coupler.Leaders(nb.Keys))
            {
                if (band.ContainsKey(lk) || Get(envLo, lk, -1e9) > Get(envHi, lk, 1e9)) continue;
                if (pull.TryGetValue(lk, out var l)) frozen[lk] = ClampEnv(lk, l.Aggregate(0.0, (a, b) => a + b) / l.Count);
                else if (!frozen.ContainsKey(lk)) frozen[lk] = Get(zmap, lk, 0.0);
            }
            var low = new OrderedDictionary<Key, double>(lockLo);
            var high = new OrderedDictionary<Key, double>(lockHi);
            foreach (var (k, z) in frozen) if (!band.ContainsKey(k)) { low[k] = z; high[k] = z; }
            foreach (var (k, t) in band)
            {
                double el = Get(envLo, k, -1e9), eh = Get(envHi, k, 1e9);
                low[k] = Math.Max(Get(low, k, -1e9), Math.Max(t - CoupleTol, el));
                high[k] = Math.Min(Get(high, k, 1e9), Math.Min(t + CoupleTol, eh));
            }
            zmap = SolveField(adj, low, high);
        }
        var isFixed = loB.Keys.Concat(hiB.Keys).Concat(band.Keys).Concat(frozen.Keys).ToHashSet();

        // vertical curves: relax the free points towards their neighbours
        for (var round = 0; round < SmoothIters; round++)
        {
            var nxt = new List<(Key, double)>();
            foreach (var (k, z) in zmap)
            {
                if (isFixed.Contains(k) || !adj.TryGetValue(k, out var ns)) continue;
                double wsum = 0, acc = 0;
                foreach (var (n, len) in ns) { wsum += 1.0 / Math.Max(len, 1.0); acc += Get(zmap, n, 0.0) / Math.Max(len, 1.0); }
                var v = z * 0.5 + acc / wsum * 0.5;
                foreach (var (n, len) in ns)
                    if (isFixed.Contains(n)) { var zn = Get(zmap, n, 0.0); v = Math.Min(Math.Max(v, zn - SmoothGrade * len), zn + SmoothGrade * len); }
                nxt.Add((k, v));
            }
            foreach (var (k, v) in nxt) zmap[k] = v;
        }

        // dips: a short stretch between two high sources comes up to the lower of its two sides
        var filled = 0;
        foreach (var r in roads)
        {
            var n = r.Pts.Length;
            var k = keys[r];
            if (n < 3) continue;
            double ZAt(int i) => Get(zmap, k[i], 0.0);
            bool Free(int i) => !isFixed.Contains(k[i]) && adj.TryGetValue(k[i], out var l) && l.Count == 2;
            for (var q = 1; q < n - 1; q++)
            {
                var zq = ZAt(q);
                if (!Free(q) || zq > ZAt(q - 1) + 1e-9 || zq > ZAt(q + 1) + 1e-9 || (zq > ZAt(q - 1) - 0.005 && zq > ZAt(q + 1) - 0.005)) continue;
                int left = q - 1, right = q + 1;
                while (left > 0 && q - left < KuilMax && ZAt(left - 1) > ZAt(left) + 1e-9) left--;
                while (right < n - 1 && right - q < KuilMax && ZAt(right + 1) > ZAt(right) + 1e-9) right++;
                var m = Math.Min(ZAt(left), ZAt(right));
                var ok = true;
                for (var i = left + 1; i < right; i++) if (!Free(i)) { ok = false; break; }
                if (!ok) continue;
                for (var i = left + 1; i < right; i++)
                    if (ZAt(i) < m - 0.005) { zmap[k[i]] = Math.Min(m, Get(envHi, k[i], 1e9)); filled++; }
            }
        }

        var nRoads = 0;
        foreach (var r in roads)
        {
            var k = keys[r];
            var p = r.Pts;
            var zs = p.Select((_, i) => M.Round(Get(zmap, k[i], 0.0) * 100) / 100).ToArray();
            if (originals.TryGetValue(r, out var keepOrig))
            {
                // densified points without content (flat and straight) go
                var p2 = new List<double[]> { p[0] };
                var z2 = new List<double> { zs[0] };
                for (var i = 1; i < p.Length - 1; i++)
                {
                    var q = p[i];
                    if (keepOrig.Contains(KeyOf(q)) || (adj.TryGetValue(k[i], out var l) && l.Count > 2)) { p2.Add(q); z2.Add(zs[i]); continue; }
                    double[] a = p2[^1], b = p[i + 1];
                    double la = M.Hypot(q[0] - a[0], q[1] - a[1]), lb = M.Hypot(b[0] - q[0], b[1] - q[1]);
                    var lin = z2[^1] + (zs[i + 1] - z2[^1]) * la / (la + lb != 0 ? la + lb : 1);
                    if (Math.Abs(zs[i] - lin) > 0.03 || la > 40) { p2.Add(q); z2.Add(zs[i]); }
                }
                p2.Add(p[^1]);
                z2.Add(zs[^1]);
                r.Pts = p2.ToArray();
                zs = z2.ToArray();
            }
            if (zs.Any(z => Math.Abs(z) > 0.05)) { r.Z = zs; nRoads++; }
        }
        var bad = cross.Count(c => ZOn(c.Up, zmap, c.X, c.Y, keys) - ZOn(c.Lo, zmap, c.X, c.Y, keys) < Clear - 0.6 && Mover(c.Up, c.Lo, 0) != '\0');
        return new Report(nRoads, cross.Count, fallbacks, bad, filled);
    }
}
