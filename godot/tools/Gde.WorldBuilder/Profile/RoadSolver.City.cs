namespace Gde.WorldBuilder.Profile;

/// <summary>The handwork of the city around the solver (scripts/world/profile.mjs): deck floors and pins, the bus lanes.</summary>
internal static partial class RoadSolver
{
    private static readonly (double X, double Y, double Reach, double MinZ, string Cat)[] DeckFloors = [(-245, 934, 30, 4.2 + 1.0 + 0.1, "major")];
    private static readonly (double X, double Y, double Reach, double MinZ, string Cat)[] DeckPinList = [(-2337.2, -1647.8, 12, 2.4 + 1.0 + 0.1, "major")];

    /// <summary>Height of road r itself at (x, y), 0 for flat roads (elevation.js roadZAt).</summary>
    public static double RoadZAt(Way r, double x, double y)
    {
        var z = r.Z;
        if (z is null) return 0;
        var p = r.Pts;
        double bd = double.PositiveInfinity, bz = 0;
        for (var i = 0; i < p.Length - 1; i++)
        {
            double ax = p[i][0], ay = p[i][1], abx = p[i + 1][0] - ax, aby = p[i + 1][1] - ay, len2 = abx * abx + aby * aby;
            var t = len2 > 1e-9 ? ((x - ax) * abx + (y - ay) * aby) / len2 : 0;
            t = t <= 0 ? 0 : t >= 1 ? 1 : t;
            double dx = x - (ax + abx * t), dy = y - (ay + aby * t), dist2 = dx * dx + dy * dy;
            if (dist2 < bd) { bd = dist2; bz = z[i] + (z[i + 1] - z[i]) * t; }
        }
        return bz;
    }

    public static int ApplyDeckFloors(IReadOnlyList<Way> roads, IReadOnlyList<(double X, double Y, double Reach, double MinZ, string Cat)>? floors = null)
    {
        var moved = 0;
        foreach (var (x, y, reach, minZ, cat) in floors ?? DeckFloors)
            foreach (var r in roads)
            {
                if (!r.Bridge || r.Tunnel || r.Cat != cat || r.Z is not { } z) continue;
                var p = r.Pts;
                if (!p.Any(q => M.Hypot(q[0] - x, q[1] - y) <= reach)) continue;
                var def = minZ - RoadZAt(r, x, y);
                if (def <= 0.005) continue;
                for (var i = 0; i < p.Length; i++)
                {
                    var d = M.Hypot(p[i][0] - x, p[i][1] - y);
                    if (d >= reach) continue;
                    var w = 1 - d / reach * (d / reach);
                    z[i] = M.Round((z[i] + def * w) * 100) / 100;
                    moved++;
                }
            }
        return moved;
    }

    public static List<Pin> DeckPins(IReadOnlyList<Way> roads, IReadOnlyList<(double X, double Y, double Reach, double MinZ, string Cat)>? list = null)
    {
        var pins = new List<Pin>();
        foreach (var (x, y, reach, minZ, cat) in list ?? DeckPinList)
            foreach (var r in roads)
            {
                if (!r.Bridge || r.Tunnel || r.Cat != cat) continue;
                if (!r.Pts.Any(p => M.Hypot(p[0] - x, p[1] - y) <= reach)) continue;
                pins.Add(new Pin(r, x, y, reach, minZ));
            }
        return pins;
    }

    private static (double, double) CmKey(double[] p) => (M.Round(p[0] * 100), M.Round(p[1] * 100));

    private static HashSet<((double, double), (double, double))> Edges(IEnumerable<double[][]> lines, bool both)
    {
        var edges = new HashSet<((double, double), (double, double))>();
        foreach (var p in lines)
            for (var i = 0; i < p.Length - 1; i++)
            {
                edges.Add((CmKey(p[i]), CmKey(p[i + 1])));
                if (both) edges.Add((CmKey(p[i + 1]), CmKey(p[i])));
            }
        return edges;
    }

