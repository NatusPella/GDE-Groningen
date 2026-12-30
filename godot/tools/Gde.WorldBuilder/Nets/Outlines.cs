namespace Gde.WorldBuilder.Nets;

/// <summary>
/// The lines of the global layer: the coast (worldedge.js edgeFromOsm), the land borders of the province outline
/// (build_province.mjs borderLines) and the track outside the city (cityroutes.mjs railLines).
/// </summary>
internal static class Outlines
{
    private const double RailCell = 6;

    private static double R1(double v) => JsMath.Round(v * 10) / 10;

    private static (double X, double Y) Point(object? p)
    {
        var list = (List<object?>)p!;
        return ((double)list[0]!, (double)list[1]!);
    }

    private static List<object?> Pairs(IEnumerable<(double X, double Y)> points) =>
        [.. points.Select(p => (object?)new List<object?> { p.X, p.Y })];

    /// <summary>Douglas-Peucker as build_province.mjs has it; a closed ring is split at its farthest point first.</summary>
    public static List<(double X, double Y)> Simplify(List<(double X, double Y)> points, double tolerance)
    {
        if (points.Count < 3) return [.. points];
        var n = points.Count - 1;
        if (points[0] == points[n] && n > 3)
        {
            var far = 1;
            var farthest = -1.0;
            for (var i = 1; i < n; i++)
            {
                var d = JsMath.Hypot(points[i].X - points[0].X, points[i].Y - points[0].Y);
                if (d > farthest) { farthest = d; far = i; }
            }
            return [.. Simplify(points[..(far + 1)], tolerance), .. Simplify(points[far..], tolerance).Skip(1)];
        }
        var keep = new bool[points.Count];
        keep[0] = keep[n] = true;
        var stack = new Stack<(int, int)>();
        stack.Push((0, n));
        while (stack.Count > 0)
        {
            var (a, b) = stack.Pop();
            var (ax, ay) = points[a];
            double dx = points[b].X - ax, dy = points[b].Y - ay, length = JsMath.Hypot(dx, dy);
            if (length == 0) length = 1;
            var at = -1;
            var most = tolerance;
            for (var i = a + 1; i < b; i++)
            {
                var d = Math.Abs((points[i].X - ax) * dy - (points[i].Y - ay) * dx) / length;
                if (d > most) { most = d; at = i; }
            }
            if (at <= 0) continue;
            keep[at] = true;
            stack.Push((a, at));
            stack.Push((at, b));
        }
        return [.. points.Where((_, i) => keep[i])];
    }

    /// <summary>The coast ways of the extract, simplified (the game's edge layer before the borders).</summary>
    public static List<Row> Coast(IEnumerable<Row> elements)
    {
        var coast = new List<Row>();
        foreach (var el in elements)
        {
            if (el.Get("g") is not List<object?> g || g.Count < 2 || (el.Get("tags") as Row).Str("natural") != "coastline") continue;
            var points = g.Select(p =>
            {
                var (lat, lon) = Point(p);
                var (x, y) = RdNew.WgsToWorld(lat, lon);
                return (R1(x), R1(y));
            }).ToList();
            coast.Add(new Row { ["id"] = el.Get("id"), ["kind"] = "wad", ["out"] = 1.0, ["pts"] = Pairs(Simplify(points, 5)) });
        }
        return coast;
    }

    private static string? LandBeyond(double lat, double lon)
    {
        if (lat > 53.33 && lon > 6.3) return null; // the Wadden Sea and the Eems mouth
        if (lon > 7.03 && lat < 53.3) return "duitsland";
        if (lon < 6.37 || (lat > 53.2 && lon < 6.45)) return "friesland";
        return lat < 53.22 ? "drenthe" : null;
    }

    private sealed class Border(string kind, List<(double X, double Y)> points)
    {
        public readonly string Kind = kind;
        public readonly List<(double X, double Y)> Points = points;
        public double? Out;
    }

