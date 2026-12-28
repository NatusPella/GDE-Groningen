namespace Gde.WorldBuilder.Derive;

/// <summary>A stretch [S0, S1] of a way where its width is at most W.</summary>
internal sealed record Span(double S0, double S1, double W);

/// <summary>scripts/world/road_facades.mjs: carriageways narrowed where a facade stands on them.</summary>
internal static class Facades
{
    private const double OverM2 = 8, Share = 0.2, Margin = 0.1, MinW = 3.5, MinWMinor = 3, HardLaneW = 2.6, Pad = 1, Step = 1.4, TaperL = 4, MinPiece = 0.5, Deep = 2;
    private const double Pack = 8, PackMargin = 25;
    private static readonly HashSet<string> SkipTypes = ["roof", "houseboat"];

    private static (double, double) Key(double[] p) => (JsMath.Round(p[0] * 100) + 0.0, JsMath.Round(p[1] * 100) + 0.0);

    public static bool OnePack(double[][] p)
    {
        var b = Geo2.Bounds(p);
        static double Px(double x) => Math.Floor(Math.Floor((x - TileGrid.GridX0) / TileGrid.TileM) / Pack);
        static double Py(double y) => Math.Floor(Math.Floor((y - TileGrid.GridY0) / TileGrid.TileM) / Pack);
        return Px(b[0] - PackMargin) == Px(b[2] + PackMargin) && Py(b[1] - PackMargin) == Py(b[3] + PackMargin);
    }

    private static double Level(Row r) => r.N("layer") ?? (r.Has("tunnel") ? -1 : r.Has("bridge") ? 1 : 0);
    private static double LaneCount(Row r) => Math.Max(1, (r.N("lanesFwd") ?? 0) + (r.N("lanesBwd") ?? 0) + (r.N("lanesBoth") ?? 0));

    private static bool NarrowBase(Row r) => WaterDerive.IsCar(r.Str("cat")) && r.Str("widthSrc") != "tag" && r.Str("type") != "track" && !r.Has("bridge") && !r.Has("tunnel")
        && !r.Has("layer") && !r.Has("roundabout") && !r.Has("z") && r.Get("pts") is double[][] { Length: > 1 } && r.N("width") > 0;
    private static bool Narrowable(Row r) => NarrowBase(r) && OnePack(r.Pts());
    private static bool AcrossPacks(Row r) => NarrowBase(r) && r.Get("osm") is not null && !OnePack(r.Pts());

    public static string WayKey(Row r)
    {
        var p = r.Pts();
        double[] a = p[0], b = p[^1];
        return $"{Text(r.Get("osm"))}|{Js.Num(a[0])},{Js.Num(a[1])}|{Js.Num(b[0])},{Js.Num(b[1])}|{p.Length}|{Js.Num(r.N("width")!.Value)}";
        static string Text(object? v) => v switch { double d => Js.Num(d), null => "undefined", _ => v.ToString()! };
    }

    private static double FloorOf(Row r)
    {
        var w = r.N("width")!.Value;
        return Math.Min(w, r.Str("cat") == "major" ? Math.Max(MinW, LaneCount(r) * HardLaneW + 0.4) : r.Str("cat") == "minor" ? MinWMinor : MinW);
    }

    private sealed class Arc
    {
        public readonly double[][] P;
        public readonly double[] S;
        public readonly double L;

        public Arc(double[][] p)
        {
            P = p;
            S = new double[p.Length];
            for (var i = 1; i < p.Length; i++) S[i] = S[i - 1] + JsMath.Hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
            L = S[^1];
        }

        public (double D, double S) Project(double x, double y)
        {
            double best = double.PositiveInfinity, bs = 0;
            for (var i = 0; i + 1 < P.Length; i++)
            {
                double[] a = P[i], b = P[i + 1];
                double dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
                if (l2 == 0) l2 = 1e-9;
                var t = Math.Max(0, Math.Min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2));
                var d = JsMath.Hypot(a[0] + dx * t - x, a[1] + dy * t - y);
                if (d < best) { best = d; bs = S[i] + t * Math.Sqrt(l2); }
            }
            return (best, bs);
        }

