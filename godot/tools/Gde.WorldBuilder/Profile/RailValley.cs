namespace Gde.WorldBuilder.Profile;

/// <summary>game/js/railvalley.js: a shallow valley in the track between two decks is filled to a continuous viaduct (#1339).</summary>
internal static class RailValley
{
    public const double DeckZ = 2.6, MaxValley = 600, PierSpacing = 15;
    private const double ReachTop = 250, PierAbut = 4;

    private sealed class Point(string key, double x, double y)
    {
        public readonly string Key = key;
        public readonly double X = x, Y = y;
        public readonly List<(double[] Z, int I)> Refs = [];
        public readonly OrderedDictionary<string, bool> Nb = [];
        public double Height => Refs.Aggregate(double.NegativeInfinity, (z, r) => Math.Max(z, r.Z[r.I]));
    }

    public sealed record Valley(double X, double Y, double ToX, double ToY, double Length, string? Reason);

    public sealed class Report
    {
        public int Chains;
        public List<Valley> Filled = [], Blocked = [];
        public double DeckBefore, DeckAfter;
    }

    private static List<List<Point>> Chains(IEnumerable<Row> rails)
    {
        var nodes = new OrderedDictionary<string, Point>(StringComparer.Ordinal);
        Point At(double x, double y)
        {
            var k = Js.Num(M.Round(x * 2)) + "," + Js.Num(M.Round(y * 2));
            if (!nodes.TryGetValue(k, out var n)) nodes[k] = n = new Point(k, x, y);
            return n;
        }
        foreach (var r in rails)
        {
            if (r.Get("pts") is not double[][] p || r.Get("z") is not double[] z || p.Length < 2 || z.Length != p.Length) continue;
            Point? prev = null;
            for (var i = 0; i < p.Length; i++)
            {
                var n = At(p[i][0], p[i][1]);
                n.Refs.Add((z, i));
                if (prev is not null && prev != n) { prev.Nb.TryAdd(n.Key, true); n.Nb.TryAdd(prev.Key, true); }
                prev = n;
            }
        }
        double Direction(Point n, string k) { var m = nodes[k]; return FdLibm.Atan2(m.Y - n.Y, m.X - n.X); }
        static double Angle(double a, double b) { var d = Math.Abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; }
        List<(double R, List<string> Ks)> Groups(Point n)
        {
            var g = new List<(double R, List<string> Ks)>();
            foreach (var k in n.Nb.Keys)
            {
                var r = Direction(n, k);
                var hit = g.FirstOrDefault(q => Angle(q.R, r) < 0.61);
                if (hit.Ks is not null) hit.Ks.Add(k); else g.Add((r, [k]));
            }
            return g;
        }
        bool Through(Point n) => n.Nb.Count == 2 || (n.Nb.Count > 2 && Groups(n).Count == 2);
        var seen = new HashSet<(string, string)>();
        static (string, string) Edge(string a, string b) => string.CompareOrdinal(a, b) < 0 ? (a, b) : (b, a);
        var chains = new List<List<Point>>();
        List<Point> Walk(Point start, string first)
        {
            var chain = new List<Point> { start };
            Point prev = start, now = nodes[first];
            seen.Add(Edge(start.Key, now.Key));
            while (true)
            {
                chain.Add(now);
                if (!Through(now)) break;
                string? next;
                if (now.Nb.Count == 2)
                {
                    string a = now.Nb.GetAt(0).Key, b = now.Nb.GetAt(1).Key;
                    next = a == prev.Key ? b : a;
                }
                else
                {
                    var r0 = Direction(now, prev.Key) + Math.PI;
                    var back = Direction(now, prev.Key);
                    var others = Groups(now).Where(q => Angle(q.R, back) >= 0.61).SelectMany(q => q.Ks)
                        .OrderBy(k => Angle(Direction(now, k), r0)).ThenBy(k => k, StringComparer.Ordinal).ToList();
                    next = others.FirstOrDefault(k => !seen.Contains(Edge(now.Key, k))) ?? others.FirstOrDefault();
                }
                if (next is null || !seen.Add(Edge(now.Key, next))) break;
                prev = now;
                now = nodes[next];
            }
            return chain;
        }
        foreach (var n in nodes.Values)
        {
            if (Through(n)) continue;
            foreach (var k in n.Nb.Keys) if (!seen.Contains(Edge(n.Key, k))) chains.Add(Walk(n, k));
        }
        foreach (var n in nodes.Values)
            foreach (var k in n.Nb.Keys) if (!seen.Contains(Edge(n.Key, k))) chains.Add(Walk(n, k));
        return chains;
    }

    // the runs of a chain below deck height between two deck points
    private static List<(int I, int J, int From, int To, double Length)> Valleys(int n, double[] z, double[] s, double deckZ)
    {
        var found = new List<(int, int, int, int, double)>();
        for (var i = 1; i < n - 1;)
        {
            if (z[i] >= deckZ || z[i - 1] < deckZ) { i++; continue; }
            var j = i;
            while (j < n - 1 && z[j] < deckZ) j++;
            if (z[j] >= deckZ) found.Add((i, j - 1, i - 1, j, s[j] - s[i - 1]));
            i = j + 1;
        }
        return found;
    }

