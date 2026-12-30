namespace Gde.WorldBuilder;

/// <summary>The relief flattened under and round structures and along water (scripts/world/reliefmask.mjs).</summary>
internal static class ReliefMask
{
    private const double StructIn = 12, StructOut = 252, Grade = 0.05, Ramp = 30, Soft = 1.5, WaterIn = 1, WaterOut = 12,
        FlatIn = 8, FlatOut = 40, KeepPad = 3, ProfileMin = 0.02, Bucket = 64;

    internal sealed class Segment
    {
        public double Ax, Ay, Bx, By, Hw, In, Out;
        public bool Cap, Keep, Water;
        public double[][]? Poly;
        public double X0, Y0, X1, Y1;
    }

    private static double[]? Profile(Row r, int length)
    {
        var z = r.Get("z") switch
        {
            double[] d => d,
            List<object?> l => l.Select(v => v as double? ?? 0).ToArray(),
            _ => null,
        };
        return z?.Length == length ? z : null;
    }

    public static List<Segment> Segments(IReadOnlyList<Row> roads, IReadOnlyList<Row> rails, IReadOnlyList<Row> water,
        IReadOnlyList<Row>? perrons = null, IReadOnlyList<Row>? levelCrossings = null)
    {
        var result = new List<Segment>();
        var isRail = rails.ToHashSet(ReferenceEqualityComparer.Instance);
        foreach (var r in roads.Concat(rails))
        {
            if (r.Get("pts") is not double[][] pts || pts.Length < 2) continue;
            var deck = Js.Truthy(r.Get("bridge")) || Js.Truthy(r.Get("tunnel"));
            var z = Profile(r, pts.Length);
            var width = r.Dbl("width") is { } w && w != 0 && !double.IsNaN(w) ? w : r.Str("cat") == "rail" || isRail.Contains(r) ? 4 : 6;
            var hw = width / 2;
            var any = deck || (z is not null && z.Any(v => Math.Abs(v) >= ProfileMin));
            bool Profiled(int i) => Math.Abs(z![i]) >= ProfileMin;
            for (var i = 0; i + 1 < pts.Length; i++)
            {
                var s = new Segment { Ax = pts[i][0], Ay = pts[i][1], Bx = pts[i + 1][0], By = pts[i + 1][1] };
                if (any && (deck || Profiled(i) || Profiled(i + 1))) { s.Hw = hw; s.In = StructIn; s.Out = StructOut; s.Cap = true; }
                else { s.Hw = hw + KeepPad; s.Keep = true; }
                result.Add(s);
            }
        }
        foreach (var row in perrons ?? [])
        {
            if (row.Get("p") is not { } value) continue;
            var p = value as double[][] ?? ((List<object?>)value).Select(q => q as double[] ?? ((List<object?>)q!).Select(v => (double)v!).ToArray()).ToArray();
            for (var i = 0; i + 1 < p.Length; i++)
            {
                double Width(int k) => p[k].Length > 2 && p[k][2] != 0 ? p[k][2] : 2;
                result.Add(new Segment { Ax = p[i][0], Ay = p[i][1], Bx = p[i + 1][0], By = p[i + 1][1], Hw = Math.Max(Width(i), Width(i + 1)), In = FlatIn, Out = FlatOut });
            }
        }
        foreach (var c in levelCrossings ?? [])
            if (c.Dbl("x") is { } x && double.IsFinite(x))
                result.Add(new Segment { Ax = x, Ay = c.Dbl("y")!.Value, Bx = x, By = c.Dbl("y")!.Value, Hw = 6, In = FlatIn, Out = FlatOut });
        foreach (var w in water)
        {
            if (w.Get("pts") is not double[][] p || p.Length < 3) continue;
            var poly = new Segment { Poly = p, X0 = double.PositiveInfinity, Y0 = double.PositiveInfinity, X1 = double.NegativeInfinity, Y1 = double.NegativeInfinity };
            foreach (var q in p)
            {
                if (q[0] < poly.X0) poly.X0 = q[0];
                if (q[0] > poly.X1) poly.X1 = q[0];
                if (q[1] < poly.Y0) poly.Y0 = q[1];
                if (q[1] > poly.Y1) poly.Y1 = q[1];
            }
            result.Add(poly);
            for (var i = 0; i + 1 < p.Length; i++)
                result.Add(new Segment { Ax = p[i][0], Ay = p[i][1], Bx = p[i + 1][0], By = p[i + 1][1], In = WaterIn, Out = WaterOut, Water = true });
        }
        return result;
    }