    /// <summary>The border lines of the outline ([[[lat, lon], ...], ...]) by the land on the other side.</summary>
    public static List<Row> Borders(List<object?> boundary, double buffer)
    {
        var borders = new List<Border>();
        foreach (List<object?> ring in boundary.Cast<List<object?>>())
        {
            var places = ring.Select(Point).ToList();
            var world = places.Select(p => RdNew.WgsToWorld(p.X, p.Y)).ToList();
            var area = 0.0;
            for (var i = 0; i < world.Count - 1; i++) area += world[i].X * world[i + 1].Y - world[i + 1].X * world[i].Y;
            Border? current = null;
            for (var i = 0; i < ring.Count; i++)
            {
                var kind = LandBeyond(places[i].X, places[i].Y);
                if (current is not null && current.Kind == kind) { current.Points.Add(world[i]); continue; }
                if (current is { Points.Count: > 1 }) borders.Add(current);
                current = kind is null ? null : new Border(kind, current is not null ? [current.Points[^1], world[i]] : [world[i]]);
            }
            if (current is { Points.Count: > 1 }) borders.Add(current);
            // the outside is to the left of the direction when the ring runs clockwise on screen
            foreach (var line in borders) line.Out ??= area > 0 ? -1 : 1;
        }
        return [.. borders.Select(l => new Row
        {
            ["kind"] = l.Kind, ["out"] = l.Out, ["bufferM"] = buffer - 500,
            ["pts"] = Pairs(Simplify(l.Points, 10).Select(p => (R1(p.X), R1(p.Y)))),
        })];
    }

    /// <summary>
    /// The rail rows as flat polylines [x, y, ...] outside the city's data and off its own track, the same way once; a way
    /// that touches either is cut into the runs outside, sampled every 10 m.
    /// </summary>
    public static List<List<object?>> RailLines(IEnumerable<Row> rows, Func<double, double, bool> inside, IEnumerable<IReadOnlyList<(double X, double Y)>> cityRails)
    {
        var output = new List<List<object?>>();
        var seen = new HashSet<(double, double, double, double, int)>();
        var hit = new HashSet<double>();
        foreach (var line in cityRails)
            for (var i = 0; i < line.Count - 1; i++)
            {
                var (ax, ay) = line[i];
                var (bx, by) = line[i + 1];
                var n = Math.Max(1, Math.Ceiling(JsMath.Hypot(bx - ax, by - ay) / 3));
                for (var t = 0; t <= n; t++)
                    hit.Add(Math.Floor((ax + (bx - ax) * t / n) / RailCell) * 100003 + Math.Floor((ay + (by - ay) * t / n) / RailCell));
            }

        bool Inside(double x, double y)
        {
            if (inside(x, y)) return true;
            double cx = Math.Floor(x / RailCell), cy = Math.Floor(y / RailCell);
            for (var a = -1; a <= 1; a++)
                for (var b = -1; b <= 1; b++)
                    if (hit.Contains((cx + a) * 100003 + cy + b)) return true;
            return false;
        }

        static List<object?> Flat(IEnumerable<(double X, double Y)> points) =>
            [.. points.SelectMany(p => new object?[] { R1(p.X), R1(p.Y) })];

        foreach (var row in rows)
        {
            var given = Js.Points(row.Get("pts"));
            if (given.Length < 2) continue;
            var p = given.Select(q => (X: q[0], Y: q[1])).ToList();
            if (!seen.Add((p[0].X, p[0].Y, p[^1].X, p[^1].Y, p.Count))) continue;
            var touches = false;
            for (var i = 0; i < p.Count && !touches; i++)
                touches = Inside(p[i].X, p[i].Y) || (i < p.Count - 1 && Inside((p[i].X + p[i + 1].X) / 2, (p[i].Y + p[i + 1].Y) / 2));
            if (!touches) { output.Add(Flat(p)); continue; }
            var run = new List<(double X, double Y)>();
            void Flush()
            {
                if (run.Count > 1) output.Add(Flat(run));
                run.Clear();
            }
            for (var i = 0; i < p.Count - 1; i++)
            {
                var (ax, ay) = p[i];
                var (bx, by) = p[i + 1];
                var n = Math.Max(1, Math.Ceiling(JsMath.Hypot(bx - ax, by - ay) / 10));
                for (var t = i == 0 ? 0 : 1; t <= n; t++)
                {
                    double x = ax + (bx - ax) * t / n, y = ay + (by - ay) * t / n;
                    if (!Inside(x, y)) run.Add(t == n ? p[i + 1] : t == 0 ? p[i] : (x, y));
                    else Flush();
                }
            }
            Flush();
        }
        return output;
    }
}
