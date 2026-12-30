using System.Text.RegularExpressions;

namespace Gde.WorldBuilder.Province;

/// <summary>
/// The city's train routes run on over the province's track (scripts/world/cityroutes.mjs bakeCityRoutes with
/// provinceRailLines and extendRoutes of game/js/corridorrail.js). Source: godot/data-src/world/cityroutes_src.json.
/// </summary>
internal static class CityRoutes
{
    private static readonly (string Name, string From, string To)[] Branches = [("Stoptrein Veendam", "Stoptrein Winschoten", "Veendam")];

    private static double R1(double v) => JsMath.Round(v * 10) / 10;

    private static Row Copy(Row row)
    {
        var copy = new Row();
        foreach (var (k, v) in row) copy[k] = v;
        return copy;
    }

    private static IEnumerable<Row> Rows(object? list) => (list as List<object?> ?? []).Cast<Row>();

    private static bool OffMap(Row stop) => Js.Truthy(stop.Get("offmap"));

    private static bool Same(string a, string b) =>
        a == b || (Regex.IsMatch(a, "^Groningen( Hoofdstation)?$") && Regex.IsMatch(b, "^Groningen( Hoofdstation)?$"));

    // the point of a flat polyline [x, y, ...] at arc length s, and the polyline cut there
    private static List<double> CutAt(double[] p, double s)
    {
        var acc = 0.0;
        for (var i = 2; i < p.Length; i += 2)
        {
            var d = JsMath.Hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
            if (acc + d >= s)
            {
                var t = d != 0 ? (s - acc) / d : 0;
                return [.. p[..i], p[i - 2] + (p[i] - p[i - 2]) * t, p[i - 1] + (p[i + 1] - p[i - 1]) * t];
            }
            acc += d;
        }
        return [.. p];
    }

