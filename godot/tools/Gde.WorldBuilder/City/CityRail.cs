using Gde.WorldBuilder.Derive;
using Gde.WorldBuilder.Nets;

namespace Gde.WorldBuilder.City;

/// <summary>
/// The track of the city from the OSM elements of the tile build (scripts/world/stad_spoor.mjs cityRail and
/// cutPathsAtRails): rails, stations, level crossings, the train services, where the track climbs over a road, and the
/// paths cut where they would run over the rails.
/// </summary>
internal static class CityRail
{
    private const double ExitRun = 800.0, LiftCar = 6.0, LiftCycle = 3.6, LiftGrade = 0.05;
    private const double MaxTurn = 28 * Math.PI / 180;
    private const double RouteOverrun = 220.0, ClipMargin = 150.0, RailCut = 4.0;

    private sealed record Waypoint(string? Station, double[]? Exit = null, string? Destination = null);
    private sealed record Service(string Name, string Train, Waypoint[]? Via, string? Like = null, string? Exit = null);

    // position in the frame of the old map (rdnew.js legacyToWorld)
    private static double[] Legacy(double x, double y)
    {
        var (wx, wy) = RdNew.WgsToWorld(53.2195 - y / 110574.0, 6.5649999999999995 + x / 66652.96616805792);
        return [wx, wy];
    }

    private static readonly Service[] Services =
    [
        new("Stoptrein Roodeschool", "gtw", [new("Groningen Hoofdstation"), new("Groningen Noord"), new(null, Legacy(-1000, -4400), "Roodeschool")]),
        new("Intercity Zwolle", "virm", [new("Groningen Hoofdstation"), new("Groningen Europapark"), new(null, Legacy(2254, 2320), "Zwolle")]),
        // Winschoten runs over the track to Zwolle up to the edge of the map
        new("Stoptrein Winschoten", "wink", null, "Intercity Zwolle", "Winschoten"),
        new("Stoptrein Leeuwarden", "gtw", [new("Groningen Hoofdstation"), new(null, Legacy(-3600, 910), "Leeuwarden")]),
    ];

    internal sealed record Result(List<Row> Rails, List<Row> Stations, List<Row> LevelCrossings, List<Row> RailRoutes, List<Row> RailLifts, int Cut);

    private static double[][] Pts(Row r) => (double[][])r["pts"]!;
    private static double R1(double v) => JsMath.Round(v * 10) / 10;
    private static double R2(double v) => JsMath.Round(v * 100) / 100;
    private static double Hyp(double a, double b) => JsMath.Hypot(a, b);

