using System.Text.Json;
using System.Text.RegularExpressions;

namespace Gde.Baker;

/// <summary>A row of map.perrons (perrons.js): the centre line of a platform as [x, y, half width, height] and its stairs or ramps.</summary>
internal sealed record Perron(string Id, string Name, double[][] Line, PerronRamp[] Ramps);
internal sealed record PerronRamp(double Ax, double Ay, double Bx, double By, double Width, double Za, double Zb, bool Stairs);

/// <summary>
/// The platforms of the map and those of the country halts, which the JavaScript game adds while it places the ticket
/// machines (stationtravel.js, placeCountryStation): along the line of the province's rail file (corridorrail.js
/// applyCityRoutes), on the side of the station.
/// </summary>
internal static partial class Stations
{
    private const double PlatformLength = 80, PlatformWidth = 3.2, PlatformOffset = 3.3, PlatformTop = 1.02, RampLength = 7,
        RampHalf = (PlatformWidth - 0.6) / 2, PlatformStep = 2,
        PlatformEdge = 1.65;

    private sealed class Stop
    {
        public string Name = "";
        public double S;
    }

    private sealed class Line
    {
        public double[][] Points = [];
        public double[] At = [];
        public double Length;
        public List<Stop> Stops = [];
        public string Train = "gtw";
    }

    public static List<Perron> Perrons(DetailMap map, string jsWorld)
    {
        var rows = new List<Perron>();
        if (map.Perrons.ValueKind == JsonValueKind.Array)
            foreach (var row in map.Perrons.EnumerateArray()) rows.Add(Read(row));
        var ids = rows.Select(r => r.Id).ToHashSet();
        foreach (var row in Halts(map, jsWorld))
            if (ids.Add(row.Id)) rows.Add(row);
        return rows;
    }

    private static Perron Read(JsonElement row)
    {
        static string Text(JsonElement e, string key) => e.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString()! : "";
        var line = row.TryGetProperty("p", out var p) ? p.EnumerateArray().Select(q => q.EnumerateArray().Select(n => n.GetDouble()).ToArray()).ToArray() : [];
        var ramps = row.TryGetProperty("r", out var r) && r.ValueKind == JsonValueKind.Array
            ? r.EnumerateArray().Select(q => new PerronRamp(q.GetProperty("a")[0].GetDouble(), q.GetProperty("a")[1].GetDouble(),
                q.GetProperty("b")[0].GetDouble(), q.GetProperty("b")[1].GetDouble(), q.TryGetProperty("hw", out var hw) ? hw.GetDouble() : 0,
                q.GetProperty("za").GetDouble(), q.GetProperty("zb").GetDouble(), Text(q, "k") == "trap")).ToArray()
            : [];
        return new Perron(Text(row, "id"), Text(row, "nm"), line, ramps);
    }

    private static Line Build(IReadOnlyList<double[]> points, IEnumerable<Stop> stops, JsonElement route)
    {
        var at = new double[points.Count];
        for (var i = 1; i < points.Count; i++) at[i] = at[i - 1] + JsMath.Hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
        var train = route.TryGetProperty("train", out var v) && v.ValueKind == JsonValueKind.String && v.GetString()!.Length > 0 ? v.GetString()! : "gtw";
        return new Line { Points = [.. points], At = at, Length = at[^1], Stops = stops.OrderBy(q => q.S).ToList(), Train = train };
    }

    private static Stop ReadStop(JsonElement q) => new() { Name = q.GetProperty("name").GetString()!, S = q.GetProperty("s").GetDouble() };

