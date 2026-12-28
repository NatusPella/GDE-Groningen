namespace Gde.WorldBuilder;

/// <summary>An area rule of GROVE_RULES; Low and High: the height range in decimetres where the species' own is wrong.</summary>
internal sealed record GroveRule(double Spacing = 0, double Open = 0, double? Salt = null, double? Low = null, double? High = null);

internal readonly record struct Crown(double X, double Y, double H, double R);

/// <summary>game/js/treeplacement.js: the rules for areas without single mapped trees, and the merge with the AHN crowns.</summary>
internal static class TreePlacement
{
    public const int TileTreeCap = 4095;
    public const double OrchardRow = 9, OrchardStep = 6, BeltStep = 7, BeltInset = 3, YardSpacing = 18, YardShare = 0.35, YardBack = 9, YardSalt = 17;

    public static readonly GroveRule Forest = new(9), Cemetery = new(18, 0.3, 7), Scrub = new(11, 0.35, 5, 35, 75), Park = new(22, 0.45, 11),
        Garden = new(16, 0.4, 13), Orchard = new(Low: 35, High: 55), Belt = new(), Yard = new(YardSpacing);

    public static double? RuleHeight(GroveRule rule, double h) =>
        rule.Low is { } lo && rule.High is { } hi ? JsMath.Round(lo + (hi - lo) * h) : null;

    public static string? SpeciesHintFromCrown(double h, double r) => h > 14 && r > 0 && r < 0.18 * h ? "populier" : null;

    public static double CrownHeightDm(double h) => Math.Max(30, Math.Min(450, JsMath.Round(h * 10)));

    private static double RingArea(double[][] p)
    {
        double a = 0;
        for (var i = 0; i < p.Length; i++)
        {
            double[] u = p[i], v = p[(i + 1) % p.Length];
            a += u[0] * v[1] - v[0] * u[1];
        }
        return a / 2;
    }

    private static double[] Cm(double x, double y) => [JsMath.Round(x * 100) / 100, JsMath.Round(y * 100) / 100];

    /// <summary>An orchard: straight rows along its axis ([x, y, angle] of the longest edge).</summary>
    public static List<double[]> OrchardRows(double[][] p, double[]? axis)
    {
        var result = new List<double[]>();
        if (axis is null)
        {
            double best = -1, x = 0, y = 0, angle = 0;
            for (var i = 0; i < p.Length - 1; i++)
            {
                var len = JsMath.Hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
                if (len > best) { best = len; x = p[i][0]; y = p[i][1]; angle = FdLibm.Atan2(p[i + 1][1] - p[i][1], p[i + 1][0] - p[i][0]); }
            }
            if (!(best >= 1)) return result;
            axis = [Js.R2(x), Js.R2(y), JsMath.Round(angle * 1e4) / 1e4];
        }
        double ax = axis[0], ay = axis[1];
        double ux = FdLibm.Cos(axis[2]), uy = FdLibm.Sin(axis[2]), vx = -uy, vy = ux;
        var o = OsmAdapter.Hash2(JsMath.Round(axis[2] * 1000), ax * 0.01 + ay * 0.007);
        double s0 = double.PositiveInfinity, s1 = double.NegativeInfinity, t0 = double.PositiveInfinity, t1 = double.NegativeInfinity;
        foreach (var q in p)
        {
            double s = (q[0] - ax) * ux + (q[1] - ay) * uy, t = (q[0] - ax) * vx + (q[1] - ay) * vy;
            s0 = Math.Min(s0, s); s1 = Math.Max(s1, s); t0 = Math.Min(t0, t); t1 = Math.Max(t1, t);
        }
        for (var r = Math.Floor(t0 / OrchardRow); r <= Math.Ceiling(t1 / OrchardRow); r++)
        {
            var t = (r + 0.5) * OrchardRow;
            for (var c = Math.Floor(s0 / OrchardStep); c <= Math.Ceiling(s1 / OrchardStep); c++)
            {
                var s = (c + o) * OrchardStep;
                double x = ax + ux * s + vx * t, y = ay + uy * s + vy * t;
                if (Geometry.InRing(x, y, p)) result.Add(Cm(x, y));
            }
        }
        return result;
    }

