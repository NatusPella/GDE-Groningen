namespace Gde.WorldBuilder;

/// <summary>`verify-water`: waterlevels.js and waterindex.js against reference/water.mjs over one pack.</summary>
internal static class VerifyWater
{
    public static int Run(string province, string pack, string reference)
    {
        var urban = Json.ReadGzip(province).Get("urban") as Row;
        var cell = urban.Dbl("cell") is { } c && c != 0 ? c : 120;
        var cells = new Dictionary<double, double>();
        foreach (List<object?> q in (urban.Get("cells") as List<object?> ?? []).Cast<List<object?>>())
            cells[(double)q[0]! * 100003 + (double)q[1]!] = (double)q[2]!;
        double UrbanAt(double x, double y)
        {
            double sum = 0, cx = Math.Floor(x / cell), cy = Math.Floor(y / cell);
            for (var i = -1; i <= 1; i++)
                for (var j = -1; j <= 1; j++) sum += cells.GetValueOrDefault((cx + i) * 100003 + cy + j);
            return Math.Min(1, sum / 45);
        }
        bool Village(double x, double y) => UrbanAt(x, y) >= 0.5;
        var ctx = new OsmContext { UrbanAt = UrbanAt, Village = Village, Signs = true };
        var features = ((List<object?>)Json.ReadGzip(pack)["elements"]!).Cast<Row>().SelectMany(el => OsmAdapter.FromOsm(el, ctx)).ToList();
        var water = features.Where(f => f.Kind == "water").Select(f => f.Row!).ToList();
        var roads = features.Where(f => f.Kind == "roads").Select(f => f.Row!).ToList();

        var want = File.ReadAllLines(reference);
        // the locks come from the reference: reading them from the pack is the province composition (P11)
        var locks = ((List<object?>)((List<object?>)Json.Parse(System.Text.Encoding.UTF8.GetBytes(want[0]))!)[1]!).Cast<Row>().ToList();
        static Row Copy(Row w) => new(w) { ["flat"] = true };
        var lines = new List<string> { want[0] };

        var prov = water.Select(Copy).ToList();
        double count = WaterLevels.AnnotateProvinceWater(prov, 7, Village, locks);
        lines.Add(Js.Stringify(new object?[] { "province", count }));
        lines.AddRange(prov.Select(Js.Stringify));

        var city = water.Select(Copy).Concat(water.Where((_, n) => n % 7 == 0).Select(Copy)).ToList();
        bool Focus(double x, double y)
        {
            var (i, j) = TileGrid.IndexOf(x, y);
            return (i + j) % 2 == 0;
        }
        count = WaterLevels.AnnotateCityWater(city, 3, Village, locks, Focus, roads);
        lines.Add(Js.Stringify(new object?[] { "city", count }));
        lines.AddRange(city.Select(Js.Stringify));

        for (var n = 0; n < roads.Count; n++)
        {
            var p = (double[][])roads[n]["pts"]!;
            double half = 2 + n % 5 * 3;
            if (p.Length < 3) continue;
            var left = new List<double[]>();
            var right = new List<double[]>();
            for (var i = 0; i < p.Length; i++)
            {
                double[] a = p[Math.Max(0, i - 1)], b = p[Math.Min(p.Length - 1, i + 1)];
                var len = JsMath.Hypot(b[0] - a[0], b[1] - a[1]);
                if (len == 0) len = 1;
                double nx = -(b[1] - a[1]) / len * half, ny = (b[0] - a[0]) / len * half;
                left.Add([p[i][0] + nx, p[i][1] + ny]);
                right.Add([p[i][0] - nx, p[i][1] - ny]);
            }
            right.Reverse();
            double[][] ring = [.. left, .. right, left[0]];
            var repaired = WaterLevels.RepairRibbonRing(ring);
            if (!ReferenceEquals(repaired, ring)) lines.Add(Js.Stringify(new object?[] { "ring", (double)n, repaired }));
        }

        var rows = prov.Select((w, n) => n % 5 == 0 ? new Row(w) { ["seam"] = true } : w).ToList();
        var idx = new WaterIndex(rows);
        double weld = 0;
        foreach (var v in idx.Weld) weld += v;
        lines.Add(Js.Stringify(new object?[] { "index", idx.Count, idx.Shore.Sum(s => (int)s), idx.Welds, string.Concat(idx.Shore.Select(s => (char)('0' + s))), weld }));
        var at = new Dictionary<Row, int>(ReferenceEqualityComparer.Instance);
        for (var n = 0; n < rows.Count; n++) at[rows[n]] = n;
        foreach (var w in rows)
        {
            var p = (double[][])w["pts"]!;
            for (var k = 0; k < p.Length; k += 9)
                foreach (var (dx, dy) in new[] { (1.3, 0.7), (-2.1, -1.9) })
                {
                    double x = p[k][0] + dx, y = p[k][1] + dy;
                    var s = idx.NearestShore(x, y, 40);
                    var hit = WaterLevels.PolyIn(rows, x, y);
                    lines.Add(Js.Stringify(new object?[] { x, y, idx.InWater(x, y), s.D, s.I, s.Tx, s.Ty, idx.RayDist(x, y, 0.6, 0.8, 60), hit is null ? -1 : at[hit] }));
                }
        }
        var bad = Compare.Lines(lines, want);
        Console.WriteLine($"water {Path.GetFileName(pack)}: {water.Count} water rows, {locks.Count} locks, {idx.Count} edges, {want.Length} lines, {bad} differ");
        return bad == 0 && water.Count > 0 ? 0 : 1;
    }
}
