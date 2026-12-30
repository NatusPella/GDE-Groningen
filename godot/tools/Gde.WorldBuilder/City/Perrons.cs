using Gde.WorldBuilder.Derive;

namespace Gde.WorldBuilder.City;

/// <summary>
/// Platforms with their stairs from the OSM platforms (scripts/world/perrons.mjs derivePerrons): strips along the
/// track with every rail cut out, at rail height plus 1.02 m, and a stair or ramp where nothing stands in the way.
/// </summary>
internal static class Perrons
{
    private const double Stap = 4, MinStrook = 12, MinBreed = 1.5;
    private const double PlatformEdge = 1.65, Snij = PlatformEdge + 0.15;
    private const double GradTrap = 0.28, GradHelling = 0.085, Hoog = 1.5;
    private const double PerronTop = 0.26 + 0.76, TrapHw = 1.6;

    internal sealed record Report(int Platforms, int Stroken, int Trappen, int Helling, List<string> ZonderTrap, int Overgeslagen, int Hoog);

    private static double R2(double v) => JsMath.Round(v * 100) / 100;
    private static double Hypot(double a, double b) => JsMath.Hypot(a, b);
    private static double[][] Pts(Row r) => (double[][])r["pts"]!;

    private readonly record struct Frame(double Cx, double Cy, double Ux, double Uy, double Nx, double Ny);

    private static Frame Project(double[][] p)
    {
        double sx = 0, sy = 0;
        foreach (var q in p) { sx += q[0]; sy += q[1]; }
        double cx = sx / p.Length, cy = sy / p.Length, sxx = 0, sxy = 0, syy = 0;
        foreach (var q in p)
        {
            double dx = q[0] - cx, dy = q[1] - cy;
            sxx += dx * dx; sxy += dx * dy; syy += dy * dy;
        }
        var ang = 0.5 * FdLibm.Atan2(2 * sxy, sxx - syy);
        double ux = FdLibm.Cos(ang), uy = FdLibm.Sin(ang);
        return new Frame(cx, cy, ux, uy, -uy, ux);
    }

    // the cross section of a polygon at distance t along the axis: the outer w of the cuts
    private static (double Lo, double Hi)? Section(double[][] p, in Frame f, double t)
    {
        double lo = double.PositiveInfinity, hi = double.NegativeInfinity;
        for (var i = 0; i < p.Length; i++)
        {
            double[] a = p[i], b = p[(i + 1) % p.Length];
            double ta = (a[0] - f.Cx) * f.Ux + (a[1] - f.Cy) * f.Uy, tb = (b[0] - f.Cx) * f.Ux + (b[1] - f.Cy) * f.Uy;
            if ((ta - t) * (tb - t) > 0 || ta == tb) continue;
            double wa = (a[0] - f.Cx) * f.Nx + (a[1] - f.Cy) * f.Ny, wb = (b[0] - f.Cx) * f.Nx + (b[1] - f.Cy) * f.Ny;
            var w = wa + (wb - wa) * (t - ta) / (tb - ta);
            if (w < lo) lo = w;
            if (w > hi) hi = w;
        }
        return hi > lo ? (lo, hi) : null;
    }

    private static List<double> RailCuts(IReadOnlyList<double[][]> rails, in Frame f, double t, double wlo, double whi)
    {
        var res = new List<double>();
        foreach (var p in rails)
            for (var i = 0; i < p.Length - 1; i++)
            {
                double[] a = p[i], b = p[i + 1];
                double ta = (a[0] - f.Cx) * f.Ux + (a[1] - f.Cy) * f.Uy, tb = (b[0] - f.Cx) * f.Ux + (b[1] - f.Cy) * f.Uy;
                if ((ta - t) * (tb - t) > 0 || ta == tb) continue;
                double wa = (a[0] - f.Cx) * f.Nx + (a[1] - f.Cy) * f.Ny, wb = (b[0] - f.Cx) * f.Nx + (b[1] - f.Cy) * f.Ny;
                var w = wa + (wb - wa) * (t - ta) / (tb - ta);
                if (w > wlo - 4 && w < whi + 4) res.Add(w);
            }
        res.Sort();
        return res;
    }

