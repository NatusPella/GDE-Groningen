using System.Globalization;

namespace Gde.WorldBuilder.Profile;

/// <summary>Math as JavaScript does it; Round keeps the sign of zero, which a tile stores.</summary>
internal static class M
{
    public static double Round(double x)
    {
        var r = JsMath.Round(x);
        return r == 0 && double.IsNegative(x) ? -0.0 : r;
    }

    public static double R2(double v) => Round(v * 100) / 100;
    public static double Hypot(double a, double b) => JsMath.Hypot(a, b);
    public static double Sign(double x) => x > 0 ? 1 : x < 0 ? -1 : x;
    /// <summary>A number or a numeric string as <c>x | 0</c> takes it.</summary>
    public static int Int(object? v) => v switch
    {
        double d => double.IsFinite(d) ? unchecked((int)(long)Math.Truncate(d)) : 0,
        string s when double.TryParse(Js.Trim(s), NumberStyles.Float, CultureInfo.InvariantCulture, out var n) => Int(n),
        bool b => b ? 1 : 0,
        _ => 0,
    };
    public static double Clamp01(double t) => Math.Max(0, Math.Min(1, t));
}

/// <summary>
/// A road or rail row as the height solvers read it. The attributes are read once; pts, z and ly live in the row
/// itself, so what a solver writes is what the tile writer sees.
/// </summary>
internal class Way
{
    public readonly Row? Row;
    public readonly string Cat, Type, Name, Ref;
    public readonly double Width, Speed;
    public readonly int Layer, Order;
    public readonly bool Bridge, Tunnel, Movable, Rail, LayerTruthy, Viaduct, Embankment, Cutting, BusOnly;

    public Way(Row row, bool rail = false)
    {
        Row = row;
        Cat = row.Str("cat") ?? "";
        Type = row.Str("type") ?? "";
        Name = row.Str("name") ?? "";
        Ref = row.Str("ref") ?? "";
        Width = row.Dbl("width") ?? double.NaN;
        Speed = row.Dbl("speed") ?? double.NaN;
        var layer = row.Get("layer");
        Layer = M.Int(layer);
        LayerTruthy = Js.Truthy(layer);
        Order = M.Int(row.Get("order"));
        Bridge = Js.Truthy(row.Get("bridge"));
        Tunnel = Js.Truthy(row.Get("tunnel"));
        Movable = Js.Truthy(row.Get("movable"));
        Viaduct = Js.Truthy(row.Get("viaduct"));
        Embankment = Js.Truthy(row.Get("embankment"));
        Cutting = Js.Truthy(row.Get("cutting"));
        BusOnly = Js.Truthy(row.Get("busOnly"));
        Rail = rail || Js.Truthy(row.Get("rail"));
    }

    public double[][] Pts
    {
        get => (double[][])Row!["pts"]!;
        set => Row!["pts"] = value;
    }

    /// <summary>null is "no profile"; setting null takes the key away, as <c>delete r.z</c> does.</summary>
    public double[]? Z
    {
        get => Row.Get("z") as double[];
        set { if (value is null) Row!.Remove("z"); else Row!["z"] = value; }
    }

    public double[]? Ly
    {
        get => Row.Get("ly") as double[];
        set { if (value is null) Row!.Remove("ly"); else Row!["ly"] = value; }
    }

    // only of a rail crossing item (RoadSolver.RailItems)
    public Func<double, double, double>? ZAt;
    public List<(double X, double Y)>? Lcs;

    public static List<Way> All(IEnumerable<Row> rows, bool rail = false) => rows.Select(r => new Way(r, rail)).ToList();
}

/// <summary>The max-heap of [value, item] both solvers walk their grade envelopes with.</summary>
internal sealed class MaxHeap<T>
{
    private readonly List<(double V, T K)> a = [];
    public int Count => a.Count;

    public void Push(double v, T k)
    {
        a.Add((v, k));
        for (var i = a.Count - 1; i > 0;)
        {
            var p = (i - 1) >> 1;
            if (a[p].V >= a[i].V) break;
            (a[p], a[i]) = (a[i], a[p]);
            i = p;
        }
    }

    public (double V, T K) Pop()
    {
        var top = a[0];
        var last = a[^1];
        a.RemoveAt(a.Count - 1);
        if (a.Count > 0)
        {
            a[0] = last;
            for (var i = 0; ;)
            {
                int l = 2 * i + 1, r = l + 1, m = i;
                if (l < a.Count && a[l].V > a[m].V) m = l;
                if (r < a.Count && a[r].V > a[m].V) m = r;
                if (m == i) break;
                (a[m], a[i]) = (a[i], a[m]);
                i = m;
            }
        }
        return top;
    }
}

/// <summary>A grid of lists by cell, walked in the order the cells were first used (a JavaScript Map).</summary>
internal sealed class Cells<T>(double size)
{
    public readonly OrderedDictionary<(double, double), List<T>> Map = [];
    public readonly double Size = size;

    public void Add(double gx, double gy, T item)
    {
        if (!Map.TryGetValue((gx, gy), out var list)) Map[(gx, gy)] = list = [];
        list.Add(item);
    }

    /// <summary>Into every cell the box touches.</summary>
    public void AddBox(double x0, double y0, double x1, double y1, T item)
    {
        for (var gx = Math.Floor(x0 / Size); gx <= Math.Floor(x1 / Size); gx++)
            for (var gy = Math.Floor(y0 / Size); gy <= Math.Floor(y1 / Size); gy++) Add(gx, gy, item);
    }

    public List<T>? At(double x, double y) => Map.TryGetValue((Math.Floor(x / Size), Math.Floor(y / Size)), out var list) ? list : null;
}
