using Gde.WorldBuilder.Derive;
namespace Gde.WorldBuilder.City;

/// <summary>
/// The city after the OSM tile build (scripts/world/stad_na.mjs tidyCity) and the choice of rows the city takes from
/// it (stad_laag.mjs): the handwork wins over OSM, courtyards are cut out, the old trees keep their species, no filled
/// forest tree on a course, road or building, and the municipality's objects.
/// </summary>
internal static class CityTidy
{
    private const double Cell = 32;
    private const int Samples = 8;

    /// <summary>A building made or changed by hand (stad.json): it stays and no OSM building lies on it.</summary>
    public static bool IsHandBuilding(Row b) =>
        b.Has("landmark") || b.Has("landmarkPart") || b.Has("parts") || b.Has("pitch") || b.Has("helipad") || b.Has("interior") || b.Has("markt") || b.Has("noPassages");

    private static double[][] Pts(Row r) => (double[][])r["pts"]!;

    private static (double X, double Y) Centroid(double[][] p)
    {
        double x = 0, y = 0;
        foreach (var q in p) { x += q[0]; y += q[1]; }
        return (x / p.Length, y / p.Length);
    }

    private static (double X, double Y) Middle(double[][] p)
    {
        var b = Geo2.Bounds(p);
        return ((b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
    }

    private static bool Overlaps(Row r, Row h)
    {
        var (x, y) = Centroid(Pts(r));
        var (hx, hy) = Centroid(Pts(h));
        return Geo2.InRing(x, y, Pts(h)) || Geo2.InRing(hx, hy, Pts(r));
    }

    /// <summary>stad_laag.mjs: is a row of the province part of the city (its middle or centroid inside the cover)?</summary>
    public static bool InCity(double[][] pts, Func<double, double, bool> inside)
    {
        var (mx, my) = Middle(pts);
        var (cx, cy) = Centroid(pts);
        return inside(mx, my) || inside(cx, cy);
    }

    /// <summary>stad_laag.mjs withHand: the handwork first, then the OSM rows that do not overlap it.</summary>
    public static List<Row> WithHand(IReadOnlyList<Row> rows, IReadOnlyList<Row> hand)
    {
        const double cell = 50;
        var grid = new Dictionary<(double, double), List<Row>>();
        foreach (var h in hand)
        {
            var (x, y) = Centroid(Pts(h));
            var key = (Math.Floor(x / cell) + 0.0, Math.Floor(y / cell) + 0.0);
            if (!grid.TryGetValue(key, out var list)) grid[key] = list = [];
            list.Add(h);
        }
        var keep = rows.Where(r =>
        {
            var (x, y) = Centroid(Pts(r));
            for (var i = -2; i <= 2; i++)
                for (var j = -2; j <= 2; j++)
                    if (grid.TryGetValue((Math.Floor(x / cell) + i + 0.0, Math.Floor(y / cell) + j + 0.0), out var list) && list.Any(h => Overlaps(r, h)))
                        return false;
            return true;
        });
        return [.. hand, .. keep];
    }

    private static double SegDist(double x, double y, double[] a, double[] b)
    {
        double dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
        if (l2 == 0) l2 = 1e-9;
        var t = Math.Max(0, Math.Min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2));
        return JsMath.Hypot(a[0] + dx * t - x, a[1] + dy * t - y);
    }

    // half of the OSM row lies in the hand row: the centroid of a building with a courtyard can lie outside its outline
    private static bool CoveredBy(Row r, Row h)
    {
        double[][] rp = Pts(r), hp = Pts(h);
        double[] rb = Geo2.Bounds(rp), hb = Geo2.Bounds(hp);
        if (rb[0] > hb[2] || rb[2] < hb[0] || rb[1] > hb[3] || rb[3] < hb[1]) return false;
        int n = 0, inH = 0;
        for (var i = 0; i < Samples; i++)
            for (var j = 0; j < Samples; j++)
            {
                double x = rb[0] + (i + 0.5) / Samples * (rb[2] - rb[0]), y = rb[1] + (j + 0.5) / Samples * (rb[3] - rb[1]);
                if (!Geo2.InRing(x, y, rp)) continue;
                n++;
                if (Geo2.InRing(x, y, hp)) inH++;
            }
        // a thin or angular row without a sample: its corners, also inside within 0.5 m of the hand row
        if (n < 3)
            foreach (var p in rp)
            {
                n++;
                var d = double.PositiveInfinity;
                for (int i = 0, j = hp.Length - 1; i < hp.Length; j = i++) d = Math.Min(d, SegDist(p[0], p[1], hp[j], hp[i]));
                if (Geo2.InRing(p[0], p[1], hp) || d < 0.5) inH++;
            }
        return n > 0 && (double)inH / n >= 0.5;
    }

    public static List<Row> DropOverlapped(List<Row> rows, IReadOnlyList<Row> hand)
    {
        if (hand.Count == 0) return rows;
        var g = new BoxGrid<Row>(hand, h => Geo2.Bounds(Pts(h)), 4);
        return rows.Where(r =>
        {
            if (IsHandBuilding(r) || r.Has("canopy")) return true;
            var b = Geo2.Bounds(Pts(r));
            var near = new HashSet<Row>(ReferenceEqualityComparer.Instance);
            for (var x = b[0]; x <= b[2] + Cell; x += Cell)
                for (var y = b[1]; y <= b[3] + Cell; y += Cell)
                    near.UnionWith(g.At(Math.Min(x, b[2]), Math.Min(y, b[3])));
            return !near.Any(h => Overlaps(r, h) || CoveredBy(r, h));
        }).ToList();
    }

    // scripts/world/build_corridor.mjs cutIslands (P11 needs it for its relations too)
    private static double[][] CutIslands(double[][] outer, IReadOnlyList<double[][]> islands)
    {
        static bool SegX(double[] a, double[] b, double[] c, double[] d)
        {
            static double Side(double[] p, double[] q, double[] r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
            double d1 = Side(c, d, a), d2 = Side(c, d, b), d3 = Side(a, b, c), d4 = Side(a, b, d);
            return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
        }
        var ring = outer;
        foreach (var island in islands)
        {
            if (island.Length < 4 || !island.All(q => Geo2.InRing(q[0], q[1], ring))) continue;
            // (closed rings: the last point repeats the first)
            int n = ring.Length - 1, m = island.Length - 1;
            var pairs = new List<(double D, int I, int J)>();
            for (var i = 0; i < n; i++)
                for (var j = 0; j < m; j++) pairs.Add((JsMath.Hypot(ring[i][0] - island[j][0], ring[i][1] - island[j][1]), i, j));
            foreach (var (_, i, j) in pairs.OrderBy(p => p.D).Take(40))
            {
                var crosses = false;
                for (var k = 0; k < n && !crosses; k++)
                    if (k != i && (k + 1) % n != i && SegX(ring[i], island[j], ring[k], ring[k + 1])) crosses = true;
                for (var k = 0; k < m && !crosses; k++)
                    if (k != j && (k + 1) % m != j && SegX(ring[i], island[j], island[k], island[k + 1])) crosses = true;
                if (crosses) continue;
                var hole = new List<double[]>();
                for (var k = 0; k <= m; k++) hole.Add(island[(j + k) % m]);
                ring = [.. ring.Take(i + 1), .. hole, ring[i], .. ring.Skip(i + 1)];
                break;
            }
        }
        return ring;
    }

    /// <summary>The inner rings of binnenplaatsen.json cut out of the OSM buildings of those relations.</summary>
    public static int CutCourts(IEnumerable<Row> buildings, Row courts)
    {
        var cut = 0;
        foreach (var b in buildings)
        {
            if (b.Get("osm") is not { } osm || IsHandBuilding(b)) continue;
            if (courts.Get(osm is double d ? Js.Num(d) : osm.ToString()!) is not List<object?> rings) continue;
            var islands = rings.Select(r => r switch
            {
                double[][] p => p,
                List<object?> l => l.Select(q => q as double[] ?? ((List<object?>)q!).Select(v => (double)v!).ToArray()).ToArray(),
                _ => [],
            }).ToList();
            var pts = CutIslands(Pts(b), islands);
            if (pts.Length == Pts(b).Length) continue;
            b["pts"] = pts;
            cut++;
        }
        return cut;
    }

    /// <summary>The OSM tree within 0.5 m of a tree of the old city gets its species, height and flags (stad_bomen.json).</summary>
    public static int TreeSpecies(IReadOnlyList<double[]> trees, IEnumerable<double[]> old, int fillFlag = 1)
    {
        var g = new Dictionary<(double, double), List<int>>();
        for (var i = 0; i < trees.Count; i++)
        {
            var t = trees[i];
            if (t.Length > 4 && ((int)t[4] & fillFlag) != 0) continue;
            var key = (Math.Floor(t[0] / 2) + 0.0, Math.Floor(t[1] / 2) + 0.0);
            if (!g.TryGetValue(key, out var list)) g[key] = list = [];
            list.Add(i);
        }
        var done = new HashSet<int>();
        var n = 0;
        foreach (var o in old)
        {
            var best = -1;
            var bd = 0.5;
            for (var dx = -2; dx <= 2; dx += 2)
                for (var dy = -2; dy <= 2; dy += 2)
                    if (g.TryGetValue((Math.Floor((o[0] + dx) / 2) + 0.0, Math.Floor((o[1] + dy) / 2) + 0.0), out var list))
                        foreach (var i in list)
                        {
                            var d = JsMath.Hypot(trees[i][0] - o[0], trees[i][1] - o[1]);
                            if (d < bd && !done.Contains(i)) { bd = d; best = i; }
                        }
            if (best < 0) continue;
            done.Add(best);
            var tree = trees[best];
            // (both rows carry species, height and flags: the OSM layer's trees and stad_bomen.json)
            for (var k = 2; k < 5; k++) tree[k] = o[k];
            n++;
        }
        return n;
    }

    /// <summary>Removes the filled forest trees (flag) where greenery.mjs would not plant one; returns how many.</summary>
    public static int TreesClear(List<double[]> trees, IReadOnlyList<Row> roads, IReadOnlyList<Row> rails, IEnumerable<Row> buildings,
        IReadOnlyList<Row> water, Clearings clearings, int fillFlag = 1)
    {
        var index = new WaterIndex(water);
        var rg = new BoxGrid<Row>(roads, r => Geo2.Bounds(Pts(r)), 8);
        var tg = new BoxGrid<Row>(rails, r => Geo2.Bounds(Pts(r)), 5);
        var bg = new BoxGrid<Row>(buildings, b => Geo2.Bounds(Pts(b)), 3);
        bool Keep(double x, double y)
        {
            if (clearings.Contains(x, y)) return false;
            if (index.InWater(x, y) || index.NearestShore(x, y, 4).D < 1.5) return false;
            foreach (var r in rg.At(x, y))
            {
                var width = r.Dbl("width") is { } w && w != 0 ? w : 4;
                var hw = width / 2 + (r.Str("cat") == "foot" ? 1.2 : 2);
                var p = Pts(r);
                for (var i = 0; i < p.Length - 1; i++) if (SegDist(x, y, p[i], p[i + 1]) < hw) return false;
            }
            foreach (var b in bg.At(x, y))
            {
                var p = Pts(b);
                if (Geo2.InRing(x, y, p)) return false;
                for (int i = 0, j = p.Length - 1; i < p.Length; j = i++) if (SegDist(x, y, p[j], p[i]) < 2.5) return false;
            }
            foreach (var r in tg.At(x, y))
            {
                var p = Pts(r);
                for (var i = 0; i < p.Length - 1; i++) if (SegDist(x, y, p[i], p[i + 1]) < 4) return false;
            }
            return true;
        }
        return trees.RemoveAll(t => t.Length > 4 && ((int)t[4] & fillFlag) != 0 && !Keep(t[0], t[1]));
    }
}
