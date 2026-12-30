using Gde.WorldBuilder.Profile;

namespace Gde.WorldBuilder.City;

/// <summary>
/// The city's train routes run on over the province's track (game/js/corridorrail.js extendRoutes and
/// provinceRailLines, scripts/world/cityroutes.mjs): for the "rail" file beside the tiles. Splicing them onto the map is
/// the game's work (TransitData).
/// </summary>
internal static class CityRoutes
{
    private static readonly Dictionary<string, string> LineRoute = new() { ["spoor-delfzijl"] = "Stoptrein Delfzijl", ["spoor-eemshaven"] = "Stoptrein Roodeschool" };
    private static readonly (string Name, string From, string To)[] Branches = [("Stoptrein Veendam", "Stoptrein Winschoten", "Veendam")];

    private static List<object?> List(object? v) => v switch
    {
        List<object?> list => list,
        System.Collections.IEnumerable other => other.Cast<object?>().ToList(),
        _ => [],
    };
    private static List<Row> Rows(object? v) => List(v).Cast<Row>().ToList();
    private static double[] Flat(object? v) => v as double[] ?? List(v).Select(q => (double)q!).ToArray();
    private static double[][] Pairs(object? v) => v as double[][] ?? List(v).Select(Flat).ToArray();
    private static Row Copy(Row row) => new(row, StringComparer.Ordinal);
    private static double R1(double v) => M.Round(v * 10) / 10;
    private static double S(Row stop) => stop.Dbl("s") ?? 0;
    private static bool OffMap(Row stop) => Js.Truthy(stop.Get("offmap"));