    private static List<(double A, double B)> Subtract((double, double) interval, List<double> cuts)
    {
        var res = new List<(double A, double B)> { interval };
        foreach (var w in cuts)
        {
            var next = new List<(double A, double B)>();
            foreach (var (a, b) in res)
            {
                if (w + Snij <= a || w - Snij >= b) { next.Add((a, b)); continue; }
                if (w - Snij > a) next.Add((a, w - Snij));
                if (w + Snij < b) next.Add((w + Snij, b));
            }
            res = next;
        }
        return res.Where(q => q.B - q.A >= MinBreed).ToList();
    }

    private sealed class Strip
    {
        public readonly List<double[]> Pts = [];
        public int Idx;
        public double W;
    }

    private static List<List<double[]>> StripsOf(double[][] p, IReadOnlyList<double[][]> rails)
    {
        var f = Project(p);
        double lo = double.PositiveInfinity, hi = double.NegativeInfinity;
        foreach (var q in p)
        {
            var t = (q[0] - f.Cx) * f.Ux + (q[1] - f.Cy) * f.Uy;
            if (t < lo) lo = t;
            if (t > hi) hi = t;
        }
        List<Strip> open = [], done = [];
        var idx = 0;
        var ts = new List<double>();
        for (var t = lo + 0.25; t < hi - 0.25; t += Stap) ts.Add(t);
        ts.Add(hi - 0.25);
        foreach (var t in ts)
        {
            idx++;
            var intervals = Section(p, f, t) is { } sec ? Subtract(sec, RailCuts(rails, f, t, sec.Lo, sec.Hi)) : [];
            var taken = new HashSet<Strip>();
            foreach (var (a, b) in intervals)
            {
                var wc = (a + b) / 2;
                Strip? best = null;
                double bd = 3;
                foreach (var s in open)
                    if (!taken.Contains(s) && s.Idx == idx - 1 && Math.Abs(s.W - wc) < bd) { bd = Math.Abs(s.W - wc); best = s; }
                if (best is null) open.Add(best = new Strip { Idx = idx, W = wc });
                taken.Add(best);
                best.Pts.Add([f.Cx + f.Ux * t + f.Nx * wc, f.Cy + f.Uy * t + f.Ny * wc, (b - a) / 2]);
                best.Idx = idx;
                best.W = wc;
            }
            for (var i = open.Count - 1; i >= 0; i--)
                if (open[i].Idx < idx) { done.Add(open[i]); open.RemoveAt(i); }
        }
        done.AddRange(open);
        return done.Select(s => s.Pts).Where(q => q.Count >= 2 && (q.Count - 1) * Stap >= MinStrook).ToList();
    }

    private sealed record Segment(double Ax, double Ay, double Bx, double By, double Z);

    private sealed record Obstacles(SpatialGrid<Row> Buildings, SpatialGrid<Row> Water, SpatialGrid<Row> Roads, SpatialGrid<Segment> Track);

