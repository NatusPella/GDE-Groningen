using System.Text.RegularExpressions;

namespace Gde.WorldBuilder.Profile;

/// <summary>Nearest point of a polyline with a profile (scripts/world/bridge_audit.mjs nearestOn).</summary>
internal readonly record struct Nearest(double D, int I, double T, bool Cap, double Z, double Ux, double Uy);

internal static class Polyline
{
    public static Nearest? NearestOn(double[][] p, double[]? z, double x, double y)
    {
        Nearest? best = null;
        double At(int i) => z is not null && i < z.Length && !double.IsNaN(z[i]) ? z[i] : 0;
        for (var i = 0; i + 1 < p.Length; i++)
        {
            double[] a = p[i], b = p[i + 1];
            double dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
            var t = l2 > 1e-9 ? M.Clamp01(((x - a[0]) * dx + (y - a[1]) * dy) / l2) : 0;
            var d = M.Hypot(x - a[0] - dx * t, y - a[1] - dy * t);
            if (best is not null && !(d < best.Value.D)) continue;
            var l = M.Hypot(dx, dy);
            if (!(l > 0)) l = 1;
            var cap = (i == 0 && t == 0) || (i + 2 == p.Length && t == 1);
            best = new Nearest(d, i, t, cap, At(i) + (At(i + 1) - At(i)) * t, dx / l, dy / l);
        }
        return best;
    }
}

/// <summary>scripts/world/province_profile.mjs: the height profiles of the roads of a province pack.</summary>
internal static partial class ProvinceProfile
{
    private const double BoezemY = -2.3, BridgeDeckT = 0.5, ShippingClear = 5.25; // waterlevels.js
    public static readonly double ShippingDeckZ = M.Round((ShippingClear + BridgeDeckT + BoezemY + 0.05) * 100) / 100;
    private const double SeparateGap = 1, SeparateStep = 0.3;

    [GeneratedRegex("^(Eemskanaal|Van Starkenborghkanaal|Winschoterdiep|Noord-Willemskanaal|Reitdiep|Lauwers)")]
    private static partial Regex MainWaterways();

    /// <summary>The heights of a piece of a road, from the profile of the whole way; null without one.</summary>
    public static double[]? CutZ(Row row, double[][] pts)
    {
        if (row.Get("z") is not double[] z) return null;
        var whole = (double[][])row["pts"]!;
        return pts.Select(p => M.R2(Polyline.NearestOn(whole, z, p[0], p[1])!.Value.Z)).ToArray();
    }

    public static bool IsFlat(double[]? z) => z is null || z.All(q => Math.Abs(q) < 0.02);

    private static bool Shipping(Row w) => w.Str("name") is { Length: > 0 } name && w.Str("kind") != "meer" && MainWaterways().IsMatch(name);

