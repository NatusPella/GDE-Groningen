namespace Gde.WorldBuilder;

/// <summary>
/// game/js/waterindex.js createWaterIndex: every water polygon edge, for point tests, the nearest shore and ray
/// distances. The clearance, channel and obstacle queries of that file belong to the game, not to the world build.
/// </summary>
internal sealed class WaterIndex
{
    private const double Row_ = 8, Cell = 16, MaxEdge = 20, SeamMax = 4, SeamStep = 0.4;

    public readonly int Count;
    public readonly double[] Ax, Ay, Bx, By;
    public readonly int[] Poly;
    public readonly byte[] Shore;
    public readonly float[] Weld, Wnx, Wny;
    public int Welds;

    private readonly Dictionary<long, List<int>> rows = [];
    private readonly Dictionary<long, List<int>> cells = [];
    private readonly byte[] parity;
    private readonly List<int> touched = [];
    private readonly uint[] seen;
    private uint stamp = 1;

    public readonly record struct Nearest(double D, int I, double Tx, double Ty);

    private static bool OnGrid(double v, double g)
    {
        var m = ((v - g) % TileGrid.TileM + TileGrid.TileM) % TileGrid.TileM;
        return Math.Min(m, TileGrid.TileM - m) < 0.02;
    }

    /// <summary>An edge on a 1 km tile border is where the water carries on, not a shore.</summary>
    public static bool OnTileCut(double ax, double ay, double bx, double by)
    {
        if (Math.Abs(ax - bx) < 0.02 && OnGrid(ax, TileGrid.GridX0)) return true;
        return Math.Abs(ay - by) < 0.02 && OnGrid(ay, TileGrid.GridY0);
    }

    private static int Pieces(double[] a, double[] b) => (int)Math.Max(1, Math.Ceiling(JsMath.Hypot(b[0] - a[0], b[1] - a[1]) / MaxEdge));

    private static long Key(double cx, double cy) => (long)cx * 100003 + (long)cy;

    private static void Put(Dictionary<long, List<int>> map, long key, int i)
    {
        if (!map.TryGetValue(key, out var list)) map[key] = list = [];
        list.Add(i);
    }

    /// <summary>The water rows: "pts", and "seam" on a gap patch of the waterway fixes.</summary>
    public WaterIndex(IReadOnlyList<Row> polys)
    {
        var n = 0;
        foreach (var p in polys)
        {
            var pts = (double[][])p["pts"]!;
            for (var i = 0; i < pts.Length; i++) n += Pieces(pts[i], pts[(i + 1) % pts.Length]);
        }
        Count = n;
        Ax = new double[n]; Ay = new double[n]; Bx = new double[n]; By = new double[n];
        Poly = new int[n];
        Shore = new byte[n];
        var e = 0;
        for (var pi = 0; pi < polys.Count; pi++)
        {
            var pts = (double[][])polys[pi]["pts"]!;
            for (var i = 0; i < pts.Length; i++)
            {
                double[] a = pts[i], b = pts[(i + 1) % pts.Length];
                var k = Pieces(a, b);
                for (var j = 0; j < k; j++)
                {
                    Ax[e] = a[0] + (b[0] - a[0]) * j / k; Ay[e] = a[1] + (b[1] - a[1]) * j / k;
                    Bx[e] = a[0] + (b[0] - a[0]) * (j + 1) / k; By[e] = a[1] + (b[1] - a[1]) * (j + 1) / k;
                    Poly[e] = pi; e++;
                }
            }
        }

        for (var i = 0; i < n; i++)
        {
            double y0 = Math.Floor(Math.Min(Ay[i], By[i]) / Row_), y1 = Math.Floor(Math.Max(Ay[i], By[i]) / Row_);
            for (var r = y0; r <= y1; r++) Put(rows, (long)r, i);
            double cx0 = Math.Floor(Math.Min(Ax[i], Bx[i]) / Cell), cx1 = Math.Floor(Math.Max(Ax[i], Bx[i]) / Cell);
            double cy0 = Math.Floor(Math.Min(Ay[i], By[i]) / Cell), cy1 = Math.Floor(Math.Max(Ay[i], By[i]) / Cell);
            for (var cx = cx0; cx <= cx1; cx++)
                for (var cy = cy0; cy <= cy1; cy++) Put(cells, Key(cx, cy), i);
        }

        parity = new byte[polys.Count];
        seen = new uint[n];

        for (var i = 0; i < n; i++)
        {
            double dx = Bx[i] - Ax[i], dy = By[i] - Ay[i];
            var len = JsMath.Hypot(dx, dy);
            if (len < 1e-3 || OnTileCut(Ax[i], Ay[i], Bx[i], By[i])) continue;
            double mx = (Ax[i] + Bx[i]) / 2, my = (Ay[i] + By[i]) / 2;
            double nx = -dy / len * 0.6, ny = dx / len * 0.6;
            Shore[i] = InWater(mx + nx, my + ny) != InWater(mx - nx, my - ny) ? (byte)1 : (byte)0;
        }

        // a patch edge with water past a strip of land of SeamMax m or less is welded: no shore, nor the edge facing it
        Weld = new float[n]; Wnx = new float[n]; Wny = new float[n];
        for (var i = 0; i < n; i++)
        {
            if (Shore[i] == 0 || !Js.Truthy(polys[Poly[i]].Get("seam"))) continue;
            double dx = Bx[i] - Ax[i], dy = By[i] - Ay[i], len = JsMath.Hypot(dx, dy);
            double mx = (Ax[i] + Bx[i]) / 2, my = (Ay[i] + By[i]) / 2;
            double nx = -dy / len, ny = dx / len;
            if (InWater(mx + nx * 0.6, my + ny * 0.6)) { nx = -nx; ny = -ny; }
            for (var d = SeamStep; d <= SeamMax; d += SeamStep)
            {
                if (!InWater(mx + nx * d, my + ny * d)) continue;
                Weld[i] = (float)d; Wnx[i] = (float)nx; Wny[i] = (float)ny; Shore[i] = 0; Welds++;
                double hx = mx + nx * d, hy = my + ny * d;
                EdgesIn(hx - 0.8, hy - 0.8, hx + 0.8, hy + 0.8, j =>
                {
                    if (Shore[j] == 0 || Js.Truthy(polys[Poly[j]].Get("seam"))) return;
                    double ex = Bx[j] - Ax[j], ey = By[j] - Ay[j], l2 = ex * ex + ey * ey;
                    if (l2 == 0) l2 = 1e-9;
                    if (Math.Abs(ex * dx + ey * dy) / Math.Sqrt(l2) / len < 0.7) return;
                    var t = Math.Max(0, Math.Min(1, ((hx - Ax[j]) * ex + (hy - Ay[j]) * ey) / l2));
                    if (JsMath.Hypot(Ax[j] + ex * t - hx, Ay[j] + ey * t - hy) < 0.8) Shore[j] = 0;
                });
                break;
            }
        }
    }

