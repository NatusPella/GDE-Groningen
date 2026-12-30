using Gde.Baker;

namespace Gde.WorldBuilder.Nets;

/// <summary>
/// buildLevelCrossings of scripts/world/stad_spoor.mjs: the level crossing nodes grouped within 18 m, with the roads
/// that cut the track there, their span, their kind (the OSM tags of the node) and the approach beacons.
/// </summary>
internal static class LevelCrossings
{
    /// <summary>levelCrossingKind of roadrules.js, with the place of the node.</summary>
    internal sealed record Gate(double X, double Y, string? Barrier, bool? Light, bool? Bell)
    {
        public static Gate Of(double x, double y, Row tags)
        {
            var barrier = (tags.Str("crossing:barrier") ?? "").ToLowerInvariant();
            bool? Yes(string key) => tags.TryGetValue(key, out var v) ? (v as string)?.ToLowerInvariant() is not ("no" or "none") : null;
            return new Gate(x, y, barrier is "full" or "double_half" ? "full" : barrier is "half" or "yes" ? "half" : barrier == "no" ? "no" : null,
                Yes("crossing:light"), Yes("crossing:bell"));
        }
    }

    private sealed record Segment(double[] A, double[] B, Way Row);

    private sealed class Way(Row row)
    {
        public readonly Row Row = row;
        // (a tile's rows carry lists, the city's rows arrays)
        public readonly double[][] Points = row.Get("pts") switch
        {
            double[][] a => a,
            List<object?> p => [.. p.Cast<List<object?>>().Select(q => new[] { (double)q[0]!, (double)q[1]! })],
            _ => [],
        };
    }

    private sealed class Group(Gate first)
    {
        public readonly List<Gate> Gates = [first];
        public double X = first.X, Y = first.Y;
    }

    private static double R1(double v) => JsMath.Round(v * 10) / 10;

    private static (double, double) End(double[] p) => (JsMath.Round(p[0] * 10), JsMath.Round(p[1] * 10));

    // roads and track by 100 m cell (every cell a segment's box touches)
    private static Func<double, double, List<Segment>> Bin(IEnumerable<Way> ways, Func<Way, bool> skip)
    {
        var cells = new Dictionary<double, List<Segment>>();
        foreach (var way in ways)
        {
            if (skip(way)) continue;
            for (var i = 0; i < way.Points.Length - 1; i++)
            {
                double[] a = way.Points[i], b = way.Points[i + 1];
                double i0 = Math.Floor(Math.Min(a[0], b[0]) / 100), i1 = Math.Floor(Math.Max(a[0], b[0]) / 100);
                double j0 = Math.Floor(Math.Min(a[1], b[1]) / 100), j1 = Math.Floor(Math.Max(a[1], b[1]) / 100);
                if ((i1 - i0 + 1) * (j1 - j0 + 1) > 400) continue;
                var segment = new Segment(a, b, way);
                for (var ci = i0; ci <= i1; ci++)
                    for (var cj = j0; cj <= j1; cj++)
                    {
                        if (!cells.TryGetValue(ci * 1e6 + cj, out var list)) cells[ci * 1e6 + cj] = list = [];
                        list.Add(segment);
                    }
            }
        }
        return (x, y) =>
        {
            var seen = new HashSet<Segment>(ReferenceEqualityComparer.Instance);
            var found = new List<Segment>();
            double i = Math.Floor(x / 100), j = Math.Floor(y / 100);
            for (var di = -1; di <= 1; di++)
                for (var dj = -1; dj <= 1; dj++)
                    if (cells.TryGetValue((i + di) * 1e6 + j + dj, out var list))
                        foreach (var segment in list)
                            if (seen.Add(segment)) found.Add(segment);
            return found;
        };
    }

    private static double Distance(Segment s, double x, double y)
    {
        double dx = s.B[0] - s.A[0], dy = s.B[1] - s.A[1], square = dx * dx + dy * dy;
        var t = square != 0 ? Math.Max(0, Math.Min(1, ((x - s.A[0]) * dx + (y - s.A[1]) * dy) / square)) : 0;
        return JsMath.Hypot(s.A[0] + dx * t - x, s.A[1] + dy * t - y);
    }

