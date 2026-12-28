namespace Gde.WorldBuilder;

/// <summary>scripts/world/canopy_trees.mjs: trees from the AHN canopy height model (data/world/ahn_chm).</summary>
internal static class CanopyTrees
{
    private const double ChmStep = 0.2, MinH = 3, MaxRay = 10, FlatRays = 5, FlatShare = 0.45;
    private static readonly (int X, int Y)[] Dirs = [(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1)];

    public static double WindowRadius(double h) => Math.Max(1.5, Math.Min(4, 1.2 + 0.06 * h));

    public static float[] DecodeChm(byte[] bytes)
    {
        var result = new float[bytes.Length];
        for (var k = 0; k < bytes.Length; k++) result[k] = (float)(bytes[k] * ChmStep);
        return result;
    }

    public static List<Crown> Detect(float[] chm, int w, int h, double cell, double x0, double y0)
    {
        double At(int k) => k < chm.Length ? chm[k] : 0;
        // a 3 x 3 binomial smoothing: one crown has one peak
        var smooth = new float[w * h];
        for (var r = 0; r < h; r++)
            for (var c = 0; c < w; c++)
            {
                double acc = 0, wt = 0;
                for (var dr = -1; dr <= 1; dr++)
                    for (var dc = -1; dc <= 1; dc++)
                    {
                        int rr = r + dr, cc = c + dc;
                        if (rr < 0 || rr >= h || cc < 0 || cc >= w) continue;
                        double k = (dr != 0 ? 1 : 2) * (dc != 0 ? 1 : 2);
                        acc += k * At(rr * w + cc); wt += k;
                    }
                smooth[r * w + c] = (float)(acc / wt);
            }
        var result = new List<Crown>();
        for (var r = 0; r < h; r++)
            for (var c = 0; c < w; c++)
            {
                double v = smooth[r * w + c];
                if (!(v >= MinH)) continue;
                var k = (int)Math.Max(1, JsMath.Round(WindowRadius(v) / cell));
                var peak = true;
                for (var dr = -k; dr <= k && peak; dr++)
                    for (var dc = -k; dc <= k; dc++)
                    {
                        if (dr == 0 && dc == 0) continue;
                        if (dr * dr + dc * dc > k * k + 0.5) continue;
                        int rr = r + dr, cc = c + dc;
                        if (rr < 0 || rr >= h || cc < 0 || cc >= w) continue;
                        double u = smooth[rr * w + cc];
                        // a tie goes to the first cell in row order
                        if (u > v || (u == v && rr * w + cc < r * w + c)) { peak = false; break; }
                    }
                if (!peak) continue;
                // the crown radius: eight rays to where the canopy falls under half the peak or rises again
                double sum = 0;
                var open = 0;
                foreach (var (dx, dy) in Dirs)
                {
                    var stepM = cell * JsMath.Hypot(dx, dy);
                    double d = 0, prev = v;
                    int cc = c, rr = r;
                    var ended = false;
                    while (d + stepM <= MaxRay)
                    {
                        cc += dx; rr += dy; d += stepM;
                        if (rr < 0 || rr >= h || cc < 0 || cc >= w) { ended = true; break; }
                        double u = smooth[rr * w + cc];
                        if (u < 0.5 * v || u < MinH * 0.67 || u > prev + 0.3) { ended = true; d -= stepM / 2; break; }
                        prev = u;
                    }
                    if (!ended) open++;
                    sum += d;
                }
                if (open >= FlatRays) continue;
                // a flat top is a roof, not a crown
                int inObject = 0, flat = 0;
                for (var dr = -2; dr <= 2; dr++)
                    for (var dc = -2; dc <= 2; dc++)
                    {
                        int rr = r + dr, cc = c + dc;
                        if (rr < 0 || rr >= h || cc < 0 || cc >= w) continue;
                        double u = smooth[rr * w + cc];
                        if (u < MinH) continue;
                        inObject++;
                        if (Math.Abs(u - v) < 0.25) flat++;
                    }
                if (flat >= FlatShare * inObject && inObject >= 6) continue;
                // the height: the highest raw cell round the peak
                double top = 0;
                for (var dr = -1; dr <= 1; dr++)
                    for (var dc = -1; dc <= 1; dc++)
                    {
                        int rr = r + dr, cc = c + dc;
                        if (rr >= 0 && rr < h && cc >= 0 && cc < w) top = Math.Max(top, At(rr * w + cc));
                    }
                result.Add(new Crown(JsMath.Round((x0 + (c + 0.5) * cell) * 10) / 10, JsMath.Round((y0 + (r + 0.5) * cell) * 10) / 10,
                    JsMath.Round(top * 10) / 10, JsMath.Round(Math.Max(cell, sum / 8) * 10) / 10));
            }
        return result;
    }

    /// <summary>loadCanopyModel: (i, j) to the crowns of the tile, or null without a model; null without an index.</summary>
    public static Func<int, int, List<Crown>?>? Load(string dir)
    {
        var indexFile = Path.Combine(dir, "index.json");
        if (!File.Exists(indexFile)) return null;
        var tiles = ((Row)Json.Parse(File.ReadAllBytes(indexFile))!).Get("tiles") as Row;
        return (i, j) =>
        {
            var key = TileGrid.Key(i, j);
            var file = Path.Combine(dir, key + ".bin");
            if (tiles.Get(key) is not Row t || !File.Exists(file)) return null;
            return Detect(DecodeChm(File.ReadAllBytes(file)), (int)(double)t["w"]!, (int)(double)t["h"]!, (double)t["cell"]!, (double)t["x0"]!, (double)t["y0"]!);
        };
    }
}
