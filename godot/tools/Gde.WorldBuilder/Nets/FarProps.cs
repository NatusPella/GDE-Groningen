namespace Gde.WorldBuilder.Nets;

/// <summary>
/// scripts/world/farprops.mjs: the wind turbines and pylons the far view draws, out of the elements of the extract.
/// The spans follow the mapped power lines; a tower on no mapped line joins its nearest neighbours.
/// </summary>
internal sealed class FarProps
{
    public const double SpanMax = 750;

    private readonly OrderedDictionary<double, double[]> _turbines = [], _towers = [];
    private readonly Dictionary<double, List<(double X, double Y)>> _lines = [];

    private static double R1(double v) => JsMath.Round(v * 10) / 10;

    public void Collect(IEnumerable<Row> elements)
    {
        foreach (var el in elements)
        {
            if (el.Get("tags") is not Row tags) continue;
            var type = el.Str("type");
            var id = el.Dbl("id") ?? 0;
            if (type == "way" && tags.Str("power") == "line" && el.Get("g") is List<object?> g && g.Count >= 2)
            {
                if (!_lines.ContainsKey(id))
                    _lines[id] = [.. g.Cast<List<object?>>().Select(p =>
                    {
                        var (x, y) = RdNew.WgsToWorld((double)p[0]!, (double)p[1]!);
                        return (R1(x), R1(y));
                    })];
                continue;
            }
            if (type != "node") continue;
            if (tags.Str("power") == "generator" && tags.Str("generator:source") == "wind")
            {
                if (_turbines.ContainsKey(id)) continue;
                var (x, y) = RdNew.WgsToWorld(el.Dbl("lat") ?? double.NaN, el.Dbl("lon") ?? double.NaN);
                var h = tags.Str("height") is { } text ? Js.ParseFloat(text) : double.NaN;
                // a tag under 40 m is a small turbine (a farm's); the big ones are not tagged
                var hub = h > 0 && h < 40 ? h : 78 + id % 19;
                _turbines[id] = [R1(x), R1(y), R1(hub)];
            }
            else if (tags.Str("power") == "tower")
            {
                if (_towers.ContainsKey(id)) continue;
                var (x, y) = RdNew.WgsToWorld(el.Dbl("lat") ?? double.NaN, el.Dbl("lon") ?? double.NaN);
                _towers[id] = [R1(x), R1(y)];
            }
        }
    }

    /// <summary>{ turbines: [[x, y, hub]], pylons: [[x, y, yaw]], spans: [[i, j]] }, sorted.</summary>
    public Row Finish()
    {
        var turbines = _turbines.Values.OrderBy(a => a[0]).ThenBy(a => a[1]).ToList();
        var towers = _towers.Values.OrderBy(a => a[0]).ThenBy(a => a[1]).ToList();
        var grid = new Dictionary<(double, double), List<int>>();
        for (var i = 0; i < towers.Count; i++)
        {
            var key = (Math.Floor(towers[i][0] / SpanMax), Math.Floor(towers[i][1] / SpanMax));
            if (!grid.TryGetValue(key, out var list)) grid[key] = list = [];
            list.Add(i);
        }
        var pairs = new List<(double D, int I, int J)>();
        for (var i = 0; i < towers.Count; i++)
        {
            var p = towers[i];
            double cx = Math.Floor(p[0] / SpanMax), cy = Math.Floor(p[1] / SpanMax);
            for (var ox = -1; ox <= 1; ox++)
                for (var oy = -1; oy <= 1; oy++)
                    foreach (var j in grid.GetValueOrDefault((cx + ox, cy + oy)) ?? [])
                    {
                        if (j <= i) continue;
                        var d = JsMath.Hypot(towers[j][0] - p[0], towers[j][1] - p[1]);
                        if (d <= SpanMax && d > 20) pairs.Add((d, i, j));
                    }
        }
        pairs.Sort((a, b) => a.D != b.D ? a.D.CompareTo(b.D) : a.I != b.I ? a.I - b.I : a.J - b.J);
        var degree = new int[towers.Count];
        var directions = towers.Select(_ => new List<double>()).ToArray();
        var spans = new List<object?>();
        var at = new Dictionary<(double, double), int>();
        for (var i = 0; i < towers.Count; i++) at[(towers[i][0], towers[i][1])] = i;
        var onLine = new bool[towers.Count];
        var seen = new HashSet<(int, int)>();

        void Span(int i, int j, double angle)
        {
            degree[i]++;
            degree[j]++;
            directions[i].Add(angle);
            directions[j].Add(angle + Math.PI);
        }

        // the real lines first: consecutive towers along a line are a span
        foreach (var id in _lines.Keys.Order())
        {
            var previous = -1;
            foreach (var q in _lines[id])
            {
                if (!at.TryGetValue((q.X, q.Y), out var i)) continue;
                if (previous >= 0 && previous != i)
                {
                    var key = (Math.Min(previous, i), Math.Max(previous, i));
                    if (seen.Add(key))
                    {
                        Span(previous, i, FdLibm.Atan2(towers[i][1] - towers[previous][1], towers[i][0] - towers[previous][0]));
                        spans.Add(new List<object?> { (double)key.Item1, (double)key.Item2 });
                    }
                }
                onLine[i] = true;
                previous = i;
            }
        }
        // towers on no mapped line: nearest neighbours
        foreach (var (_, i, j) in pairs)
        {
            if (onLine[i] || onLine[j]) continue;
            if (degree[i] >= 2 || degree[j] >= 2) continue;
            // a tower's second span runs on the other side, not back along the first
            var angle = FdLibm.Atan2(towers[j][1] - towers[i][1], towers[j][0] - towers[i][0]);
            bool Bad(int k, double a) => directions[k].Any(q => FdLibm.Cos(q - a) > 0.5);
            if (Bad(i, angle) || Bad(j, angle + Math.PI)) continue;
            Span(i, j, angle);
            spans.Add(new List<object?> { (double)i, (double)j });
        }
        var pylons = towers.Select((p, i) =>
        {
            var yaw = directions[i].Count > 0 ? directions[i][0] : 0;
            return (object?)new List<object?> { p[0], p[1], JsMath.Round(FdLibm.Atan2(FdLibm.Sin(yaw), FdLibm.Cos(yaw)) * 1000) / 1000 };
        }).ToList();
        return new Row
        {
            ["turbines"] = turbines.Select(t => (object?)new List<object?> { t[0], t[1], t[2] }).ToList(),
            ["pylons"] = pylons,
            ["spans"] = spans,
        };
    }
}
