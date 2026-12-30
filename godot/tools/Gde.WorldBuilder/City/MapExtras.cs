using Gde.WorldBuilder.Derive;
namespace Gde.WorldBuilder.City;

/// <summary>
/// The handwork of mapextras.json on the city (game/js/mapdata.js applyMapExtras): extra buildings, patches, height
/// fixes, bus roads and lanes, fuel and padel places and the sights the game modules add.
/// </summary>
internal static class MapExtras
{
    private const string Store = "Bouwpakhuis", OldStore = "EIKEA";

    private static double[][] Pts(Row r) => (double[][])r["pts"]!;
    private static List<Row> Rows(object? v) => v switch
    {
        List<Row> rows => rows,
        List<object?> list => list.Cast<Row>().ToList(),
        _ => [],
    };

    private static void Assign(Row target, Row source)
    {
        foreach (var (key, value) in source) target[key] = value;
    }

    private static (double, double) Key(double[] p) => (JsMath.Round(p[0] * 100) + 0.0, JsMath.Round(p[1] * 100) + 0.0);

    private static double Area(double[][] p)
    {
        double a = 0;
        for (var i = 0; i < p.Length; i++)
        {
            double[] u = p[i], v = p[(i + 1) % p.Length];
            a += u[0] * v[1] - v[0] * u[1];
        }
        return Math.Abs(a / 2);
    }

