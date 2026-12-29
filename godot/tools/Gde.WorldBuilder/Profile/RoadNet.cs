namespace Gde.WorldBuilder.Profile;

internal sealed class Node
{
    public int Id;
    public double X, Y;
    public readonly List<(Way R, int I)> Roads = [];
}

internal sealed class Network
{
    public readonly List<Node> Ids = [];
    public readonly Dictionary<Way, int[]> Of = [];
    public readonly List<(double X, double Y, (Way R, int I) Up, (Way R, int I) Lo)> Bumps = [];
}

/// <summary>A place two ways cross in plan: a's segment I at T, b's segment J at U.</summary>
internal readonly record struct Crossing(Way A, int I, double T, Way B, int J, double U, double X, double Y);

/// <summary>The vertical design rules of game/js/roadprofile.js and the network they apply to.</summary>
internal static class RoadNet
{
    private static readonly Dictionary<string, double> MaxGrade = new(StringComparer.Ordinal)
    {
        ["motorway"] = 0.04, ["trunk"] = 0.05, ["primary"] = 0.05, ["secondary"] = 0.06, ["tertiary"] = 0.07,
        ["motorway_link"] = 0.06, ["trunk_link"] = 0.06, ["primary_link"] = 0.06, ["secondary_link"] = 0.07, ["tertiary_link"] = 0.07,
        ["residential"] = 0.08, ["unclassified"] = 0.08, ["living_street"] = 0.08, ["service"] = 0.1, ["track"] = 0.1, ["busway"] = 0.06,
        ["pedestrian"] = 0.08, ["cycleway"] = 0.06, ["footway"] = 0.08, ["path"] = 0.08, ["bridleway"] = 0.08,
    };

    public const double GradeTol = 0.006;

    private static readonly Dictionary<string, double> MinRadius = new(StringComparer.Ordinal)
    {
        ["motorway"] = 1000, ["trunk"] = 600, ["primary"] = 400, ["motorway_link"] = 300, ["trunk_link"] = 300, ["primary_link"] = 300,
        ["cycleway"] = 60, ["footway"] = 30, ["path"] = 30, ["pedestrian"] = 30, ["bridleway"] = 30, ["steps"] = 1,
    };

    private const double DefaultRadius = 300, ClearRoad = 4.6, ClearMotorway = 4.8, ClearCycle = 2.5, ClearRail = 6.0, Deck = 1.0;

    public static double GradeLimit(Way r) => MaxGrade.TryGetValue(r.Type, out var g) ? g : r.Cat == "foot" ? double.PositiveInfinity : 0.08;
    public static double RadiusMin(Way r) => MinRadius.TryGetValue(r.Type, out var v) ? v : DefaultRadius;

    public static double ClearanceUnder(Way lower) =>
        lower.Rail ? ClearRail + Deck
        : lower.Type == "motorway" ? ClearMotorway + Deck
        : lower.Cat is "cycle" or "foot" ? ClearCycle + Deck
        : ClearRoad + Deck;

    public static bool IsCar(string cat) => cat is "major" or "normal" or "minor";
    public static double NodeKey(double[] p) => M.Round(p[0] * 100) * 1e7 + M.Round(p[1] * 100);

    public static int GradeOrder(Way r) =>
        r.Rail ? r.Order : r.Layer != 0 ? Math.Sign(r.Layer) : (r.Bridge ? 1 : 0) - (r.Tunnel ? 1 : 0);

    public static double ZAlong(Way r, int i, double t)
    {
        var z = r.Z;
        if (z is null) return 0;
        return i >= 0 && i + 1 < z.Length ? z[i] + (z[i + 1] - z[i]) * t : double.NaN;
    }