        private double[] At(double s)
        {
            if (s <= 0) return P[0];
            if (s >= L) return P[^1];
            var i = 1;
            while (i < S.Length - 1 && S[i] < s) i++;
            var d = S[i] - S[i - 1];
            var t = (s - S[i - 1]) / (d != 0 ? d : 1e-9);
            return [Js.R2(P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t), Js.R2(P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t)];
        }

        public double[][] Slice(double s0, double s1)
        {
            var result = new List<double[]> { At(s0) };
            for (var i = 1; i < P.Length - 1; i++)
                if (S[i] > s0 + 1e-6 && S[i] < s1 - 1e-6) result.Add(P[i]);
            result.Add(At(s1));
            return result.ToArray();
        }
    }

    private static List<(double S0, double S1, double D)>? Intrusion(Arc arc, double hw, double[][] p, double[] bb)
    {
        var dmin = double.PositiveInfinity;
        var on = new List<(double S, double D)>();
        for (var i = 0; i + 1 < p.Length; i++)
        {
            double[] a = p[i], c = p[i + 1];
            var n = Math.Max(1, Math.Ceiling(JsMath.Hypot(c[0] - a[0], c[1] - a[1]) / 0.5));
            for (var k = 0; k < n; k++)
            {
                double x = a[0] + (c[0] - a[0]) * k / n, y = a[1] + (c[1] - a[1]) * k / n;
                var (d, s) = arc.Project(x, y);
                if (d >= hw) continue;
                dmin = Math.Min(dmin, d);
                on.Add((s, d));
            }
        }
        if (!(dmin < hw)) return null;
        if (dmin < Clearance.Clear - 0.1) return null;
        for (var i = 0; i + 1 < arc.P.Length; i++)
        {
            double[] a = arc.P[i], c = arc.P[i + 1];
            if (Math.Max(a[0], c[0]) < bb[0] || Math.Min(a[0], c[0]) > bb[2] || Math.Max(a[1], c[1]) < bb[1] || Math.Min(a[1], c[1]) > bb[3]) continue;
            var n = Math.Max(1, Math.Ceiling(JsMath.Hypot(c[0] - a[0], c[1] - a[1]) / 0.5));
            for (var k = 0; k <= n; k++)
                if (Geo2.InRing(a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n, p)) return null;
        }
        var area = Geometry.Area(p);
        var step = area > 2000 ? 2 : 1;
        int total = 0, hit = 0;
        for (var x = bb[0] + step / 2.0; x < bb[2]; x += step)
            for (var y = bb[1] + step / 2.0; y < bb[3]; y += step)
            {
                if (!Geo2.InRing(x, y, p)) continue;
                total++;
                if (arc.Project(x, y).D < hw) hit++;
            }
        double over = total != 0 ? (double)hit / total * area : 0, share = total != 0 ? (double)hit / total : 0;
        if (over <= OverM2 && share <= Share && hw - dmin < Deep) return null;
        var runs = new List<(double S0, double S1, double D)>();
        foreach (var (s, d) in on.OrderBy(q => q.S))
        {
            if (runs.Count > 0 && s - runs[^1].S1 <= TaperL) runs[^1] = (runs[^1].S0, s, Math.Min(runs[^1].D, d));
            else runs.Add((s, s, d));
        }
        return runs;
    }

    private static double WidthAt(List<Span> spans, double full, double s)
    {
        var w = full;
        foreach (var sp in spans)
        {
            var dist = s < sp.S0 ? sp.S0 - s : s > sp.S1 ? s - sp.S1 : 0;
            w = Math.Min(w, sp.W + Step * Math.Ceiling(dist / TaperL - 1e-9));
        }
        return Js.R2(w);
    }

    private static List<Span> Pieces(List<Span> spans, double full, double l)
    {
        var cuts = new HashSet<double> { 0, l };
        foreach (var sp in spans)
        {
            var count = Math.Ceiling((full - sp.W) / Step) + 1;
            for (var k = 0; k <= count; k++)
                foreach (var s in new[] { sp.S0 - k * TaperL, sp.S1 + k * TaperL })
                    if (s > 0 && s < l) cuts.Add(s);
        }
        var all = cuts.Order().ToList();
        var kept = new List<double> { 0 };
        foreach (var s in all)
            if (s - kept[^1] >= MinPiece) kept.Add(s);
        if (l - kept[^1] < MinPiece && kept.Count > 1) kept[^1] = l;
        else if (kept[^1] != l) kept.Add(l);
        var result = new List<Span>();
        for (var i = 0; i + 1 < kept.Count; i++)
        {
            double a = kept[i], b = kept[i + 1];
            var w = WidthAt(spans, full, (a + b) / 2);
            foreach (var s in all)
                if (s >= a && s <= b)
                    w = Math.Min(w, Math.Min(WidthAt(spans, full, Math.Min(b, Math.Max(a, s + 1e-6))), WidthAt(spans, full, Math.Min(b, Math.Max(a, s - 1e-6)))));
            if (result.Count > 0 && Math.Abs(result[^1].W - w) < 0.005) result[^1] = result[^1] with { S1 = b };
            else result.Add(new Span(a, b, w));
        }
        return result;
    }

    /// <summary>narrowRoadsAtFacades: roads change in place (a cut way becomes its first piece, the others are appended).</summary>
    public static (int Narrowed, int Pieces, int Spans) Narrow(List<Row> roads, List<Row> buildings,
        OrderedDictionary<string, List<Span>>? collect = null, IReadOnlyDictionary<string, List<Span>>? shared = null)
    {
        int narrowed = 0, pieces = 0, spanCount = 0;
        var across = collect is not null || shared is not null;
        bool Across(Row r) => across && AcrossPacks(r);
        bool May(Row r) => Narrowable(r) || Across(r);
        var grid = new SpatialGrid<Row>(60);
        var box = new Dictionary<Row, double[]>(ReferenceEqualityComparer.Instance);
        foreach (var b in buildings)
        {
            if (b.Get("pts") is not double[][] p || p.Length < 4 || SkipTypes.Contains(b.Str("type") ?? "") || b.Has("landmark") || b.Has("landmarkKind") || b.Has("landmarkPart") || b.Has("helipad")) continue;
            grid.Insert(b, box[b] = Geo2.Bounds(p));
        }
        var spansOf = new OrderedDictionary<Row, List<Span>>(ReferenceEqualityComparer.Instance);
        List<Span> Of(Row r) => spansOf.TryGetValue(r, out var list) ? list : spansOf[r] = [];
        var arcs = new Dictionary<Row, Arc>(ReferenceEqualityComparer.Instance);
        Arc ArcOf(Row r) => arcs.TryGetValue(r, out var a) ? a : arcs[r] = new Arc(r.Pts());
        foreach (var r in roads)
        {
            if (!May(r)) continue;
            if (shared is not null && Across(r))
            {
                if (shared.TryGetValue(WayKey(r), out var got) && got.Count > 0) { spansOf[r] = [.. got]; spanCount += got.Count; }
                continue;
            }
            var hw = r.N("width")!.Value / 2;
            var arc = ArcOf(r);
            var pts = r.Pts();
            var near = new OrderedDictionary<Row, bool>(ReferenceEqualityComparer.Instance);
            for (var i = 0; i + 1 < pts.Length; i++)
            {
                double[] a = pts[i], c = pts[i + 1];
                foreach (var b in grid.Query(Math.Min(a[0], c[0]) - hw, Math.Min(a[1], c[1]) - hw, Math.Max(a[0], c[0]) + hw, Math.Max(a[1], c[1]) + hw)) near.TryAdd(b, true);
            }
            var floor = FloorOf(r);
            foreach (var b in near.Keys)
            {
                var counted = false;
                foreach (var it in Intrusion(arc, hw, b.Pts(), box[b]) ?? [])
                {
                    var w = Math.Max(floor, Js.R2(2 * (it.D - Margin)));
                    if (w > r.N("width")!.Value - 0.05) continue;
                    Of(r).Add(new Span(Math.Max(0, it.S0 - Pad), Math.Min(arc.L, it.S1 + Pad), w));
                    counted = true;
                }
                if (counted) spanCount++;
            }
        }
        if (spansOf.Count == 0) return (narrowed, pieces, spanCount);
        // the through streets: two ways end to end at a node nothing else touches
        var nodes = new Dictionary<(double, double), List<(Row Road, int Index)>>();
        foreach (var r in roads)
        {
            if (r.Get("pts") is not double[][] p || p.Length <= 1) continue;
            for (var i = 0; i < p.Length; i++)
            {
                var k = Key(p[i]);
                if (!nodes.TryGetValue(k, out var list)) nodes[k] = list = [];
                list.Add((r, i));
            }
        }
        static (double X, double Y) Away(Row r, bool atStart)
        {
            var p = r.Pts();
            double[] a = atStart ? p[0] : p[^1], b = atStart ? p[1] : p[^2];
            var l = JsMath.Hypot(b[0] - a[0], b[1] - a[1]);
            if (l == 0) l = 1;
            return ((b[0] - a[0]) / l, (b[1] - a[1]) / l);
        }
        (Row Road, bool Start)? NextOf(Row r, bool atStart)
        {
            var p = r.Pts();
            if (!nodes.TryGetValue(Key(atStart ? p[0] : p[^1]), out var list) || list.Count != 2) return null;
            var (o, i) = ReferenceEquals(list[0].Road, r) ? list[1] : list[0];
            if (ReferenceEquals(o, r) || (i != 0 && i != o.Pts().Length - 1) || !May(o) || (shared is not null && Across(o)) || o.Str("cat") != r.Str("cat") || Level(o) != Level(r)) return null;
            var da = Away(r, atStart);
            var db = Away(o, i == 0);
            if (da.X * db.X + da.Y * db.Y > -0.8) return null;
            return (o, i == 0);
        }
        var work = new List<Row>(spansOf.Keys);
        var seenEnd = new Dictionary<(Row, bool), double>();
        while (work.Count > 0)
        {
            var r = work[^1];
            work.RemoveAt(work.Count - 1);
            var arc = ArcOf(r);
            var spans = spansOf[r];
            foreach (var atStart in new[] { true, false })
            {
                var full = r.N("width")!.Value;
                var w = WidthAt(spans, full, atStart ? 0 : arc.L);
                if (w >= full - 0.005) continue;
                if (NextOf(r, atStart) is not var (o, oStart)) continue;
                var s = oStart ? 0 : ArcOf(o).L;
                if (seenEnd.TryGetValue((o, oStart), out var was) && was <= w) continue;
                seenEnd[(o, oStart)] = w;
                Of(o).Add(new Span(s, s, Math.Max(FloorOf(o), w)));
                work.Add(o);
            }
        }
        if (collect is not null)
        {
            foreach (var (r, spans) in spansOf)
            {
                if (!Across(r)) continue;
                var k = WayKey(r);
                if (!collect.TryGetValue(k, out var list)) collect[k] = list = [];
                list.AddRange(spans);
            }
            return (narrowed, pieces, spanCount);
        }
        var add = new List<Row>();
        foreach (var (r, spans) in spansOf)
        {
            var arc = ArcOf(r);
            var full = r.N("width")!.Value;
            var parts = Pieces(spans, full, arc.L);
            if (parts.Count == 1 && parts[0].W >= full - 0.005) continue;
            narrowed++;
            var rows = parts.Select(q =>
            {
                var row = new Row(r, StringComparer.Ordinal) { ["pts"] = parts.Count == 1 ? r.Pts() : arc.Slice(q.S0, q.S1), ["width"] = q.W };
                if (q.W < full - 0.005) row["widthSrc"] = "facade";
                if (parts.Count > 1 && q.S0 > 0) row["sp"] = r.Has("sp") ? r["sp"] : r.Pts()[0];
                return row;
            }).ToList();
            var at = roads.FindIndex(x => ReferenceEquals(x, r));
            roads[at] = rows[0];
            add.AddRange(rows.Skip(1));
            pieces += rows.Count - 1;
        }
        roads.AddRange(add);
        return (narrowed, pieces, spanCount);
    }
}

