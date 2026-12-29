namespace Gde.WorldBuilder.Derive;

/// <summary>The footprints and waterways against the water (scripts/world/derive_tiles.mjs).</summary>
internal static class WaterDerive
{
    private const double MinHw = 1.5, Bank = 0.6;
    private const double MaxSlide = 25, SafeSlide = 12;
    private const double FloatMinWet = 0.75, FloatMaxArea = 120, FloatMaxH = 2.2;
    private const double HardWet = Placement.WetFrac, RescueSlide = 60;
    private static readonly HashSet<string> WaterKeepTypes = ["houseboat", "mooring", "pier", "steiger"];

    internal static bool IsCar(string? cat) => cat is "major" or "normal" or "minor";

    private static List<Row> Rows(IEnumerable<PackFeature> feats, string kind) => feats.Where(f => f.Kind == kind).Select(f => f.Row).ToList();

    private static bool Landmark(Row b) => b.Has("landmark") || b.Has("landmarkKind") || b.Has("landmarkPart");

    private static bool Keeps(Row b) =>
        WaterKeepTypes.Contains(b.Str("type") ?? "") || Landmark(b) || b.Has("helipad") || b.Has("parts") || Placement.IsLandingStage(b.Pts());

    public static int SlideOutOfWater(List<PackFeature> feats, double maxSlide = MaxSlide, double minWet = Placement.WetFrac)
    {
        var water = Rows(feats, "water");
        var blds = Rows(feats, "buildings");
        if (water.Count == 0 || blds.Count == 0) return 0;
        var wet = Placement.WaterIndex(water);
        var grid = new SpatialGrid<Row>(60);
        var box = new Dictionary<Row, double[]>(ReferenceEqualityComparer.Instance);
        double[] BoundsOf(Row b) => box.TryGetValue(b, out var q) ? q : box[b] = Geo2.Bounds(b.Pts());
        foreach (var b in blds) grid.Insert(b, BoundsOf(b));
        const double wayCell = 40;
        var segs = new Dictionary<(double, double), List<(double[] A, double[] C, double R2)>>();
        foreach (var f in feats)
        {
            var r = f.Row;
            var rail = f.Kind == "rails";
            var road = f.Kind == "roads" && IsCar(r.Str("cat")) && !r.Has("bridge") && !r.Has("tunnel") && !Geo2.AnyAbsAbove(r.Get("z"), 1);
            if (!rail && !road || r.Get("pts") is not double[][] p || p.Length < 2) continue;
            var reach = rail ? 3 : (r.N("width") is { } w && w != 0 ? w : 6) / 2 + 1.5;
            for (var i = 0; i < p.Length - 1; i++)
            {
                double[] a = p[i], c = p[i + 1];
                for (var gx = Math.Floor((Math.Min(a[0], c[0]) - reach) / wayCell); gx <= Math.Floor((Math.Max(a[0], c[0]) + reach) / wayCell); gx++)
                    for (var gy = Math.Floor((Math.Min(a[1], c[1]) - reach) / wayCell); gy <= Math.Floor((Math.Max(a[1], c[1]) + reach) / wayCell); gy++)
                    {
                        var k = (gx + 0.0, gy + 0.0);
                        if (!segs.TryGetValue(k, out var list)) segs[k] = list = [];
                        list.Add((a, c, reach * reach));
                    }
            }
        }
        bool NearWay(double x, double y)
        {
            if (!segs.TryGetValue((Math.Floor(x / wayCell) + 0.0, Math.Floor(y / wayCell) + 0.0), out var list)) return false;
            foreach (var (a, c, r2) in list)
                if (Geo2.SegDist2(x, y, a, c) < r2) return true;
            return false;
        }
        bool OnWay(double[][] p)
        {
            for (var i = 0; i < p.Length; i++)
            {
                double x = p[i][0], y = p[i][1];
                if (NearWay(x, y)) return true;
                if (i + 1 >= p.Length) continue;
                var n = p[i + 1];
                var k = Math.Ceiling(JsMath.Hypot(n[0] - x, n[1] - y) / 1.5);
                for (var j = 1; j < k; j++)
                    if (NearWay(x + (n[0] - x) * j / k, y + (n[1] - y) * j / k)) return true;
            }
            return false;
        }
        var moved = 0;
        foreach (var b in blds)
        {
            if (Keeps(b)) continue;
            var pts = b.Pts();
            if (Placement.WetFraction(pts, wet) < minWet) continue;
            var q = BoundsOf(b);
            var others = grid.Query(q[0] - maxSlide, q[1] - maxSlide, q[2] + maxSlide, q[3] + maxSlide).Where(o => !ReferenceEquals(o, b)).ToList();
            bool Clear(double ox, double oy)
            {
                foreach (var o in others)
                {
                    var ob = BoundsOf(o);
                    if (ob[0] > q[2] + ox || ob[2] < q[0] + ox || ob[1] > q[3] + oy || ob[3] < q[1] + oy) continue;
                    var op = o.Pts();
                    if (pts.Any(v => Geo2.InRing(v[0] + ox, v[1] + oy, op)) || op.Any(v => Geo2.InRing(v[0] - ox, v[1] - oy, pts))) return false;
                }
                return true;
            }
            double[][]? best = null;
            for (var d = 0.5; d <= maxSlide && best is null; d += 0.5)
                for (var a = 0; a < 16 && best is null; a++)
                {
                    double ox = FdLibm.Cos(a * Math.PI / 8) * d, oy = FdLibm.Sin(a * Math.PI / 8) * d;
                    var p = pts.Select(v => new[] { Js.R2(v[0] + ox), Js.R2(v[1] + oy) }).ToArray();
                    if (Placement.WetFraction(p, wet) < 0.03 && Clear(ox, oy) && (d <= SafeSlide || !OnWay(p))) best = p;
                }
            if (best is null) continue;
            grid.Remove(b, q);
            b["pts"] = best;
            box.Remove(b);
            grid.Insert(b, BoundsOf(b));
            moved++;
        }
        return moved;
    }