    private static Obstacles Around(IEnumerable<Row> buildings, IEnumerable<Row> water, IEnumerable<Row> roads, IReadOnlyList<Row> rails)
    {
        static SpatialGrid<Row> Poly(IEnumerable<Row> list, double cell)
        {
            var g = new SpatialGrid<Row>(cell);
            foreach (var o in list)
                if (o.Get("pts") is double[][] p && p.Length >= 3) g.Insert(o, Geo2.Bounds(p));
            return g;
        }
        var rg = new SpatialGrid<Row>(64);
        foreach (var r in roads)
        {
            // (paths are no obstacle: a stair over a footpath leaves it lying under it, a road does not)
            if (r.Get("pts") is not double[][] p || p.Length < 2 || r.Has("bridge") || r.Has("tunnel") || r.Str("cat") is "rail" or "foot" or "cycle") continue;
            rg.Insert(r, Geo2.Bounds(p));
        }
        var lg = new SpatialGrid<Segment>(64);
        foreach (var r in rails)
        {
            var p = Pts(r);
            var z = r.Get("z") as double[];
            for (var k = 0; k < p.Length - 1; k++)
                lg.Insert(new Segment(p[k][0], p[k][1], p[k + 1][0], p[k + 1][1], Math.Max(z is null ? 0 : z[k], z is null ? 0 : z[k + 1])),
                    [Math.Min(p[k][0], p[k + 1][0]), Math.Min(p[k][1], p[k + 1][1]), Math.Max(p[k][0], p[k + 1][0]), Math.Max(p[k][1], p[k + 1][1])]);
        }
        return new Obstacles(Poly(buildings, 64), Poly(water, 128), rg, lg);
    }