    private static Dictionary<(long, long), List<Segment>> Index(List<Segment> segments)
    {
        var cells = new Dictionary<(long, long), List<Segment>>();
        foreach (var s in segments)
        {
            if (s.Poly is not null) continue;
            var r = s.Hw + (s.Keep ? 0 : s.Out);
            long i0 = (long)Math.Floor((Math.Min(s.Ax, s.Bx) - r) / Bucket), i1 = (long)Math.Floor((Math.Max(s.Ax, s.Bx) + r) / Bucket);
            long j0 = (long)Math.Floor((Math.Min(s.Ay, s.By) - r) / Bucket), j1 = (long)Math.Floor((Math.Max(s.Ay, s.By) + r) / Bucket);
            for (var i = i0; i <= i1; i++)
                for (var j = j0; j <= j1; j++)
                {
                    if (!cells.TryGetValue((i, j), out var list)) cells[(i, j)] = list = [];
                    list.Add(s);
                }
        }
        return cells;
    }

    // which cells of a raster lie in water: a scanline per row, even-odd
    private static byte[] Wet(Heights r, List<Segment> polys)
    {
        var wet = new byte[r.W * r.H];
        double x0 = r.X0, y0 = r.Y0, x1 = r.X0 + r.W * r.Cell, y1 = r.Y0 + r.H * r.Cell;
        var xs = new List<double>();
        var edges = new List<double>();
        var tmp = new byte[r.W * r.H];
        foreach (var p in polys)
        {
            if (p.X1 < x0 || p.X0 > x1 || p.Y1 < y0 || p.Y0 > y1) continue;
            var poly = p.Poly!;
            edges.Clear();
            for (int i = 0, j = poly.Length - 1; i < poly.Length; j = i++)
            {
                double ya = poly[j][1], yb = poly[i][1];
                if (Math.Max(ya, yb) < y0 || Math.Min(ya, yb) > y1 || ya == yb) continue;
                edges.AddRange([poly[j][0], ya, poly[i][0], yb]);
            }
            if (edges.Count == 0)
            {
                if (Geometry.InRing((x0 + x1) / 2, (y0 + y1) / 2, poly)) Array.Fill(wet, (byte)1);
                continue;
            }
            Array.Clear(tmp);
            for (var row = 0; row < r.H; row++)
            {
                var y = row == 0 ? y0 : row == r.H - 1 ? y1 : y0 + (row + 0.5) * r.Cell;
                xs.Clear();
                for (var e = 0; e < edges.Count; e += 4)
                {
                    double ax = edges[e], ay = edges[e + 1], bx = edges[e + 2], by = edges[e + 3];
                    if (ay > y != by > y) xs.Add(ax + (y - ay) * (bx - ax) / (by - ay));
                }
                if (xs.Count < 2) continue;
                xs.Sort();
                for (var q = 0; q + 1 < xs.Count; q += 2)
                {
                    double xa = xs[q], xb = xs[q + 1];
                    int c0 = (int)Math.Max(1, Math.Ceiling((xa - x0) / r.Cell - 0.5)), c1 = (int)Math.Min(r.W - 2, Math.Floor((xb - x0) / r.Cell - 0.5));
                    for (var c = c0; c <= c1; c++) tmp[row * r.W + c] ^= 1;
                    if (xa <= x0 && xb >= x0) tmp[row * r.W] ^= 1;
                    if (r.W > 1 && xa <= x1 && xb >= x1) tmp[row * r.W + r.W - 1] ^= 1;
                }
            }
            for (var k = 0; k < tmp.Length; k++) wet[k] |= tmp[k];
        }
        return wet;
    }

    private static double SmoothStep(double t) => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
    private static double CapAt(double d) => d <= 0 ? 0 : d < Ramp ? Grade * d * d / (2 * Ramp) : Grade * (d - Ramp / 2);

    private static double SoftMin(double a, double b)
    {
        var h = Math.Max(Soft - Math.Abs(a - b), 0) / Soft;
        return Math.Min(a, b) - h * h * Soft / 4;
    }

