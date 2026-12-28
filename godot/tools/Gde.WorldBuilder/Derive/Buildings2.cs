namespace Gde.WorldBuilder.Derive;

/// <summary>game/js/derive.js: doubled footprints, roof steps, canopies, bridge machinery, houseboats, footprints on a ring.</summary>
internal static class BuildingDerive
{
    private static readonly HashSet<string> RingTypes = ["motorway", "motorway_link", "trunk", "trunk_link"];

    private static List<Row> Dedupe(IEnumerable<Row> list)
    {
        var byKey = new Dictionary<(double, double, double, double, int), int>();
        var result = new List<Row>();
        foreach (var b in list)
        {
            var box = Geo2.Bounds(b.Pts());
            var key = (JsMath.Round(box[0] * 4) + 0.0, JsMath.Round(box[1] * 4) + 0.0, JsMath.Round(box[2] * 4) + 0.0, JsMath.Round(box[3] * 4) + 0.0, b.Pts().Length);
            if (!byKey.TryGetValue(key, out var i)) { byKey[key] = result.Count; result.Add(b); continue; }
            var prev = result[i];
            if (!prev.Has("landmark") && b.Has("landmark")) result[i] = b;
            else if (!prev.Has("name") && b.Has("name")) prev["name"] = b["name"];
            result[i]["h"] = Math.Max(prev.N("h") ?? double.NaN, b.N("h") ?? double.NaN);
        }
        return result;
    }

    public static void LiftNestedRoofs(List<Row> list, SpatialGrid<Row> grid)
    {
        static double[] Box(Row b) => (double[])b["bounds"]!;
        static double H(Row b) => b.N("h") ?? double.NaN;
        static double Lift(Row b) => b.N("lift") is { } l && l != 0 ? l : 0;
        foreach (var b in list)
        {
            var p = b.Pts();
            double a = 0, cx = 0, cy = 0;
            for (int i = 0, n = p.Length; i < n; i++)
            {
                double x0 = p[i][0], y0 = p[i][1], x1 = p[(i + 1) % n][0], y1 = p[(i + 1) % n][1];
                var c = x0 * y1 - x1 * y0;
                a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c;
            }
            if (Math.Abs(a) < 1e-6) continue;
            cx /= 3 * a; cy /= 3 * a;
            foreach (var o in grid.Query(cx, cy, cx, cy))
            {
                if (ReferenceEquals(o, b) || o.Has("lift") || Math.Abs(H(o) - H(b)) > 0.05) continue;
                var q = Box(o);
                if (cx <= q[0] || cx >= q[2] || cy <= q[1] || cy >= q[3]) continue;
                if (Geo2.InRing(cx, cy, o.Pts())) { b["lift"] = 0.4; break; }
            }
        }
        static double AreaOf(Row b) { var q = Box(b); return (q[2] - q[0]) * (q[3] - q[1]); }
        const double g = 16;
        var cells = new OrderedDictionary<double, List<Row>>();
        foreach (var b in list)
        {
            var q = Box(b);
            for (var i = Math.Floor(q[0] / g); i <= Math.Floor(q[2] / g); i++)
                for (var j = Math.Floor(q[1] / g); j <= Math.Floor(q[3] / g); j++)
                {
                    var k = i * 100003 + j;
                    if (!cells.TryGetValue(k, out var c)) cells[k] = c = [];
                    c.Add(b);
                }
        }
        var steps = new List<Row>();
        foreach (var (k, c) in cells)
            for (var m = 0; m < c.Count; m++)
            {
                var b = c[m];
                for (var n = m + 1; n < c.Count; n++)
                {
                    var o = c[n];
                    if (Math.Abs(H(o) - H(b)) > 0.02 || Lift(o) != Lift(b)) continue;
                    double[] bb = Box(b), ob = Box(o);
                    double x0 = Math.Max(bb[0], ob[0]), y0 = Math.Max(bb[1], ob[1]), x1 = Math.Min(bb[2], ob[2]), y1 = Math.Min(bb[3], ob[3]);
                    if (x1 - x0 < 0.5 || y1 - y0 < 0.5 || Math.Floor(x0 / g) * 100003 + Math.Floor(y0 / g) != k) continue;
                    double[][] bp = b.Pts(), op = o.Pts();
                    bool InRect(double[] v) => v[0] > x0 && v[0] < x1 && v[1] > y0 && v[1] < y1;
                    if (!op.Any(v => InRect(v) && Geo2.InRing(v[0], v[1], bp)) && !bp.Any(v => InRect(v) && Geo2.InRing(v[0], v[1], op))) continue;
                    var hit = 0;
                    for (var x = x0 + 0.25; x < x1 && hit < 4; x += 0.5)
                        for (var y = y0 + 0.25; y < y1 && hit < 4; y += 0.5)
                            if (Geo2.InRing(x, y, bp) && Geo2.InRing(x, y, op)) hit++;
                    if (hit >= 4) steps.Add(AreaOf(b) <= AreaOf(o) ? b : o);
                }
            }
        var done = new HashSet<Row>(ReferenceEqualityComparer.Instance);
        foreach (var b in steps)
            if (done.Add(b)) b["lift"] = Lift(b) + 0.4;
    }