/// <summary>scripts/world/road_streetspace.mjs: alleys, home zones and pedestrian streets fill the space between the facades.</summary>
internal static class StreetSpace
{
    private const double Reach = 8, Margin = 0.2, MinW = 3, MaxW = 9, MaxShift = 2.5, MinSeg = 3, NearM = 1.5, Deep = 2;
    private const int SidewalkNone = 4; // roadrules.js SW.NONE

    private static int Sw(Row r) => r.N("sw") is { } v ? (int)v : 0;

    private static bool Takes(Row r)
    {
        if (r.Get("pts") is not double[][] p || p.Length < 2 || r.Has("bridge") || r.Has("tunnel") || r.Has("layer") || r.Str("widthSrc") == "tag" || r.Has("z")) return false;
        var type = r.Str("type");
        if (type is "living_street" or "pedestrian") return true;
        if (type == "service" && r.Str("svc") == "alley") return true;
        return type is "service" or "residential" && (Sw(r) & SidewalkNone) != 0;
    }

    private static double Ray(SpatialGrid<Row> grid, double mx, double my, double nx, double ny)
    {
        var best = Reach;
        foreach (var b in grid.Query(mx - Reach, my - Reach, mx + Reach, my + Reach))
        {
            var p = b.Pts();
            for (var q = 0; q < p.Length; q++)
            {
                double[] p1 = p[q], p2 = p[(q + 1) % p.Length];
                double ex = p2[0] - p1[0], ey = p2[1] - p1[1], den = nx * ey - ny * ex;
                if (Math.Abs(den) < 1e-9) continue;
                var t = ((p1[0] - mx) * ey - (p1[1] - my) * ex) / den;
                var u = ((p1[0] - mx) * ny - (p1[1] - my) * nx) / den;
                if (t > 0 && u >= 0 && u <= 1 && t < best) best = t;
            }
        }
        return best;
    }