    public static Network Build(IReadOnlyList<Way> roads)
    {
        var at = new OrderedDictionary<double, List<(Way R, int I)>>();
        foreach (var r in roads)
        {
            var pts = r.Pts;
            for (var i = 0; i < pts.Length; i++)
            {
                var k = NodeKey(pts[i]);
                if (!at.TryGetValue(k, out var l)) at[k] = l = [];
                l.Add((r, i));
            }
        }
        var net = new Network();
        var nodes = new Dictionary<(double, int?), Node>();
        foreach (var r in roads) net.Of[r] = new int[r.Pts.Length];
        foreach (var (k, list) in at)
        {
            var order = list.Select(e => GradeOrder(e.R)).ToList();
            int top = order.Max(), bottom = order.Min();
            var over = top > 0 && top > bottom
                ? list.Where((e, q) => order[q] == top && e.I > 0 && e.I < e.R.Pts.Length - 1 && e.R.Layer > 0).ToList()
                : [];
            var groups = new OrderedDictionary<int, List<(Way R, int I)>>();
            if (over.Count == 0) groups[0] = list;
            else
                for (var q = 0; q < list.Count; q++)
                {
                    if (!groups.TryGetValue(order[q], out var g)) groups[order[q]] = g = [];
                    g.Add(list[q]);
                }
            var (r0, i0) = list[0];
            foreach (var (suffix, entries) in groups)
            {
                var kk = (k, over.Count == 0 ? (int?)null : suffix);
                if (!nodes.TryGetValue(kk, out var n))
                {
                    n = new Node { Id = net.Ids.Count, X = r0.Pts[i0][0], Y = r0.Pts[i0][1] };
                    nodes[kk] = n;
                    net.Ids.Add(n);
                }
                foreach (var (r, i) in entries) { n.Roads.Add((r, i)); net.Of[r][i] = n.Id; }
            }
            if (over.Count > 0) net.Bumps.Add((r0.Pts[i0][0], r0.Pts[i0][1], over[0], list.Where((_, q) => order[q] == bottom).First()));
        }
        return net;
    }

    public static List<Crossing> BumpCrossings(Network net)
    {
        static (int, double) Seg(Way r, int i) => i >= r.Pts.Length - 1 ? (Math.Max(0, r.Pts.Length - 2), 1) : (i, 0);
        return net.Bumps.Select(b =>
        {
            var (ai, at) = Seg(b.Up.R, b.Up.I);
            var (bi, bt) = Seg(b.Lo.R, b.Lo.I);
            return new Crossing(b.Up.R, ai, at, b.Lo.R, bi, bt, b.X, b.Y);
        }).ToList();
    }

    /// <summary>The connected network of every road with a profile.</summary>
    public static OrderedDictionary<Way, int> ProfiledNetworks(IReadOnlyList<Way> roads, Network? net = null)
    {
        net ??= Build(roads);
        var parent = new int[net.Ids.Count];
        for (var i = 0; i < parent.Length; i++) parent[i] = i;
        int Find(int i) { while (parent[i] != i) i = parent[i] = parent[parent[i]]; return i; }
        foreach (var r in roads)
        {
            if (r.Z is null) continue;
            var a = net.Of[r];
            for (var i = 1; i < a.Length; i++) { int x = Find(a[0]), y = Find(a[i]); if (x != y) parent[x] = y; }
        }
        var comp = new OrderedDictionary<Way, int>();
        var ids = new Dictionary<int, int>();
        foreach (var r in roads)
        {
            if (r.Z is null) continue;
            var root = Find(net.Of[r][0]);
            if (!ids.TryGetValue(root, out var id)) ids[root] = id = ids.Count;
            comp[r] = id;
        }
        return comp;
    }

