using Gde.WorldBuilder.Derive;
namespace Gde.WorldBuilder.City;

/// <summary>
/// Where the city map has data (scripts/world/citycover.mjs): a 40 m grid, kept as run lengths in stad.json.
/// </summary>
internal sealed class CityCover
{
    private const double Cell = 40, Margin = 520;
    private const int R = 3;

    private readonly double x0, y0, cell;
    private readonly int w, h;
    private readonly byte[] occ;

    private CityCover(double x0, double y0, int w, int h, double cell, byte[] occ) =>
        (this.x0, this.y0, this.w, this.h, this.cell, this.occ) = (x0, y0, w, h, cell, occ);

    public bool Inside(double x, double y)
    {
        double i = Math.Floor((x - x0) / cell), j = Math.Floor((y - y0) / cell);
        return i >= 0 && j >= 0 && i < w && j < h && occ[(int)j * w + (int)i] == 1;
    }

    /// <summary>The share of tile (i, j) the cover holds (a 25 x 25 sample).</summary>
    public double TileShare(int i, int j)
    {
        var (ox, oy) = TileGrid.Origin(i, j);
        var n = 0;
        for (var a = 0; a < 25; a++)
            for (var b = 0; b < 25; b++)
                if (Inside(ox + (a + 0.5) * 40, oy + (b + 0.5) * 40)) n++;
        return n / 625.0;
    }

    /// <summary>The mask as run lengths, alternating 0 and 1 and starting with 0.</summary>
    public Row Mask()
    {
        var rle = new List<object?>();
        int cur = 0, run = 0;
        foreach (var v in occ)
        {
            if (v == cur) run++;
            else
            {
                rle.Add((double)run);
                cur = v;
                run = 1;
            }
        }
        rle.Add((double)run);
        return new Row { ["x0"] = x0, ["y0"] = y0, ["w"] = (double)w, ["h"] = (double)h, ["cell"] = cell, ["rle"] = rle };
    }

    public static CityCover FromMask(Row mask)
    {
        int w = (int)(double)mask["w"]!, h = (int)(double)mask["h"]!;
        var occ = new byte[w * h];
        int k = 0, v = 0;
        // the run lengths are numbers in a list, or the typed array of a number list
        var runs = mask["rle"] is double[] d ? d : ((List<object?>)mask["rle"]!).Select(q => (double)q!).ToArray();
        foreach (var n in runs)
        {
            if (v != 0) Array.Fill(occ, (byte)1, k, Math.Min((int)n, occ.Length - k));
            k += (int)n;
            v ^= 1;
        }
        return new CityCover((double)mask["x0"]!, (double)mask["y0"]!, w, h, (double)mask["cell"]!, occ);
    }

    /// <summary>buildCityCover: from the map's roads, buildings (their bounds), water and trees.</summary>
    public static CityCover Build(double[] bounds, IEnumerable<Row> roads, IEnumerable<double[]> buildingBounds,
        IEnumerable<double[][]> water, IEnumerable<double[]> trees)
    {
        double x0 = bounds[0] - Margin, y0 = bounds[1] - Margin;
        var w = (int)Math.Ceiling((bounds[2] - bounds[0] + Margin * 2) / Cell);
        var h = (int)Math.Ceiling((bounds[3] - bounds[1] + Margin * 2) / Cell);
        var occ = new byte[w * h];
        void Mark(double x, double y)
        {
            double i = Math.Floor((x - x0) / Cell), j = Math.Floor((y - y0) / Cell);
            if (i >= 0 && j >= 0 && i < w && j < h) occ[(int)j * w + (int)i] = 1;
        }
        void Line(double[][] p)
        {
            for (var k = 1; k < p.Length; k++)
            {
                double[] a = p[k - 1], b = p[k];
                var n = (int)Math.Max(1, Math.Ceiling(JsMath.Hypot(b[0] - a[0], b[1] - a[1]) / 25));
                for (var t = 0; t <= n; t++) Mark(a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n);
            }
        }
        foreach (var r in roads) Line((double[][])r["pts"]!);
        foreach (var q in buildingBounds)
        {
            Mark(q[0], q[1]); Mark(q[2], q[3]); Mark(q[0], q[3]); Mark(q[2], q[1]); Mark((q[0] + q[2]) / 2, (q[1] + q[3]) / 2);
        }
        foreach (var q in water) Line(q);
        foreach (var p in trees) Mark(p[0], p[1]);

        // close gaps (parks, fields inside town): dilate, then erode
        byte[] Morph(byte[] src, bool keep)
        {
            var res = new byte[w * h];
            var unchanged = keep ? 1 : 0;
            for (var j = 0; j < h; j++)
                for (var i = 0; i < w; i++)
                {
                    var v = unchanged;
                    for (var dj = -R; dj <= R && v == unchanged; dj++)
                        for (var di = -R; di <= R; di++)
                        {
                            if (di * di + dj * dj > R * R) continue;
                            int ii = i + di, jj = j + dj;
                            var s2 = ii < 0 || jj < 0 || ii >= w || jj >= h ? 0 : src[jj * w + ii];
                            if (keep ? s2 == 0 : s2 != 0) { v = keep ? 0 : 1; break; }
                        }
                    res[j * w + i] = (byte)v;
                }
            return res;
        }
        occ = Morph(Morph(occ, false), true);
        // fill the enclosed holes: what the outside cannot reach is inside
        var seen = new byte[w * h];
        var stack = new Stack<int>();
        for (var i = 0; i < w; i++) { stack.Push(i); stack.Push((h - 1) * w + i); }
        for (var j = 0; j < h; j++) { stack.Push(j * w); stack.Push(j * w + w - 1); }
        while (stack.Count > 0)
        {
            var k = stack.Pop();
            if (seen[k] != 0 || occ[k] != 0) continue;
            seen[k] = 1;
            int i = k % w, j = (k - i) / w;
            if (i > 0) stack.Push(k - 1);
            if (i < w - 1) stack.Push(k + 1);
            if (j > 0) stack.Push(k - w);
            if (j < h - 1) stack.Push(k + w);
        }
        for (var k = 0; k < w * h; k++) if (seen[k] == 0) occ[k] = 1;
        return new CityCover(x0, y0, w, h, Cell, occ);
    }
}
