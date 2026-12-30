using Gde.WorldBuilder.Derive;
using Gde.WorldBuilder.Profile;

namespace Gde.WorldBuilder.Province;

/// <summary>
/// The parts of scripts/world/build_corridor.mjs the province build uses: features from OSM elements, the cuts at a tile
/// edge, and the train and bus lines.
/// </summary>
internal static class Lines
{
    private static double[] LerpPoint(double[] a, double[] b, double t) => [Js.R2(a[0] + (b[0] - a[0]) * t), Js.R2(a[1] + (b[1] - a[1]) * t)];

    private static (double T0, double T1)? ClipSegment(double[] a, double[] b, double x0, double y0, double x1, double y1)
    {
        double t0 = 0, t1 = 1;
        double dx = b[0] - a[0], dy = b[1] - a[1];
        foreach (var (p, q) in (ReadOnlySpan<(double, double)>)[(-dx, a[0] - x0), (dx, x1 - a[0]), (-dy, a[1] - y0), (dy, y1 - a[1])])
        {
            if (p == 0) { if (q < 0) return null; continue; }
            var r = q / p;
            if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; }
            else { if (r < t0) return null; if (r < t1) t1 = r; }
        }
        return (t0, t1);
    }

    /// <summary>The pieces of a polyline inside the box.</summary>
    public static List<double[][]> ClipLine(double[][] p, double x0, double y0, double x1, double y1)
    {
        var result = new List<List<double[]>>();
        List<double[]>? current = null;
        for (var i = 0; i < p.Length - 1; i++)
        {
            if (ClipSegment(p[i], p[i + 1], x0, y0, x1, y1) is not var (t0, t1))
            {
                if (current is not null) { result.Add(current); current = null; }
                continue;
            }
            var a = t0 > 0 ? LerpPoint(p[i], p[i + 1], t0) : p[i];
            var b = t1 < 1 ? LerpPoint(p[i], p[i + 1], t1) : p[i + 1];
            if (current is null) current = [a];
            else if (t0 > 0) { result.Add(current); current = [a]; }
            current.Add(b);
            if (t1 < 1) { result.Add(current); current = null; }
        }
        if (current is not null) result.Add(current);
        return [.. result.Where(q => q.Count >= 2 && q.Skip(1).Any(v => JsMath.Hypot(v[0] - q[0][0], v[1] - q[0][1]) > 0.05)).Select(q => q.ToArray())];
    }

    /// <summary>Sutherland-Hodgman against the box; a closed ring in, a closed ring out, or null.</summary>
    public static double[][]? ClipPolygon(double[][] p, double x0, double y0, double x1, double y1)
    {
        var ring = p[0][0] == p[^1][0] && p[0][1] == p[^1][1] ? p[..^1].ToList() : p.ToList();
        (Func<double[], bool> Inside, Func<double[], double[], double[]> Cut)[] edges =
        [
            (q => q[0] >= x0, (a, b) => LerpPoint(a, b, (x0 - a[0]) / (b[0] - a[0]))),
            (q => q[0] <= x1, (a, b) => LerpPoint(a, b, (x1 - a[0]) / (b[0] - a[0]))),
            (q => q[1] >= y0, (a, b) => LerpPoint(a, b, (y0 - a[1]) / (b[1] - a[1]))),
            (q => q[1] <= y1, (a, b) => LerpPoint(a, b, (y1 - a[1]) / (b[1] - a[1]))),
        ];
        foreach (var (inside, cut) in edges)
        {
            if (ring.Count == 0) break;
            var output = new List<double[]>();
            for (var i = 0; i < ring.Count; i++)
            {
                double[] a = ring[i], b = ring[(i + 1) % ring.Count];
                bool ia = inside(a), ib = inside(b);
                if (ia) output.Add(a);
                if (ia != ib) output.Add(cut(a, b));
            }
            ring = output;
        }
        if (ring.Count < 3) return null;
        ring.Add(ring[0]);
        return [.. ring];
    }

    private static bool Crosses(double[] a, double[] b, double[] c, double[] d)
    {
        static double Side(double[] p, double[] q, double[] r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
        return Side(a, b, c) * Side(a, b, d) < 0 && Side(c, d, a) * Side(c, d, b) < 0;
    }

    private static bool RingHas(double x, double y, double[][] p)
    {
        var inside = false;
        for (int i = 0, j = p.Length - 1; i < p.Length; j = i++)
            if (p[i][1] > y != p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
        return inside;
    }

    /// <summary>The islands of a lake joined to its outline by a slit of no width.</summary>
    private static double[][] CutIslands(double[][] outer, List<double[][]> islands)
    {
        var ring = outer;
        foreach (var island in islands)
        {
            if (island.Length < 4 || !island.All(q => RingHas(q[0], q[1], ring))) continue;
            int n = ring.Length - 1, m = island.Length - 1;
            var pairs = new List<(double D, int I, int J)>(n * m);
            for (var i = 0; i < n; i++)
                for (var j = 0; j < m; j++) pairs.Add((JsMath.Hypot(ring[i][0] - island[j][0], ring[i][1] - island[j][1]), i, j));
            foreach (var (_, i, j) in pairs.OrderBy(q => q.D).Take(40))
            {
                var crosses = false;
                for (var k = 0; k < n && !crosses; k++)
                    if (k != i && (k + 1) % n != i && Crosses(ring[i], island[j], ring[k], ring[k + 1])) crosses = true;
                for (var k = 0; k < m && !crosses; k++)
                    if (k != j && (k + 1) % m != j && Crosses(ring[i], island[j], island[k], island[k + 1])) crosses = true;
                if (crosses) continue;
                var hole = new List<double[]>();
                for (var k = 0; k <= m; k++) hole.Add(island[(j + k) % m]);
                ring = [.. ring[..(i + 1)], .. hole, ring[i], .. ring[(i + 1)..]];
                break;
            }
        }
        return ring;
    }

    private static double[][] World(object? line) =>
        [.. ((List<object?>)line!).Cast<List<object?>>().Select(q =>
        {
            var (x, y) = RdNew.WgsToWorld((double)q[0]!, (double)q[1]!);
            return new[] { Js.R2(x), Js.R2(y) };
        })];

    // a fromOsm result as a pack feature; a tree is a row of its point, a road keeps its tags in <paramref name="roads"/>
    private static PackFeature Wrap(Feature f, Dictionary<Row, Road>? roads)
    {
        if (f.Tree is { } t) return new PackFeature("trees", new Row { ["x"] = t.X, ["y"] = t.Y, ["rowSeed"] = t.RowSeed, ["tags"] = t.Tags });
        if (roads is not null && f.Road is { } road) roads[road.Row] = road;
        return new PackFeature(f.Kind, f.Row!);
    }

    /// <summary>features(): the elements of a source as features with world geometry, the same way once.</summary>
    public static List<PackFeature> Features(IEnumerable<Row> elements, OsmContext context, Dictionary<Row, Road>? roads = null)
    {
        var result = new List<PackFeature>();
        var seen = new HashSet<(string?, double?)>();
        foreach (var el in elements)
        {
            if (!seen.Add((el.Str("type"), el.Dbl("id")))) continue;
            var tags = el.Get("tags") as Row ?? new Row();
            var type = el.Str("type");
            var members = (el.Get("members") as List<object?> ?? []).Cast<Row>();
            if (type == "relation" && tags.Str("natural") == "water")
            {
                if (OsmAdapter.DryWater(tags)) continue;
                var islands = members.Where(m => m.Str("role") == "inner" && m.Get("g") is List<object?> { Count: >= 4 }).Select(m => World(m.Get("g"))).ToList();
                foreach (var m in members)
                {
                    if (m.Str("role") != "outer" || m.Get("g") is not List<object?> { Count: >= 4 } g) continue;
                    var own = new Row { ["natural"] = "water" };
                    if (tags.TryGetValue("name", out var name)) own["name"] = name;
                    foreach (var f in OsmAdapter.FromOsm(new Row { ["type"] = "way", ["id"] = el.Get("id"), ["tags"] = own, ["g"] = g }, context))
                    {
                        if (f.Kind == "water" && islands.Count > 0) f.Row!["pts"] = CutIslands((double[][])f.Row!["pts"]!, islands);
                        result.Add(Wrap(f, roads));
                    }
                }
                continue;
            }
            if (type == "relation" && tags.Str("type") == "multipolygon")
            {
                foreach (var m in members)
                {
                    if (m.Str("role") != "outer" || m.Get("g") is not List<object?> { Count: >= 4 } g) continue;
                    foreach (var f in OsmAdapter.FromOsm(new Row { ["type"] = "way", ["id"] = el.Get("id"), ["tags"] = tags, ["g"] = g }, context))
                        result.Add(Wrap(f, roads));
                }
                continue;
            }
            foreach (var f in OsmAdapter.FromOsm(el, context))
            {
                if (f.Kind == "waterways")
                {
                    var row = new Row { ["pts"] = Geo2.Ribbon((double[][])f.Row!["pts"]!, (double)f.Row!["hw"]!), ["name"] = f.Row!.Get("name") };
                    result.Add(new PackFeature("water", row, f.Row));
                    continue;
                }
                result.Add(Wrap(f, roads));
            }
        }
        return BridgeDedupe.Drop(result, f => f.Kind, f => f.Kind == "trees" ? null : f.Row);
    }

    // ---------------------------------------------------------------- rail and bus

    private static (double, double) NodeKey(double[] p) => (JsMath.Round(p[0] * 2), JsMath.Round(p[1] * 2));

    /// <summary>railRoute: through the stations in order over the rail graph (Dijkstra per leg), as far as the data reaches.</summary>
    public static (double[][] Points, List<Row> Stops, bool Reached) RailRoute(IReadOnlyList<Row> rails, OrderedDictionary<string, Row> stations, IReadOnlyList<string> via)
    {
        var ids = new Dictionary<(double, double), int>();
        var position = new List<double[]>();
        var adjacent = new List<List<(int To, double Length)>>();
        int Node(double[] p)
        {
            var k = NodeKey(p);
            if (ids.TryGetValue(k, out var i)) return i;
            ids[k] = position.Count;
            position.Add(p);
            adjacent.Add([]);
            return position.Count - 1;
        }
        foreach (var r in rails)
        {
            var p = (double[][])r["pts"]!;
            for (var i = 0; i < p.Length - 1; i++)
            {
                int a = Node(p[i]), b = Node(p[i + 1]);
                var d = JsMath.Hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
                adjacent[a].Add((b, d));
                adjacent[b].Add((a, d));
            }
        }
        List<int> Zone(double x, double y, double maxDistance)
        {
            var nearest = maxDistance;
            foreach (var p in position) { var d = JsMath.Hypot(p[0] - x, p[1] - y); if (d < nearest) nearest = d; }
            var result = new List<int>();
            if (nearest >= maxDistance) return result;
            for (var k = 0; k < position.Count; k++)
                if (JsMath.Hypot(position[k][0] - x, position[k][1] - y) <= nearest + 40) result.Add(k);
            return result;
        }
        List<int>? Shortest(List<int> from, List<int> to)
        {
            var goal = to.ToHashSet();
            var distance = new Dictionary<int, double>();
            var previous = new Dictionary<int, int>();
            var done = new HashSet<int>();
            var open = new PriorityQueue<(int Node, double D), (double, int)>();
            var order = 0;
            foreach (var f in from) { distance[f] = 0; open.Enqueue((f, 0), (0, order++)); }
            var hit = -1;
            while (open.Count > 0)
            {
                var (u, d) = open.Dequeue();
                if (!done.Add(u)) continue;
                if (goal.Contains(u)) { hit = u; break; }
                foreach (var (v, w) in adjacent[u])
                {
                    var next = d + w;
                    if (next < distance.GetValueOrDefault(v, double.PositiveInfinity)) { distance[v] = next; previous[v] = u; open.Enqueue((v, next), (next, order++)); }
                }
            }
            if (hit < 0) return null;
            var path = new List<int> { hit };
            while (previous.TryGetValue(path[^1], out var p)) path.Add(p);
            path.Reverse();
            return path;
        }
        var points = new List<double[]>();
        var stops = new List<Row>();
        var s = 0.0;
        List<int>? last = null;
        foreach (var name in via)
        {
            if (!stations.TryGetValue(name, out var station)) break;
            double x = (double)station["x"]!, y = (double)station["y"]!;
            var zone = Zone(x, y, 400);
            if (zone.Count == 0) break;
            if (last is not null)
            {
                if (Shortest(last, zone) is not { } leg) break;
                double[] first = position[leg[0]], end = points[^1];
                var gap = JsMath.Hypot(first[0] - end[0], first[1] - end[1]);
                if (gap > 0.05) { s += gap; points.Add(first); }
                for (var i = 1; i < leg.Count; i++)
                {
                    double[] a = position[leg[i - 1]], b = position[leg[i]];
                    s += JsMath.Hypot(b[0] - a[0], b[1] - a[1]);
                    points.Add(b);
                }
            }
            else
            {
                var best = zone[0];
                var nearest = double.PositiveInfinity;
                foreach (var k in zone)
                {
                    var d = JsMath.Hypot(position[k][0] - x, position[k][1] - y);
                    if (d < nearest) { nearest = d; best = k; }
                }
                points.Add(position[best]);
            }
            stops.Add(new Row { ["name"] = name, ["s"] = Js.R2(s) });
            last = zone;
        }
        return ([.. points.Select(p => new[] { Js.R2(p[0]), Js.R2(p[1]) })], stops, stops.Count == via.Count);
    }

    private static double R1(double v) => JsMath.Round(v * 10) / 10;

    private static double[][] Simplified(double[][] p, double tolerance) =>
        [.. Nets.Outlines.Simplify([.. p.Select(q => (q[0], q[1]))], tolerance).Select(q => new[] { R1(q.X), R1(q.Y) })];

    // corridor.mjs LINES, the rail ones
    private static readonly (string Id, string Name, string[] Via)[] CorridorRail =
    [
        ("spoor-delfzijl", "Groningen - Delfzijl", ["Groningen", "Bedum", "Stedum", "Loppersum", "Appingedam", "Delfzijl"]),
        ("spoor-eemshaven", "Groningen - Roodeschool - Eemshaven",
            ["Groningen", "Sauwerd", "Winsum", "Baflo", "Warffum", "Usquert", "Uithuizen", "Uithuizermeeden", "Roodeschool", "Oudeschip", "Eemshaven"]),
    ];

    private static List<string> RelationVia(Row relation, OrderedDictionary<string, Row> stations)
    {
        var names = new List<string>();
        foreach (var m in (relation.Get("members") as List<object?> ?? []).Cast<Row>())
        {
            if (m.Str("type") != "node" || m.Str("role")?.StartsWith("stop", StringComparison.Ordinal) != true || m.Dbl("lat") is not { } lat) continue;
            var (x, y) = RdNew.WgsToWorld(lat, m.Dbl("lon") ?? double.NaN);
            string? best = null;
            var nearest = 350.0;
            foreach (var (key, s) in stations)
            {
                var d = JsMath.Hypot((double)s["x"]! - x, (double)s["y"]! - y);
                if (d < nearest) { nearest = d; best = key; }
            }
            if (best is not null && (names.Count == 0 || names[^1] != best)) names.Add(best);
        }
        return names;
    }

    /// <summary>trainLines: every train route of OSM over the track, plus the corridor's lines.</summary>
    public static List<Row> TrainLines(IEnumerable<Row> trains, IReadOnlyList<Row> rails, OrderedDictionary<string, Row> stations)
    {
        var result = new List<Row>();
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (var relation in trains)
        {
            var via = RelationVia(relation, stations);
            if (via.Count < 2) continue;
            string signature = string.Join('>', via), reverse = string.Join('>', Enumerable.Reverse(via));
            if (seen.Contains(signature) || seen.Contains(reverse)) continue;
            seen.Add(signature);
            var tags = relation.Get("tags") as Row ?? new Row();
            var route = RailRoute(rails, stations, via);
            if (route.Stops.Count < 2) continue;
            result.Add(new Row
            {
                ["id"] = "trein-" + Js.Num(relation.Dbl("id") ?? 0),
                ["name"] = tags.Str("name") is { Length: > 0 } n ? n : $"{via[0]} - {via[^1]}",
                ["ref"] = tags.Str("ref") is { Length: > 0 } r ? r : "",
                ["via"] = via.ToList<object?>(),
                ["pts"] = Simplified(route.Points, 1),
                ["stops"] = route.Stops.ToList<object?>(),
                ["reached"] = route.Reached,
            });
        }
        foreach (var line in CorridorRail)
        {
            var via = line.Via.Where(stations.ContainsKey).ToList();
            var route = RailRoute(rails, stations, via);
            result.Add(new Row
            {
                ["id"] = line.Id,
                ["name"] = line.Name,
                ["via"] = via.ToList<object?>(),
                ["pts"] = Simplified(route.Points, 1),
                ["stops"] = route.Stops.ToList<object?>(),
                ["reached"] = route.Reached,
                ["missing"] = line.Via.Where(v => !stations.ContainsKey(v)).ToList<object?>(),
            });
        }
        return [.. result.OrderBy(r => (string)r["id"]!, StringComparer.Ordinal)];
    }

    /// <summary>busLines and the simplification the province does on them.</summary>
    public static List<Row> BusLines(IEnumerable<Row> relations)
    {
        var result = new List<(string Order, Row Row)>();
        foreach (var el in relations)
        {
            var tags = el.Get("tags") as Row ?? new Row();
            if (el.Str("type") != "relation" || tags.Str("route") != "bus") continue;
            var ways = new List<double[][]>();
            var stops = new List<object?>();
            foreach (var m in (el.Get("members") as List<object?> ?? []).Cast<Row>())
            {
                var role = m.Str("role") ?? "";
                if (m.Str("type") == "way" && m.Get("g") is List<object?> && !role.Contains("platform", StringComparison.Ordinal)) ways.Add(World(m.Get("g")));
                if (m.Str("type") == "node" && (role.Contains("stop", StringComparison.Ordinal) || role.Contains("platform", StringComparison.Ordinal)) && m.Dbl("lat") is { } lat)
                {
                    var (x, y) = RdNew.WgsToWorld(lat, m.Dbl("lon") ?? double.NaN);
                    var stop = new Row { ["x"] = Js.R2(x), ["y"] = Js.R2(y) };
                    if (m.TryGetValue("ref", out var reference)) stop["ref"] = reference;
                    stops.Add(stop);
                }
            }
            if (ways.Count == 0) continue;
            var points = ways[0].ToList();
            static double Gap(double[] a, double[] b) => JsMath.Hypot(a[0] - b[0], a[1] - b[1]);
            for (var i = 1; i < ways.Count; i++)
            {
                var w = ways[i];
                var end = points[^1];
                double head = Gap(w[0], end), tail = Gap(w[^1], end);
                if (tail < head) w = [.. w.Reverse()];
                if (i == 1)
                {
                    var start = points[0];
                    if (Math.Min(Gap(w[0], start), Gap(w[^1], start)) < Math.Min(head, tail)) points.Reverse();
                }
                foreach (var p in w)
                    if (Gap(p, points[^1]) > 0.05) points.Add(p);
            }
            static string Text(Row t, string key) => t.Str(key) is { Length: > 0 } v ? v : "";
            var id = el.Dbl("id") ?? 0;
            result.Add((Text(tags, "ref") + Js.Num(id), new Row
            {
                ["id"] = el.Get("id"), ["ref"] = Text(tags, "ref"), ["name"] = Text(tags, "name"), ["from"] = Text(tags, "from"), ["to"] = Text(tags, "to"),
                ["pts"] = Simplified([.. points], 2), ["stops"] = stops,
            }));
        }
        return [.. result.OrderBy(r => r.Order, StringComparer.Ordinal).Select(r => r.Row)];
    }
}