    private static double SegD(double x, double y, double ax, double ay, double bx, double by)
    {
        double dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
        var t = l2 != 0 ? Math.Max(0, Math.Min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
        return Hypot(x - ax - dx * t, y - ay - dy * t);
    }

    private static bool NearPoly(double[][] p, double x, double y, double m)
    {
        if (Geo2.InRing(x, y, p)) return true;
        for (var i = 0; i < p.Length; i++)
        {
            double[] a = p[i], b = p[(i + 1) % p.Length];
            if (SegD(x, y, a[0], a[1], b[0], b[1]) < m) return true;
        }
        return false;
    }

    private static string? Blocker(Obstacles o, double x, double y, double m, bool allTrack, IReadOnlyList<double[][]> others)
    {
        foreach (var b in o.Buildings.Query(x - m, y - m, x + m, y + m)) if (NearPoly(Pts(b), x, y, m)) return "gebouw";
        foreach (var w in o.Water.Query(x - m, y - m, x + m, y + m)) if (Geo2.InRing(x, y, Pts(w))) return "water";
        foreach (var r in o.Roads.Query(x - m - 8, y - m - 8, x + m + 8, y + m + 8))
        {
            var width = r.Dbl("width") is { } w && w != 0 ? w : 4;
            var hw = width / 2 + m;
            var p = Pts(r);
            for (var i = 0; i < p.Length - 1; i++) if (SegD(x, y, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]) < hw) return "weg";
        }
        foreach (var s in o.Track.Query(x - 3, y - 3, x + 3, y + 3))
            if ((allTrack || s.Z > 0.4) && SegD(x, y, s.Ax, s.Ay, s.Bx, s.By) < 2.4 + m * 0.3) return "spoor";
        foreach (var p in others)
            for (var i = 0; i < p.Length - 1; i++)
                if (SegD(x, y, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]) < p[i][2] + m) return "perron";
        return null;
    }

    private sealed class Ramp
    {
        public required string Kind;
        public double AtShare;
        public string? AtEnd;
        public required double[] A, U;
        public double L, Hs, Hw;
        public int Hits;
    }

    private static List<Ramp> Candidates(double[][] pts, double top, IReadOnlyList<double[][]> steps)
    {
        var hoog = top > Hoog;
        var g = hoog ? GradTrap : GradHelling;
        var length = top / g;
        var res = new List<Ramp>();
        var n = pts.Length;
        (double, double) Dir(int i, int j)
        {
            double dx = pts[j][0] - pts[i][0], dy = pts[j][1] - pts[i][1], l = Hypot(dx, dy);
            if (l == 0) l = 1;
            return (dx / l, dy / l);
        }
        // the stairs OSM draws at this platform (highway=steps): the real place goes first
        foreach (var st in steps)
        {
            (double[] E, int I)? best = null;
            double bd = 40;
            foreach (var e in new[] { st[0], st[^1] })
                for (var i = 0; i < n; i++)
                {
                    var dd = Hypot(pts[i][0] - e[0], pts[i][1] - e[1]);
                    if (dd < bd) { bd = dd; best = (e, i); }
                }
            if (best is not { } found) continue;
            var c = pts[found.I];
            double cx = found.E[0] - c[0], cy = found.E[1] - c[1], len = Hypot(cx, cy);
            if (len < c[2] * 0.5) continue;
            res.Add(new Ramp
            {
                Kind = "osm", AtShare = (double)found.I / (n - 1), A = [c[0] + cx / len * c[2], c[1] + cy / len * c[2]],
                U = [cx / len, cy / len], L = length, Hs = c[2],
            });
        }
        // the ends, in line with the strip
        var (sx, sy) = Dir(1, 0);
        var (ex, ey) = Dir(n - 2, n - 1);
        res.Add(new Ramp { Kind = "kop", AtEnd = "begin", A = [pts[0][0], pts[0][1]], U = [sx, sy], L = length, Hs = pts[0][2] });
        res.Add(new Ramp { Kind = "kop", AtEnd = "eind", A = [pts[n - 1][0], pts[n - 1][1]], U = [ex, ey], L = length, Hs = pts[n - 1][2] });
        // the long sides: across the strip, both ways, at 8 places
        for (var k = 1; k <= 8; k++)
        {
            var i = (int)Math.Min(n - 2, JsMath.Round((n - 1.0) * k / 9));
            var (dx, dy) = Dir(i, i + 1);
            foreach (var side in new[] { 1, -1 })
            {
                double nx = -dy * side, ny = dx * side;
                res.Add(new Ramp { Kind = "zij", AtShare = k / 9.0, A = [pts[i][0] + nx * pts[i][2], pts[i][1] + ny * pts[i][2]], U = [nx, ny], L = length, Hs = pts[i][2] });
            }
        }
        return res;
    }

    private static void Score(Ramp c, Obstacles o, bool allTrack, IReadOnlyList<double[][]> others)
    {
        var hits = 0;
        var hw = Math.Min(TrapHw, Math.Max(0.9, c.Hs - 0.1));
        c.Hw = hw;
        for (double s = 2; s <= c.L; s += 2)
            foreach (var off in new[] { -hw - 0.6, 0, hw + 0.6 })
            {
                var x = c.A[0] + c.U[0] * s - c.U[1] * off;
                var y = c.A[1] + c.U[1] * s + c.U[0] * off;
                if (Blocker(o, x, y, 0.8, allTrack, others) is not null) hits++;
            }
        c.Hits = hits;
    }

    // where a car road runs across the area the strip stops: a wall over the road would close it
    private static List<List<double[]>> SplitAtRoads(List<double[]> strip, Obstacles o, Func<double[], bool> raised)
    {
        var res = new List<List<double[]>>();
        var cur = new List<double[]>();
        foreach (var q in strip)
        {
            var bad = false;
            if (!raised(q))
                foreach (var r in o.Roads.Query(q[0] - 12, q[1] - 12, q[0] + 12, q[1] + 12))
                {
                    var hw = (r.Dbl("width") is { } w && w != 0 ? w : 4) / 2 + 1.5;
                    var p = Pts(r);
                    for (var i = 0; i < p.Length - 1 && !bad; i++)
                        if (SegD(q[0], q[1], p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]) < hw) bad = true;
                    if (bad) break;
                }
            if (bad)
            {
                if (cur.Count > 0) res.Add(cur);
                cur = [];
            }
            else cur.Add(q);
        }
        if (cur.Count > 0) res.Add(cur);
        return res;
    }

    // the centre line smoothed (1-2-1) and the width at the narrowest of three neighbours
    private static List<double[]> Smooth(List<double[]> pts)
    {
        if (pts.Count < 3) return pts;
        return pts.Select((q, i) =>
        {
            if (i == 0 || i == pts.Count - 1) return q;
            double[] a = pts[i - 1], b = pts[i + 1];
            return [0.25 * a[0] + 0.5 * q[0] + 0.25 * b[0], 0.25 * a[1] + 0.5 * q[1] + 0.25 * b[1], Math.Min(a[2], Math.Min(q[2], b[2]))];
        }).ToList();
    }

    // railprofile.js railHeightIndex and railHeightAt
    private static Func<double, double, double, double> RailHeights(IReadOnlyList<Row> rails)
    {
        var grid = new SpatialGrid<double[]>(32);
        var any = false;
        foreach (var r in rails)
        {
            var p = Pts(r);
            if (r.Get("z") is not double[] z || z.Length != p.Length || !z.Any(q => Math.Abs(q) > 0.005)) continue;
            any = true;
            for (var i = 0; i < p.Length - 1; i++)
                grid.Insert([p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], z[i], z[i + 1]],
                    [Math.Min(p[i][0], p[i + 1][0]) - 4, Math.Min(p[i][1], p[i + 1][1]) - 4, Math.Max(p[i][0], p[i + 1][0]) + 4, Math.Max(p[i][1], p[i + 1][1]) + 4]);
        }
        return (x, y, reach) =>
        {
            if (!any) return 0;
            double bd = reach * reach, bz = 0;
            foreach (var g in grid.Query(x, y, x, y))
            {
                double dx = g[2] - g[0], dy = g[3] - g[1], l2 = dx * dx + dy * dy;
                if (l2 == 0) l2 = 1e-9;
                var t = Math.Max(0, Math.Min(1, ((x - g[0]) * dx + (y - g[1]) * dy) / l2));
                double ex = g[0] + dx * t - x, ey = g[1] + dy * t - y, d = ex * ex + ey * ey;
                if (d < bd) { bd = d; bz = g[4] + (g[5] - g[4]) * t; }
            }
            return bz;
        };
    }

    public static (List<Row> Rows, Report Report) Derive(IReadOnlyList<Row> platforms, IReadOnlyList<Row> rails, IReadOnlyList<Row> roads,
        IEnumerable<Row> buildings, IEnumerable<Row> water, IReadOnlyList<Row> stations)
    {
        int count = 0, strips = 0, stairs = 0, ramps = 0, skipped = 0, high = 0;
        var without = new List<string>();
        var rows = new List<Row>();
        if (platforms.Count == 0 || rails.Count == 0) return (rows, new Report(0, 0, 0, 0, without, 0, 0));
        var railPts = rails.Select(Pts).ToList();
        var heights = RailHeights(rails);
        var o = Around(buildings, water, roads, rails);
        var all = new List<double[][]>();
        foreach (var platform in platforms)
        {
            if (platform.Get("pts") is not double[][] p || p.Length < 3) continue;
            var b = Geo2.Bounds(p);
            var near = railPts.Where(r =>
            {
                var q = Geo2.Bounds(r);
                return q[2] > b[0] - 20 && q[0] < b[2] + 20 && q[3] > b[1] - 20 && q[1] < b[3] + 20;
            }).ToList();
            if (near.Count == 0) { skipped++; continue; }
            count++;
            double cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, bd = 500;
            string? station = null;
            foreach (var s in stations)
            {
                var dd = Hypot((double)s["x"]! - cx, (double)s["y"]! - cy);
                if (dd < bd) { bd = dd; station = s.Str("name"); }
            }
            var k = 0;
            var pieces = StripsOf(p, near)
                .SelectMany(s => SplitAtRoads(s, o, q => heights(q[0], q[1], 15) > 0.5))
                .Select(Smooth)
                .Where(s => s.Count >= 2 && (s.Count - 1) * Stap >= MinStrook);
            var platformRef = platform.Get("ref") switch { string s when s.Length > 0 => s, double d when d != 0 => Js.Num(d), _ => null };
            foreach (var strip in pieces)
            {
                var line = strip.Select(q => new[] { R2(q[0]), R2(q[1]), R2(q[2]), R2(heights(q[0], q[1], 15) + PerronTop) }).ToArray();
                k++;
                strips++;
                var name = station is { Length: > 0 } ? station : "perron";
                if (name.StartsWith("Groningen ", StringComparison.Ordinal)) name = name["Groningen ".Length..];
                var slug = System.Text.RegularExpressions.Regex.Replace(name.ToLowerInvariant(), "[^a-z0-9]+", "-");
                var row = new Row
                {
                    ["id"] = $"{slug}-{platformRef ?? "?"}{(k > 1 ? "-" + k : "")}",
                    ["nm"] = platformRef is null ? "Perron" : $"Perron {platformRef}",
                };
                if (station is not null) row["st"] = station;
                else row["st"] = null;
                row["p"] = line;
                row["r"] = new List<object?>();
                rows.Add(row);
                all.Add(line);
            }
        }
        // the stairs
        var steps = roads.Where(r => r.Str("type") == "steps" && r.Get("pts") is double[][] { Length: >= 2 }).Select(Pts).ToList();
        foreach (var row in rows)
        {
            var line = (double[][])row["p"]!;
            double sum = 0;
            foreach (var q in line) sum += q[3];
            var top = sum / line.Length;
            if (top > Hoog) high++;
            var others = all.Where(q => !ReferenceEquals(q, line)).ToList();
            var candidates = Candidates(line, top, steps);
            foreach (var c in candidates) Score(c, o, c.Kind != "kop" && top > Hoog, c.Kind != "kop" ? others : []);
            var lang = (line.Length - 1) * Stap;
            var want = lang > 100 ? 2 : 1;
            var picked = new List<Ramp>();
            // first what is free: an end before a side. The comparer of the source puts OSM stairs before ends before sides
            static int Rank(Ramp a, Ramp b) =>
                a.Hits != b.Hits ? a.Hits - b.Hits : (a.Kind == "osm" ? -1 : a.Kind == "kop" ? 0 : 1) - (b.Kind == "osm" ? -1 : b.Kind == "kop" ? 0 : 1);
            var order = Comparer<Ramp>.Create(Rank);
            for (var n = 0; n < want; n++)
            {
                var free = candidates.Where(c => !picked.Contains(c) && c.Hits == 0 && picked.All(q => Hypot(q.A[0] - c.A[0], q.A[1] - c.A[1]) > Math.Min(40, lang / 2.5)))
                    .Order(order).ToList();
                if (free.Count > 0) { picked.Add(free[0]); continue; }
                if (n != 0) continue;
                var rest = candidates.Where(c => !picked.Contains(c)).Order(order).ToList();
                if (rest.Count > 0) { picked.Add(rest[0]); without.Add((string)row["id"]!); }
            }
            foreach (var c in picked)
            {
                var hoog = top > Hoog;
                var za = R2(c.Kind == "kop" ? (c.AtEnd == "begin" ? line[0][3] : line[^1][3]) : NearZ(line, c.A));
                ((List<object?>)row["r"]!).Add(new Row
                {
                    ["a"] = new[] { R2(c.A[0]), R2(c.A[1]) }, ["b"] = new[] { R2(c.A[0] + c.U[0] * c.L), R2(c.A[1] + c.U[1] * c.L) },
                    ["hw"] = R2(c.Hw), ["za"] = za, ["zb"] = 0.0, ["k"] = hoog ? "trap" : "helling",
                });
                if (hoog) stairs++;
                else ramps++;
            }
        }
        return (rows, new Report(count, strips, stairs, ramps, without, skipped, high));
    }

    private static double NearZ(double[][] p, double[] a)
    {
        double bd = double.PositiveInfinity, z = p[0][3];
        foreach (var q in p)
        {
            var d = Hypot(q[0] - a[0], q[1] - a[1]);
            if (d < bd) { bd = d; z = q[3]; }
        }
        return z;
    }
}