    /// <summary>A farmyard's tree belt, just inside the edge of the yard.</summary>
    public static List<double[]> BeltAlong(double[][] p, Func<double, double, bool> skip, Func<double[], double[], bool> cut)
    {
        var ccw = RingArea(p) > 0;
        var result = new List<double[]>();
        for (var i = 0; i < p.Length - 1; i++)
        {
            double ax = p[i][0], ay = p[i][1], bx = p[i + 1][0], by = p[i + 1][1];
            var len = JsMath.Hypot(bx - ax, by - ay);
            if (len < BeltStep || cut(p[i], p[i + 1])) continue;
            double ux = (bx - ax) / len, uy = (by - ay) / len;
            // the inward normal: left of the edge for a counter-clockwise ring
            double nx = ccw ? -uy : uy, ny = ccw ? ux : -ux;
            var n = Math.Floor(len / BeltStep);
            var off = (len - (n - 1) * BeltStep) / 2;
            for (var k = 0; k < n; k++)
            {
                var s = off + k * BeltStep;
                double x = ax + ux * s + nx * BeltInset, y = ay + uy * s + ny * BeltInset;
                if (!Geometry.InRing(x, y, p) || skip(x, y)) continue;
                result.Add(Cm(x, y));
            }
        }
        return result;
    }

    /// <summary>Back gardens, at least YardBack from a road.</summary>
    public static List<double[]> YardTrees(double[][] p, Func<double, double, double> roadDist) =>
        Greenery.FillPolygon(p, YardSpacing, salt: YardSalt,
            keep: (x, y) => OsmAdapter.Hash2(x * 0.31 + 5.3, y * 0.29 - 2.1) < YardShare && roadDist(x, y) >= YardBack);

    /// <summary>A crown near a mapped tree is that tree (it gives it its height); the rest are trees OSM does not have.</summary>
    public static (Dictionary<int, double> HeightOf, List<Crown> Extra) MergeCrowns(IReadOnlyList<(double X, double Y)> mapped, IReadOnlyList<Crown> crowns, double cell = 8)
    {
        var grid = new Dictionary<double, List<int>>();
        for (var i = 0; i < mapped.Count; i++)
        {
            var k = Math.Floor(mapped[i].X / cell) * 100003 + Math.Floor(mapped[i].Y / cell);
            if (!grid.TryGetValue(k, out var l)) grid[k] = l = [];
            l.Add(i);
        }
        var heightOf = new Dictionary<int, double>();
        var extra = new List<Crown>();
        foreach (var c in crowns)
        {
            var reach = Math.Max(2.5, 0.6 * c.R);
            var hit = -1;
            var best = reach;
            for (var i = Math.Floor((c.X - reach) / cell); i <= Math.Floor((c.X + reach) / cell); i++)
                for (var j = Math.Floor((c.Y - reach) / cell); j <= Math.Floor((c.Y + reach) / cell); j++)
                {
                    if (!grid.TryGetValue(i * 100003 + j, out var l)) continue;
                    foreach (var n in l)
                    {
                        var d = JsMath.Hypot(mapped[n].X - c.X, mapped[n].Y - c.Y);
                        if (d < best) { best = d; hit = n; }
                    }
                }
            if (hit >= 0) heightOf.TryAdd(hit, JsMath.Round(c.H * 10));
            else extra.Add(c);
        }
        return (heightOf, extra);
    }
}

/// <summary>segmentIndex: a grid of the segments of lines or rings (rows with "pts").</summary>
internal sealed class SegmentIndex
{
    private const double Cell = 24;
    private readonly IReadOnlyList<Row> items;
    private readonly Dictionary<double, List<(double Ax, double Ay, double Bx, double By, int N)>> grid = [];
    private readonly Dictionary<double, List<int>> boxGrid = [];
    private readonly double[][]? boxes;
    private readonly bool closed;