    /// <summary>The vertices of fixed bridges over shipping water: they have to clear the barges.</summary>
    public static List<Pin> ShippingPins(IReadOnlyList<Way> roads, IEnumerable<Row> waters, double reach = 0.6)
    {
        var polys = waters.Where(Shipping).Select(w =>
        {
            var p = (double[][])w["pts"]!;
            double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
            foreach (var q in p)
            {
                if (q[0] < x0) x0 = q[0];
                if (q[0] > x1) x1 = q[0];
                if (q[1] < y0) y0 = q[1];
                if (q[1] > y1) y1 = q[1];
            }
            return (P: p, X0: x0 - 2, Y0: y0 - 2, X1: x1 + 2, Y1: y1 + 2);
        }).ToList();
        var pins = new List<Pin>();
        if (polys.Count == 0) return pins;
        static bool Inside(double x, double y, double[][] p)
        {
            var c = false;
            for (int i = 0, j = p.Length - 1; i < p.Length; j = i++)
                if (p[i][1] > y != p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
            return c;
        }
        (double, double)[] offsets = [(0, 0), (2, 0), (-2, 0), (0, 2), (0, -2)];
        bool Wet(double x, double y) => polys.Any(q => x >= q.X0 && x <= q.X1 && y >= q.Y0 && y <= q.Y1
            && offsets.Any(o => Inside(x + o.Item1, y + o.Item2, q.P)));
        foreach (var r in roads)
        {
            if (!r.Bridge || r.Movable || r.Tunnel || r.Rail) continue;
            foreach (var p in r.Pts) if (Wet(p[0], p[1])) pins.Add(new Pin(r, p[0], p[1], reach, ShippingDeckZ));
        }
        return pins;
    }

    /// <summary>What a deck spans with room to spare moves 0.3 m along its own line, so the two share no vertex (#1460).</summary>
    public static int SeparateDecks(IReadOnlyList<Way> roads)
    {
        var net = RoadNet.Build(roads);
        var moved = 0;
        foreach (var bump in net.Bumps)
        {
            var (up, iu) = bump.Up;
            var (lo, il) = bump.Lo;
            var zu = up.Z is { } a ? a[iu] : 0;
            var zl = lo.Z is { } b ? b[il] : 0;
            if (!(zu - zl >= SeparateGap) || lo == up) continue;
            var p = lo.Pts;
            var last = p.Length - 1;
            var j = il == 0 ? 1 : il == last ? last - 1 : il + 1;
            double dx = p[j][0] - p[il][0], dy = p[j][1] - p[il][1], len = M.Hypot(dx, dy);
            if (len < 4 * SeparateStep) continue;
            double qx = M.R2(p[il][0] + dx / len * SeparateStep), qy = M.R2(p[il][1] + dy / len * SeparateStep);
            foreach (var (r, i) in net.Ids[net.Of[lo][il]].Roads) { r.Pts[i] = [qx, qy]; moved++; }
        }
        return moved;
    }

    /// <summary>
    /// The height profiles of one pack: rows of kind roads, rails and water. Sets z (and denser pts) on the roads.
    /// Returns roads, profiled, densified, before, after and pins, as the JavaScript does.
    /// </summary>
    public static Row ProfileFeats(IReadOnlyList<Row> roadRows, IReadOnlyList<Row> railRows, IReadOnlyList<Row> waterRows, int passes = 6, bool shipping = true)
    {
        var roads = Way.All(roadRows);
        var data = new RoadData { Roads = roads, Rails = Way.All(railRows, rail: true) };
        // OSM says bridge, tunnel or layer: a flat profile as the prior, which the clearances then lift or sink
        foreach (var r in roads)
            if (r.Z is null && !r.Movable && (r.Bridge || r.Tunnel) && r.Pts.Length >= 2)
            {
                r.Pts = RoadSolver.Densify(r.Pts, RoadSolver.Step);
                r.Z = new double[r.Pts.Length];
            }
        var before = RoadSolver.Audit(data);
        var pins = shipping ? ShippingPins(roads, waterRows) : [];
        var densified = 0;
        for (var p = 0; p < passes; p++)
        {
            var sol = RoadSolver.Solve(data, new SolveOptions { Pins = pins, NoSink = true });
            var (changed, cleared) = RoadSolver.Apply(sol);
            densified += sol.Pts.Count;
            if (changed == 0 && cleared == 0 && sol.Pts.Count == 0) break;
        }
        SeparateDecks(roads);
        var after = RoadSolver.Audit(data);
        return new Row
        {
            ["roads"] = (double)roads.Count, ["profiled"] = (double)roads.Count(r => r.Z is not null), ["densified"] = (double)densified,
            ["before"] = before, ["after"] = after, ["pins"] = (double)pins.Count,
        };
    }

    /// <summary>One profile per bridge over all packs (#1712): <paramref name="seen"/> keeps the first pack's by OSM way.</summary>
    public static int SameProfileAcrossPacks(IEnumerable<Row> roads, Dictionary<object, List<(double[][] Pts, double[] Z)>> seen, double onTol = 0.5)
    {
        var reused = 0;
        foreach (var r in roads)
        {
            if (!r.TryGetValue("osm", out var osm) || r.Get("z") is not double[] rz) continue;
            var pts = (double[][])r["pts"]!;
            if (!(Js.Truthy(r.Get("bridge")) || Js.Truthy(r.Get("tunnel"))) || pts.Length < 2) continue;
            var key = osm ?? "null";
            if (!seen.TryGetValue(key, out var list)) list = [];
            var n = pts.Length;
            var zA = new double?[n];
            foreach (var prev in list)
                for (var i = 0; i < n; i++)
                {
                    if (zA[i] is not null) continue;
                    if (Polyline.NearestOn(prev.Pts, prev.Z, pts[i][0], pts[i][1]) is { } q && q.D <= onTol && !q.Cap) zA[i] = q.Z;
                }
            list.Add((pts, rz));
            seen[key] = list;
            var on = zA.Select(v => v is not null).ToArray();
            if (!on.Any(v => v)) continue;
            var s = new double[n];
            for (var i = 1; i < n; i++) s[i] = s[i - 1] + M.Hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
            double[] z = [.. rz];
            for (var i = 0; i < n; i++) if (on[i]) z[i] = zA[i]!.Value;
            // the runs off the line: fade the step at their inner end to nothing at the way's end
            for (var i = 0; i < n;)
            {
                if (on[i]) { i++; continue; }
                var j = i;
                while (j < n && !on[j]) j++;
                double? dA = i > 0 ? zA[i - 1]!.Value - rz[i - 1] : null, dB = j < n ? zA[j]!.Value - rz[j] : null;
                for (var k = i; k < j; k++)
                {
                    if (dA is { } a && dB is { } b) { var t = (s[k] - s[i - 1]) / Math.Max(1e-6, s[j] - s[i - 1]); z[k] = rz[k] + a * (1 - t) + b * t; }
                    else if (dA is { } a1) z[k] = rz[k] + a1 * (1 - (s[k] - s[i - 1]) / Math.Max(1e-6, s[n - 1] - s[i - 1]));
                    else if (dB is { } b1) z[k] = rz[k] + b1 * (1 - (s[j] - s[k]) / Math.Max(1e-6, s[j]));
                }
                i = j;
            }
            var moved = false;
            for (var k = 0; k < n; k++)
            {
                var v = M.Round(z[k] * 100) / 100;
                if (v != rz[k]) { rz[k] = v; moved = true; }
            }
            if (moved) reused++;
        }
        return reused;
    }
}
