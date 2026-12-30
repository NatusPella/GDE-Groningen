namespace Gde.WorldBuilder;

/// <summary>BAG, 3D BAG, monuments and roof colours for the builder (scripts/world/bag3d.mjs).</summary>
internal static class Bag
{
    private const double Cell = 16;

    private static List<object?> Rows(Row file) => (List<object?>)file["rows"]!;
    private static List<object?> List(object? row) => row as List<object?> ?? ((double[])row!).Select(v => (object?)v).ToList();

    /// <summary>The records of the 3D BAG extract, with the BAG use and year and the measured roofs joined on.</summary>
    public static List<Row> Load(string provinceBag, string? bagPand, string? roofs)
    {
        var records = new List<Row>();
        if (!File.Exists(provinceBag)) return records;
        var file = Json.ReadGzip(provinceBag);
        var names = (IReadOnlyList<object?>)List(file["roofs"]);
        foreach (var raw in Rows(file))
        {
            var r = List(raw);
            var o = new Row { ["id"] = Id(r[0]), ["x"] = r[1], ["y"] = r[2], ["a"] = r[3], ["hmax"] = r[4], ["hg"] = r[6] };
            if (r[5] is not null) o["h50"] = r[5];
            if (r.Count > 7 && r[7] is double roof) o["roof"] = names[(int)roof];
            if (r.Count > 8 && Js.Truthy(r[8])) o["lv"] = r[8];
            if (r.Count > 9 && Js.Truthy(r[9])) o["year"] = r[9];
            records.Add(o);
        }
        if (bagPand is not null && File.Exists(bagPand)) JoinPand(records, bagPand);
        if (roofs is not null && File.Exists(roofs)) JoinRoofs(records, roofs);
        return records;
    }

    private static string Id(object? v) => v as string ?? Js.Num((double)v!);

    private static void JoinPand(List<Row> records, string file)
    {
        var byId = new Dictionary<string, Row>(StringComparer.Ordinal);
        foreach (var r in records) byId[r.Str("id")!] = r;
        foreach (var raw in Rows(Json.ReadGzip(file)))
        {
            var r = List(raw);
            var id = Id(r[0]);
            if (!byId.TryGetValue(id, out var o))
            {
                o = new Row { ["id"] = id, ["x"] = r[1], ["y"] = r[2], ["a"] = r[3] };
                records.Add(o);
                byId[id] = o;
            }
            o["ug"] = r[6];
            o["vo"] = r[5];
            if (Js.Truthy(r[4])) o["year"] = r[4];
        }
    }

    internal static void JoinRoofs(List<Row> records, string file)
    {
        if (records.Count == 0) return;
        var byId = new Dictionary<string, Row>(StringComparer.Ordinal);
        foreach (var r in records) byId[r.Str("id")!.TrimStart('0')] = r;
        foreach (var raw in Rows(Json.ReadGzip(file)))
        {
            var r = List(raw);
            if (!byId.TryGetValue(Id(r[0]).TrimStart('0'), out var o) || !o.ContainsKey("hmax")) continue;
            o["rs"] = r[1];
            o["eave"] = (double)r[2]! / 10;
            o["ridge"] = (double)r[3]! / 10;
            if (r[4] is not null) o["rd"] = r[4];
            if (Js.Truthy(r[5])) o["pt"] = r[5];
        }
    }

    private static double PolyArea(double[][] p)
    {
        double a = 0;
        for (var i = 0; i < p.Length; i++)
        {
            var q = p[(i + 1) % p.Length];
            a += p[i][0] * q[1] - q[0] * p[i][1];
        }
        return Math.Abs(a / 2);
    }

    private static (double, double, double, double) Box(double[][] p)
    {
        double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
        foreach (var q in p)
        {
            x0 = Math.Min(x0, q[0]);
            y0 = Math.Min(y0, q[1]);
            x1 = Math.Max(x1, q[0]);
            y1 = Math.Max(y1, q[1]);
        }
        return (x0, y0, x1, y1);
    }

    private static void Add<T>(Dictionary<(double, double), List<T>> grid, double x, double y, double cell, T item)
    {
        var key = (Math.Floor(x / cell) + 0.0, Math.Floor(y / cell) + 0.0);
        if (!grid.TryGetValue(key, out var list)) grid[key] = list = [];
        list.Add(item);
    }

    private static IEnumerable<T> Around<T>(Dictionary<(double, double), List<T>> grid, double x0, double y0, double x1, double y1, double cell)
    {
        for (var i = Math.Floor(x0 / cell); i <= Math.Floor(x1 / cell); i++)
            for (var j = Math.Floor(y0 / cell); j <= Math.Floor(y1 / cell); j++)
                if (grid.TryGetValue((i + 0.0, j + 0.0), out var list))
                    foreach (var item in list) yield return item;
    }