    private static double[] CutAt(double[] p, double s)
    {
        double acc = 0;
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

    private static List<(double X, double Y, double S)> ArcPoints(double[][] p)
    {
        var result = new List<(double, double, double)> { (p[0][0], p[0][1], 0) };
        for (var i = 1; i < p.Length; i++) result.Add((p[i][0], p[i][1], result[i - 1].Item3 + JsMath.Hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])));
        return result;
    }

    /// <summary>Copies of the routes and stations with the lines run on.</summary>
    private static (List<Row> Routes, List<Row> Stations) Extend(Row om, Row? global, List<Row>? lines)
    {
        var routes = Rows(om.Get("routes")).Select(r =>
        {
            var copy = Copy(r);
            copy["stops"] = Rows(r.Get("stops")).Select(q => (object?)Copy(q)).ToList();
            return copy;
        }).ToList();
        var stations = Rows(om.Get("stations")).Select(Copy).ToList();
        if (global is null || lines is null) return (routes, stations);
        var byKey = new Dictionary<string, Row>();
        foreach (var s in Rows(global.Get("stations"))) if (s.Str("key") is { } key) byKey[key] = s;
        foreach (var line in lines)
        {
            var name = line.Str("route") is { Length: > 0 } own ? own : LineRoute.GetValueOrDefault(line.Str("id") ?? "");
            var route = routes.FirstOrDefault(r => r.Str("name") == name);
            var linePoints = line.Get("pts") is null ? null : Pairs(line.Get("pts"));
            if (route is null || linePoints is null || linePoints.Length < 2) continue;
            var onMap = Rows(route.Get("stops")).Where(q => !OffMap(q)).ToList();
            if (onMap.Count == 0) continue;
            var last = onMap[^1];
            var lineStops = Rows(line.Get("stops"));
            var k = lineStops.FindIndex(q => q.Str("name") == last.Str("name"));
            if (k < 0 || k == lineStops.Count - 1) continue;
            // the line after the last stop the route knows, from the point of it nearest to where the route is there
            var a = ArcPoints(linePoints);
            var head = CutAt(Flat(route.Get("pts")), S(last));
            double ex = head[^2], ey = head[^1];
            var j = 0;
            double jd = double.PositiveInfinity, sl = 0;
            for (var i = 0; i < a.Count - 1; i++)
            {
                if (a[i + 1].S < S(lineStops[k]) - 800 || a[i].S > S(lineStops[k]) + 800) continue;
                double dx = a[i + 1].X - a[i].X, dy = a[i + 1].Y - a[i].Y, l2 = dx * dx + dy * dy;
                if (l2 == 0) l2 = 1;
                var t = Math.Max(0, Math.Min(1, ((ex - a[i].X) * dx + (ey - a[i].Y) * dy) / l2));
                var d = JsMath.Hypot(a[i].X + dx * t - ex, a[i].Y + dy * t - ey);
                if (d < jd) { jd = d; j = i; sl = a[i].S + (a[i + 1].S - a[i].S) * t; }
            }
            if (jd > 60) continue;
            var tail = a.Skip(j + 1).Where(p => p.S > sl + 0.05).ToList();
            if (tail.Count == 0) continue;
            double[] points = [.. head, .. tail.SelectMany(p => new[] { R1(p.X), R1(p.Y) })];
            var stops = onMap.Select(Copy).ToList();
            foreach (var q in lineStops.Skip(k + 1))
            {
                var stopName = q.Str("name")!;
                stops.Add(new Row { ["name"] = stopName, ["s"] = R1(S(last) + (S(q) - sl)) });
                if (byKey.TryGetValue(stopName, out var station) && !stations.Any(s => s.Str("name") == stopName))
                    stations.Add(new Row { ["name"] = stopName, ["x"] = station.Get("x"), ["y"] = station.Get("y") });
            }
            // the data stops short of the real end: that end stays an off-map stop
            if (!Js.Truthy(line.Get("reached")))
            {
                var far = (string?)List(line.Get("via"))[^1];
                if (!stops.Any(q => q.Str("name") == far)) stops.Add(new Row { ["name"] = far, ["s"] = R1(S(stops[^1]) + 90), ["offmap"] = true });
            }
            route["pts"] = points;
            route["stops"] = stops.Cast<object?>().ToList();
        }
        return (routes, stations);
    }

    private static bool SameStop(string? a, string? b)
    {
        static bool Groningen(string? s) => s is "Groningen" or "Groningen Hoofdstation";
        return a == b || (Groningen(a) && Groningen(b));
    }

    private static Row Reversed(Row line)
    {
        var a = ArcPoints(Pairs(line.Get("pts")));
        var length = a.Count > 0 ? a[^1].S : 0;
        var copy = Copy(line);
        copy["pts"] = Pairs(line.Get("pts")).Reverse().ToArray();
        copy["stops"] = Rows(line.Get("stops")).AsEnumerable().Reverse().Select(q =>
        {
            var stop = Copy(q);
            stop["s"] = R1(length - S(q));
            return (object?)stop;
        }).ToList();
        copy["via"] = List(line.Get("via")).AsEnumerable().Reverse().ToList();
        return copy;
    }

    // the province's lines for each route out of the city, turned to run outward and tagged with the route it continues
    private static (Row Om, List<Row> Lines) ProvinceLines(Row om, List<Row> lines)
    {
        var routes = Rows(om.Get("routes"));
        foreach (var (name, from, to) in Branches)
        {
            var source = routes.FirstOrDefault(r => r.Str("name") == from);
            if (source is null || routes.Any(r => r.Str("name") == name)) continue;
            var onMap = Rows(source.Get("stops")).Where(q => !OffMap(q)).ToList();
            var branch = Copy(source);
            branch["name"] = name;
            branch["stops"] = onMap.Select(q => (object?)Copy(q)).Append(new Row { ["name"] = to, ["s"] = onMap.Count > 0 ? S(onMap[^1]) + 90 : 90, ["offmap"] = true }).ToList();
            routes.Add(branch);
        }
        var result = new List<Row>();
        foreach (var route in routes)
        {
            var own = Rows(route.Get("stops")).Where(q => !OffMap(q)).Select(q => q.Str("name")).ToList();
            if (own.Count == 0) continue;
            var sequence = List(route.Get("keep")).Cast<string?>().Concat(own).ToList();
            var last = sequence[^1];
            var previous = sequence.Count > 1 ? sequence[^2] : null;
            var want = Rows(route.Get("stops")).FirstOrDefault(OffMap);
            Row? best = null;
            var score = -1;
            foreach (var line in lines)
            {
                if (!Js.Truthy(line.Get("reached")) || line.Get("pts") is null || Pairs(line.Get("pts")).Length < 2) continue;
                var stops = Rows(line.Get("stops"));
                int k = stops.FindIndex(q => SameStop(q.Str("name"), last)), kp = stops.FindIndex(q => SameStop(q.Str("name"), previous));
                if (k < 0 || kp < 0 || Math.Abs(k - kp) != 1) continue;
                var turned = kp < k ? line : Reversed(line);
                var turnedStops = Rows(turned.Get("stops"));
                var at = turnedStops.FindIndex(q => SameStop(q.Str("name"), last));
                var rest = turnedStops.Skip(at + 1).ToList();
                // the line toward the route's own far end first, then the longest
                var value = (want is not null && rest.Any(q => q.Str("name") == want.Str("name")) ? 1000 : 0) + rest.Count;
                if (rest.Count > 0 && value > score) { score = value; best = turned; }
            }
            if (best is null) continue;
            // a branch ends at its own far end, not where the trunk line runs on to
            var chosen = best;
            if (want is not null && Branches.Any(b => b.Name == route.Str("name")))
            {
                var stops = Rows(chosen.Get("stops"));
                var e = stops.FindIndex(q => q.Str("name") == want.Str("name"));
                if (e > 0 && e < stops.Count - 1)
                {
                    chosen = Copy(chosen);
                    chosen["stops"] = stops.Take(e + 1).Cast<object?>().ToList();
                    chosen["via"] = stops.Take(e + 1).Select(q => q.Get("name")).ToList();
                }
            }
            var row = Copy(chosen);
            row["id"] = $"{chosen.Str("id")}>{route.Str("name")}";
            row["route"] = route.Str("name");
            row["reached"] = true;
            result.Add(row);
        }
        var copy = Copy(om);
        copy["routes"] = routes.Cast<object?>().ToList();
        return (copy, result);
    }

    /// <summary>{ routes, stations } of the rail file.</summary>
    /// <param name="source">scripts/world/cityroutes_src.json.</param>
    /// <param name="global">The layer's global: stations and train lines ("routes").</param>
    /// <param name="province">Match the lines to the routes first; else the proefstrook's line ids decide.</param>
    public static Row Bake(Row source, Row global, bool province)
    {
        (List<Row> Routes, List<Row> Stations) x;
        if (province)
        {
            var (om, lines) = ProvinceLines(source, Rows(global.Get("routes")));
            x = Extend(om, global, lines);
        }
        else x = Extend(source, global, global.Get("routes") is null ? null : Rows(global.Get("routes")));
        return new Row { ["routes"] = x.Routes, ["stations"] = x.Stations };
    }

    /// <summary>
    /// railLines: every rail way outside the city's data as flat polylines [x, y, ...], off the city's own track, the
    /// same way twice kept once.
    /// </summary>
    public static List<double[]> RailLines(IEnumerable<double[][]> rows, Func<double, double, bool> inside, IEnumerable<double[][]> cityRails)
    {
        var result = new List<double[]>();
        var seen = new HashSet<string>();
        const double cell = 6;
        var hit = new HashSet<double>();
        foreach (var p in cityRails)
            for (var i = 0; i < p.Length - 1; i++)
            {
                double ax = p[i][0], ay = p[i][1], bx = p[i + 1][0], by = p[i + 1][1];
                var n = Math.Max(1, Math.Ceiling(JsMath.Hypot(bx - ax, by - ay) / 3));
                for (var t = 0; t <= n; t++)
                    hit.Add(Math.Floor((ax + (bx - ax) * t / n) / cell) * 100003 + Math.Floor((ay + (by - ay) * t / n) / cell));
            }
        bool OnCityRail(double x, double y)
        {
            double cx = Math.Floor(x / cell), cy = Math.Floor(y / cell);
            for (var a = -1; a <= 1; a++)
                for (var b = -1; b <= 1; b++)
                    if (hit.Contains((cx + a) * 100003 + cy + b)) return true;
            return false;
        }
        bool Inside(double x, double y) => inside(x, y) || OnCityRail(x, y);
        static double[] FlatRounded(IEnumerable<double[]> p) => p.SelectMany(q => new[] { R1(q[0]), R1(q[1]) }).ToArray();
        foreach (var p in rows)
        {
            if (p.Length < 2) continue;
            var key = $"{Js.Num(p[0][0])},{Js.Num(p[0][1])},{Js.Num(p[^1][0])},{Js.Num(p[^1][1])},{p.Length}";
            if (!seen.Add(key)) continue;
            var touches = false;
            for (var i = 0; i < p.Length && !touches; i++)
            {
                if (Inside(p[i][0], p[i][1])) touches = true;
                else if (i < p.Length - 1 && Inside((p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2)) touches = true;
            }
            if (!touches) { result.Add(FlatRounded(p)); continue; }
            var run = new List<double[]>();
            void Flush()
            {
                if (run.Count > 1) result.Add(FlatRounded(run));
                run = [];
            }
            for (var i = 0; i < p.Length - 1; i++)
            {
                double ax = p[i][0], ay = p[i][1], bx = p[i + 1][0], by = p[i + 1][1];
                var n = Math.Max(1, Math.Ceiling(JsMath.Hypot(bx - ax, by - ay) / 10));
                for (var t = i == 0 ? 0 : 1; t <= n; t++)
                {
                    double x = ax + (bx - ax) * t / n, y = ay + (by - ay) * t / n;
                    if (!Inside(x, y)) run.Add(t == n ? p[i + 1] : t == 0 ? p[i] : [x, y]);
                    else Flush();
                }
            }
            Flush();
        }
        return result;
    }

    /// <summary>Against reference/cityroutes.mjs.</summary>
    public static int Verify(string reference, string root)
    {
        var lines = File.ReadLines(reference).Select(l => l.Split('\t', 2)).ToDictionary(p => p[0], p => p[1]);
        object? Input(string tag) => Json.Parse(System.Text.Encoding.UTF8.GetBytes(lines[tag]));
        var source = (Row)Json.Parse(File.ReadAllBytes(Path.Combine(root, "scripts", "world", "cityroutes_src.json")))!;
        var global = (Row)Input("global")!;
        var differ = new List<string>();
        void Same(string tag, object? mine)
        {
            if (Js.Stringify(mine) != lines[tag]) differ.Add(tag);
        }
        Same("province", Bake(source, global, true));
        Same("strip", Bake(source, global, false));
        var cityRails = Rows(Input("cityRails")).Select(r => Pairs(r.Get("pts"))).ToList();
        var rows = Rows(Input("rows")).Select(r => Pairs(r.Get("pts")));
        var rails = RailLines(rows, (x, y) => x > -500 && x < 500, cityRails);
        Same("rails", rails);
        Console.WriteLine($"city routes: {rails.Count} rail lines, {(differ.Count == 0 ? "identical" : "differ: " + string.Join(", ", differ))}");
        return differ.Count == 0 && rails.Count > 0 ? 0 : 1;
    }
}
