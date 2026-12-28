using System.Text.RegularExpressions;

namespace Gde.WorldBuilder;

/// <summary>
/// The build half of game/js/waterlevels.js: water bodies, kinds, levels, depths and boat classes, the ditch ribbon
/// repair and the polygon lookup. Surfaces, boats and the runtime queries stay in the game.
/// </summary>
internal static class WaterLevels
{
    public const double BoezemY = -2.3, SmallPondArea = 400, SmallPondLevel = -0.35, SmallPondDepth = 0.5, BoezemNap = -0.93;
    public const double BridgeDeckT = 0.5, ShippingClear = 5.25, ShippingWidth = 30, PondRoadClear = 15;
    private const double LakeArea = 250000, LakeWidth = 60, LockNear = 6, OverCanal = 0.9;
    private const double KindKanaal = 30, KindDiep = 9, KindVaart = 4;

    public readonly record struct Kind(double Depth, double Nav, double? Level = null);

    public static readonly Dictionary<string, Kind> Kinds = new(StringComparer.Ordinal)
    {
        ["kanaal"] = new(4.5, 4),
        ["diep"] = new(2.4, 3),
        ["vaart"] = new(1.4, 2),
        ["vijver"] = new(1.5, 1),
        ["zee"] = new(8.0, 4),
        ["meer"] = new(3.0, 3, -1.0),
        ["sloot"] = new(0.6, 1, -0.8),
    };

    private const RegexOptions AnyCase = RegexOptions.IgnoreCase | RegexOptions.CultureInvariant;
    public static readonly Regex MainWaterways = new("^(Eemskanaal|Van Starkenborghkanaal|Winschoterdiep|Noord-Willemskanaal|Reitdiep|Lauwers)", RegexOptions.CultureInvariant);
    public static readonly Regex ShippingNames = new("eemskanaal|starkenborgh|reitdiep|dollard|waddenzee|lauwersmeer|eems|hoendiep|winschoterdiep|noord-willemskanaal", AnyCase);

    private static double[][] Pts(Row w) => (double[][])w["pts"]!;

    // ------------------------------------------------------------- geometry

    public static double PolyArea(double[][] p)
    {
        double a = 0;
        for (int i = 0, j = p.Length - 1; i < p.Length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1];
        return Math.Abs(a / 2);
    }