    public bool InWater(double x, double y)
    {
        if (!rows.TryGetValue((long)Math.Floor(y / Row_), out var list)) return false;
        foreach (var i in list)
        {
            double y0 = Ay[i], y1 = By[i];
            if (y0 > y == y1 > y) continue;
            var xi = Ax[i] + (Bx[i] - Ax[i]) * (y - y0) / (y1 - y0);
            if (xi > x)
            {
                var p = Poly[i];
                if (parity[p] == 0) touched.Add(p);
                parity[p] ^= 1;
            }
        }
        var hit = false;
        foreach (var p in touched)
        {
            if (parity[p] != 0) hit = true;
            parity[p] = 0;
        }
        touched.Clear();
        return hit;
    }

    public void EdgesIn(double x0, double y0, double x1, double y1, Action<int> cb)
    {
        stamp++;
        double cx0 = Math.Floor(x0 / Cell), cx1 = Math.Floor(x1 / Cell);
        double cy0 = Math.Floor(y0 / Cell), cy1 = Math.Floor(y1 / Cell);
        for (var cx = cx0; cx <= cx1; cx++)
            for (var cy = cy0; cy <= cy1; cy++)
            {
                if (!cells.TryGetValue(Key(cx, cy), out var list)) continue;
                foreach (var i in list)
                {
                    if (seen[i] == stamp) continue;
                    seen[i] = stamp;
                    cb(i);
                }
            }
    }

    public Nearest NearestShore(double x, double y, double maxR)
    {
        var best = maxR * maxR;
        var bi = -1;
        EdgesIn(x - maxR, y - maxR, x + maxR, y + maxR, i =>
        {
            if (Shore[i] == 0) return;
            double ex = Bx[i] - Ax[i], ey = By[i] - Ay[i];
            var l2 = ex * ex + ey * ey;
            var t = l2 > 1e-9 ? ((x - Ax[i]) * ex + (y - Ay[i]) * ey) / l2 : 0;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            double qx = Ax[i] + ex * t - x, qy = Ay[i] + ey * t - y;
            var d2 = qx * qx + qy * qy;
            if (d2 < best) { best = d2; bi = i; }
        });
        // without a shore in reach the direction stays (1, 0); the shared object of the JavaScript keeps the last one,
        // which no caller of the build reads
        double tx = 1, ty = 0;
        if (bi >= 0)
        {
            double ex = Bx[bi] - Ax[bi], ey = By[bi] - Ay[bi];
            var l = JsMath.Hypot(ex, ey);
            if (l == 0) l = 1;
            tx = ex / l; ty = ey / l;
        }
        return new Nearest(Math.Sqrt(best), bi, tx, ty);
    }

    public double RayDist(double x, double y, double dx, double dy, double maxD)
    {
        var best = maxD;
        EdgesIn(Math.Min(x, x + dx * maxD), Math.Min(y, y + dy * maxD), Math.Max(x, x + dx * maxD), Math.Max(y, y + dy * maxD), i =>
        {
            double ex = Bx[i] - Ax[i], ey = By[i] - Ay[i];
            var den = dx * ey - dy * ex;
            if (Math.Abs(den) < 1e-9) return;
            double wx = Ax[i] - x, wy = Ay[i] - y;
            var t = (wx * ey - wy * ex) / den;
            var u = (wx * dy - wy * dx) / den;
            if (t > 0.05 && t < best && u >= 0 && u <= 1) best = t;
        });
        return best;
    }
}