    private static double Nearest(SpatialGrid<Row> grid, double[][] p, double reach)
    {
        var best = reach;
        for (var i = 0; i + 1 < p.Length; i++)
        {
            double ax = p[i][0], ay = p[i][1], dx = p[i + 1][0] - ax, dy = p[i + 1][1] - ay, l2 = dx * dx + dy * dy;
            if (l2 == 0) l2 = 1e-9;
            foreach (var b in grid.Query(Math.Min(ax, ax + dx) - reach, Math.Min(ay, ay + dy) - reach, Math.Max(ax, ax + dx) + reach, Math.Max(ay, ay + dy) + reach))
            {
                var ring = b.Pts();
                for (var q = 0; q < ring.Length; q++)
                {
                    double[] u = ring[q], v = ring[(q + 1) % ring.Length];
                    var n = Math.Max(1, Math.Ceiling(JsMath.Hypot(v[0] - u[0], v[1] - u[1]) / 0.5));
                    for (var k = 0; k < n; k++)
                    {
                        double x = u[0] + (v[0] - u[0]) * k / n, y = u[1] + (v[1] - u[1]) * k / n;
                        var t = Math.Max(0, Math.Min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
                        best = Math.Min(best, JsMath.Hypot(ax + dx * t - x, ay + dy * t - y));
                    }
                }
            }
        }
        return best;
    }

    private static (double, double) Key(double[] p) => (JsMath.Round(p[0] * 100) + 0.0, JsMath.Round(p[1] * 100) + 0.0);

    public static (int Fitted, int Moved, int Widened) Fit(List<Row> roads, List<Row> buildings)
    {
        int fitted = 0, movedRoads = 0, widened = 0;
        var candidates = roads.Where(Takes).Where(r => Facades.OnePack(r.Pts())).ToList();
        if (candidates.Count == 0 || buildings.Count == 0) return (0, 0, 0);
        var grid = new SpatialGrid<Row>(60);
        foreach (var b in buildings)
        {
            if (b.Get("pts") is not double[][] p || p.Length < 3) continue;
            grid.Insert(b, b.Get("bounds") as double[] ?? Geo2.Bounds(p));
        }
        var uses = new Dictionary<(double, double), int>();
        foreach (var r in roads)
            foreach (var p in r.Pts()) uses[Key(p)] = uses.GetValueOrDefault(Key(p)) + 1;
        foreach (var r in candidates)
        {
            var p = r.Pts();
            var n = p.Length;
            var seg = new (double Nx, double Ny, double A, double B, double Len)?[n - 1];
            for (var i = 0; i < n - 1; i++)
            {
                double dx = p[i + 1][0] - p[i][0], dy = p[i + 1][1] - p[i][1], l = JsMath.Hypot(dx, dy);
                if (l < MinSeg) continue;
                double nx = -dy / l, ny = dx / l, mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
                double a = Ray(grid, mx, my, nx, ny), b = Ray(grid, mx, my, -nx, -ny);
                if (a < Reach && b < Reach) seg[i] = (nx, ny, a, b, l);
            }
            var walled = seg.Where(s => s is not null).Select(s => s!.Value).ToList();
            if (walled.Count == 0) continue;
            var np = p.Select(q => (double[])q.Clone()).ToArray();
            var moved = 0;
            for (var i = 1; i < n - 1; i++)
            {
                if (uses.GetValueOrDefault(Key(p[i])) > 1) continue;
                double sx = 0, sy = 0;
                var k = 0;
                foreach (var side in new[] { seg[i - 1], seg[i] })
                {
                    if (side is not { } s) continue;
                    var sh = Math.Max(-MaxShift, Math.Min(MaxShift, (s.A - s.B) / 2));
                    sx += s.Nx * sh; sy += s.Ny * sh; k++;
                }
                if (k == 0 || JsMath.Hypot(sx / k, sy / k) < 0.25) continue;
                np[i] = [Js.R2(p[i][0] + sx / k), Js.R2(p[i][1] + sy / k)];
                moved++;
            }
            var gaps = walled.Select(s => (Gap: s.A + s.B, s.Len)).OrderBy(g => g.Gap).ToList();
            var half = gaps.Aggregate(0.0, (t, g) => t + g.Len) / 2;
            double acc = 0, gap = gaps[0].Gap;
            foreach (var g in gaps)
            {
                acc += g.Len;
                if (acc >= half) { gap = g.Gap; break; }
            }
            var w = Js.R2(Math.Max(MinW, Math.Min(MaxW, gap - Margin)));
            var before = r.N("width") is { } have && have != 0 ? have : 0;
            var near = Nearest(grid, np, w / 2);
            if (near < NearM) w = Math.Min(w, Js.R2(Math.Max(before, 2 * (near + Deep - 0.1))));
            if (moved > 0) { r["pts"] = np; movedRoads++; }
            if (w > before + 0.3) { r["width"] = w; r["widthSrc"] = "gevels"; widened++; }
            r["sw"] = (double)(Sw(r) | SidewalkNone);
            fitted++;
        }
        return (fitted, movedRoads, widened);
    }
}