    public static double PolyPerimeter(double[][] p)
    {
        double s = 0;
        for (int i = 0, j = p.Length - 1; i < p.Length; j = i++) s += JsMath.Hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]);
        return s;
    }

    private static double OwnWidth(double[][] p)
    {
        var around = PolyPerimeter(p);
        return 2 * PolyArea(p) / (around != 0 ? around : 1);
    }

    private static double[] BoundsOf(double[][] p)
    {
        double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
        foreach (var q in p) { x0 = Math.Min(x0, q[0]); y0 = Math.Min(y0, q[1]); x1 = Math.Max(x1, q[0]); y1 = Math.Max(y1, q[1]); }
        return [x0, y0, x1, y1];
    }

    // the row keeps its bounds, as in JavaScript, where they end up in the row itself
    private static double[] Bounds(Row w)
    {
        if (w.Get("bounds") is double[] b) return b;
        var made = BoundsOf(Pts(w));
        w["bounds"] = made;
        return made;
    }

    /// <summary>The first water row holding (x, y), or null (waterPolyIn).</summary>
    public static Row? PolyIn(IEnumerable<Row> polys, double x, double y)
    {
        foreach (var w in polys)
        {
            var b = Bounds(w);
            if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
            if (Geometry.InRing(x, y, Pts(w))) return w;
        }
        return null;
    }

    private static double DistToOutline(double[][] p, double x, double y)
    {
        var best = double.PositiveInfinity;
        for (int i = 0, j = p.Length - 1; i < p.Length; j = i++)
        {
            double ax = p[j][0], ay = p[j][1], dx = p[i][0] - ax, dy = p[i][1] - ay, l2 = dx * dx + dy * dy;
            if (l2 == 0) l2 = 1e-9;
            var t = Math.Max(0, Math.Min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
            best = Math.Min(best, JsMath.Hypot(ax + dx * t - x, ay + dy * t - y));
        }
        return best;
    }

    // --------------------------------------------------------------- ditch ribbons

    private static double[]? SegCut(double[] a, double[] b, double[] c, double[] d)
    {
        double rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], den = rx * sy - ry * sx;
        if (Math.Abs(den) < 1e-9) return null;
        var t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den;
        var u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
        return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6 ? [a[0] + rx * t, a[1] + ry * t] : null;
    }

    public static bool RingSelfIntersects(IReadOnlyList<double[]> p)
    {
        var n = p.Count - 1;
        if (n > 800) return false;
        for (var i = 0; i < n; i++)
            for (var j = i + 2; j < n; j++)
            {
                if (i == 0 && j == n - 1) continue;
                if (SegCut(p[i], p[i + 1], p[j], p[j + 1]) is not null) return true;
            }
        return false;
    }

    private static List<double[]> CutLoops(IEnumerable<double[]> line)
    {
        var result = line.ToList();
        for (var guard = 0; guard < 40; guard++)
        {
            var hit = false;
            for (var i = 0; i + 1 < result.Count && !hit; i++)
                for (var j = i + 2; j + 1 < result.Count; j++)
                {
                    if (SegCut(result[i], result[i + 1], result[j], result[j + 1]) is not { } x) continue;
                    result.RemoveRange(i + 1, j - i);
                    result.Insert(i + 1, [JsMath.Round(x[0] * 100) / 100, JsMath.Round(x[1] * 100) / 100]);
                    hit = true;
                    break;
                }
            if (!hit) break;
        }
        return result;
    }

    /// <summary>repairRibbonRing: cuts the loops out of a ditch ribbon [L0..Ln-1, Rn-1..R0, L0].</summary>
    public static double[][] RepairRibbonRing(double[][] p)
    {
        if (p.Length < 7 || p.Length % 2 == 0 || !RingSelfIntersects(p)) return p;
        var n = (p.Length - 1) / 2;
        var left = CutLoops(p[..n]);
        var right = CutLoops(p[n..(2 * n)].Reverse());
        right.Reverse();
        List<double[]> ring = [.. left, .. right];
        ring.Add(ring[0]);
        if (!RingSelfIntersects(ring)) return [.. ring];
        // a hairpin makes left and right cross: cut the loop out of the whole ring, when hardly any water is lost
        static double Ar(IReadOnlyList<double[]> q)
        {
            double t = 0;
            for (int i = 0, j = q.Count - 1; i < q.Count; j = i++) t += q[j][0] * q[i][1] - q[i][0] * q[j][1];
            return Math.Abs(t / 2);
        }
        var all = CutLoops(ring.Take(ring.Count - 1));
        all.Add(all[0]);
        return !RingSelfIntersects(all) && Ar(all) >= 0.8 * Ar(p) ? [.. all] : p;
    }

    // --------------------------------------------------------------- bodies

    /// <summary>Connected water bodies: a vertex of one polygon within `touch` m of another's outline.</summary>
    public static (int[] Body, int Count) Bodies(IReadOnlyList<Row> water, double touch = 1.0, HashSet<int>? apart = null)
    {
        var n = water.Count;
        var parent = new int[n];
        for (var i = 0; i < n; i++) parent[i] = i;
        int Find(int i)
        {
            while (parent[i] != i) i = parent[i] = parent[parent[i]];
            return i;
        }
        var bounds = water.Select(w => BoundsOf(Pts(w))).ToArray();
        const double G = 64;
        var grid = new Dictionary<double, List<int>>();
        for (var i = 0; i < n; i++)
        {
            var b = bounds[i];
            for (var gx = Math.Floor((b[0] - touch) / G); gx <= Math.Floor((b[2] + touch) / G); gx++)
                for (var gy = Math.Floor((b[1] - touch) / G); gy <= Math.Floor((b[3] + touch) / G); gy++)
                {
                    var k = gx * 65536 + gy;
                    if (!grid.TryGetValue(k, out var list)) grid[k] = list = [];
                    list.Add(i);
                }
        }
        for (var i = 0; i < n; i++)
        {
            foreach (var p in Pts(water[i]))
            {
                if (!grid.TryGetValue(Math.Floor(p[0] / G) * 65536 + Math.Floor(p[1] / G), out var list)) continue;
                foreach (var j in list)
                {
                    if (j == i || Find(i) == Find(j) || (apart is not null && (apart.Contains(i) || apart.Contains(j)))) continue;
                    var b = bounds[j];
                    if (p[0] < b[0] - touch || p[0] > b[2] + touch || p[1] < b[1] - touch || p[1] > b[3] + touch) continue;
                    var other = Pts(water[j]);
                    if (Geometry.InRing(p[0], p[1], other) || DistToOutline(other, p[0], p[1]) < touch) parent[Find(i)] = Find(j);
                }
            }
        }
        var ids = new Dictionary<int, int>();
        var body = new int[n];
        for (var i = 0; i < n; i++)
        {
            var r = Find(i);
            if (!ids.ContainsKey(r)) ids[r] = ids.Count;
            body[i] = ids[r];
        }
        return (body, ids.Count);
    }

    internal sealed class Grid
    {
        public int W, H;
        public double X0, Y0, Cell;
        public int[] Poly = [];
        public float[] Dist = [];
    }

    // the grid cells whose centre lies in the polygon, by scanline
    private static void ScanCells(Grid g, double[][] p, Action<int> fn)
    {
        var b = BoundsOf(p);
        var xs = new List<double>();
        for (var gy = (int)Math.Max(0, Math.Floor((b[1] - g.Y0) / g.Cell)); gy <= Math.Min(g.H - 1, Math.Ceiling((b[3] - g.Y0) / g.Cell)); gy++)
        {
            var y = g.Y0 + (gy + 0.5) * g.Cell;
            xs.Clear();
            for (int k = 0, j = p.Length - 1; k < p.Length; j = k++)
                if (p[k][1] > y != p[j][1] > y) xs.Add(p[k][0] + (p[j][0] - p[k][0]) * (y - p[k][1]) / (p[j][1] - p[k][1]));
            xs.Sort();
            for (var q = 0; q + 1 < xs.Count; q += 2)
                for (var gx = (int)Math.Max(0, Math.Ceiling((xs[q] - g.X0) / g.Cell - 0.5)); gx <= Math.Min(g.W - 1, Math.Floor((xs[q + 1] - g.X0) / g.Cell - 0.5)); gx++)
                    fn(gy * g.W + gx);
        }
    }

    /// <summary>The distance from each water cell to the nearest dry one (chamfer) over some of the polygons.</summary>
    public static Grid WaterGrid(IReadOnlyList<Row> water, IReadOnlyList<int> list, double cell = 2.5)
    {
        double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
        foreach (var i in list)
            foreach (var p in Pts(water[i])) { x0 = Math.Min(x0, p[0]); y0 = Math.Min(y0, p[1]); x1 = Math.Max(x1, p[0]); y1 = Math.Max(y1, p[1]); }
        x0 -= cell; y0 -= cell;
        int w = (int)Math.Ceiling((x1 - x0) / cell) + 2, h = (int)Math.Ceiling((y1 - y0) / cell) + 2;
        var g = new Grid { W = w, H = h, X0 = x0, Y0 = y0, Cell = cell, Poly = new int[w * h] };
        foreach (var i in list) ScanCells(g, Pts(water[i]), k => g.Poly[k] = i + 1);
        const float Big = 1e9f;
        var d = g.Dist = new float[w * h];
        for (var k = 0; k < w * h; k++) d[k] = g.Poly[k] != 0 ? Big : 0;
        double a = 1, b = Math.Sqrt(2);
        for (var y = 0; y < h; y++)
            for (var x = 0; x < w; x++)
            {
                var k = y * w + x;
                if (d[k] == 0) continue;
                double v = d[k];
                if (x > 0) v = Math.Min(v, d[k - 1] + a);
                if (y > 0)
                {
                    v = Math.Min(v, d[k - w] + a);
                    if (x > 0) v = Math.Min(v, d[k - w - 1] + b);
                    if (x < w - 1) v = Math.Min(v, d[k - w + 1] + b);
                }
                d[k] = (float)v;
            }
        for (var y = h - 1; y >= 0; y--)
            for (var x = w - 1; x >= 0; x--)
            {
                var k = y * w + x;
                if (d[k] == 0) continue;
                double v = d[k];
                if (x < w - 1) v = Math.Min(v, d[k + 1] + a);
                if (y < h - 1)
                {
                    v = Math.Min(v, d[k + w] + a);
                    if (x < w - 1) v = Math.Min(v, d[k + w + 1] + b);
                    if (x > 0) v = Math.Min(v, d[k + w - 1] + b);
                }
                d[k] = (float)v;
            }
        // cells to metres: a cell next to the shore is half a cell from it
        for (var k = 0; k < w * h; k++)
            if (d[k] != 0) d[k] = (float)((d[k] - 0.5) * cell);
        return g;
    }

    public static string Classify(Row poly, bool onBoezem, double? width = null)
    {
        var w = width ?? OwnWidth(Pts(poly));
        var name = (poly.Str("name") ?? "").ToLowerInvariant();
        if (Has(name, "sloot", "tocht") && w < KindVaart) return "sloot";
        if (Has(name, "vijver", "plas", "meer", "kolk") && !onBoezem) return "vijver";
        if (!onBoezem) return w < 2.5 ? "sloot" : "vijver";
        if (w >= KindKanaal) return "kanaal";
        if (w >= KindDiep || Has(name, "haven", "diep", "kanaal")) return "diep";
        if (w >= KindVaart) return "vaart";
        return "sloot";

        static bool Has(string s, params string[] words) => words.Any(x => s.Contains(x, StringComparison.Ordinal));
    }

    /// <summary>pondAwayFromRoads: whether no road crosses or passes beside a pond.</summary>
    public static Func<Row, bool> PondAwayFromRoads(IReadOnlyList<Row> roads)
    {
        const double cell = 64;
        var grid = new Dictionary<(double, double), List<int>>();
        for (var n = 0; n < roads.Count; n++)
        {
            var r = roads[n];
            if (r.Str("cat") == "foot" && !Js.Truthy(r.Get("bridge"))) continue;
            var b = BoundsOf(Pts(r));
            for (var x = Math.Floor((b[0] - PondRoadClear) / cell); x <= Math.Floor((b[2] + PondRoadClear) / cell); x++)
                for (var y = Math.Floor((b[1] - PondRoadClear) / cell); y <= Math.Floor((b[3] + PondRoadClear) / cell); y++)
                {
                    if (!grid.TryGetValue((x, y), out var l)) grid[(x, y)] = l = [];
                    l.Add(n);
                }
        }
        return w =>
        {
            var ring = Pts(w);
            var b = BoundsOf(ring);
            var seen = new HashSet<int>();
            for (var x = Math.Floor((b[0] - PondRoadClear) / cell); x <= Math.Floor((b[2] + PondRoadClear) / cell); x++)
                for (var y = Math.Floor((b[1] - PondRoadClear) / cell); y <= Math.Floor((b[3] + PondRoadClear) / cell); y++)
                {
                    if (!grid.TryGetValue((x, y), out var list)) continue;
                    foreach (var n in list)
                    {
                        if (!seen.Add(n)) continue;
                        var pts = Pts(roads[n]);
                        for (var i = 0; i < pts.Length - 1; i++)
                        {
                            double[] a = pts[i], c = pts[i + 1];
                            if (Math.Max(a[0], c[0]) < b[0] - PondRoadClear || Math.Min(a[0], c[0]) > b[2] + PondRoadClear || Math.Max(a[1], c[1]) < b[1] - PondRoadClear || Math.Min(a[1], c[1]) > b[3] + PondRoadClear) continue;
                            if (Geometry.InRing(a[0], a[1], ring) || DistToOutline(ring, a[0], a[1]) < PondRoadClear || DistToOutline(ring, c[0], c[1]) < PondRoadClear) return false;
                            // a long segment that passes beside the pond: sample along it
                            var len = JsMath.Hypot(c[0] - a[0], c[1] - a[1]);
                            for (double t = 4; t < len; t += 4)
                            {
                                double x0 = a[0] + (c[0] - a[0]) * t / len, y0 = a[1] + (c[1] - a[1]) * t / len;
                                if (Geometry.InRing(x0, y0, ring) || DistToOutline(ring, x0, y0) < PondRoadClear) return false;
                            }
                        }
                    }
                }
            return true;
        };
    }

    private static void Annotate(Row w, double body, string kind, double level, Kind k)
    {
        w["body"] = body;
        w["kind"] = kind;
        w["lv"] = level;
        w["dp"] = k.Depth;
        w["nav"] = k.Nav;
    }

    /// <summary>annotateWater: the rows get body, kind, lv, dp and nav; returns the number of bodies.</summary>
    public static int AnnotateWater(IReadOnlyList<Row> water, double cell = 2.5, Func<double, double, bool>? focus = null, Func<Row, bool>? pondOk = null)
    {
        var (body, count) = Bodies(water);
        // channel width per polygon from each body's distance field
        var width = new double[water.Count];
        var lists = Enumerable.Range(0, count).Select(_ => new List<int>()).ToArray();
        for (var i = 0; i < water.Count; i++) lists[body[i]].Add(i);
        foreach (var list in lists)
        {
            var g = WaterGrid(water, list, cell);
            // the grid is a cell coarse: in narrow water the exact distance to the body's shore
            WaterIndex? idx = null;
            var distOf = new Dictionary<int, double>();
            double DistAt(int k)
            {
                double d = g.Dist[k];
                if (d >= 3 * cell) return d;
                if (distOf.TryGetValue(k, out var v)) return v;
                idx ??= new WaterIndex(list.Select(i => water[i]).ToList());
                var cx = k % g.W;
                var cy = (k - cx) / g.W;
                return distOf[k] = idx.NearestShore(g.X0 + (cx + 0.5) * cell, g.Y0 + (cy + 0.5) * cell, 4 * cell).D;
            }
            foreach (var i in list)
                ScanCells(g, Pts(water[i]), k =>
                {
                    var d = DistAt(k);
                    if (2 * d > width[i]) width[i] = 2 * d;
                });
        }
        // a polygon too thin for a cell centre: its own width
        for (var i = 0; i < water.Count; i++)
            if (width[i] == 0) width[i] = OwnWidth(Pts(water[i]));
        var area = new double[count];
        for (var i = 0; i < water.Count; i++) area[body[i]] += PolyArea(Pts(water[i]));
        var score = area;
        if (focus is not null)
        {
            score = new double[count];
            for (var i = 0; i < water.Count; i++)
            {
                var (cx, cy) = Centre(Pts(water[i]));
                if (focus(cx, cy)) score[body[i]] += PolyArea(Pts(water[i]));
            }
        }
        var boezem = 0;
        for (var b = 1; b < count; b++)
            if (score[b] > score[boezem]) boezem = b;
        for (var i = 0; i < water.Count; i++)
        {
            var w = water[i];
            var id = body[i];
            var onBoezem = id == boezem;
            var kind = Classify(w, onBoezem, width[i] != 0 && !double.IsNaN(width[i]) ? width[i] : null);
            var k = Kinds[kind];
            Annotate(w, id, kind, k.Level is { } level && !onBoezem ? level : BoezemY, k);
            // a small pond that hangs on no canal lies at street level (#327)
            if (kind == "vijver" && !onBoezem && JsMath.Round(area[id]) < SmallPondArea && (pondOk is null || pondOk(w)))
            {
                w["lv"] = SmallPondLevel;
                w["dp"] = SmallPondDepth;
            }
        }
        return count;
    }

    private static HashSet<int> LockChambers(IReadOnlyList<Row> rows, IReadOnlyList<Row> locks)
    {
        var chambers = new HashSet<int>();
        for (var i = 0; i < rows.Count; i++)
        {
            var ring = Pts(rows[i]);
            var b = BoundsOf(ring);
            foreach (var k in locks)
            {
                double x = (double)k["x"]!, y = (double)k["y"]!;
                if (x < b[0] - 8 || x > b[2] + 8 || y < b[1] - 8 || y > b[3] + 8) continue;
                if (Geometry.InRing(x, y, ring) || DistToOutline(ring, x, y) < LockNear) { chambers.Add(i); break; }
            }
        }
        return chambers;
    }

    // a diep or vaart strip that lies wholly in a shipping canal's polygon is part of that canal
    private static void LaidOverCanal(IReadOnlyList<Row> water)
    {
        var canals = water.Where(w => w.Dbl("nav") == 4 && w.Str("kind") == "kanaal").Select(w => (W: w, B: Bounds(w))).ToList();
        if (canals.Count == 0) return;
        foreach (var w in water)
        {
            if (w.Str("kind") is not ("diep" or "vaart")) continue;
            var ring = Pts(w);
            var a = PolyArea(ring);
            if (a > 60000) continue;
            var b = Bounds(w);
            var near = canals.Where(c => c.B[0] <= b[2] && c.B[2] >= b[0] && c.B[1] <= b[3] && c.B[3] >= b[1]).ToList();
            if (near.Count == 0) continue;
            var step = Math.Max(4, Math.Sqrt(a / 60));
            int all = 0, hit = 0;
            for (var y = b[1] + step / 2; y < b[3]; y += step)
                for (var x = b[0] + step / 2; x < b[2]; x += step)
                {
                    if (!Geometry.InRing(x, y, ring)) continue;
                    all++;
                    if (near.Any(c => x >= c.B[0] && x <= c.B[2] && y >= c.B[1] && y <= c.B[3] && Geometry.InRing(x, y, Pts(c.W)))) hit++;
                }
            if (all >= 3 && hit >= OverCanal * all)
            {
                w["kind"] = "kanaal";
                w["dp"] = Kinds["kanaal"].Depth;
                w["nav"] = Kinds["kanaal"].Nav;
            }
        }
    }

    private static string Signature(Row w)
    {
        var p = Pts(w);
        static string Point(double[] q) => string.Join(",", q.Select(Js.Num));
        return $"{p.Length}|{Point(p[0])}|{Point(p[p.Length >> 1])}|{Point(p[^1])}|{w.Str("name") ?? ""}";
    }

    private static (double X, double Y) Centre(double[][] p)
    {
        double x = 0, y = 0;
        foreach (var q in p) { x += q[0]; y += q[1]; }
        return (x / p.Length, y / p.Length);
    }

    private static string Bank(string kind, double[][] p, Func<double, double, bool>? village)
    {
        var (x, y) = Centre(p);
        return kind is "kanaal" or "diep" or "vaart" && village is not null && village(x, y) ? "kade" : "oever";
    }

    /// <summary>annotateCityWater: the city's profile. Locks ({x, y}) are flagged; roads keep small ponds sunk.</summary>
    public static int AnnotateCityWater(IReadOnlyList<Row> rows, double baseId = 0, Func<double, double, bool>? village = null,
        IReadOnlyList<Row>? locks = null, Func<double, double, bool>? focus = null, IReadOnlyList<Row>? roads = null)
    {
        var chambers = LockChambers(rows, locks ?? []);
        for (var i = 0; i < rows.Count; i++)
            if (chambers.Contains(i)) rows[i]["lock"] = true;
        // the same polygon comes from every pack that holds it: classified once
        var seen = new Dictionary<string, int>(StringComparer.Ordinal);
        var uniq = new List<Row>();
        var of = rows.Select(w =>
        {
            var k = Signature(w);
            if (!seen.TryGetValue(k, out var u)) { u = uniq.Count; seen[k] = u; uniq.Add(w); }
            return u;
        }).ToList();
        var count = AnnotateWater(uniq, 2.5, focus, roads is not null ? PondAwayFromRoads(roads) : null);
        LaidOverCanal(uniq);
        for (var i = 0; i < rows.Count; i++)
        {
            Row w = rows[i], u = uniq[of[i]];
            if (ReferenceEquals(w, u)) continue;
            foreach (var key in new[] { "body", "kind", "lv", "dp", "nav" }) w[key] = u[key];
        }
        foreach (var w in rows)
        {
            w["body"] = (double)w["body"]! + baseId;
            w["bank"] = Bank((string)w["kind"]!, Pts(w), village);
        }
        return count;
    }

    /// <summary>annotateProvinceWater: kind from the row's own width and name, bodies within the rows given.</summary>
    public static int AnnotateProvinceWater(IReadOnlyList<Row> rows, double baseId = 0, Func<double, double, bool>? village = null, IReadOnlyList<Row>? locks = null)
    {
        // a lock splits the water: the chamber joins neither side
        var chambers = LockChambers(rows, locks ?? []);
        var (body, count) = Bodies(rows, 1.0, chambers);
        for (var i = 0; i < rows.Count; i++)
            if (chambers.Contains(i)) rows[i]["lock"] = true;
        var area = new double[count];
        for (var i = 0; i < rows.Count; i++) area[body[i]] += PolyArea(Pts(rows[i]));
        for (var i = 0; i < rows.Count; i++)
        {
            var w = rows[i];
            var ring = Pts(w);
            var a = PolyArea(ring);
            var w2 = OwnWidth(ring);
            var bodyA = area[body[i]];
            var kind = Classify(w, w2 >= KindVaart || a > 4000 || bodyA > 20000, w2);
            if (bodyA >= LakeArea && w2 >= LakeWidth) kind = "meer";
            var k = Kinds[kind];
            Annotate(w, baseId + body[i], kind, k.Level ?? BoezemY, k);
            // the great waters inland shipping sails on (#7): wide enough and named for it
            if (k.Nav < 4 && w2 >= ShippingWidth && ShippingNames.IsMatch(w.Str("name") ?? ""))
            {
                w["nav"] = 4.0;
                w["dp"] = Math.Max(k.Depth, Kinds["kanaal"].Depth);
            }
            w["bank"] = Bank(kind, ring, village);
        }
        return count;
    }
}