    private static (double T, double U)? Cross(double[] a, double[] b, double[] c, double[] d)
    {
        double rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1];
        var den = rx * sy - ry * sx;
        if (Math.Abs(den) < 1e-9) return null;
        double qx = c[0] - a[0], qy = c[1] - a[1];
        double t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den;
        return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? (t, u) : null;
    }

    private static double LiftHeight(IEnumerable<(double X, double Y, double H, double Plateau, double Ramp)> lifts, double x, double y)
    {
        var h = 0.0;
        foreach (var l in lifts)
        {
            var d = Hyp(l.X - x, l.Y - y) - l.Plateau;
            h = Math.Max(h, d > 0 ? l.H * Math.Max(0.0, Math.Min(1.0, 1 - d / l.Ramp)) : l.H);
        }
        return h;
    }

    private static double[][] SubLine(double[][] p, List<double> acc, double s0, double s1)
    {
        double[] At(double s)
        {
            for (var i = 0; i < p.Length; i++)
            {
                if (Math.Abs(acc[i] - s) < 1e-6) return (double[])p[i].Clone();
                if (i + 1 < p.Length && acc[i + 1] > s)
                {
                    var per = acc[i + 1] - acc[i];
                    var t = (s - acc[i]) / (per != 0 ? per : 1);
                    return [R1(p[i][0] + (p[i + 1][0] - p[i][0]) * t), R1(p[i][1] + (p[i + 1][1] - p[i][1]) * t)];
                }
            }
            return (double[])p[^1].Clone();
        }
        s0 = Math.Max(0.0, s0);
        s1 = Math.Min(acc[^1], s1);
        var res = new List<double[]> { At(s0) };
        for (var i = 0; i < p.Length; i++) if (s0 + 1e-6 < acc[i] && acc[i] < s1 - 1e-6) res.Add((double[])p[i].Clone());
        res.Add(At(s1));
        return [.. res];
    }

    /// <summary>
    /// Foot and cycle paths over the track at street level away from a level crossing lose the piece over the rails.
    /// Changes <paramref name="roads"/> in place and returns how many paths were cut.
    /// </summary>
    public static int CutPathsAtRails(List<Row> roads, IReadOnlyList<Row> rails,
        IReadOnlyList<(double X, double Y, double H, double Plateau, double Ramp)> lifts, IReadOnlyList<(double X, double Y)> crossings)
    {
        const double g = 50.0;
        var grid = new Dictionary<double, List<(double[] A, double[] B)>>();
        foreach (var r in rails)
        {
            var p = Pts(r);
            for (var q = 0; q < p.Length - 1; q++)
            {
                double[] a = p[q], b = p[q + 1];
                var segment = (a, b);
                for (var gx = Math.Floor(Math.Min(a[0], b[0]) / g); gx <= Math.Floor(Math.Max(a[0], b[0]) / g); gx++)
                    for (var gy = Math.Floor(Math.Min(a[1], b[1]) / g); gy <= Math.Floor(Math.Max(a[1], b[1]) / g); gy++)
                    {
                        var key = gx * 1e6 + gy;
                        if (!grid.TryGetValue(key, out var cell)) grid[key] = cell = [];
                        cell.Add(segment);
                    }
            }
        }
        var extra = new List<Row>();
        var n = 0;
        foreach (var road in roads)
        {
            if (road.Str("cat") is not ("foot" or "cycle") || road.Has("bridge")) continue;
            var pts = Pts(road);
            var acc = new List<double> { 0.0 };
            for (var q = 0; q < pts.Length - 1; q++) acc.Add(acc[^1] + Hyp(pts[q + 1][0] - pts[q][0], pts[q + 1][1] - pts[q][1]));
            var hits = new List<double>();
            for (var i = 0; i < pts.Length - 1; i++)
            {
                double[] a = pts[i], b = pts[i + 1];
                var seen = new HashSet<(double[], double[])>();
                var near = new List<(double[] A, double[] B)>();
                for (var gx = Math.Floor(Math.Min(a[0], b[0]) / g); gx <= Math.Floor(Math.Max(a[0], b[0]) / g); gx++)
                    for (var gy = Math.Floor(Math.Min(a[1], b[1]) / g); gy <= Math.Floor(Math.Max(a[1], b[1]) / g); gy++)
                        if (grid.TryGetValue(gx * 1e6 + gy, out var cell))
                            foreach (var s in cell)
                                if (seen.Add(s)) near.Add(s);
                foreach (var (ra, rb) in near)
                {
                    if (Cross(a, b, ra, rb) is not { } hit) continue;
                    double hx = a[0] + (b[0] - a[0]) * hit.T, hy = a[1] + (b[1] - a[1]) * hit.T;
                    if (crossings.Any(c => Hyp(hx - c.X, hy - c.Y) < 20) || LiftHeight(lifts, hx, hy) > 2.6) continue;
                    hits.Add(acc[i] + (acc[i + 1] - acc[i]) * hit.T);
                }
            }
            if (hits.Count == 0) continue;
            hits.Sort();
            var gaps = new List<(double, double)>();
            double s0 = hits[0], s1 = hits[0];
            foreach (var s in hits.Skip(1))
            {
                if (s - s1 > 25) { gaps.Add((s0, s1)); s0 = s; }
                s1 = s;
            }
            gaps.Add((s0, s1));
            var keep = new List<(double A, double B)>();
            var start = 0.0;
            foreach (var (g0, g1) in gaps)
            {
                keep.Add((start, g0 - RailCut));
                start = g1 + RailCut;
            }
            keep.Add((start, acc[^1]));
            var pieces = keep.Where(k => k.B - k.A >= 3.0).Select(k => SubLine(pts, acc, k.A, k.B)).ToList();
            n++;
            road["pts"] = pieces.Count > 0 ? pieces[0] : (double[][])[(double[])pts[0].Clone(), (double[])pts[0].Clone()];
            foreach (var piece in pieces.Skip(1))
            {
                var copy = new Row(road, StringComparer.Ordinal);
                copy["pts"] = piece;
                extra.Add(copy);
            }
        }
        // (a piece shrunk to a point disappears)
        var kept = roads.Where(r => !(Pts(r) is { Length: 2 } p && p[0][0] == p[1][0] && p[0][1] == p[1][1])).ToList();
        roads.Clear();
        roads.AddRange(kept);
        roads.AddRange(extra);
        return n;
    }

    /// <param name="elements">The pack elements: type, tags, "g" [[lat, lon]] of a way, lat and lon of a node.</param>
    /// <param name="roads">The city's roads; paths cut at the rails change in place.</param>
    public static Result Build(IReadOnlyList<Row> elements, List<Row> roads, double[] bounds)
    {
        double bx0 = bounds[0], by0 = bounds[1], bx1 = bounds[2], by1 = bounds[3];
        bool Inside(double x, double y, double margin = ClipMargin) =>
            bx0 - margin <= x && x <= bx1 + margin && by0 - margin <= y && y <= by1 + margin;
        static string? RailTag(Row e, string key) => (e.Get("tags") as Row).Str(key);
        static IReadOnlyList<(double Lat, double Lon)> Geometry(Row e) => e.Get("g") switch
        {
            double[][] g => [.. g.Select(q => (q[0], q[1]))],
            _ => e.Get("geometry") is List<object?> l
                ? [.. l.Cast<Row>().Select(q => ((double)q["lat"]!, (double)q["lon"]!))] : [],
        };
        var ways = elements.Where(e => e.Str("type") == "way" && RailTag(e, "railway") == "rail" && Geometry(e).Count >= 2).ToList();

        // the track network: nodes on the centimetre, edges with a cost (sidings three times as dear)
        var index = new Dictionary<(double, double), int>();
        var nodes = new List<double[]>();
        var adj = new List<List<(int V, double Cost)>>();
        var wayNodes = ways.Select(w => Geometry(w).Select(q =>
        {
            var (x, y) = RdNew.WgsToWorld(q.Lat, q.Lon);
            var key = (JsMath.Round(x * 100) + 0.0, JsMath.Round(y * 100) + 0.0);
            if (index.TryGetValue(key, out var id)) return id;
            index[key] = id = nodes.Count;
            nodes.Add([x, y]);
            adj.Add([]);
            return id;
        }).ToArray()).ToList();
        for (var wi = 0; wi < ways.Count; wi++)
        {
            var ids = wayNodes[wi];
            var cost = (ways[wi]["tags"] as Row)!.ContainsKey("service") ? 3.0 : 1.0;
            for (var i = 0; i < ids.Length - 1; i++)
            {
                adj[ids[i]].Add((ids[i + 1], cost));
                adj[ids[i + 1]].Add((ids[i], cost));
            }
        }

        var rails = new List<Row>();
        for (var wi = 0; wi < ways.Count; wi++)
        {
            var tags = (Row)ways[wi]["tags"]!;
            var run = new List<double[]>();
            foreach (var p in wayNodes[wi].Select(k => (double[]?)nodes[k]).Append(null))
            {
                if (p is not null && Inside(p[0], p[1])) { run.Add([R1(p[0]), R1(p[1])]); continue; }
                if (run.Count >= 2)
                    rails.Add(new Row
                    {
                        ["pts"] = run.ToArray(),
                        ["service"] = tags.Str("service") is { Length: > 0 } s ? s : tags.Str("usage") is { Length: > 0 } u ? u : "main",
                    });
                run = [];
            }
        }

        var stations = new List<Row>();
        var byName = new Dictionary<string, Row>();
        foreach (var e in elements)
        {
            if (e.Str("type") != "node" || RailTag(e, "railway") is not ("station" or "halt") || e.Dbl("lat") is not { } lat) continue;
            var (x, y) = RdNew.WgsToWorld(lat, e.Dbl("lon") ?? double.NaN);
            if (!Inside(x, y, 0)) continue;
            var name = RailTag(e, "name");
            if (name == "Groningen") name = "Groningen Hoofdstation";
            var station = new Row();
            if (name is not null) station["name"] = name;
            station["x"] = R1(x);
            station["y"] = R1(y);
            stations.Add(station);
            if (name is not null) byName[name] = station;
        }

        // the train services
        bool TurnOk(int p, int u, int v)
        {
            if (p < 0) return true;
            double[] pp = nodes[p], uu = nodes[u], vv = nodes[v];
            double ax = uu[0] - pp[0], ay = uu[1] - pp[1], bx = vv[0] - uu[0], by = vv[1] - uu[1];
            double la = Hyp(ax, ay), lb = Hyp(bx, by);
            if (la < 1e-6 || lb < 1e-6) return true;
            var c = Math.Max(-1, Math.Min(1, (ax * bx + ay * by) / (la * lb)));
            return Math.Acos(c) <= MaxTurn;
        }
        List<int> NearNodes(Row st, double radius) =>
            [.. Enumerable.Range(0, nodes.Count).Where(k => Hyp(nodes[k][0] - (double)st["x"]!, nodes[k][1] - (double)st["y"]!) < radius)];
        var used = new HashSet<(int, int)>();
        static (int, int) EdgeKey(int u, int v) => u < v ? (u, v) : (v, u);
        double Length(int u, int v) => Hyp(nodes[v][0] - nodes[u][0], nodes[v][1] - nodes[u][1]);
        List<int>? Route(IEnumerable<(int Node, int Previous)> starts, List<int> destinations)
        {
            var goals = destinations.ToHashSet();
            var queue = new PriorityQueue<(int U, int P, (int, int)? Parent), (double, int)>();
            var order = 0;
            var parent = new Dictionary<(int, int), (int, int)?>();
            foreach (var (n, previous) in starts) queue.Enqueue((n, previous, null), (0.0, order++));
            while (queue.TryDequeue(out var item, out var priority))
            {
                var (u, p, par) = item;
                var d = priority.Item1;
                var key = (u, p);
                if (parent.ContainsKey(key)) continue;
                parent[key] = par;
                if (goals.Contains(u))
                {
                    var path = new List<int> { u };
                    for (var k = par; k is { } step; k = parent[step]) path.Add(step.Item1);
                    path.Reverse();
                    return path;
                }
                foreach (var (v, cost) in adj[u])
                {
                    if (v == p || !TurnOk(p, u, v) || parent.ContainsKey((v, u))) continue;
                    queue.Enqueue((v, u, key), (d + Length(u, v) * cost * (used.Contains(EdgeKey(u, v)) ? 4.0 : 1.0), order++));
                }
            }
            return null;
        }
        List<int> Extend(List<int> path, double distance)
        {
            var res = path.ToList();
            var run = 0.0;
            while (run < distance)
            {
                int u = res[^1], p = res.Count > 1 ? res[^2] : -1;
                var options = adj[u].Select(e => e.V).Where(v => v != p && !res.Contains(v) && TurnOk(p, u, v)).ToList();
                if (options.Count == 0) break;
                run += Length(u, options[0]);
                res.Add(options[0]);
            }
            return res;
        }
        static List<double[]> Densify8(List<double[]> p)
        {
            var res = new List<double[]> { p[0] };
            for (var i = 0; i < p.Count - 1; i++)
            {
                double[] a = p[i], b = p[i + 1];
                var n = (int)Math.Max(1, Math.Floor(Hyp(b[0] - a[0], b[1] - a[1]) / 8));
                for (var q = 1; q <= n; q++) res.Add([a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n]);
            }
            return res;
        }
        static double ArcOf(List<double[]> p, double x, double y)
        {
            double? best = null;
            double s = 0.0, run = 0.0;
            for (var i = 0; i < p.Count - 1; i++)
            {
                double[] a = p[i], b = p[i + 1];
                double dx = b[0] - a[0], dy = b[1] - a[1], l = Hyp(dx, dy);
                if (l < 1e-6) continue;
                var t = Math.Max(0, Math.Min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (l * l)));
                var d = Hyp(a[0] + dx * t - x, a[1] + dy * t - y);
                if (best is null || d < best) { best = d; s = run + l * t; }
                run += l;
            }
            return s;
        }
        // (the destination lies on main or branch track: a siding or points beside it is a dead end)
        var mainNodes = new HashSet<int>();
        for (var wi = 0; wi < ways.Count; wi++)
            if (!((Row)ways[wi]["tags"]!).ContainsKey("service")) mainNodes.UnionWith(wayNodes[wi]);
        int NearestNode(double x, double y)
        {
            var best = -1;
            var bd = double.PositiveInfinity;
            for (var k = 0; k < nodes.Count; k++)
            {
                if (!mainNodes.Contains(k)) continue;
                var d = Hyp(nodes[k][0] - x, nodes[k][1] - y);
                if (d < bd) { bd = d; best = k; }
            }
            return best;
        }

        var routes = new List<Row>();
        foreach (var service in Services)
        {
            if (service.Via is null)
            {
                var like = routes.FirstOrDefault(r => r.Str("name") == service.Like);
                if (like is not null)
                    routes.Add(new Row
                    {
                        ["name"] = service.Name, ["train"] = service.Train,
                        ["pts"] = Pts(like).Select(p => (double[])p.Clone()).ToArray(),
                        ["stops"] = ((List<object?>)like["stops"]!).Cast<Row>().Select(st =>
                        {
                            var copy = new Row(st, StringComparer.Ordinal);
                            if (st.Has("offmap")) copy["name"] = service.Exit;
                            return (object?)copy;
                        }).ToList(),
                    });
                continue;
            }
            if (!byName.TryGetValue(service.Via[0].Station!, out var first)) continue;
            List<int>? path = null;
            string? exitName = null;
            var ok = true;
            foreach (var wp in service.Via.Skip(1))
            {
                List<int> destinations;
                if (wp.Exit is { } exit)
                {
                    destinations = [NearestNode(exit[0], exit[1])];
                    exitName = wp.Destination;
                }
                else
                {
                    if (!byName.TryGetValue(wp.Station!, out var st)) { ok = false; break; }
                    destinations = NearNodes(st, 110);
                }
                var starts = path is null ? NearNodes(first, 130).Select(n => (n, -1)).ToList()
                    : [(path[^1], path.Count > 1 ? path[^2] : -1)];
                var segment = Route(starts, destinations);
                if (segment is null) { ok = false; break; }
                if (path is null) path = segment;
                else path.AddRange(segment.Skip(1));
            }
            if (!ok || path is null) continue;
            path.Reverse();
            path = Extend(path, RouteOverrun);
            path.Reverse();
            for (var i = 0; i < path.Count - 1; i++) used.Add(EdgeKey(path[i], path[i + 1]));
            var raw = path.Select(n => nodes[n]).ToList();
            double[] a = raw[^2], b = raw[^1];
            var len = Hyp(b[0] - a[0], b[1] - a[1]);
            if (len == 0) len = 1;
            raw.Add([b[0] + (b[0] - a[0]) / len * ExitRun, b[1] + (b[1] - a[1]) / len * ExitRun]);
            var pts = Densify8(raw);
            double total = 0;
            for (var i = 0; i < pts.Count - 1; i++) total += Hyp(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
            var stops = new List<Row>();
            foreach (var wp in service.Via)
            {
                if (wp.Exit is not null) continue;
                var st = byName[wp.Station!];
                stops.Add(new Row { ["name"] = st.Get("name"), ["s"] = R1(ArcOf(pts, (double)st["x"]!, (double)st["y"]!)) });
            }
            stops = stops.OrderBy(s => (double)s["s"]!).ToList();
            var last = new Row();
            if (exitName is not null) last["name"] = exitName;
            last["s"] = R1(total - 120);
            last["offmap"] = true;
            stops.Add(last);
            routes.Add(new Row
            {
                ["name"] = service.Name, ["train"] = service.Train,
                ["pts"] = pts.Select(p => new[] { R1(p[0]), R1(p[1]) }).ToArray(),
                ["stops"] = stops.Cast<object?>().ToList(),
            });
        }

        // level crossings; every node keeps the kind its tags say (roadrules.js levelCrossingKind)
        var gates = elements.Where(e => e.Str("type") == "node" && RailTag(e, "railway") == "level_crossing" && e.Dbl("lat") is not null)
            .Select(e =>
            {
                var (x, y) = RdNew.WgsToWorld((double)e["lat"]!, e.Dbl("lon") ?? double.NaN);
                return LevelCrossings.Gate.Of(x, y, (Row)e["tags"]!);
            }).ToList();
        var levelCrossings = LevelCrossings.Build(gates, rails, roads, (x, y) => Inside(x, y, 0));

        // where the track has to go over a road
        var lcPts = levelCrossings.Select(c => ((double)c["x"]!, (double)c["y"]!)).ToList();
        var bridgeSegments = new List<(double[] A, double[] B, bool Bridge)>();
        for (var wi = 0; wi < ways.Count; wi++)
        {
            var tags = (Row)ways[wi]["tags"]!;
            var bridge = tags.Str("bridge") is "yes" or "viaduct" or "movable"
                || !(tags.TryGetValue("layer", out var layer) ? layer is "0" or "-1" : true);
            var g = wayNodes[wi].Select(k => nodes[k]).ToArray();
            for (var i = 0; i < g.Length - 1; i++) bridgeSegments.Add((g[i], g[i + 1], bridge));
        }
        var lifts = new List<(double X, double Y, double H, double Plateau)>();
        foreach (var road in roads)
        {
            var cat = road.Str("cat");
            if (cat == "foot") continue;
            var pts = Pts(road);
            var zs = road.Get("z") as double[];
            for (var i = 0; i < pts.Length - 1; i++)
            {
                double[] a = pts[i], b = pts[i + 1];
                foreach (var (ra, rb, isBridge) in bridgeSegments)
                {
                    if (Cross(a, b, ra, rb) is not { } hit) continue;
                    // the ring already goes over or under the track here (ring_elevation.mjs)
                    if (zs is not null && Math.Abs(zs[i] + (zs[i + 1] - zs[i]) * hit.T) > 3) continue;
                    double hx = a[0] + (b[0] - a[0]) * hit.T, hy = a[1] + (b[1] - a[1]) * hit.T;
                    if (lcPts.Any(c => Hyp(hx - c.Item1, hy - c.Item2) < 30)) continue;
                    if (cat == "cycle" && !isBridge) continue;
                    var h = cat == "cycle" ? LiftCycle : LiftCar;
                    double ux = b[0] - a[0], uy = b[1] - a[1], vx = rb[0] - ra[0], vy = rb[1] - ra[1];
                    var per = Hyp(ux, uy) * Hyp(vx, vy);
                    var sin = Math.Abs(ux * vy - uy * vx) / (per != 0 ? per : 1);
                    var plateau = Math.Min(35.0, ((road.Dbl("width") ?? 6) / 2 + 5) / Math.Max(0.35, sin));
                    var near = lifts.FindIndex(l => Hyp(l.X - hx, l.Y - hy) < 12);
                    if (near >= 0) lifts[near] = (lifts[near].X, lifts[near].Y, Math.Max(lifts[near].H, h), Math.Max(lifts[near].Plateau, plateau));
                    else lifts.Add((hx, hy, h, plateau));
                }
            }
        }
        var done = new List<(double X, double Y, double H, double Plateau, double Ramp)>();
        foreach (var l in lifts)
        {
            var ramp = l.H / LiftGrade;
            var h = l.H;
            foreach (var (x, y) in lcPts)
            {
                var room = Hyp(l.X - x, l.Y - y) - l.Plateau - 15;
                if (room < ramp) { ramp = Math.Max(30.0, room); h = Math.Min(h, ramp * 0.1); }
            }
            done.Add((R1(l.X), R1(l.Y), R2(h), R1(l.Plateau), R1(ramp)));
        }
        var cut = CutPathsAtRails(roads, rails, done, lcPts);
        var liftRows = done.Select(l => new Row { ["x"] = l.X, ["y"] = l.Y, ["h"] = l.H, ["plateau"] = l.Plateau, ["ramp"] = l.Ramp }).ToList();
        return new Result(rails, stations, levelCrossings, routes, liftRows, cut);
    }
}
