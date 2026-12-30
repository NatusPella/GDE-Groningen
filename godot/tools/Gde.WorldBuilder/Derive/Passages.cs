namespace Gde.WorldBuilder.Derive;

/// <summary>
/// What the province build takes from game/js/passages.js: the passages through a footprint as far as they decide where a
/// footway or cycleway is cut at a facade (clipWaysInBuildings). The province has no mapped passage ways and no rooms;
/// the city hands in its mapped ways, its buildings with rooms or without passages, and asks what was cut.
/// </summary>
internal sealed class Passages(SpatialGrid<Row> roadGrid, IReadOnlyList<Row>? mappedWays = null)
{
    private const double PassageMax = 60, MappedMax = 150, ClipMin = 2.5, Sample = 0.5, EdgeTol = 1, JoinTol = 0.4, DoorDepthM = 3.5;
    private const double HallMin = 4, HallMax = 45, HallHw = 1.1, RunStep = 0.5, GrazeDepth = 1;
    private static readonly HashSet<string> ChurchTypes = ["church", "chapel", "cathedral", "religious"];
    private static readonly string[] ChurchNames = ["kerk", "kathedraal", "basiliek", "kapel", "cathedral", "church"];

    private sealed record Passage(double[][] Pts, double Hw, Row? Road, bool Shown, bool Hall);
    private sealed record Run(List<double[]> Pts, Row Road, bool S0, bool S1, bool Graze);
    private sealed class Door(double x, double y) { public readonly double X = x, Y = y; public bool Hall; }

    /// <summary>One stretch cut out of a way: the whole way it came from, the building and the middle of the stretch.</summary>
    internal sealed record Cut(Row Road, Row Building, double X, double Y, double Len);

    private readonly Dictionary<Row, List<Passage>> cache = new(ReferenceEqualityComparer.Instance);

    private static bool Soft(Row r) => r.Str("cat") is "foot" or "cycle";

    private static bool KeepRun(Row r, double len, bool mapped)
    {
        if (mapped || !Soft(r)) return len <= MappedMax;
        if (r.Str("type") == "pedestrian") return false;
        return len >= ClipMin && len <= PassageMax;
    }

    private static double HalfWidth(Row r)
    {
        var w = r.N("width") is { } v && v != 0 ? v : 3;
        return Soft(r) ? Math.Max(0.9, w / 2) : Math.Max(1.2, w / 2 - 0.2);
    }