    /// <summary>Roads whose consecutive vertices a bus lane or bus road names: they must not move or multiply.</summary>
    public static HashSet<Way> ProtectedRoads(IReadOnlyList<Way> roads, IEnumerable<double[][]> busLines)
    {
        var pairs = Edges(busLines, true);
        return roads.Where(r =>
        {
            var p = r.Pts;
            for (var i = 0; i < p.Length - 1; i++) if (pairs.Contains((CmKey(p[i]), CmKey(p[i + 1])))) return true;
            return false;
        }).ToHashSet();
    }

    /// <summary>The busways of the map extras that follow no road of the map, as roads of their own.</summary>
    public static List<(Row Entry, Way Road)> BusRoadsOf(IReadOnlyList<Way> roads, IEnumerable<Row> busRoads)
    {
        var edges = Edges(roads.Select(r => r.Pts), false);
        var found = new List<(Row, Way)>();
        foreach (var br in busRoads)
        {
            var p = (double[][])br["pts"]!;
            var follows = false;
            for (var i = 0; i < p.Length - 1 && !follows; i++)
                follows = edges.Contains((CmKey(p[i]), CmKey(p[i + 1]))) || edges.Contains((CmKey(p[i + 1]), CmKey(p[i])));
            if (follows) continue;
            var width = br.Get("width");
            var name = br.Get("name");
            found.Add((br, new Way(new Row
            {
                ["pts"] = p.Select(q => (double[])q.Clone()).ToArray(), ["type"] = "busway", ["cat"] = "normal",
                ["width"] = Js.Truthy(width) ? width : 6.5, ["speed"] = 11.0, ["oneway"] = Js.Truthy(br.Get("oneway")),
                ["name"] = Js.Truthy(name) ? name : "", ["bridge"] = Js.Truthy(br.Get("bridge")), ["busOnly"] = true,
            })));
        }
        return found;
    }

    /// <summary>A busway's solved profile back into its extras entry; returns how many changed.</summary>
    public static int RestoreBusRoads(IEnumerable<(Row Entry, Way Road)> list)
    {
        var changed = 0;
        foreach (var (entry, road) in list)
        {
            var before = Js.Stringify(new[] { entry.Get("pts"), entry.Get("z") });
            entry["pts"] = road.Pts;
            if (road.Z is { } z && z.Any(q => Math.Abs(q) >= 0.02)) entry["z"] = z.Select(M.R2).ToArray();
            else entry.Remove("z");
            if (Js.Stringify(new[] { entry.Get("pts"), entry.Get("z") }) != before) changed++;
        }
        return changed;
    }

