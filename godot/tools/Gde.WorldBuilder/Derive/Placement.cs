namespace Gde.WorldBuilder.Derive;

/// <summary>What derive_tiles.mjs takes from scripts/world/placement_audit.mjs.</summary>
internal static class Placement
{
    public const double WetFrac = 0.2;
    private const double Cell = 64;

    public static Func<double, double, bool> WaterIndex(IEnumerable<Row> water)
    {
        var cells = new Dictionary<(int, int), List<(double[][] Pts, double[] B)>>();
        foreach (var w in water)
        {
            if (w.Get("pts") is not double[][] pts || pts.Length < 4) continue;
            var b = Geo2.Bounds(pts);
            for (var i = (int)Math.Floor(b[0] / Cell); i <= (int)Math.Floor(b[2] / Cell); i++)
                for (var j = (int)Math.Floor(b[1] / Cell); j <= (int)Math.Floor(b[3] / Cell); j++)
                {
                    if (!cells.TryGetValue((i, j), out var list)) cells[(i, j)] = list = [];
                    list.Add((pts, b));
                }
        }
        return (x, y) =>
        {
            if (!cells.TryGetValue(((int)Math.Floor(x / Cell), (int)Math.Floor(y / Cell)), out var list)) return false;
            foreach (var (pts, b) in list)
                if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && Geo2.InRing(x, y, pts)) return true;
            return false;
        };
    }

    public static bool IsLandingStage(double[][] p)
    {
        double l = 0, a = 0;
        for (var i = 0; i < p.Length - 1; i++)
        {
            l = Math.Max(l, JsMath.Hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]));
            a += p[i][0] * p[i + 1][1] - p[i + 1][0] * p[i][1];
        }
        return l > 8 && Math.Abs(a / 2) / l < 4;
    }

    public static double WetFraction(double[][] p, Func<double, double, bool> wet)
    {
        var n = p.Length - (p[0][0] == p[^1][0] && p[0][1] == p[^1][1] ? 1 : 0);
        if (n < 3) return 0;
        double sx = 0, sy = 0;
        for (var i = 0; i < n; i++) sx += p[i][0];
        for (var i = 0; i < n; i++) sy += p[i][1];
        double cx = sx / n, cy = sy / n, total = 0, w = 0;
        for (var i = 0; i < n; i++)
        {
            double dx = cx - p[i][0], dy = cy - p[i][1], l = JsMath.Hypot(dx, dy);
            if (l == 0) l = 1;
            var k = Math.Min(0.3, l / 2) / l;
            total++;
            if (wet(p[i][0] + dx * k, p[i][1] + dy * k)) w++;
        }
        var b = Geo2.Bounds(p);
        var step = Math.Max(1.5, Math.Sqrt((b[2] - b[0]) * (b[3] - b[1]) / 400));
        for (var x = b[0] + step / 2; x < b[2]; x += step)
            for (var y = b[1] + step / 2; y < b[3]; y += step)
            {
                if (!Geo2.InRing(x, y, p)) continue;
                total++;
                if (wet(x, y)) w++;
            }
        return total != 0 ? w / total : 0;
    }
}