    /// <summary>The record of a building outline: by ref:bag, else the centre inside it with about its area.</summary>
    public static Func<double[][], Row, Row?> Matcher(List<Row> records)
    {
        var byId = new Dictionary<string, Row>(StringComparer.Ordinal);
        var grid = new Dictionary<(double, double), List<Row>>();
        foreach (var r in records)
        {
            byId[r.Str("id")!] = r;
            Add(grid, r.Dbl("x")!.Value, r.Dbl("y")!.Value, Cell, r);
        }
        return (pts, tags) =>
        {
            var refs = tags.Get("ref:bag") is { } v && Js.Truthy(v) ? Id(v) : "";
            foreach (var part in refs.Split(';'))
            {
                var id = Js.Trim(part);
                if (id.Length == 0) continue;
                if (id.StartsWith("NL.IMBAG.Pand.", StringComparison.Ordinal)) id = id["NL.IMBAG.Pand.".Length..];
                if (byId.TryGetValue(id.TrimStart('0'), out var hit)) return hit;
            }
            var (x0, y0, x1, y1) = Box(pts);
            var area = PolyArea(pts) is var a && a != 0 && !double.IsNaN(a) ? a : 1;
            Row? best = null;
            var bd = double.PositiveInfinity;
            foreach (var r in Around(grid, x0, y0, x1, y1, Cell))
            {
                if (!Geometry.InRing(r.Dbl("x")!.Value, r.Dbl("y")!.Value, pts)) continue;
                var ratio = (r.Dbl("a") ?? 0) / area;
                if (ratio < 0.75 || ratio > 1.34) continue;
                var d = Math.Abs(Math.Log(ratio));
                if (d < bd) { bd = d; best = r; }
            }
            return best;
        };
    }

    private static double MinEdgeDist(double x, double y, double[][] p)
    {
        var m = double.PositiveInfinity;
        for (var i = 0; i < p.Length; i++)
        {
            double ax = p[i][0], ay = p[i][1];
            var q = p[(i + 1) % p.Length];
            double dx = q[0] - ax, dy = q[1] - ay, l2 = dx * dx + dy * dy;
            if (l2 == 0) l2 = 1e-9;
            var t = Math.Max(0, Math.Min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
            m = Math.Min(m, JsMath.Hypot(x - ax - t * dx, y - ay - t * dy));
        }
        return m;
    }

    /// <summary>The monument number for an outline that holds a register point, else 0.</summary>
    public static Func<double[][], double> Monuments(string file)
    {
        if (!File.Exists(file)) return _ => 0;
        var grid = new Dictionary<(double, double), List<(double X, double Y, double Number)>>();
        foreach (var raw in Rows(Json.ReadGzip(file)))
        {
            var r = List(raw);
            double x = (double)r[0]!, y = (double)r[1]!;
            Add(grid, x, y, Cell, (x, y, (double)r[2]!));
        }
        return pts =>
        {
            var (x0, y0, x1, y1) = Box(pts);
            foreach (var r in Around(grid, x0 - 2, y0 - 2, x1 + 2, y1 + 2, Cell))
                if (Geometry.InRing(r.X, r.Y, pts) || MinEdgeDist(r.X, r.Y, pts) < 2) return r.Number;
            return 0;
        };
    }

    /// <summary>The roof colour class of the aerial photo for an outline, else 0.</summary>
    public static Func<double[][], double> RoofColours(string file)
    {
        if (!File.Exists(file)) return _ => 0;
        const double fine = 4;
        var grid = new Dictionary<(double, double), List<(double X, double Y, double Area, double Class)>>();
        foreach (var raw in Rows(Json.ReadGzip(file)))
        {
            var r = List(raw);
            double x = (double)r[0]! / 10, y = (double)r[1]! / 10;
            Add(grid, x, y, fine, (x, y, (double)r[2]!, (double)r[3]!));
        }
        return pts =>
        {
            double cx = 0, cy = 0;
            foreach (var p in pts) { cx += p[0] / pts.Length; cy += p[1] / pts.Length; }
            var a = PolyArea(pts) is var v && v != 0 && !double.IsNaN(v) ? v : 1;
            double best = 0, bd = 1.5;
            foreach (var r in Around(grid, cx - 2, cy - 2, cx + 2, cy + 2, fine))
            {
                var dd = JsMath.Hypot(r.X - cx, r.Y - cy);
                var ratio = r.Area / a;
                if (dd <= bd && ratio >= 0.75 && ratio <= 1.34) { bd = dd; best = r.Class; }
            }
            return best;
        };
    }
}