    /// <summary>A foot or cycle path that humps over a bus lane by less than <paramref name="maxRise"/> is laid on it (#519).</summary>
    public static int FlattenBusLaneCrossings(IReadOnlyList<Way> roads, double maxRise = Raised, double step = 0.5)
    {
        static double Half(Way r) => (r.Width > 0 ? r.Width : 4) / 2;
        const double cell = 30;
        var grid = new Cells<(Way C, int I)>(cell);
        foreach (var c in roads)
        {
            if (!c.BusOnly || !RoadNet.IsCar(c.Cat) || c.Pts.Length < 2) continue;
            var hw = Half(c);
            var p = c.Pts;
            for (var i = 0; i < p.Length - 1; i++)
                grid.AddBox(Math.Min(p[i][0], p[i + 1][0]) - hw, Math.Min(p[i][1], p[i + 1][1]) - hw,
                    Math.Max(p[i][0], p[i + 1][0]) + hw, Math.Max(p[i][1], p[i + 1][1]) + hw, (c, i));
        }
        (double D, double Z)? Asphalt(double x, double y)
        {
            (double D, double Z)? best = null;
            foreach (var (c, i) in grid.At(x, y) ?? [])
            {
                double[] a = c.Pts[i], b = c.Pts[i + 1];
                double dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
                if (!(l2 > 0)) l2 = 1;
                var t = M.Clamp01(((x - a[0]) * dx + (y - a[1]) * dy) / l2);
                var d = M.Hypot(a[0] + dx * t - x, a[1] + dy * t - y);
                if (d > Half(c)) continue;
                var cz = c.Z;
                if (best is null || d < best.Value.D) best = (d, cz is null ? 0 : cz[i] + (cz[i + 1] - cz[i]) * t);
            }
            return best;
        }
        var flats = 0;
        foreach (var r in roads)
        {
            var z = r.Z;
            var p = r.Pts;
            if (z is null || z.Length != p.Length || p.Length < 2 || r.Bridge || r.Tunnel) continue;
            if (r.Cat != "foot" && r.Cat != "cycle") continue;
            var s = new double[p.Length];
            for (var i = 1; i < p.Length; i++) s[i] = s[i - 1] + M.Hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
            var len = s[^1];
            if (len < 1) continue;
            int SegAt(double at) { var i = 0; while (i < p.Length - 2 && s[i + 1] < at) i++; return i; }
            double Frac(int i, double at) => (at - s[i]) / (s[i + 1] - s[i] != 0 ? s[i + 1] - s[i] : 1);
            double[] PtAt(double at)
            {
                var i = SegAt(at);
                var t = Frac(i, at);
                return [p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t];
            }
            double ZAt(double at) { var i = SegAt(at); var t = Frac(i, at); return z[i] + (z[i + 1] - z[i]) * t; }
            var n = (int)Math.Max(2, Math.Ceiling(len / step));
            var samples = new List<(double S, bool On, double H)>();
            for (var k = 0; k <= n; k++)
            {
                var at = Math.Min(len, len * k / n);
                var q = PtAt(at);
                var a = Asphalt(q[0], q[1]);
                samples.Add((at, a is not null, a is { } on ? ZAt(at) - on.Z : 0));
            }
            var cuts = new List<(double S0, double S1, double Z0, double Z1)>();
            for (var k = 0; k < samples.Count; k++)
            {
                if (!samples[k].On) continue;
                var e = k;
                while (e + 1 < samples.Count && samples[e + 1].On) e++;
                var hump = double.NegativeInfinity;
                for (var q = k; q <= e; q++) hump = Math.Max(hump, samples[q].H);
                if (hump >= 0.02 && hump < maxRise)
                {
                    double Edge(double inS, double outS)
                    {
                        for (var b = 0; b < 12; b++)
                        {
                            var m = (inS + outS) / 2;
                            var at = PtAt(m);
                            if (Asphalt(at[0], at[1]) is not null) inS = m; else outS = m;
                        }
                        return inS;
                    }
                    var s0 = k > 0 ? Edge(samples[k].S, samples[k - 1].S) : 0;
                    var s1 = e + 1 < samples.Count ? Edge(samples[e].S, samples[e + 1].S) : len;
                    double[] p0 = PtAt(s0), p1 = PtAt(s1);
                    cuts.Add((s0, s1, Asphalt(p0[0], p0[1])?.Z ?? 0, Asphalt(p1[0], p1[1])?.Z ?? 0));
                }
                k = e;
            }
            if (cuts.Count == 0) continue;
            var outP = new List<double[]>();
            var outZ = new List<double>();
            var v = 0;
            void Put(double x, double y, double h)
            {
                if (outP.Count > 0 && Math.Abs(outP[^1][0] - x) < 1e-6 && Math.Abs(outP[^1][1] - y) < 1e-6) { outZ[^1] = M.Round(h * 100) / 100; return; }
                outP.Add([x, y]);
                outZ.Add(M.Round(h * 100) / 100);
            }
            foreach (var c in cuts)
            {
                while (v < p.Length && s[v] <= c.S0 + 1e-6) { Put(p[v][0], p[v][1], z[v]); v++; }
                var p0 = PtAt(c.S0);
                Put(M.Round(p0[0] * 100) / 100, M.Round(p0[1] * 100) / 100, c.Z0);
                while (v < p.Length && s[v] < c.S1 - 1e-6)
                {
                    var a = Asphalt(p[v][0], p[v][1]);
                    Put(p[v][0], p[v][1], a?.Z ?? z[v]);
                    v++;
                }
                var p1 = PtAt(c.S1);
                Put(M.Round(p1[0] * 100) / 100, M.Round(p1[1] * 100) / 100, c.Z1);
            }
            while (v < p.Length) { Put(p[v][0], p[v][1], z[v]); v++; }
            r.Pts = outP.ToArray();
            r.Z = outZ.ToArray();
            flats++;
        }
        return flats;
    }
}
