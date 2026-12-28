namespace Gde.WorldBuilder;

/// <summary>The relief of the AHN terrain: the ground above a smooth local datum (scripts/world/relief.mjs).</summary>
internal static class Relief
{
    private const double Grid = 25, Radius = 250, Blur = 100, Smooth = 60, Deadband = 0.15;

    private sealed record Datum(double X0, double Y0, int Nx, int Ny, double Cell, float[] Z);

    private enum Filter { Min, Max, Mean }

    // separable running min / max / mean over a (2k + 1) window; NaN cells are skipped
    private static float[] Run(float[] src, int w, int h, int k, Filter kind)
    {
        var tmp = new float[w * h];
        var result = new float[w * h];
        void Pass(float[] a, float[] b, int n, int len, int stride, int step)
        {
            for (var line = 0; line < n; line++)
            {
                var at = line * step;
                for (var i = 0; i < len; i++)
                {
                    var m = kind == Filter.Min ? double.PositiveInfinity : kind == Filter.Max ? double.NegativeInfinity : 0;
                    var c = 0;
                    int lo = Math.Max(0, i - k), hi = Math.Min(len - 1, i + k);
                    for (var j = lo; j <= hi; j++)
                    {
                        double v = a[at + j * stride];
                        if (double.IsNaN(v)) continue;
                        if (kind == Filter.Min) { if (v < m) m = v; }
                        else if (kind == Filter.Max) { if (v > m) m = v; }
                        else m += v;
                        c++;
                    }
                    b[at + i * stride] = c != 0 ? (float)(kind == Filter.Mean ? m / c : m) : float.NaN;
                }
            }
        }
        Pass(src, tmp, h, w, 1, w);
        Pass(tmp, result, w, h, w, 1);
        return result;
    }

    private static Datum DatumGrid(IEnumerable<Heights> rasters)
    {
        var list = rasters.ToList();
        double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
        foreach (var r in list)
        {
            x0 = Math.Min(x0, r.X0);
            y0 = Math.Min(y0, r.Y0);
            x1 = Math.Max(x1, r.X0 + r.W * r.Cell);
            y1 = Math.Max(y1, r.Y0 + r.H * r.Cell);
        }
        x0 = Math.Floor(x0 / Grid) * Grid;
        y0 = Math.Floor(y0 / Grid) * Grid;
        int nx = (int)Math.Ceiling((x1 - x0) / Grid), ny = (int)Math.Ceiling((y1 - y0) / Grid);
        var g = new float[nx * ny];
        Array.Fill(g, float.NaN);
        foreach (var r in list)
        {
            int i0 = (int)Math.Max(0, Math.Floor((r.X0 - x0) / Grid)), i1 = (int)Math.Min(nx - 1, Math.Ceiling((r.X0 + r.W * r.Cell - x0) / Grid));
            int j0 = (int)Math.Max(0, Math.Floor((r.Y0 - y0) / Grid)), j1 = (int)Math.Min(ny - 1, Math.Ceiling((r.Y0 + r.H * r.Cell - y0) / Grid));
            for (var j = j0; j <= j1; j++)
                for (var i = i0; i <= i1; i++)
                {
                    double wx = x0 + (i + 0.5) * Grid, wy = y0 + (j + 0.5) * Grid;
                    if (wx < r.X0 || wy < r.Y0 || wx >= r.X0 + r.W * r.Cell || wy >= r.Y0 + r.H * r.Cell) continue;
                    if (TerrainRasters.Sample(r, wx, wy) is { } v) g[j * nx + i] = (float)v;
                }
        }
        int k = (int)JsMath.Round(Radius / Grid), kb = (int)JsMath.Round(Blur / Grid);
        var smooth = Run(g, nx, ny, (int)Math.Max(1, JsMath.Round(Smooth / Grid)), Filter.Mean);
        var opened = Run(Run(smooth, nx, ny, k, Filter.Min), nx, ny, k, Filter.Max);
        return new Datum(x0, y0, nx, ny, Grid, Run(opened, nx, ny, kb, Filter.Mean));
    }