    // map.railRoutes after applyCityRoutes, and map.countryStations
    private static (List<Line> Lines, List<(string Name, double X, double Y)> Halts) Routes(DetailMap map, string jsWorld)
    {
        using var file = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(jsWorld, "provincie-land.json")));
        var data = file.RootElement;
        var own = map.RailRoutes.ValueKind == JsonValueKind.Array ? map.RailRoutes.EnumerateArray().ToList() : [];
        static double[][] Points(JsonElement route) => route.GetProperty("pts").EnumerateArray().Select(q => new[] { q[0].GetDouble(), q[1].GetDouble() }).ToArray();
        var byName = new Dictionary<string, JsonElement>();
        foreach (var r in own) byName[r.GetProperty("name").GetString()!] = r;
        var carried = new List<(string Name, Line Line)>();
        foreach (var e in data.GetProperty("routes").EnumerateArray())
        {
            if (!byName.TryGetValue(e.GetProperty("base").GetString()!, out var from)) continue;
            var p = Points(from);
            var cutS = e.GetProperty("cutS").GetDouble();
            double s = 0;
            var cut = p.Length - 1;
            for (var i = 1; i < p.Length; i++)
            {
                s += JsMath.Hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
                if (s >= cutS - 0.5) { cut = i; break; }
            }
            var points = p.Take(cut).ToList();
            var flat = e.GetProperty("pts").EnumerateArray().Select(n => n.GetDouble()).ToArray();
            for (var i = 0; i + 1 < flat.Length; i += 2) points.Add([flat[i], flat[i + 1]]);
            var keep = e.GetProperty("keep").EnumerateArray().Select(n => n.GetString()).ToHashSet();
            var stops = from.GetProperty("stops").EnumerateArray().Select(ReadStop).Where(q => keep.Contains(q.Name)).ToList();
            foreach (var q in e.GetProperty("stops").EnumerateArray().Select(ReadStop)) stops.Add(new Stop { Name = q.Name, S = cutS + q.S });
            carried.Add((e.GetProperty("name").GetString()!, Build(points, stops, e)));
        }
        var replaced = carried.Select(c => c.Name).ToHashSet();
        var lines = own.Where(r => !replaced.Contains(r.GetProperty("name").GetString()!))
            .Select(r => Build(Points(r), r.GetProperty("stops").EnumerateArray().Select(ReadStop), r))
            .Concat(carried.Select(c => c.Line)).ToList();

        var served = data.GetProperty("routes").EnumerateArray().SelectMany(r => r.GetProperty("stops").EnumerateArray())
            .Where(q => !(q.TryGetProperty("offmap", out var o) && o.ValueKind == JsonValueKind.True))
            .Select(q => q.GetProperty("name").GetString()).ToHashSet();
        var halts = data.GetProperty("stations").EnumerateArray()
            .Select(s => (Name: s.GetProperty("name").GetString()!, X: s.GetProperty("x").GetDouble(), Y: s.GetProperty("y").GetDouble()))
            .Where(s => served.Contains(s.Name)).ToList();
        return (lines, halts);
    }

    // railway.js routePoint
    private static (double X, double Y) At(Line line, double at)
    {
        var (p, s) = (line.Points, line.At);
        if (at <= 0) return (p[0][0], p[0][1]);
        if (at >= line.Length) return (p[^1][0], p[^1][1]);
        int lo = 0, hi = p.Length - 1;
        while (hi - lo > 1)
        {
            var mid = (lo + hi) >> 1;
            if (s[mid] <= at) lo = mid;
            else hi = mid;
        }
        var t = (at - s[lo]) / (s[hi] - s[lo] != 0 ? s[hi] - s[lo] : 1);
        return (p[lo][0] + (p[hi][0] - p[lo][0]) * t, p[lo][1] + (p[hi][1] - p[lo][1]) * t);
    }

    // the halt of a line lies next to the real station point; the point on the line nearest to it
    private static double Aligned(Line line, int index, double x, double y)
    {
        var stops = line.Stops;
        var s0 = stops[index].S;
        var lo = Math.Max(index > 0 ? stops[index - 1].S + PlatformLength : 0, s0 - 120);
        var hi = Math.Min(index < stops.Count - 1 ? stops[index + 1].S - PlatformLength : line.Length, s0 + 120);
        if (!(hi > lo)) return s0;
        double best = s0, nearest = double.PositiveInfinity;
        for (var i = 0; i < line.Points.Length - 1; i++)
        {
            double sa = line.At[i], sb = line.At[i + 1];
            if (sb < lo || sa > hi) continue;
            double ax = line.Points[i][0], ay = line.Points[i][1], dx = line.Points[i + 1][0] - ax, dy = line.Points[i + 1][1] - ay;
            var l2 = dx * dx + dy * dy != 0 ? dx * dx + dy * dy : 1e-9;
            var t = Math.Max(0, Math.Min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
            var at = Math.Max(lo, Math.Min(hi, sa + (sb - sa) * t));
            t = (at - sa) / (sb - sa != 0 ? sb - sa : 1);
            var d = JsMath.Hypot(ax + dx * t - x, ay + dy * t - y);
            if (d < nearest) { nearest = d; best = at; }
        }
        return Math.Abs(best - s0) < 10 ? s0 : JsMath.Round(best * 10) / 10;
    }

    private static double Round2(double v) => JsMath.Round(v * 100) / 100;

    private static List<(double X, double Y)> Curve(Line line, double s, double nx, double ny)
    {
        double lo = Math.Max(0, s - PlatformLength / 2), hi = Math.Min(line.Length, s + PlatformLength / 2);
        var result = new List<(double, double)>();
        var n = (int)Math.Max(1, Math.Ceiling((hi - lo) / PlatformStep));
        for (var i = 0; i <= n; i++)
        {
            var at = lo + (hi - lo) * i / n;
            var (a, b, c) = (At(line, at - 3), At(line, at + 3), At(line, at));
            var l = JsMath.Hypot(b.X - a.X, b.Y - a.Y);
            if (l == 0) l = 1;
            double qx = -(b.Y - a.Y) / l, qy = (b.X - a.X) / l;
            if (qx * nx + qy * ny < 0) { qx = -qx; qy = -qy; }
            result.Add((Round2(c.X + qx * PlatformOffset), Round2(c.Y + qy * PlatformOffset)));
        }
        return result;
    }

    private static double Near(double[][] p, double x, double y)
    {
        var best = double.PositiveInfinity;
        for (var i = 0; i < p.Length - 1; i++)
        {
            double ax = p[i][0], ay = p[i][1], bx = p[i + 1][0], by = p[i + 1][1];
            if ((ax < x - 30 && bx < x - 30) || (ax > x + 30 && bx > x + 30) || (ay < y - 30 && by < y - 30) || (ay > y + 30 && by > y + 30)) continue;
            double dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy != 0 ? dx * dx + dy * dy : 1e-9;
            var t = Math.Max(0, Math.Min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
            best = Math.Min(best, JsMath.Hypot(x - ax - dx * t, y - ay - dy * t));
        }
        return best;
    }

    [GeneratedRegex("[^a-z0-9]+")]
    private static partial Regex NotPlain();

    private static List<Perron> Halts(DetailMap map, string jsWorld)
    {
        var (lines, halts) = Routes(map, jsWorld);
        var served = lines.Where(l => l.Stops.Count >= 2).ToList();
        var rows = new List<Perron>();
        foreach (var (name, x, y) in halts)
        {
            var stops = served.Select(l => (Line: l, Index: l.Stops.FindIndex(q => q.Name == name))).Where(q => q.Index >= 0).ToList();
            if (stops.Count == 0 || !double.IsFinite(x)) continue;
            foreach (var (line, index) in stops) line.Stops[index].S = Aligned(line, index, x, y);
            var first = stops[0].Line;
            var s = first.Stops[stops[0].Index].S;
            var (px, py, tx, ty, nx, ny) = Plan(served, first, s, x, y);
            rows.Add(Row(px, py, tx, ty, nx, ny, name, first, s));
        }
        return rows;
    }

    // countryPlatformPlan: on the side of the station, unless another track runs too close there
    private static (double X, double Y, double Tx, double Ty, double Nx, double Ny) Plan(List<Line> served, Line first, double s, double x, double y)
    {
        var others = served.Where(l => l != first).ToList();
        var (px, py) = At(first, s);
        var (a, b) = (At(first, s - 6), At(first, s + 6));
        var length = JsMath.Hypot(b.X - a.X, b.Y - a.Y);
        if (length == 0) length = 1;
        double tx = (b.X - a.X) / length, ty = (b.Y - a.Y) / length, nx = -ty, ny = tx;
        if ((x - px) * nx + (y - py) * ny < 0) { nx = -nx; ny = -ny; }
        double Room(int side)
        {
            var least = double.PositiveInfinity;
            foreach (var c in Curve(first, s, nx * side, ny * side))
                foreach (var other in others) least = Math.Min(least, Near(other.Points, c.X, c.Y) - PlatformWidth / 2);
            return least;
        }
        if (others.Count > 0 && Room(1) < PlatformEdge - 0.05 && Room(-1) > Room(1)) { nx = -nx; ny = -ny; }
        return (px, py, tx, ty, nx, ny);
    }

    // countryPlatformRow
    private static Perron Row(double px, double py, double tx, double ty, double nx, double ny, string name, Line line, double s)
    {
        var id = "halte-" + NotPlain().Replace(name.ToLowerInvariant(), "-");
        static PerronRamp Ramp(double ax, double ay, double bx, double by) => new(ax, ay, bx, by, RampHalf, PlatformTop, 0, false);
        if (line.Length > 12)
        {
            var c = Curve(line, s, nx, ny);
            if (c.Count >= 3)
            {
                var ramps = new List<PerronRamp>();
                foreach (var (i, j) in new[] { (0, 1), (c.Count - 1, c.Count - 2) })
                {
                    double ux = c[i].X - c[j].X, uy = c[i].Y - c[j].Y, l = JsMath.Hypot(ux, uy);
                    if (l == 0) l = 1;
                    ramps.Add(Ramp(c[i].X, c[i].Y, Round2(c[i].X + ux / l * RampLength), Round2(c[i].Y + uy / l * RampLength)));
                }
                return new Perron(id, "Perron", [.. c.Select(q => new[] { q.X, q.Y, PlatformWidth / 2, PlatformTop })], [.. ramps]);
            }
        }
        double cx = px + nx * PlatformOffset, cy = py + ny * PlatformOffset, hx = tx * (PlatformLength / 2), hy = ty * (PlatformLength / 2);
        double[][] straight = [[Round2(cx - hx), Round2(cy - hy), PlatformWidth / 2, PlatformTop], [Round2(cx + hx), Round2(cy + hy), PlatformWidth / 2, PlatformTop]];
        var ends = new List<PerronRamp>();
        foreach (var e in (ReadOnlySpan<int>)[-1, 1])
        {
            double ax = cx + tx * e * (PlatformLength / 2), ay = cy + ty * e * (PlatformLength / 2);
            ends.Add(Ramp(Round2(ax), Round2(ay), Round2(ax + tx * e * RampLength), Round2(ay + ty * e * RampLength)));
        }
        return new Perron(id, "Perron", straight, [.. ends]);
    }
}