    /// <summary>Raises z of the rail rows in place. obstacle gives a reason or null; pins are [x, y, radius].</summary>
    public static Report Fill(IReadOnlyList<Row> rails, Func<double, double, string?>? obstacle = null,
        IReadOnlyList<(double X, double Y, double R)>? pins = null, double deckZ = DeckZ, double maxValley = MaxValley, bool dry = false)
    {
        Report? report = null;
        // a second branch of two parallel tracks gets its high end only once the first is raised
        for (var round = 0; round < 4; round++)
        {
            var r = Round(rails, obstacle, pins, deckZ, maxValley, dry);
            if (report is null) report = r;
            else { report.Filled.AddRange(r.Filled); report.Blocked = r.Blocked; report.DeckAfter = r.DeckAfter; }
            if (r.Filled.Count == 0 || dry) break;
        }
        return report!;
    }

    private static Report Round(IReadOnlyList<Row> rails, Func<double, double, string?>? obstacle,
        IReadOnlyList<(double X, double Y, double R)>? pins, double deckZ, double maxValley, bool dry)
    {
        var rep = new Report();
        var chains = Chains(rails);
        rep.Chains = chains.Count;
        foreach (var chain in chains)
        {
            var n = chain.Count;
            var z = chain.Select(p => p.Height).ToArray();
            var s = new double[n];
            for (var q = 1; q < n; q++) s[q] = s[q - 1] + M.Hypot(chain[q].X - chain[q - 1].X, chain[q].Y - chain[q - 1].Y);
            for (var q = 1; q < n; q++) if (z[q] >= deckZ && z[q - 1] >= deckZ) rep.DeckBefore += s[q] - s[q - 1];
            foreach (var k in Valleys(n, z, s, deckZ))
            {
                var info = new Valley(M.Round(chain[k.I].X), M.Round(chain[k.I].Y), M.Round(chain[k.To].X), M.Round(chain[k.To].Y), M.Round(k.Length), null);
                if (k.Length > maxValley) { rep.Blocked.Add(info with { Reason = "te lang" }); continue; }
                string? reason = null;
                for (var q = k.I; q <= k.J && reason is null; q++)
                {
                    var at = chain[q];
                    if (pins is not null && pins.Any(p => M.Hypot(p.X - at.X, p.Y - at.Y) < p.R)) reason = "perron of overweg";
                    if (reason is null && obstacle is not null)
                    {
                        var m = Math.Max(1, Math.Ceiling((s[q + 1] - s[q]) / 6));
                        for (var u = 0; u < m && reason is null; u++)
                        {
                            var t = u / m;
                            reason = obstacle(at.X + (chain[q + 1].X - at.X) * t, at.Y + (chain[q + 1].Y - at.Y) * t);
                        }
                    }
                }
                if (reason is not null) { rep.Blocked.Add(info with { Reason = reason }); continue; }
                rep.Filled.Add(info);
                if (dry) continue;
                // the line runs from the top on one side to the top on the other
                int pl = k.From, pr = k.To;
                while (pl > 0 && z[pl - 1] >= z[pl] && s[k.From] - s[pl - 1] <= ReachTop) pl--;
                while (pr < n - 1 && z[pr + 1] >= z[pr] && s[pr + 1] - s[k.To] <= ReachTop) pr++;
                for (var q = pl; q <= pr; q++)
                {
                    var t = (s[q] - s[pl]) / (s[pr] - s[pl]);
                    var nz = M.Round((z[pl] + (z[pr] - z[pl]) * t) * 100) / 100;
                    if (nz <= z[q]) continue;
                    foreach (var (rz, i) in chain[q].Refs) rz[i] = Math.Max(rz[i], nz);
                    z[q] = nz;
                }
            }
            for (var q = 1; q < n; q++) if (z[q] >= deckZ && z[q - 1] >= deckZ) rep.DeckAfter += s[q] - s[q - 1];
        }
        rep.DeckBefore = M.Round(rep.DeckBefore);
        rep.DeckAfter = M.Round(rep.DeckAfter);
        return rep;
    }

    /// <summary>The points under a continuous piece of deck that get a pier.</summary>
    public static List<int> PierSpots(double[][] pts, Func<int, bool>? blocked = null, Func<int, bool>? low = null, double start = 7)
    {
        var spots = new List<int>();
        double acc = start, freeAcc = 0;
        var free = -1;
        var onRoad = false;
        for (var i = 1; i < pts.Length; i++)
        {
            acc += M.Hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
            if (low?.Invoke(i) == true) { free = -1; onRoad = false; continue; }
            if (blocked?.Invoke(i) == true)
            {
                if (!onRoad && free >= 0 && freeAcc >= PierAbut && (spots.Count == 0 || spots[^1] != free)) { spots.Add(free); acc -= freeAcc; }
                onRoad = true;
                free = -1;
                continue;
            }
            if (acc >= PierSpacing || (onRoad && acc >= PierAbut)) { spots.Add(i); acc = 0; }
            onRoad = false;
            free = i;
            freeAcc = acc;
        }
        return spots;
    }
}