    private static (double W, double Cap) At(Dictionary<(long, long), List<Segment>> index, double x, double y)
    {
        if (!index.TryGetValue(((long)Math.Floor(x / Bucket), (long)Math.Floor(y / Bucket)), out var list)) return (1, double.PositiveInfinity);
        double w = 1, ww = 1, cap = double.PositiveInfinity;
        var keep = false;
        foreach (var s in list)
        {
            double dx = s.Bx - s.Ax, dy = s.By - s.Ay, l2 = dx * dx + dy * dy;
            var t = l2 > 1e-9 ? Math.Max(0, Math.Min(1, ((x - s.Ax) * dx + (y - s.Ay) * dy) / l2)) : 0;
            var d = JsMath.Hypot(x - s.Ax - dx * t, y - s.Ay - dy * t) - s.Hw;
            if (s.Keep) { if (d <= 0) keep = true; continue; }
            if (d >= s.Out) continue;
            if (s.Cap) { var c = CapAt(d - s.In); if (c < cap) cap = c; continue; }
            var v = SmoothStep((d - s.In) / (s.Out - s.In));
            if (s.Water) { if (v < ww) ww = v; }
            else if (v < w) w = v;
        }
        return (keep ? w : Math.Min(w, ww), cap);
    }

    // 0 on an edge towards a tile without a raster, rising with the grade away from it
    private static double EdgeCap(string key, Heights r, HashSet<string> all, double x, double y)
    {
        var parts = key.Split('_');
        if (parts.Length < 2 || !int.TryParse(parts[0], out var i) || !int.TryParse(parts[1], out var j)) return 1;
        double size = r.W * r.Cell, dW = x - r.X0, dE = r.X0 + size - x, dN = y - r.Y0, dS = r.Y0 + size - y;
        bool Missing(int di, int dj) => !all.Contains($"{i + di}_{j + dj}");
        var d = double.PositiveInfinity;
        if (Missing(-1, 0)) d = Math.Min(d, dW);
        if (Missing(1, 0)) d = Math.Min(d, dE);
        if (Missing(0, 1)) d = Math.Min(d, dN);
        if (Missing(0, -1)) d = Math.Min(d, dS);
        if (Missing(-1, 1)) d = Math.Min(d, JsMath.Hypot(dW, dN));
        if (Missing(1, 1)) d = Math.Min(d, JsMath.Hypot(dE, dN));
        if (Missing(-1, -1)) d = Math.Min(d, JsMath.Hypot(dW, dS));
        if (Missing(1, -1)) d = Math.Min(d, JsMath.Hypot(dE, dS));
        return CapAt(d);
    }

    /// <param name="lowered">counts the cells that came down, when a caller wants to know whether a raster changed.</param>
    public static OrderedDictionary<string, Raster> Apply(OrderedDictionary<string, Raster> rasters, List<Segment> segments, HashSet<string>? all, int[]? lowered = null)
    {
        var index = Index(segments);
        var polys = segments.Where(s => s.Poly is not null).ToList();
        var result = new OrderedDictionary<string, Raster>(StringComparer.Ordinal);
        foreach (var (key, raw) in rasters)
        {
            var r = TerrainRasters.Decode(raw);
            var values = new double[r.W * r.H];
            var wet = polys.Count > 0 ? Wet(r, polys) : null;
            for (var j = 0; j < r.H; j++)
                for (var i = 0; i < r.W; i++)
                {
                    var at = j * r.W + i;
                    double v = r.Z[at];
                    if (!double.IsFinite(v) || v == 0) { values[at] = v; continue; }
                    if (wet is not null && wet[at] != 0) { values[at] = 0; continue; }
                    var cx = i == 0 ? r.X0 : i == r.W - 1 ? r.X0 + r.W * r.Cell : r.X0 + (i + 0.5) * r.Cell;
                    var cy = j == 0 ? r.Y0 : j == r.H - 1 ? r.Y0 + r.H * r.Cell : r.Y0 + (j + 0.5) * r.Cell;
                    var (w, structure) = At(index, cx, cy);
                    var cap = Math.Min(structure, all is not null ? EdgeCap(key, r, all, cx, cy) : double.PositiveInfinity);
                    var z = v * w;
                    if (cap < z + Soft) z = Math.Max(0, SoftMin(z, cap));
                    if (z < v && lowered is not null) lowered[0]++;
                    values[at] = z;
                }
            result[key] = TerrainRasters.Encode(r.X0, r.Y0, r.Cell, r.W, r.H, values);
        }
        return result;
    }
}