    private static HashSet<Row> BridgeStructures(List<Row> buildings, List<Row> roads, List<Row> water)
    {
        var crossed = CrossedBy(buildings, roads.Where(r => r.Has("bridge")).Select(r => r.Pts()).ToList(), 1, null);
        var result = new HashSet<Row>(ReferenceEqualityComparer.Instance);
        double[][] around = [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]];
        foreach (var b in crossed.Keys)
        {
            if (b.N("h") > 4 || b.Has("name") || b.Has("landmark") || b.Str("type") == "houseboat") continue;
            if (b.Pts().Any(v => around.Any(d => Geo2.WaterPolyIn(water, v[0] + d[0], v[1] + d[1]) is not null))) result.Add(b);
        }
        return result;
    }

    private static HashSet<Row> MooredHouseboats(List<Row> buildings, List<Row> water)
    {
        var dropped = new HashSet<Row>(ReferenceEqualityComparer.Instance);
        var boats = buildings.Where(b => b.Str("type") == "houseboat").ToList();
        if (boats.Count == 0) return dropped;
        var box = new Dictionary<Row, double[]>(ReferenceEqualityComparer.Instance);
        double[] BoundsOf(Row b) => box.TryGetValue(b, out var q) ? q : box[b] = Geo2.Bounds(b.Pts());
        Dictionary<double, List<Row>>? grid = null;
        const double g = 64;
        List<Row> Near(double x0, double y0, double x1, double y1)
        {
            if (grid is null)
            {
                grid = [];
                foreach (var o in buildings)
                {
                    var ob = BoundsOf(o);
                    var e = o.Str("type") == "houseboat" ? 8 : 0;
                    for (var i = Math.Floor((ob[0] - e) / g); i <= Math.Floor((ob[2] + e) / g); i++)
                        for (var j = Math.Floor((ob[1] - e) / g); j <= Math.Floor((ob[3] + e) / g); j++)
                        {
                            var k = i * 100003 + j;
                            if (!grid.TryGetValue(k, out var c)) grid[k] = c = [];
                            c.Add(o);
                        }
                }
            }
            var found = new List<Row>();
            var seen = new HashSet<Row>(ReferenceEqualityComparer.Instance);
            for (var i = Math.Floor(x0 / g); i <= Math.Floor(x1 / g); i++)
                for (var j = Math.Floor(y0 / g); j <= Math.Floor(y1 / g); j++)
                    if (grid.TryGetValue(i * 100003 + j, out var c))
                        foreach (var o in c)
                            if (seen.Add(o)) found.Add(o);
            return found;
        }
        foreach (var b in boats)
        {
            var pts = b.Pts();
            var own = Geo2.Bounds(pts);
            double minx = own[0], miny = own[1], maxx = own[2], maxy = own[3];
            const double r = 10;
            var pools = water.Where(w =>
            {
                var wb = Geo2.BoundsOnRow(w);
                return wb[0] < maxx + r && wb[2] > minx - r && wb[1] < maxy + r && wb[3] > miny - r;
            }).ToList();
            double cx = (minx + maxx) / 2, cy = (miny + maxy) / 2;
            var samples = pts.Select(v =>
            {
                double dx = cx - v[0], dy = cy - v[1], l = JsMath.Hypot(dx, dy);
                if (l == 0) l = 1;
                var k = Math.Min(0.3, l / 2) / l;
                return new[] { v[0] + dx * k, v[1] + dy * k };
            }).ToList();
            for (var x = minx + 0.4; x < maxx; x += 0.8)
                for (var y = miny + 0.4; y < maxy; y += 0.8)
                    if (Geo2.InRing(x, y, pts)) samples.Add([x, y]);
            int Dry(double ox, double oy) => samples.Count(v => Geo2.WaterPolyIn(pools, v[0] + ox, v[1] + oy) is null);
            if (Dry(0, 0) <= samples.Count * 0.03) continue;
            var others = Near(minx - r, miny - r, maxx + r, maxy + r).Where(o =>
            {
                if (ReferenceEquals(o, b) || dropped.Contains(o)) return false;
                var ob = BoundsOf(o);
                return ob[0] < maxx + r && ob[2] > minx - r && ob[1] < maxy + r && ob[3] > miny - r;
            }).ToList();
            bool Clear(double ox, double oy) => !others.Any(o =>
            {
                var ob = BoundsOf(o);
                if (ob[0] > maxx + ox || ob[2] < minx + ox || ob[1] > maxy + oy || ob[3] < miny + oy) return false;
                var op = o.Pts();
                return samples.Any(v => Geo2.InRing(v[0] + ox, v[1] + oy, op)) || op.Any(v => Geo2.InRing(v[0] - ox, v[1] - oy, b.Pts()));
            });
            (double X, double Y)? shift = null;
            for (var d = 0.5; d <= 8 && shift is null; d += 0.5)
                for (var a = 0; a < 16 && shift is null; a++)
                {
                    double ox = FdLibm.Cos(a * Math.PI / 8) * d, oy = FdLibm.Sin(a * Math.PI / 8) * d;
                    if (Dry(ox, oy) == 0 && Clear(ox, oy)) shift = (ox, oy);
                }
            if (shift is { } s)
            {
                b["pts"] = b.Pts().Select(v => new[] { v[0] + s.X, v[1] + s.Y }).ToArray();
                box.Remove(b);
            }
            else dropped.Add(b);
        }
        return dropped;
    }

    private static bool IsRingRoad(Row r) => RingTypes.Contains(r.Str("type") ?? "") || (r.Has("z") && r.Str("cat") == "major");

    private static HashSet<Row> OnRing(List<Row> buildings, List<Row> roads)
    {
        var lines = new List<double[][]>();
        var zs = new List<double[]>();
        foreach (var r in roads)
        {
            if (!IsRingRoad(r)) continue;
            var off = Math.Max(0, (r.N("width") ?? double.NaN) / 2 - 0.8);
            var p = r.Pts();
            var rz = r.Get("z") switch
            {
                double[] d => d,
                List<object?> l => l.Select(v => v is double d ? d : 0).ToArray(),
                _ => null,
            };
            foreach (var o in off != 0 && !double.IsNaN(off) ? new[] { -off, 0, off } : [0.0])
            {
                var line = new double[p.Length][];
                var z = new double[p.Length];
                for (var i = 0; i < p.Length; i++)
                {
                    double[] a = p[Math.Max(0, i - 1)], b = p[Math.Min(p.Length - 1, i + 1)];
                    double dx = b[0] - a[0], dy = b[1] - a[1], l = JsMath.Hypot(dx, dy);
                    if (l == 0) l = 1;
                    line[i] = [p[i][0] - dy / l * o, p[i][1] + dx / l * o];
                    z[i] = rz is null ? 0 : rz[i];
                }
                lines.Add(line);
                zs.Add(z);
            }
        }
        var result = new HashSet<Row>(ReferenceEqualityComparer.Instance);
        foreach (var (b, z) in CrossedBy(buildings, lines, 1.5, zs))
        {
            if (b.Has("landmark")) continue;
            if (z < b.N("h") + 3.5) result.Add(b);
        }
        return result;
    }

    // building -> the lowest height a line hits it at (0 without heights), in the order first hit
    private static OrderedDictionary<Row, double> CrossedBy(List<Row> buildings, List<double[][]> lines, double step, List<double[]>? zs)
    {
        var result = new OrderedDictionary<Row, double>(ReferenceEqualityComparer.Instance);
        if (lines.Count == 0) return result;
        const double g = 40;
        var cells = new Dictionary<(double, double), List<(double X, double Y, double Z)>>();
        for (var li = 0; li < lines.Count; li++)
        {
            var p = lines[li];
            var z = zs?[li];
            for (var i = 0; i < p.Length - 1; i++)
            {
                double ax = p[i][0], ay = p[i][1], bx = p[i + 1][0], by = p[i + 1][1];
                var n = Math.Max(1, Math.Ceiling(JsMath.Hypot(bx - ax, by - ay) / step));
                for (var k = 0; k < n; k++)
                {
                    double x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n;
                    var key = (Math.Floor(x / g) + 0.0, Math.Floor(y / g) + 0.0);
                    if (!cells.TryGetValue(key, out var list)) cells[key] = list = [];
                    list.Add((x, y, z is null ? 0 : z[i] + (z[i + 1] - z[i]) * k / n));
                }
            }
        }
        foreach (var b in buildings)
        {
            var p = b.Pts();
            var q = Geo2.Bounds(p);
            var done = false;
            for (var cx = Math.Floor(q[0] / g); cx <= Math.Floor(q[2] / g) && !done; cx++)
                for (var cy = Math.Floor(q[1] / g); cy <= Math.Floor(q[3] / g) && !done; cy++)
                {
                    if (!cells.TryGetValue((cx + 0.0, cy + 0.0), out var list)) continue;
                    foreach (var (x, y, z) in list)
                    {
                        if (x <= q[0] || x >= q[2] || y <= q[1] || y >= q[3]) continue;
                        if (!Geo2.InRing(x, y, p)) continue;
                        if (zs is null) { result[b] = 0; done = true; break; }
                        if (!result.TryGetValue(b, out var low) || z < low) result[b] = z;
                    }
                }
        }
        return result;
    }

    public static (List<Row> Buildings, List<Row> Canopies) Derive(List<Row> buildings, List<Row> roads, List<Row> ringRoads, List<Row> water, List<Row> rails)
    {
        var bridgeParts = BridgeStructures(buildings, roads, water);
        var all = Dedupe(buildings.Where(b => !bridgeParts.Contains(b)));
        var overRails = CrossedBy(all, rails.Select(r => r.Pts()).ToList(), 4, null);
        var onRing = OnRing(all, ringRoads);
        bool IsCanopy(Row b) => b.Str("type") == "roof" || b.Get("canopy") is true || overRails.ContainsKey(b);
        var canopies = all.Where(b => IsCanopy(b) && !onRing.Contains(b)).ToList();
        var sunk = MooredHouseboats(all, water);
        return (all.Where(b => !IsCanopy(b) && !onRing.Contains(b) && !sunk.Contains(b)).ToList(), canopies);
    }
}