    private static double OutlineDist(double x, double y, double[][] p)
    {
        var best = double.PositiveInfinity;
        for (var i = 0; i < p.Length - 1; i++)
        {
            var d = Geo2.Closest(x, y, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]).Dist2;
            if (d < best) best = d;
        }
        return Math.Sqrt(best);
    }

    private static double RunDepth(List<double[]> run, double[][] ring)
    {
        double best = 0;
        for (var i = 0; i < run.Count - 1; i++)
        {
            double ax = run[i][0], ay = run[i][1], bx = run[i + 1][0], by = run[i + 1][1];
            var n = Math.Max(1, Math.Ceiling(JsMath.Hypot(bx - ax, by - ay) / 0.5));
            for (var k = 0; k <= n; k++) best = Math.Max(best, OutlineDist(ax + (bx - ax) * k / n, ay + (by - ay) * k / n, ring));
        }
        return best;
    }

    private static double DoorDepth(Row r) => Soft(r) ? DoorDepthM : 6;

    // the OSM passage a run follows: its middle within a few metres of a mapped passage way (mappedKind)
    private bool Mapped(IReadOnlyList<double[]> run)
    {
        if (mappedWays is not { Count: > 0 }) return false;
        double s = Geo2.PathLength(run) / 2, mx = run[0][0], my = run[0][1];
        for (var i = 1; i < run.Count; i++)
        {
            var l = JsMath.Hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]);
            if (s <= l && l > 0)
            {
                mx = run[i - 1][0] + (run[i][0] - run[i - 1][0]) * s / l;
                my = run[i - 1][1] + (run[i][1] - run[i - 1][1]) * s / l;
                break;
            }
            s -= l;
        }
        foreach (var w in mappedWays)
        {
            var box = (double[])w["bounds"]!;
            if (mx < box[0] - 4 || mx > box[2] + 4 || my < box[1] - 4 || my > box[3] + 4) continue;
            var p = w.Pts();
            for (var i = 0; i < p.Length - 1; i++)
                if (Geo2.Closest(mx, my, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]).Dist2 < 16) return w.Has("kind");
        }
        return false;
    }

    private List<Passage> Compute(Row b)
    {
        var result = new List<Passage>();
        if (b.Has("noPassages")) return result;
        var doors = new List<Door>();
        var runs = new List<Run>();
        var ring = b.Pts();
        var box = (double[])b["bounds"]!;
        double minx = box[0], miny = box[1], maxx = box[2], maxy = box[3];
        double cx = (minx + maxx) / 2, cy = (miny + maxy) / 2;
        var reach = Math.Max(maxx - minx, maxy - miny) / 2 + 2;
        foreach (var r in roadGrid.Query(cx - reach, cy - reach, cx + reach, cy + reach))
        {
            if (r.Get("bounds") is double[] rb && (rb[2] < minx || rb[0] > maxx || rb[3] < miny || rb[1] > maxy)) continue;
            var p = r.Pts();
            List<double[]>? run = null;
            var s0 = false;
            double[]? lastOut = null;
            void Finish(bool s1)
            {
                var graze = run!.Count > 1 && RunDepth(run, ring) <= Math.Max(1.0, HalfWidth(r)) && !Mapped(run);
                if (run.Count > 1 && (!graze || !Soft(r))) runs.Add(new Run(run, r, s0, s1, graze));
                run = null;
            }
            for (var i = 0; i < p.Length - 1; i++)
            {
                double ax = p[i][0], ay = p[i][1], bx = p[i + 1][0], by = p[i + 1][1];
                if (Math.Max(ax, bx) < minx - 1 || Math.Min(ax, bx) > maxx + 1 || Math.Max(ay, by) < miny - 1 || Math.Min(ay, by) > maxy + 1)
                {
                    lastOut = [bx, by];
                    continue;
                }
                var len = JsMath.Hypot(bx - ax, by - ay);
                var n = Math.Max(1, Math.Ceiling(len / Sample));
                var last = i == p.Length - 2;
                for (var k = 0; k <= n; k++)
                {
                    if (k == n && !last) break;
                    var t = k / n;
                    double x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
                    if (x > minx && x < maxx && y > miny && y < maxy && Geo2.InRing(x, y, ring))
                    {
                        if (run is null)
                        {
                            s0 = lastOut is not null || OutlineDist(x, y, ring) < EdgeTol;
                            run = lastOut is not null ? [lastOut] : [];
                            if (k == 0 || lastOut is null) run.Add([x, y]);
                        }
                        else if (k == 0 || (k == n && last)) run.Add([x, y]);
                    }
                    else
                    {
                        if (run is not null) { run.Add([x, y]); Finish(true); }
                        lastOut = [x, y];
                    }
                }
            }
            if (run is not null)
            {
                var e = run[^1];
                Finish(OutlineDist(e[0], e[1], ring) < EdgeTol);
            }
            foreach (var e in new[] { p[0], p[^1] })
            {
                if (!(e[0] > minx - 1 && e[0] < maxx + 1 && e[1] > miny - 1 && e[1] < maxy + 1)) continue;
                var d = OutlineDist(e[0], e[1], ring);
                if (!r.Has("noDoors") && (d < EdgeTol || (d < DoorDepth(r) && Geo2.InRing(e[0], e[1], ring))) && DeadEnd(r, e))
                    doors.Add(new Door(e[0], e[1]));
            }
        }
        // join runs that meet inside the footprint
        var parent = Enumerable.Range(0, runs.Count).ToArray();
        int Find(int i) => parent[i] == i ? i : parent[i] = Find(parent[i]);
        static bool Near(double[] p, double[] q) => Math.Abs(p[0] - q[0]) < JoinTol && Math.Abs(p[1] - q[1]) < JoinTol;
        for (var i = 0; i < runs.Count; i++)
        {
            var ra = runs[i];
            foreach (var (end, open) in new[] { (ra.Pts[0], ra.S0), (ra.Pts[^1], ra.S1) })
            {
                if (open) continue;
                for (var j = 0; j < runs.Count; j++)
                    if (j != i && runs[j].Pts.Any(q => Near(q, end))) parent[Find(i)] = Find(j);
            }
        }
        var groups = new OrderedDictionary<int, List<Run>>();
        for (var i = 0; i < runs.Count; i++)
        {
            var k = Find(i);
            if (!groups.TryGetValue(k, out var g)) groups[k] = g = [];
            g.Add(runs[i]);
        }
        foreach (var g in groups.Values)
        {
            var ends = new List<double[]>();
            foreach (var ra in g)
            {
                if (ra.S0) ends.Add(ra.Pts[0]);
                if (ra.S1) ends.Add(ra.Pts[^1]);
            }
            var mapped = g.Any(ra => Mapped(ra.Pts));
            var apart = mapped ? 0.4 : 1.5;
            if (ends.Count < 2 || !ends.Any(e => JsMath.Hypot(e[0] - ends[0][0], e[1] - ends[0][1]) > apart)) continue;
            var len = g.Max(ra => Geo2.PathLength(ra.Pts));
            foreach (var a in ends)
                foreach (var e in ends) len = Math.Max(len, JsMath.Hypot(a[0] - e[0], a[1] - e[1]));
            foreach (var ra in g)
            {
                if (!KeepRun(ra.Road, len, mapped)) continue;
                result.Add(new Passage(ra.Pts.ToArray(), HalfWidth(ra.Road), ra.Road, (len >= ClipMin || mapped) && !ra.Graze, false));
            }
        }
        foreach (var ra in runs)
        {
            if (!(ra.Road.Str("cat") == "service" || ra.Road.Str("type") == "service")) continue;
            if (result.Any(p => ReferenceEquals(p.Road, ra.Road))) continue;
            if (Geo2.PathLength(ra.Pts) < 2) continue;
            if (!(ra.S0 && ra.S1) && Geo2.PathLength(ra.Pts) <= DoorDepth(ra.Road)) continue;
            result.Add(new Passage(ra.Pts.ToArray(), HalfWidth(ra.Road), ra.Road, true, false));
        }
        LinkDoors(b, doors, result);
        // (the keys stay on the row, empty, in the order they first appear: they become columns of the tile)
        b["_doors"] = null;
        return result;
    }

    private bool DeadEnd(Row way, double[] e)
    {
        foreach (var o in roadGrid.Query(e[0] - 1, e[1] - 1, e[0] + 1, e[1] + 1))
        {
            if (ReferenceEquals(o, way) || ((o.Has("tunnel") || o.N("layer") < 0) && !OffGrade(way))) continue;
            foreach (var q in o.Pts())
                if (Math.Abs(q[0] - e[0]) < 0.3 && Math.Abs(q[1] - e[1]) < 0.3) return false;
        }
        return true;
    }

    private static bool IsChurch(Row b)
    {
        if (ChurchTypes.Contains(b.Str("type") ?? "")) return true;
        var name = b.Str("name") ?? "";
        return ChurchNames.Any(n => name.Contains(n, StringComparison.OrdinalIgnoreCase));
    }

    private static void LinkDoors(Row b, List<Door> doors, List<Passage> result)
    {
        if (doors.Count < 2 || IsChurch(b)) return;
        var linked = new HashSet<(int, int)>();
        for (var i = 0; i < doors.Count; i++)
        {
            var best = -1;
            var bestD = HallMax;
            for (var j = 0; j < doors.Count; j++)
            {
                if (j == i) continue;
                var d = JsMath.Hypot(doors[j].X - doors[i].X, doors[j].Y - doors[i].Y);
                if (d < HallMin || d >= bestD || !Through(b, doors[i], doors[j], d)) continue;
                best = j; bestD = d;
            }
            if (best < 0 || !linked.Add((Math.Min(i, best), Math.Max(i, best)))) continue;
            doors[i].Hall = doors[best].Hall = true;
            result.Add(new Passage([[doors[i].X, doors[i].Y], [doors[best].X, doors[best].Y]], HallHw, null, false, true));
        }
    }

    private static bool Through(Row b, Door a, Door c, double d)
    {
        var n = Math.Ceiling(d / Sample);
        for (var k = 1; k < n; k++)
        {
            double t = k / n, s = t * d;
            if (s < 1.5 || d - s < 1.5) continue;
            if (!Geo2.InRing(a.X + (c.X - a.X) * t, a.Y + (c.Y - a.Y) * t, b.Pts())) return false;
        }
        return true;
    }

    private List<Passage> Of(Row b)
    {
        if (cache.TryGetValue(b, out var have)) return have;
        have = cache[b] = Compute(b);
        b["passages"] = null;
        return have;
    }

    private static bool OffGrade(Row r) => r.Has("tunnel") || Geo2.AnyAbsAbove(r.Get("z"), 1.5) || r.Has("layer");

    private static (List<(List<double[]> Pts, double S0, double S1)> Runs, double Total) RunsInside(Row r, Row b)
    {
        var box = (double[])b["bounds"]!;
        double minx = box[0], miny = box[1], maxx = box[2], maxy = box[3];
        var p = r.Pts();
        var ring = b.Pts();
        var runs = new List<(List<double[]>, double, double)>();
        List<double[]>? run = null;
        double s = 0, s0 = 0, s1 = 0;
        void Close()
        {
            if (run is not null) runs.Add((run, s0, s1));
            run = null;
        }
        for (var i = 0; i < p.Length - 1; i++)
        {
            double ax = p[i][0], ay = p[i][1], bx = p[i + 1][0], by = p[i + 1][1];
            var l = JsMath.Hypot(bx - ax, by - ay);
            if (Math.Max(ax, bx) < minx || Math.Min(ax, bx) > maxx || Math.Max(ay, by) < miny || Math.Min(ay, by) > maxy)
            {
                Close();
                s += l;
                continue;
            }
            var n = Math.Max(1, Math.Ceiling(l / RunStep));
            var last = i == p.Length - 2;
            for (var k = 0; k < n + (last ? 1 : 0); k++)
            {
                double t = k / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
                if (x > minx && x < maxx && y > miny && y < maxy && Geo2.InRing(x, y, ring))
                {
                    if (run is null) { run = []; s0 = s + l * t; s1 = 0; }
                    run.Add([x, y]);
                    s1 = s + l * t;
                }
                else Close();
            }
            s += l;
        }
        Close();
        return (runs, s);
    }

    private static bool InCorridor(Passage ps, double x, double y, double slack)
    {
        var p = ps.Pts;
        var r = ps.Hw + slack;
        for (var i = 0; i < p.Length - 1; i++)
            if (Geo2.Closest(x, y, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]).Dist2 < r * r) return true;
        return false;
    }

    // classifyRun: only 'solid' (straight through a wall) is cut
    private bool Solid(Row r, Row b, List<double[]> run, double s0, double s1, double total)
    {
        double depth = 0;
        int shown = 0, open = 0;
        var passages = Of(b);
        var mine = passages.Where(p => ReferenceEquals(p.Road, r) || p.Hall).ToList();
        foreach (var v in run)
        {
            depth = Math.Max(depth, OutlineDist(v[0], v[1], b.Pts()));
            bool s = false, o = false;
            foreach (var ps in mine.Count > 0 ? mine : passages)
            {
                if (!InCorridor(ps, v[0], v[1], 0.05)) continue;
                o = true;
                if (ps.Shown || ps.Hall) { s = true; break; }
            }
            if (s) shown++;
            if (o) open++;
        }
        if (b.Has("rooms")) return false;
        var n = run.Count;
        var atEnd = s0 < RunStep * 1.5 || s1 > total - RunStep * 1.5;
        return !(shown >= n * 0.9) && !(depth <= GrazeDepth) && !(atEnd && depth <= DoorDepth(r)) && !(open >= n * 0.5);
    }

    private static List<double[][]> CutSpans(double[][] p, List<double[]> spans)
    {
        var pieces = new List<List<double[]>>();
        var cur = new List<double[]>();
        double s = 0;
        bool InSpan(double t) => spans.Any(q => t > q[0] && t < q[1]);
        if (!InSpan(0)) cur.Add(p[0]);
        for (var i = 0; i < p.Length - 1; i++)
        {
            double ax = p[i][0], ay = p[i][1], bx = p[i + 1][0], by = p[i + 1][1];
            var l = JsMath.Hypot(bx - ax, by - ay);
            var d = l != 0 ? l : 1;
            double[] At(double t) => [ax + (bx - ax) * (t - s) / d, ay + (by - ay) * (t - s) / d];
            foreach (var q in spans)
            {
                if (q[0] >= s && q[0] < s + l) { cur.Add(At(q[0])); pieces.Add(cur); cur = []; }
                if (q[1] >= s && q[1] < s + l) cur.Add(At(q[1]));
            }
            if (!InSpan(s + l)) cur.Add(p[i + 1]);
            s += l;
        }
        pieces.Add(cur);
        return pieces.Where(q => q.Count > 1).Select(q => q.ToArray()).ToList();
    }

    /// <summary>clipWaysInBuildings: -> the roads after the cuts (the same list when nothing is cut) and the number of cuts.</summary>
    public (List<Row> Roads, int Cuts) Clip(List<Row> roads, List<Row> buildings, SpatialGrid<Row> buildingGrid, List<Cut>? records = null)
    {
        var list = new List<Row?>(roads);
        var cut = 0;
        var n0 = list.Count;
        for (var ri = 0; ri < n0; ri++)
        {
            var r = list[ri]!;
            var p = r.Pts();
            if (p.Length < 2) continue;
            var service = r.Str("cat") == "service" || r.Str("type") == "service";
            var underground = (r.Has("tunnel") || r.N("layer") < 0) && !Geo2.AnyAbsAbove(r.Get("z"), 1.5);
            if (!underground && ((!Soft(r) && !service) || OffGrade(r))) continue;
            var rb = (double[])r["bounds"]!;
            List<double[]>? spans = null;
            foreach (var b in buildingGrid.Query(rb[0], rb[1], rb[2], rb[3]))
            {
                var box = (double[])b["bounds"]!;
                if (box[2] < rb[0] || box[0] > rb[2] || box[3] < rb[1] || box[1] > rb[3]) continue;
                if ((b.Has("rooms") || b.Has("noPassages")) && !service) continue;
                if (service && !(b.Has("rooms") || b.Has("noPassages"))) continue;
                var (runs, total) = RunsInside(r, b);
                foreach (var (run, s0, s1) in runs)
                {
                    if (!Solid(r, b, run, s0, s1, total)) continue;
                    (spans ??= []).Add([Math.Max(0, s0 - RunStep / 2), Math.Min(total, s1 + RunStep / 2)]);
                    records?.Add(new Cut(r, b, run[run.Count >> 1][0], run[run.Count >> 1][1], s1 - s0));
                    cut++;
                }
            }
            if (spans is null) continue;
            var merged = new List<double[]>();
            foreach (var sp in spans.OrderBy(q => q[0]))
            {
                if (merged.Count > 0 && sp[0] <= merged[^1][1]) merged[^1][1] = Math.Max(merged[^1][1], sp[1]);
                else merged.Add([sp[0], sp[1]]);
            }
            var isRing = JsMath.Hypot(p[0][0] - p[^1][0], p[0][1] - p[^1][1]) < 0.5;
            var ways = CutSpans(p, merged).Where(q => Geo2.PathLength(q) >= 1)
                .Select(pts => new Row(r, StringComparer.Ordinal) { ["pts"] = pts, ["bounds"] = Geo2.Bounds(pts), ["clipped"] = true, ["noDoors"] = isRing }).ToList();
            list[ri] = ways.Count > 0 ? ways[0] : null;
            list.AddRange(ways.Skip(1));
        }
        if (cut == 0) return (roads, 0);
        foreach (var b in buildings)
            if (b.Has("passages") || cache.ContainsKey(b)) { b["passages"] = null; b["_doors"] = null; }
        return (list.OfType<Row>().ToList(), cut);
    }
}