    private static double? DatumAt(Datum d, double x, double y)
    {
        double u = (x - d.X0) / d.Cell - 0.5, v = (y - d.Y0) / d.Cell - 0.5;
        int i = (int)Math.Max(0, Math.Min(d.Nx - 2, Math.Floor(u))), j = (int)Math.Max(0, Math.Min(d.Ny - 2, Math.Floor(v)));
        double fu = Math.Max(0, Math.Min(1, u - i)), fv = Math.Max(0, Math.Min(1, v - j));
        double a = d.Z[j * d.Nx + i], b = d.Z[j * d.Nx + i + 1], c = d.Z[(j + 1) * d.Nx + i], e = d.Z[(j + 1) * d.Nx + i + 1];
        double sum = 0;
        var n = 0;
        foreach (var q in (ReadOnlySpan<double>)[a, b, c, e])
            if (!double.IsNaN(q)) { sum += q; n++; }
        if (n == 0) return null;
        if (n < 4) return sum / n;
        return a + (b - a) * fu + (c - a) * fv + (a - b - c + e) * fu * fv;
    }

    /// <summary>Rasters in m NAP to the same rasters as relief, with the seams between tiles stitched.</summary>
    public static OrderedDictionary<string, Raster> Of(OrderedDictionary<string, Raster> nap)
    {
        var result = new OrderedDictionary<string, Raster>(StringComparer.Ordinal);
        if (nap.Count == 0) return result;
        var decoded = nap.ToDictionary(p => p.Key, p => TerrainRasters.Decode(p.Value));
        var datum = DatumGrid(nap.Keys.Select(k => decoded[k]));
        foreach (var key in nap.Keys)
        {
            var r = decoded[key];
            var values = new double[r.W * r.H];
            for (var j = 0; j < r.H; j++)
                for (var i = 0; i < r.W; i++)
                {
                    double t = r.Z[j * r.W + i];
                    values[j * r.W + i] = !double.IsFinite(t) ? double.NaN
                        : DatumAt(datum, r.X0 + (i + 0.5) * r.Cell, r.Y0 + (j + 0.5) * r.Cell) is { } level ? Math.Max(0, t - level - Deadband) : 0;
                }
            result[key] = TerrainRasters.Encode(r.X0, r.Y0, r.Cell, r.W, r.H, values);
        }
        return Stitch(result);
    }

    // both edge cells of two tiles take the higher of the two, so a dyke on a tile edge is no cliff
    private static OrderedDictionary<string, Raster> Stitch(OrderedDictionary<string, Raster> rasters)
    {
        var decoded = rasters.ToDictionary(p => p.Key, p => TerrainRasters.Decode(p.Value));
        var at = new Dictionary<(double, double), string>();
        foreach (var key in rasters.Keys)
        {
            var r = decoded[key];
            if (Math.Abs(r.W * r.Cell - 1000) < 1e-6 && Math.Abs(r.H * r.Cell - 1000) < 1e-6)
                at[(JsMath.Round(r.X0) + 0.0, JsMath.Round(r.Y0) + 0.0)] = key;
        }
        var next = decoded.ToDictionary(p => p.Key, p => (float[])p.Value.Z.Clone());
        void Lift(string key, int index, double? v)
        {
            var z = next[key];
            if (v is { } h && double.IsFinite(h) && !(z[index] >= h) && float.IsFinite(z[index])) z[index] = (float)Math.Max(z[index], h);
        }
        foreach (var key in rasters.Keys)
        {
            var a = decoded[key];
            if (at.TryGetValue((JsMath.Round(a.X0 + 1000) + 0.0, JsMath.Round(a.Y0) + 0.0), out var east))
            {
                var b = decoded[east];
                for (var j = 0; j < a.H; j++) Lift(key, j * a.W + a.W - 1, TerrainRasters.Sample(b, b.X0 + b.Cell / 2, a.Y0 + (j + 0.5) * a.Cell));
                for (var j = 0; j < b.H; j++) Lift(east, j * b.W, TerrainRasters.Sample(a, a.X0 + 1000 - a.Cell / 2, b.Y0 + (j + 0.5) * b.Cell));
            }
            if (at.TryGetValue((JsMath.Round(a.X0) + 0.0, JsMath.Round(a.Y0 + 1000) + 0.0), out var south))
            {
                var b = decoded[south];
                for (var i = 0; i < a.W; i++) Lift(key, (a.H - 1) * a.W + i, TerrainRasters.Sample(b, a.X0 + (i + 0.5) * a.Cell, b.Y0 + b.Cell / 2));
                for (var i = 0; i < b.W; i++) Lift(south, i, TerrainRasters.Sample(a, b.X0 + (i + 0.5) * b.Cell, a.Y0 + 1000 - a.Cell / 2));
            }
        }
        var result = new OrderedDictionary<string, Raster>(StringComparer.Ordinal);
        foreach (var key in rasters.Keys)
        {
            var r = decoded[key];
            result[key] = TerrainRasters.Encode(r.X0, r.Y0, r.Cell, r.W, r.H, next[key].Select(v => (double)v).ToArray());
        }
        return result;
    }
}