    /// <param name="sights">godot/data-src/city/landmarks.json: the map points of herosteden_markers.js and stad3places.js.</param>
    public static void Apply(Row data, Row? extras, Row sights)
    {
        if (extras is null) return;
        data["passageWays"] = Rows(extras.Get("passages"));
        var buildings = Rows(data["buildings"]).ToList();
        foreach (var b in Rows(extras.Get("buildings"))) buildings.Add(new Row(b, StringComparer.Ordinal));
        // every footprint's bounds once (patches never move a footprint)
        var bounds = buildings.Select(b => Geo2.Bounds(Pts(b))).ToArray();
        foreach (var patch in Rows(extras.Get("buildingPatches")))
        {
            var set = (Row)patch["set"]!;
            if (patch.Get("bounds") is double[] pb)
            {
                for (var i = 0; i < buildings.Count; i++)
                {
                    var b = buildings[i];
                    if (b.Has("landmark") || Pts(b).Length < 3) continue;
                    var q = bounds[i];
                    if (Math.Abs(q[0] - pb[0]) < 0.6 && Math.Abs(q[1] - pb[1]) < 0.6 && Math.Abs(q[2] - pb[2]) < 0.6 && Math.Abs(q[3] - pb[3]) < 0.6) Assign(b, set);
                }
                continue;
            }
            if (patch.Has("landmark"))
            {
                foreach (var b in buildings) if (Equals(b.Get("landmark"), patch["landmark"])) Assign(b, set);
                continue;
            }
            var at = (double[])patch["at"]!;
            double x = at[0], y = at[1], smallest = double.PositiveInfinity;
            Row? best = null;
            for (var i = 0; i < buildings.Count; i++)
            {
                var p = Pts(buildings[i]);
                var q = bounds[i];
                if (p.Length < 3 || x < q[0] || x > q[2] || y < q[1] || y > q[3] || !Geo2.InRing(x, y, p)) continue;
                var a = Area(p);
                if (a < smallest) { smallest = a; best = buildings[i]; }
            }
            if (best is not null) Assign(best, set);
        }
        buildings = buildings.Where(b => !b.Has("remove")).ToList();
        data["buildings"] = buildings;
        var roads = Rows(data["roads"]).ToList();
        data["roads"] = roads;
        // roadPatches [{ osm, set }]: fields of the way with that OSM id (the real width of an alley, #284)
        var patches = Rows(extras.Get("roadPatches"));
        if (patches.Count > 0)
        {
            var by = new Dictionary<object, Row>();
            foreach (var p in patches) if (p.Get("osm") is { } osm) by[osm] = (Row)p["set"]!;
            foreach (var r in roads) if (r.Get("osm") is { } osm && by.TryGetValue(osm, out var set)) Assign(r, set);
        }

        var at2 = new Dictionary<(double, double), List<(Row Road, int I)>>();
        foreach (var r in roads)
        {
            var p = Pts(r);
            for (var i = 0; i < p.Length; i++)
            {
                var key = Key(p[i]);
                if (!at2.TryGetValue(key, out var list)) at2[key] = list = [];
                list.Add((r, i));
            }
        }
        // height fixes on profiled ways: every road with a height profile through that vertex takes z there
        foreach (var fix in Rows(extras.Get("roadZ")))
            if (at2.TryGetValue(Key((double[])fix["at"]!), out var list))
                foreach (var (road, i) in list)
                    if (road.Get("z") is double[] z) z[i] = (double)fix["z"]!;
        // roads sharing the consecutive vertices a -> b
        List<(Row Road, bool Same)> Along(double[] a, double[] b)
        {
            var res = new List<(Row, bool)>();
            if (!at2.TryGetValue(Key(a), out var list)) return res;
            var kb = Key(b);
            foreach (var (r, j) in list)
            {
                var p = Pts(r);
                if (j + 1 < p.Length && Key(p[j + 1]) == kb) res.Add((r, true));
                else if (j - 1 >= 0 && j - 1 < p.Length && Key(p[j - 1]) == kb) res.Add((r, false));
            }
            return res;
        }
        static bool Path(Row r) => r.Str("cat") is "foot" or "cycle";

        foreach (var br in Rows(extras.Get("busRoads")))
        {
            var p = Pts(br);
            var hits = new HashSet<Row>(ReferenceEqualityComparer.Instance);
            for (var i = 0; i < p.Length - 1; i++)
                foreach (var (road, _) in Along(p[i], p[i + 1]))
                    if (!Path(road)) hits.Add(road);
            if (hits.Count > 0)
            {
                foreach (var r in hits) r["busOnly"] = true;
                continue;
            }
            var row = new Row
            {
                ["pts"] = p.Select(q => (double[])q.Clone()).ToArray(), ["type"] = "busway", ["cat"] = "normal",
                ["width"] = br.Has("width") ? br["width"] : 6.5, ["speed"] = 11.0, ["oneway"] = br.Has("oneway"),
                ["roundabout"] = false, ["name"] = br.Has("name") ? br["name"] : "", ["bridge"] = br.Has("bridge"), ["busOnly"] = true,
            };
            if (br.Get("z") is double[] bz && bz.Length == p.Length) row["z"] = (double[])bz.Clone();
            roads.Add(row);
        }
        foreach (var lane in Rows(extras.Get("busLanes")))
        {
            var p = Pts(lane);
            for (var i = 0; i < p.Length - 1; i++)
                foreach (var (r, same) in Along(p[i], p[i + 1]))
                {
                    if (Path(r)) continue;
                    if (r.Get("busLane") is not Row l) r["busLane"] = l = new Row { ["fwd"] = false, ["bwd"] = false };
                    if (lane.Has("fwd")) l[same ? "fwd" : "bwd"] = true;
                    if (lane.Has("bwd")) l[same ? "bwd" : "fwd"] = true;
                    if (lane.Has("contra")) r["busContra"] = true;
                    if (!l.Has("fwd") && !l.Has("bwd")) r.Remove("busLane");
                }
        }
        var meta = (Row)data["meta"]!;
        meta["fuel"] = extras.Get("fuel") ?? new List<object?>();
        meta["padel"] = extras.Get("padel") ?? new List<object?>();
        if (meta.Get("landmarks") is not List<object?> landmarks) return;
        bool Named(object? name) => landmarks.Cast<Row>().Any(l => Equals(l.Get("name"), name));
        var store = buildings.FirstOrDefault(b => b.Str("landmark") is Store or OldStore);
        if (store is not null && !Named(Store))
        {
            var p = Pts(store);
            double sx = 0, sy = 0;
            foreach (var q in p) { sx += q[0]; sy += q[1]; }
            landmarks.Add(new Row { ["name"] = Store, ["x"] = sx / p.Length, ["y"] = sy / p.Length, ["kind"] = "store", ["buildingMatched"] = true });
        }
        foreach (var l in Rows(sights.Get("herosteden"))) if (!Named(l.Get("name"))) landmarks.Add(l);
        foreach (var p in Rows(sights.Get("stad3")))
            if (!Named(p.Get("name")))
                landmarks.Add(new Row { ["name"] = p.Get("name"), ["x"] = p.Get("x"), ["y"] = p.Get("y"), ["kind"] = p.Get("kind"), ["buildingMatched"] = true });
    }
}