    private static List<double[]> ArcPoints(double[][] p)
    {
        var result = new List<double[]> { new[] { p[0][0], p[0][1], 0 } };
        for (var i = 1; i < p.Length; i++) result.Add([p[i][0], p[i][1], result[i - 1][2] + JsMath.Hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])]);
        return result;
    }

    private static Row Reversed(Row line)
    {
        var a = ArcPoints(Js.Points(line["pts"]));
        var length = a.Count > 0 ? a[^1][2] : 0;
        var result = Copy(line);
        result["pts"] = Js.Points(line["pts"]).Reverse().ToArray();
        result["stops"] = Rows(line["stops"]).Reverse().Select(q =>
        {
            var stop = Copy(q);
            stop["s"] = R1(length - (double)q["s"]!);
            return (object?)stop;
        }).ToList();
        result["via"] = Enumerable.Reverse(line.Get("via") as List<object?> ?? []).ToList();
        return result;
    }

    // the province's line for each route, turned to run outward from the city
    private static (List<Row> Routes, List<Row> Lines) ProvinceLines(Row source, IReadOnlyList<Row> lines)
    {
        var routes = Rows(source.Get("routes")).ToList();
        foreach (var (name, from, to) in Branches)
        {
            var baseRoute = routes.FirstOrDefault(r => r.Str("name") == from);
            if (baseRoute is null || routes.Any(r => r.Str("name") == name)) continue;
            var onMap = Rows(baseRoute["stops"]).Where(q => !OffMap(q)).ToList();
            var branch = Copy(baseRoute);
            branch["name"] = name;
            branch["stops"] = onMap.Select(q => (object?)Copy(q))
                .Append(new Row { ["name"] = to, ["s"] = onMap.Count > 0 ? (double)onMap[^1]["s"]! + 90 : 90, ["offmap"] = true }).ToList();
            routes.Add(branch);
        }
        var result = new List<Row>();
        foreach (var r in routes)
        {
            var own = Rows(r["stops"]).Where(q => !OffMap(q)).Select(q => q.Str("name")!).ToList();
            // an intercity without a stop of its own out here does not get the stoptrein's
            if (own.Count == 0) continue;
            var sequence = (r.Get("keep") as List<object?> ?? []).Cast<string>().Concat(own).ToList();
            var (last, previous) = (sequence[^1], sequence.Count > 1 ? sequence[^2] : "");
            var want = Rows(r["stops"]).FirstOrDefault(OffMap);
            Row? best = null;
            var score = -1;
            foreach (var line in lines)
            {
                if (!Js.Truthy(line.Get("reached")) || Js.Points(line.Get("pts")).Length < 2) continue;
                var names = Rows(line["stops"]).Select(q => q.Str("name")!).ToList();
                int k = names.FindIndex(n => Same(n, last)), kp = names.FindIndex(n => Same(n, previous));
                if (k < 0 || kp < 0 || Math.Abs(k - kp) != 1) continue;
                var turned = kp < k ? line : Reversed(line);
                var stops = Rows(turned["stops"]).Select(q => q.Str("name")!).ToList();
                var rest = stops.Skip(stops.FindIndex(n => Same(n, last)) + 1).ToList();
                // the line toward the route's own far end first, then the longest
                var value = (want is not null && rest.Any(n => n == want.Str("name")) ? 1000 : 0) + rest.Count;
                if (rest.Count > 0 && value > score) { score = value; best = turned; }
            }
            if (best is null) continue;
            // a branch ends at its own far end, not where the trunk line runs on to
            var chosen = best;
            if (want is not null && Branches.Any(b => b.Name == r.Str("name")))
            {
                var stops = Rows(chosen["stops"]).ToList();
                var end = stops.FindIndex(q => q.Str("name") == want.Str("name"));
                if (end > 0 && end < stops.Count - 1)
                {
                    chosen = Copy(chosen);
                    chosen["stops"] = stops.Take(end + 1).Cast<object?>().ToList();
                    chosen["via"] = stops.Take(end + 1).Select(q => q["name"]).ToList();
                }
            }
            var entry = Copy(chosen);
            entry["id"] = $"{chosen.Str("id")}>{r.Str("name")}";
            entry["route"] = r["name"];
            entry["reached"] = true;
            result.Add(entry);
        }
        return (routes, result);
    }

    /// <summary>-> { routes, stations }.</summary>
    public static Row Bake(IReadOnlyList<Row> stationList, IReadOnlyList<Row> lines, Sources sources)
    {
        var source = (Row)Json.Parse(File.ReadAllBytes(sources.Static("cityroutes_src.json")))!;
        var (sourceRoutes, provinceLines) = ProvinceLines(source, lines);
        var routes = sourceRoutes.Select(r =>
        {
            var copy = Copy(r);
            copy["stops"] = Rows(r["stops"]).Select(q => (object?)Copy(q)).ToList();
            return copy;
        }).ToList();
        var stations = Rows(source.Get("stations")).Select(Copy).ToList();
        var byKey = new Dictionary<string, Row>(StringComparer.Ordinal);
        foreach (var s in stationList) byKey[s.Str("key")!] = s;
        foreach (var line in provinceLines)
        {
            var route = routes.FirstOrDefault(r => r.Str("name") == line.Str("route"));
            var points = Js.Points(line.Get("pts"));
            if (route is null || points.Length < 2) continue;
            var onMap = Rows(route["stops"]).Where(q => !OffMap(q)).ToList();
            if (onMap.Count == 0) continue;
            var last = onMap[^1];
            var lineStops = Rows(line["stops"]).ToList();
            var k = lineStops.FindIndex(q => q.Str("name") == last.Str("name"));
            if (k < 0 || k == lineStops.Count - 1) continue;
            var a = ArcPoints(points);
            var head = CutAt(Js.Numbers(route["pts"])!, (double)last["s"]!);
            double ex = head[^2], ey = head[^1];
            var j = 0;
            double nearest = double.PositiveInfinity, at = 0, stopS = (double)lineStops[k]["s"]!;
            for (var i = 0; i < a.Count - 1; i++)
            {
                if (a[i + 1][2] < stopS - 800 || a[i][2] > stopS + 800) continue;
                double dx = a[i + 1][0] - a[i][0], dy = a[i + 1][1] - a[i][1], square = dx * dx + dy * dy;
                if (square == 0) square = 1;
                var t = Math.Max(0, Math.Min(1, ((ex - a[i][0]) * dx + (ey - a[i][1]) * dy) / square));
                var d = JsMath.Hypot(a[i][0] + dx * t - ex, a[i][1] + dy * t - ey);
                if (d < nearest) { nearest = d; j = i; at = a[i][2] + (a[i + 1][2] - a[i][2]) * t; }
            }
            if (nearest > 60) continue;
            var tail = a.Skip(j + 1).Where(p => p[2] > at + 0.05).ToList();
            if (tail.Count == 0) continue;
            double[] flat = [.. head, .. tail.SelectMany(p => new[] { R1(p[0]), R1(p[1]) })];
            var stops = onMap.Select(q => (object?)Copy(q)).ToList();
            foreach (var q in lineStops.Skip(k + 1))
            {
                var name = q.Str("name")!;
                stops.Add(new Row { ["name"] = name, ["s"] = R1((double)last["s"]! + ((double)q["s"]! - at)) });
                if (byKey.TryGetValue(name, out var station) && !stations.Any(s => s.Str("name") == name))
                    stations.Add(new Row { ["name"] = name, ["x"] = station["x"], ["y"] = station["y"] });
            }
            // the data stops short of the real end: that end stays an off-map stop
            if (!Js.Truthy(line.Get("reached")))
            {
                var far = (string)((List<object?>)line["via"]!)[^1]!;
                if (!stops.Cast<Row>().Any(q => q.Str("name") == far))
                    stops.Add(new Row { ["name"] = far, ["s"] = R1((double)((Row)stops[^1]!)["s"]! + 90), ["offmap"] = true });
            }
            route["pts"] = flat;
            route["stops"] = stops;
        }
        return new Row { ["routes"] = routes.Cast<object?>().ToList(), ["stations"] = stations.Cast<object?>().ToList() };
    }
}