    private static double? Cut(double[] a, double[] b, double[] c, double[] d)
    {
        double rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1];
        var denominator = rx * sy - ry * sx;
        if (Math.Abs(denominator) < 1e-9) return null;
        double qx = c[0] - a[0], qy = c[1] - a[1];
        double t = (qx * sy - qy * sx) / denominator, u = (qx * ry - qy * rx) / denominator;
        return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
    }

    private static double PostedLimit(Row road)
    {
        double Number(string key) => road.Get(key) is double v ? v : 0;
        double? kom = road.Get("kom") switch { double v => v, bool b => b ? 1 : 0, _ => null };
        var forward = road.Get("vmaxF") switch { double v when v != 0 => Js.Num(v), string s => s, _ => "" };
        return SpeedLimit.Posted(new LimitTags(road.Str("cat") ?? "", road.Str("type") ?? "", Number("speed"), kom, forward,
            Number("vmax"), Number("maxspeed"), road.Str("vmaxC") ?? "", road.Str("zone") ?? ""));
    }

    // A point `distance` metres along a road from parameter u (segment plus fraction), negative is backwards, `side` metres
    // right of the traffic that drives towards u: [x, y, heading]. Past the end of a way it goes on along the one other way there
    private static double[]? Along(Way way, double u, double distance, double side, Dictionary<(double, double), List<Way>> ends)
    {
        var p = way.Points;
        var i = (int)Math.Min(Math.Floor(u), p.Length - 2);
        double f = u - i, left = Math.Abs(distance);
        var forward = distance > 0;
        var hops = 0;
        double x = p[i][0] + (p[i + 1][0] - p[i][0]) * f, y = p[i][1] + (p[i + 1][1] - p[i][1]) * f;
        while (left > 0)
        {
            var next = forward ? p[i + 1] : p[i];
            var length = JsMath.Hypot(next[0] - x, next[1] - y);
            if (length >= left)
            {
                x += (next[0] - x) * (left / length);
                y += (next[1] - y) * (left / length);
                // heading towards the crossing: against the walk
                var ax = forward ? p[i][0] - p[i + 1][0] : p[i + 1][0] - p[i][0];
                var ay = forward ? p[i][1] - p[i + 1][1] : p[i + 1][1] - p[i][1];
                var h = FdLibm.Atan2(ay, ax);
                return [x + FdLibm.Sin(h) * side, y - FdLibm.Cos(h) * side, h];
            }
            left -= length;
            (x, y) = (next[0], next[1]);
            if (forward) i++;
            else i--;
            if (i <= p.Length - 2 && i >= 0) continue;
            var current = way;
            var others = ends.TryGetValue(End(next), out var list) ? list.Where(r => !ReferenceEquals(r, current)).ToList() : [];
            if (others.Count != 1 || ++hops > 6) return null;
            way = others[0];
            p = way.Points;
            forward = End(p[0]) == End(next);
            i = forward ? 0 : p.Length - 2;
        }
        return null;
    }

    public static List<Row> Build(IReadOnlyList<Gate> gates, IEnumerable<Row> rails, IEnumerable<Row> roads, Func<double, double, bool>? keep = null)
    {
        var groups = new List<Group>();
        foreach (var gate in gates)
        {
            var g = groups.FirstOrDefault(q => JsMath.Hypot(q.X - gate.X, q.Y - gate.Y) < 18);
            if (g is null) { groups.Add(new Group(gate)); continue; }
            g.Gates.Add(gate);
            g.X = g.Gates.Aggregate(0.0, (a, q) => a + q.X) / g.Gates.Count;
            g.Y = g.Gates.Aggregate(0.0, (a, q) => a + q.Y) / g.Gates.Count;
        }
        var lanes = roads.Select(r => new Way(r)).ToList();
        var railsAt = Bin(rails.Select(r => new Way(r)), _ => false);
        // the ends of the car roads, for the beacons' walk past a way's end
        var ends = new Dictionary<(double, double), List<Way>>();
        foreach (var way in lanes)
            if (way.Points.Length > 1 && !Js.Truthy(way.Row.Get("bridge")) && !Js.Truthy(way.Row.Get("tunnel")) && way.Row.Str("cat") is "major" or "normal" or "minor")
                foreach (var p in new[] { way.Points[0], way.Points[^1] })
                {
                    if (!ends.TryGetValue(End(p), out var list)) ends[End(p)] = list = [];
                    list.Add(way);
                }
        var roadsAt = Bin(lanes, r => Js.Truthy(r.Row.Get("bridge")) || Js.Truthy(r.Row.Get("tunnel")));
        var crossings = new List<Row>();
        foreach (var g in groups)
        {
            var (cx, cy) = (g.X, g.Y);
            if (keep is not null && !keep(cx, cy)) continue;
            var near = railsAt(cx, cy).Where(s => Distance(s, cx, cy) < 60).ToList();
            var over = new List<object?>();
            var seen = new HashSet<Way>(ReferenceEqualityComparer.Instance);
            foreach (var way in roadsAt(cx, cy).Where(s => Distance(s, cx, cy) < 80).Select(s => s.Row).Where(seen.Add).ToList())
            {
                var p = way.Points;
                var hits = new List<(double X, double Y, double[] A, double[] B, double U)>();
                for (var i = 0; i < p.Length - 1; i++)
                {
                    double[] a = p[i], b = p[i + 1];
                    foreach (var s in near)
                    {
                        if (Cut(a, b, s.A, s.B) is not { } t) continue;
                        double hx = a[0] + (b[0] - a[0]) * t, hy = a[1] + (b[1] - a[1]) * t;
                        if (JsMath.Hypot(hx - cx, hy - cy) > 16) continue;
                        hits.Add((hx, hy, a, b, i + t));
                    }
                }
                if (hits.Count == 0) continue;
                var first = hits[0];
                var angle = FdLibm.Atan2(first.B[1] - first.A[1], first.B[0] - first.A[0]);
                double ux = FdLibm.Cos(angle), uy = FdLibm.Sin(angle), ox = first.X, oy = first.Y;
                var along = hits.Select(h => (h.X - ox) * ux + (h.Y - oy) * uy).ToList();
                var row = way.Row;
                object? width = row.TryGetValue("width", out var w) ? w : 6.0;
                var entry = new Row
                {
                    ["x"] = Js.R2(ox), ["y"] = Js.R2(oy), ["angle"] = JsMath.Round(angle * 1e4) / 1e4,
                    ["t0"] = Js.R2(along.Min()), ["t1"] = Js.R2(along.Max()), ["width"] = width,
                };
                // a key the road does not have stays out, as undefined does in JSON
                if (row.TryGetValue("cat", out var category)) entry["cat"] = category;
                entry["name"] = row.Get("name");
                entry["oneway"] = Js.Truthy(row.Get("oneway"));
                // the kind of the node nearest to this road
                Gate? kind = null;
                var nearest = double.PositiveInfinity;
                foreach (var gate in g.Gates)
                {
                    var d = JsMath.Hypot(gate.X - ox, gate.Y - oy);
                    if (d < nearest) { nearest = d; kind = gate; }
                }
                if (kind?.Barrier is { } barrier) entry["barrier"] = barrier;
                if (kind?.Light is { } light) entry["light"] = light;
                if (kind?.Bell is { } bell) entry["bell"] = bell;
                // the approach beacons (bakens, 3, 2 and 1 stripes at 240, 160 and 80 m) outside the built-up area
                if (entry.Str("barrier") != "full" && PostedLimit(row) >= 60)
                {
                    var half = (width is double given && given != 0 ? given : 6) / 2 + 1;
                    var beacons = new List<object?>();
                    foreach (var direction in Js.Truthy(row.Get("oneway")) ? new[] { -1 } : [-1, 1])
                        foreach (var (d, stripes) in ((double, double)[])[(240, 3), (160, 2), (80, 1)])
                            if (Along(way, first.U, direction * d, half, ends) is { } q)
                                beacons.Add(new List<object?> { R1(q[0]), R1(q[1]), JsMath.Round(q[2] * 1e3) / 1e3, stripes });
                    if (beacons.Count > 0) entry["beacons"] = beacons;
                }
                over.Add(entry);
            }
            if (over.Count == 0 || near.Count == 0) continue;
            var rail = near[0];
            var best = double.PositiveInfinity;
            foreach (var s in near)
            {
                var d = Distance(s, cx, cy);
                if (d < best) { best = d; rail = s; }
            }
            crossings.Add(new Row
            {
                ["x"] = R1(cx), ["y"] = R1(cy),
                ["railAngle"] = JsMath.Round(FdLibm.Atan2(rail.B[1] - rail.A[1], rail.B[0] - rail.A[0]) * 1e4) / 1e4,
                ["roads"] = over,
            });
        }
        return crossings;
    }
}