    public static int FloatStuckSheds(List<PackFeature> feats)
    {
        var water = Rows(feats, "water");
        var blds = Rows(feats, "buildings");
        if (water.Count == 0 || blds.Count == 0) return 0;
        var wet = Placement.WaterIndex(water);
        var n = 0;
        foreach (var b in blds)
        {
            if (b.Str("type") == "houseboat" || b.Has("name") || Landmark(b) || b.Has("helipad") || b.Has("parts") || b.Get("pts") is not double[][] p || p.Length < 3) continue;
            if (b.Has("type") && b.Str("type") is not ("yes" or "hotel" or "garage")) continue;
            if ((b.N("h") is { } h && h != 0 ? h : 3) > FloatMaxH) continue;
            double area = 0;
            for (int i = 0, j = p.Length - 1; i < p.Length; j = i++) area += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]);
            if (Math.Abs(area / 2) > FloatMaxArea || Placement.WetFraction(p, wet) < FloatMinWet) continue;
            b["type"] = "houseboat";
            n++;
        }
        return n;
    }

    // drops the footprints still wet; -> the number
    private static int DropWet(List<PackFeature> feats, IEnumerable<PackFeature> buildings, Func<double, double, bool> wet, double maxWet)
    {
        var drop = new HashSet<PackFeature>(ReferenceEqualityComparer.Instance);
        foreach (var f in buildings)
        {
            var b = f.Row;
            if (b.Get("pts") is not double[][] p || p.Length < 3 || Keeps(b)) continue;
            if (Placement.WetFraction(p, wet) >= maxWet) drop.Add(f);
        }
        if (drop.Count > 0) feats.RemoveAll(drop.Contains);
        return drop.Count;
    }

    public static (int Rescued, int Dropped) RescueStuckWaterBuildings(List<PackFeature> feats)
    {
        var water = Rows(feats, "water");
        var buildings = feats.Where(f => f.Kind == "buildings").ToList();
        if (water.Count == 0 || buildings.Count == 0) return (0, 0);
        var wet = Placement.WaterIndex(water);
        var rescued = SlideOutOfWater(feats, RescueSlide, HardWet);
        return (rescued, DropWet(feats, buildings, wet, HardWet));
    }

    public static int DropStillWetBuildings(List<PackFeature> feats)
    {
        var water = Rows(feats, "water");
        var buildings = feats.Where(f => f.Kind == "buildings").ToList();
        if (water.Count == 0 || buildings.Count == 0) return 0;
        return DropWet(feats, buildings, Placement.WaterIndex(water), HardWet);
    }

    /// <summary>dropStaleBoxes: the old Ommeland boxes a road runs through.</summary>
    public static int DropStaleBoxes(List<PackFeature> feats, double throughM = 2, double staleArea = 15)
    {
        var roads = feats.Where(f => f.Kind == "roads" && IsCar(f.Row.Str("cat")) && !f.Row.Has("bridge") && !f.Row.Has("tunnel") && !(f.Row.N("layer") < 0)
            && f.Row.Get("pts") is double[][] { Length: > 1 }).Select(f => f.Row).ToList();
        var buildings = feats.Where(f => f.Kind == "buildings").ToList();
        if (roads.Count == 0 || buildings.Count == 0) return 0;
        var grid = new SpatialGrid<Row>(80);
        foreach (var r in roads) grid.Insert(r, Geo2.Bounds(r.Pts()));
        var drop = new HashSet<PackFeature>(ReferenceEqualityComparer.Instance);
        foreach (var f in buildings)
        {
            var b = f.Row;
            if (b.Get("pts") is not double[][] p || p.Length < 4 || b.Has("name") || Landmark(b)) continue;
            var box = Geo2.Bounds(p);
            double x0 = box[0], y0 = box[1], x1 = box[2], y1 = box[3];
            var near = grid.Query(x0 - 8, y0 - 8, x1 + 8, y1 + 8);
            if (near.Count == 0) continue;
            double inside = 0;
            foreach (var r in near)
            {
                var q = r.Pts();
                for (var i = 0; i + 1 < q.Length; i++)
                {
                    var l = JsMath.Hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]);
                    for (var t = 0.25; t < l; t += 0.5)
                    {
                        double x = q[i][0] + (q[i + 1][0] - q[i][0]) * t / l, y = q[i][1] + (q[i + 1][1] - q[i][1]) * t / l;
                        if (x > x0 && x < x1 && y > y0 && y < y1 && Geo2.InRing(x, y, p)) inside += 0.5;
                    }
                }
            }
            if (inside >= throughM) { drop.Add(f); continue; }
            var on = 0;
            for (var x = x0 + 0.5; x < x1 && on <= staleArea; x += 1)
                for (var y = y0 + 0.5; y < y1; y += 1)
                {
                    if (!Geo2.InRing(x, y, p)) continue;
                    if (near.Any(r =>
                    {
                        var hw = (r.N("width") is { } w && w != 0 ? w : 4) / 2;
                        var q = r.Pts();
                        for (var i = 0; i + 1 < q.Length; i++)
                            if (Geo2.SegDist2(x, y, q[i], q[i + 1]) < hw * hw) return true;
                        return false;
                    })) on++;
                }
            if (on > staleArea) drop.Add(f);
        }
        if (drop.Count > 0) feats.RemoveAll(drop.Contains);
        return drop.Count;
    }

    private static bool IsWaterway(PackFeature f) => f.Kind == "water" && f.Line is not null;

    public static int TrimWaterways(List<PackFeature> feats)
    {
        var lines = feats.Where(f => IsWaterway(f) && !f.Line!.Has("fixed")).ToList();
        var blds = Rows(feats, "buildings").Where(b => b.Str("type") != "houseboat").ToList();
        if (lines.Count == 0 || blds.Count == 0) return 0;
        var grid = new SpatialGrid<Row>(60);
        var box = new Dictionary<Row, double[]>(ReferenceEqualityComparer.Instance);
        foreach (var b in blds) grid.Insert(b, box[b] = Geo2.Bounds(b.Pts()));
        var trimmed = 0;
        foreach (var f in lines)
        {
            var hw = f.Line!.N("hw")!.Value;
            var line = f.Line!.Pts();
            var p = new List<double[]>();
            for (var i = 0; i < line.Length; i++)
            {
                var a = line[i];
                p.Add(a);
                if (i + 1 >= line.Length) break;
                var c = line[i + 1];
                var n = Math.Ceiling(JsMath.Hypot(c[0] - a[0], c[1] - a[1]) / 4);
                for (var k = 1; k < n; k++) p.Add([a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n]);
            }
            var hws = new double[p.Count];
            Array.Fill(hws, hw);
            var any = false;
            for (var i = 0; i < p.Count; i++)
            {
                var v = p[i];
                var best = hw + Bank;
                foreach (var b in grid.Query(v[0] - hw - 1, v[1] - hw - 1, v[0] + hw + 1, v[1] + hw + 1))
                {
                    var q = box[b];
                    if (v[0] < q[0] - hw - 1 || v[0] > q[2] + hw + 1 || v[1] < q[1] - hw - 1 || v[1] > q[3] + hw + 1) continue;
                    var ring = b.Pts();
                    if (Geo2.InRing(v[0], v[1], ring)) { best = 0; break; }
                    for (var k = 0; k < ring.Length - 1; k++) best = Math.Min(best, Math.Sqrt(Geo2.SegDist2(v[0], v[1], ring[k], ring[k + 1])));
                }
                if (best < hw + Bank) { hws[i] = Math.Max(MinHw, best - Bank); any = true; }
            }
            if (!any) continue;
            var eased = hws.Select((h, i) => Math.Min(h, Math.Min((i > 0 ? hws[i - 1] : h) + 2, (i + 1 < hws.Length ? hws[i + 1] : h) + 2))).ToArray();
            // (no repair of the loops here, unlike Ribbon)
            f.Row["pts"] = Geo2.Strip(p, i => eased[i]);
            trimmed++;
        }
        return trimmed;
    }

    // ---------------------------------------------------------------- ditches

    private const double Connect = 12, RailGap = 3, RoadGap = 1, MinPiece = 6;

    private static double? SegCross(double[] a, double[] b, double[] c, double[] d)
    {
        double rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], den = rx * sy - ry * sx;
        if (Math.Abs(den) < 1e-9) return null;
        double t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
        return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
    }

    private static List<double[]> Sub(IReadOnlyList<double[]> p, double s0, double s1)
    {
        var result = new List<double[]>();
        double s = 0;
        for (var i = 0; i + 1 < p.Count; i++)
        {
            var l = JsMath.Hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
            double a = Math.Max(s0, s), b = Math.Min(s1, s + l);
            if (b > a + 1e-9 && l > 0)
            {
                double[] At(double q) => [Js.R2(p[i][0] + (p[i + 1][0] - p[i][0]) * (q - s) / l), Js.R2(p[i][1] + (p[i + 1][1] - p[i][1]) * (q - s) / l)];
                if (result.Count == 0) result.Add(At(a));
                result.Add(At(b));
            }
            s += l;
        }
        return result;
    }

    public static (int Cut, int Joined, int Dropped) CutDitches(List<PackFeature> feats)
    {
        static bool IsDitch(PackFeature f) => IsWaterway(f) && f.Line!.Has("ditch");
        var ditches = feats.Where(IsDitch).ToList();
        int cutCount = 0, joined = 0, dropped = 0;
        if (ditches.Count == 0) return (0, 0, 0);
        var ways = new List<(double[][] P, double Gap)>();
        foreach (var f in feats)
        {
            var r = f.Row;
            if (f.Kind == "rails") ways.Add((r.Pts(), RailGap));
            else if (f.Kind == "roads" && !r.Has("bridge") && !r.Has("tunnel") && !(r.N("layer") > 0) && r.Str("cat") != "foot")
                ways.Add((r.Pts(), (r.N("width") is { } w && w != 0 ? w : 4) / 2 + RoadGap));
        }
        var wb = ways.Select(w => Geo2.Bounds(w.P)).ToList();
        // 1. carry an end on to the bank of other water
        var others = feats.Where(f => f.Kind == "water" && !(f.Line is not null && f.Line.Has("ditch"))).Select(f => f.Row).ToList();
        var ob = others.Select(o => Geo2.Bounds(o.Pts())).ToList();
        // (the line of a ditch grows at its ends: it is shared with the row of the feature)
        var grown = new Dictionary<PackFeature, List<double[]>>(ReferenceEqualityComparer.Instance);
        foreach (var f in ditches)
        {
            var p = f.Line!.Pts().ToList();
            grown[f] = p;
            // (the far end is the index before anything is put in front, as the list of ends is made once)
            foreach (var end in new[] { 0, p.Count - 1 })
            {
                var v = p[end];
                double[]? best = null;
                var bd = Connect;
                for (var k = 0; k < others.Count; k++)
                {
                    var q = ob[k];
                    if (v[0] < q[0] - bd || v[0] > q[2] + bd || v[1] < q[1] - bd || v[1] > q[3] + bd) continue;
                    var ring = others[k].Pts();
                    if (Geo2.InRing(v[0], v[1], ring)) { bd = -1; best = null; continue; }
                    for (var i = 0; i < ring.Length - 1; i++)
                    {
                        double[] a = ring[i], b = ring[i + 1];
                        double dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
                        if (l2 == 0) l2 = 1e-9;
                        var t = Math.Max(0, Math.Min(1, ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / l2));
                        var d = JsMath.Hypot(a[0] + dx * t - v[0], a[1] + dy * t - v[1]);
                        if (bd >= 0 && d < bd && d > 0.3) { bd = d; best = [Js.R2(a[0] + dx * t), Js.R2(a[1] + dy * t)]; }
                    }
                }
                if (best is not null && bd > 0)
                {
                    if (end == 0) p.Insert(0, best); else p.Add(best);
                    joined++;
                }
            }
            f.Line!["pts"] = p.ToArray();
        }
        // 2. cut at the track and the roads
        var result = new List<PackFeature>();
        foreach (var f in feats)
        {
            if (!IsDitch(f)) { result.Add(f); continue; }
            var p = f.Line!.Pts();
            var cuts = new List<double[]>();
            double s = 0;
            for (var i = 0; i + 1 < p.Length; i++)
            {
                var l = JsMath.Hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
                double bx0 = Math.Min(p[i][0], p[i + 1][0]), bx1 = Math.Max(p[i][0], p[i + 1][0]), by0 = Math.Min(p[i][1], p[i + 1][1]), by1 = Math.Max(p[i][1], p[i + 1][1]);
                for (var k = 0; k < ways.Count; k++)
                {
                    var (wp, gap) = ways[k];
                    var q = wb[k];
                    if (q[2] < bx0 - gap || q[0] > bx1 + gap || q[3] < by0 - gap || q[1] > by1 + gap) continue;
                    for (var j = 0; j + 1 < wp.Length; j++)
                        if (SegCross(p[i], p[i + 1], wp[j], wp[j + 1]) is { } t) cuts.Add([s + t * l - gap, s + t * l + gap]);
                }
                s += l;
            }
            if (cuts.Count == 0) { result.Add(f); continue; }
            var merged = new List<double[]>();
            foreach (var c in cuts.OrderBy(c => c[0]))
            {
                if (merged.Count > 0 && c[0] <= merged[^1][1]) merged[^1][1] = Math.Max(merged[^1][1], c[1]);
                else merged.Add([c[0], c[1]]);
            }
            var total = Geo2.PathLength(p);
            double from = 0;
            var pieces = new List<(double A, double B)>();
            foreach (var m in merged.Append([total, total]))
            {
                if (m[0] - from >= 0.5) pieces.Add((from, m[0]));
                from = Math.Max(from, m[1]);
            }
            cutCount += merged.Count;
            foreach (var (a, b) in pieces)
            {
                var pts = Sub(p, a, b);
                if (pts.Count < 2 || b - a < MinPiece) { dropped++; continue; }
                var line = new Row(f.Line!, StringComparer.Ordinal) { ["pts"] = pts.ToArray() };
                var row = new Row(f.Row, StringComparer.Ordinal) { ["pts"] = Geo2.Ribbon(pts, f.Line!.N("hw")!.Value) };
                result.Add(f with { Row = row, Line = line });
            }
        }
        feats.Clear();
        feats.AddRange(result);
        return (cutCount, joined, dropped);
    }
}