    private static (double T, double U)? SegHit(double[] a, double[] b, double[] c, double[] d)
    {
        double rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1];
        var den = rx * sy - ry * sx;
        if (Math.Abs(den) < 1e-9) return null;
        double qx = c[0] - a[0], qy = c[1] - a[1];
        double t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den;
        return t > 0 && t < 1 && u > 0 && u < 1 ? (t, u) : null;
    }

    /// <summary>Every place two items cross in plan without a shared vertex.</summary>
    public static List<Crossing> PlanCrossings(IReadOnlyList<Way> items, Func<Way, Way, bool>? filter = null)
    {
        var grid = new Cells<(int Item, int Seg)>(48);
        for (var ri = 0; ri < items.Count; ri++)
        {
            var p = items[ri].Pts;
            for (var i = 0; i < p.Length - 1; i++)
                grid.AddBox(Math.Min(p[i][0], p[i + 1][0]), Math.Min(p[i][1], p[i + 1][1]),
                    Math.Max(p[i][0], p[i + 1][0]), Math.Max(p[i][1], p[i + 1][1]), (ri, i));
        }
        var hits = new List<Crossing>();
        var seen = new HashSet<(int, int, int, int)>();
        foreach (var c in grid.Map.Values)
            for (var p = 0; p < c.Count; p++)
                for (var q = p + 1; q < c.Count; q++)
                {
                    int ia = c[p].Item, sa = c[p].Seg, ib = c[q].Item, sb = c[q].Seg;
                    if (ia == ib) continue;
                    if (ia > ib) { (ia, ib) = (ib, ia); (sa, sb) = (sb, sa); }
                    Way a = items[ia], b = items[ib];
                    if (filter is not null && !filter(a, b)) continue;
                    if (!seen.Add((ia, sa, ib, sb))) continue;
                    double[] pa = a.Pts[sa], pb = a.Pts[sa + 1], pc = b.Pts[sb], pd = b.Pts[sb + 1];
                    double ka = NodeKey(pa), kb = NodeKey(pb), kc = NodeKey(pc), kd = NodeKey(pd);
                    if (ka == kc || ka == kd || kb == kc || kb == kd) continue;
                    if (SegHit(pa, pb, pc, pd) is not { } h) continue;
                    hits.Add(new Crossing(a, sa, h.T, b, sb, h.U, pa[0] + (pb[0] - pa[0]) * h.T, pa[1] + (pb[1] - pa[1]) * h.T));
                }
        return hits;
    }

    public static double RibbonHalf(Way r) => r.Width / 2 + (IsCar(r.Cat) ? 1.8 : 0.3);

    /// <summary>Grade and vertical curve per vertex of a profiled road; segments under 2 m are left out.</summary>
    public static List<(int I, double G, double R, double Dg)> ProfileStats(Way r, double minLen = 2)
    {
        var p = r.Pts;
        var z = r.Z;
        var stats = new List<(int I, double G, double R, double Dg)>();
        if (z is null) return stats;
        var s = new double[p.Length];
        for (var i = 1; i < p.Length; i++) s[i] = s[i - 1] + M.Hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
        var lengths = new List<double>();
        for (var i = 0; i < p.Length - 1; i++)
        {
            var len = s[i + 1] - s[i];
            if (len < minLen) continue;
            stats.Add((i, (z[i + 1] - z[i]) / len, 0, 0));
            lengths.Add(len);
        }
        for (var k = 1; k < stats.Count; k++)
        {
            var dg = Math.Abs(stats[k].G - stats[k - 1].G);
            stats[k] = (stats[k].I, stats[k].G, dg > 1e-4 ? (lengths[k - 1] + lengths[k]) / 2 / dg : double.PositiveInfinity, dg);
        }
        if (stats.Count > 0) stats[0] = (stats[0].I, stats[0].G, double.PositiveInfinity, 0);
        return stats;
    }

    // what a segment is built as: ground, deck, embankment, cutting, tunnel
    public const int Ground = 0, DeckSeg = 1, EmbankmentSeg = 2, CuttingSeg = 3, TunnelSeg = 4;
    private const double Raised = 0.3, Cut = 0.07;

    public static double[] SegmentStructures(bool tunnel, bool bridge, double[] z, int points)
    {
        var st = new double[Math.Max(0, points - 1)];
        for (var i = 0; i < st.Length; i++)
        {
            double za = z[i], zb = z[i + 1], hi = Math.Max(za, zb), lo = Math.Min(za, zb);
            st[i] = tunnel && !bridge && lo < -Raised ? TunnelSeg
                : hi > Raised ? bridge ? DeckSeg : EmbankmentSeg
                : lo < -Cut ? CuttingSeg : Ground;
        }
        return st;
    }

    /// <summary>The heights rows of a map's roads: network, profile, structure and grade order per segment.</summary>
    public static OrderedDictionary<Way, Row> HeightRows(IReadOnlyList<Way> roads)
    {
        var comp = ProfiledNetworks(roads);
        var rows = new OrderedDictionary<Way, Row>();
        foreach (var r in roads)
        {
            var z = r.Z;
            if (z is null) continue;
            double o = GradeOrder(r);
            var st = SegmentStructures(r.Tunnel, r.Bridge, z, r.Pts.Length);
            rows[r] = new Row { ["pnet"] = (double)comp[r], ["z"] = z, ["st"] = st, ["ly"] = st.Select(_ => o).ToArray() };
        }
        return rows;
    }
}