    public SegmentIndex(IReadOnlyList<Row> items, bool closed = false)
    {
        this.items = items;
        this.closed = closed;
        for (var n = 0; n < items.Count; n++)
        {
            var p = Pts(items[n]);
            var m = closed ? p.Length : p.Length - 1;
            for (var q = 0; q < m; q++)
            {
                double[] a = p[q], b = p[(q + 1) % p.Length];
                double i1 = Math.Floor(Math.Max(a[0], b[0]) / Cell), j0 = Math.Floor(Math.Min(a[1], b[1]) / Cell), j1 = Math.Floor(Math.Max(a[1], b[1]) / Cell);
                for (var i = Math.Floor(Math.Min(a[0], b[0]) / Cell); i <= i1; i++)
                    for (var j = j0; j <= j1; j++)
                    {
                        var k = i * 100003 + j;
                        if (!grid.TryGetValue(k, out var l)) grid[k] = l = [];
                        l.Add((a[0], a[1], b[0], b[1], n));
                    }
            }
        }
        if (!closed) return;
        boxes = items.Select(it =>
        {
            double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
            foreach (var p in Pts(it))
            {
                if (p[0] < x0) x0 = p[0];
                if (p[0] > x1) x1 = p[0];
                if (p[1] < y0) y0 = p[1];
                if (p[1] > y1) y1 = p[1];
            }
            return new[] { x0, y0, x1, y1 };
        }).ToArray();
        for (var n = 0; n < boxes.Length; n++)
        {
            var b = boxes[n];
            for (var i = Math.Floor(b[0] / Cell); i <= Math.Floor(b[2] / Cell); i++)
                for (var j = Math.Floor(b[1] / Cell); j <= Math.Floor(b[3] / Cell); j++)
                {
                    var k = i * 100003 + j;
                    if (!boxGrid.TryGetValue(k, out var l)) boxGrid[k] = l = [];
                    l.Add(n);
                }
        }
    }

    private static double[][] Pts(Row r) => r.Get("pts") as double[][] ?? [];

    // the nearest segment within r by distance minus pad; `best` starts where the caller says
    private (double Best, int Item) Search(double x, double y, double r, Func<int, double>? pad, double best)
    {
        var item = -1;
        for (var i = Math.Floor((x - r) / Cell); i <= Math.Floor((x + r) / Cell); i++)
            for (var j = Math.Floor((y - r) / Cell); j <= Math.Floor((y + r) / Cell); j++)
            {
                if (!grid.TryGetValue(i * 100003 + j, out var l)) continue;
                foreach (var s in l)
                {
                    var d = Geometry.SegDist(x, y, s.Ax, s.Ay, s.Bx, s.By) - (pad is null ? 0 : pad(s.N));
                    if (d < best) { best = d; item = s.N; }
                }
            }
        return (best, item);
    }

    public double Dist(double x, double y, double r, Func<int, double>? pad = null)
    {
        var best = Search(x, y, r, pad, double.PositiveInfinity).Best;
        return best <= r ? best : double.PositiveInfinity;
    }

    public int Nearest(double x, double y, double r, Func<int, double>? pad = null) => Search(x, y, r, pad, r).Item;

    /// <summary>The item whose polygon holds (x, y), or null.</summary>
    public Row? Which(double x, double y)
    {
        if (!closed || !boxGrid.TryGetValue(Math.Floor(x / Cell) * 100003 + Math.Floor(y / Cell), out var l)) return null;
        foreach (var n in l)
        {
            var b = boxes![n];
            if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && Geometry.InRing(x, y, Pts(items[n]))) return items[n];
        }
        return null;
    }

    public bool Inside(double x, double y) => Which(x, y) is not null;
}
