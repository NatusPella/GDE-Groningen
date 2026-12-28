namespace Gde.WorldBuilder.Profile;

/// <summary>scripts/world/bridgededupe.mjs: the weaker of two bridges drawn on one spot goes (#235).</summary>
internal static class BridgeDedupe
{
    private const double Dist = 1.5, Frac = 0.6, Parallel = 0.8;

    private static int Rank(string? cat) => cat switch { "major" => 5, "normal" => 4, "minor" => 3, "cycle" => 2, "foot" => 1, _ => 0 };

    private static (double D, double Ux, double Uy) PointOn(double[][] p, double x, double y)
    {
        double best = double.PositiveInfinity, ux = 1, uy = 0;
        for (var i = 0; i + 1 < p.Length; i++)
        {
            double ax = p[i][0], ay = p[i][1], dx = p[i + 1][0] - ax, dy = p[i + 1][1] - ay, l2 = dx * dx + dy * dy;
            var t = l2 > 1e-9 ? M.Clamp01(((x - ax) * dx + (y - ay) * dy) / l2) : 0;
            var d = M.Hypot(x - ax - dx * t, y - ay - dy * t);
            if (!(d < best)) continue;
            best = d;
            var l = Math.Sqrt(l2);
            if (!(l > 0)) l = 1;
            ux = dx / l;
            uy = dy / l;
        }
        return (best, ux, uy);
    }

    // does a lie (mostly) on b, running the same way?
    private static bool LiesOn(double[][] a, double[][] b)
    {
        int samples = 0, close = 0, par = 0;
        for (var i = 0; i + 1 < a.Length; i++)
        {
            var len = M.Hypot(a[i + 1][0] - a[i][0], a[i + 1][1] - a[i][1]);
            if (len < 1e-6) continue;
            double ux = (a[i + 1][0] - a[i][0]) / len, uy = (a[i + 1][1] - a[i][1]) / len;
            for (double s = 0; s < len; s += 1.5)
            {
                samples++;
                var n = PointOn(b, a[i][0] + ux * s, a[i][1] + uy * s);
                if (n.D > Dist) continue;
                close++;
                if (Math.Abs(n.Ux * ux + n.Uy * uy) > 0.9) par++;
            }
        }
        return samples > 0 && (double)close / samples > Frac && (double)par / close > Parallel;
    }

    /// <summary>The features (kind and row) without the duplicate bridges.</summary>
    public static List<T> Drop<T>(IReadOnlyList<T> feats, Func<T, string> kind, Func<T, Row?> row)
    {
        bool Bridge(T f) => kind(f) == "roads" && row(f) is { } r && Js.Truthy(r.Get("bridge")) && !Js.Truthy(r.Get("tunnel"))
            && r.Get("pts") is double[][] { Length: >= 2 };
        double[][] Pts(int i) => (double[][])row(feats[i])!["pts"]!;
        var idx = new List<int>();
        for (var i = 0; i < feats.Count; i++) if (Bridge(feats[i])) idx.Add(i);
        var grid = new Cells<int>(64);
        foreach (var i in idx)
        {
            double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
            foreach (var p in Pts(i)) { x0 = Math.Min(x0, p[0]); y0 = Math.Min(y0, p[1]); x1 = Math.Max(x1, p[0]); y1 = Math.Max(y1, p[1]); }
            grid.AddBox(x0, y0, x1, y1, i);
        }
        var drop = new HashSet<int>();
        foreach (var i in idx)
        {
            var a = Pts(i);
            double x = (a[0][0] + a[^1][0]) / 2, y = (a[0][1] + a[^1][1]) / 2;
            var near = new List<int>();
            var seen = new HashSet<int>();
            for (var gx = Math.Floor((x - 60) / 64); gx <= Math.Floor((x + 60) / 64); gx++)
                for (var gy = Math.Floor((y - 60) / 64); gy <= Math.Floor((y + 60) / 64); gy++)
                    if (grid.Map.TryGetValue((gx, gy), out var list))
                        foreach (var j in list) if (seen.Add(j)) near.Add(j);
            foreach (var j in near)
            {
                if (j <= i || drop.Contains(i) || drop.Contains(j)) continue;
                var b = Pts(j);
                if (!(LiesOn(a, b) && LiesOn(b, a))) continue;
                Row ra = row(feats[i])!, rb = row(feats[j])!;
                double cmp = Rank(rb.Str("cat")) - Rank(ra.Str("cat"));
                if (cmp == 0) cmp = (rb.Dbl("width") ?? 0) - (ra.Dbl("width") ?? 0);
                var (keep, gone) = cmp > 0 ? (rb, ra) : (ra, rb);
                if (Js.Truthy(gone.Get("movable")) && !Js.Truthy(keep.Get("movable"))) keep["movable"] = gone["movable"];
                drop.Add(ReferenceEquals(gone, ra) ? i : j);
            }
        }
        return feats.Where((_, i) => !drop.Contains(i)).ToList();
    }
}
