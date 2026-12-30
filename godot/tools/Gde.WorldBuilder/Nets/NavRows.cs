namespace Gde.WorldBuilder.Nets;

/// <summary>
/// The build half of game/js/navgraph.js: one edge per road segment with its access mask, and the main roads as chains
/// between junctions for the global layer.
/// </summary>
internal static class NavRows
{
    public const int Foot = 1, Bike = 2, Car = 4, Bus = 8;

    public static double AccessOf(Row road)
    {
        if (road.Dbl("acc") is { } given) return given;
        if (Js.Truthy(road.Get("busOnly"))) return Bus;
        var (cat, type) = (road.Str("cat"), road.Str("type"));
        if (cat == "cycle") return Bike;
        if (cat == "foot") return type == "pedestrian" ? Foot | Bike : Foot;
        if (type is "motorway" or "motorway_link" or "trunk" or "trunk_link") return Car | Bus;
        return Foot | Bike | Car | Bus;
    }

    private static List<object?> Point(object? p)
    {
        var list = (List<object?>)p!;
        return [list[0], list[1]];
    }

    public static List<Row> Edges(IReadOnlyList<Row> roads)
    {
        var rows = new List<Row>();
        for (var i = 0; i < roads.Count; i++)
        {
            var r = roads[i];
            var access = AccessOf(r);
            var points = (List<object?>)r["pts"]!;
            for (var s = 0; s < points.Count - 1; s++)
            {
                List<object?> a = Point(points[s]), b = Point(points[s + 1]);
                var length = JsMath.Hypot((double)b[0]! - (double)a[0]!, (double)b[1]! - (double)a[1]!);
                if (length < 0.05) continue;
                rows.Add(new Row
                {
                    ["g"] = (double)i, ["s"] = (double)s, ["a"] = a, ["b"] = b, ["len"] = length,
                    ["spd"] = Js.Truthy(r.Get("speed")) ? r.Get("speed") : 8.0, ["cls"] = r.Get("cat"),
                    ["ow"] = Js.Truthy(r.Get("oneway")) ? 1.0 : 0.0, ["acc"] = access,
                    ["br"] = Js.Truthy(r.Get("bridge")) ? 1.0 : 0.0, ["z"] = Js.Truthy(r.Get("z")) ? 1.0 : 0.0,
                });
            }
        }
        return rows;
    }

    // roadgraph.js KIND_OF_TYPE
    private static readonly Dictionary<string, int> KindOfType = new(StringComparer.Ordinal)
    {
        ["motorway"] = 1, ["motorway_link"] = 2, ["trunk"] = 3, ["trunk_link"] = 2, ["primary"] = 3, ["primary_link"] = 2,
        ["secondary"] = 4, ["secondary_link"] = 2, ["tertiary"] = 5, ["tertiary_link"] = 2, ["unclassified"] = 6,
        ["residential"] = 7, ["living_street"] = 7,
    };

    /// <summary>encodeRoadNet of roadgraph.js: per car road [kind, width in dm, flags, then steps in decimetres].</summary>
    public static List<List<object?>> RoadNet(IEnumerable<Row> roads)
    {
        var result = new List<List<object?>>();
        foreach (var r in roads)
        {
            var points = (List<object?>)r["pts"]!;
            if (r.Str("type") is not { } type || !KindOfType.TryGetValue(type, out var kind) || points.Count < 2) continue;
            var width = r.Dbl("width") is { } w && w != 0 ? w : 5;
            var entry = new List<object?>
            {
                (double)kind, JsMath.Round(width * 10),
                (double)((Js.Truthy(r.Get("oneway")) ? 1 : 0) | (Js.Truthy(r.Get("bridge")) ? 2 : 0)),
            };
            double px = 0, py = 0;
            foreach (List<object?> p in points.Cast<List<object?>>())
            {
                double x = JsMath.Round((double)p[0]! * 10), y = JsMath.Round((double)p[1]! * 10);
                entry.Add(x - px);
                entry.Add(y - py);
                (px, py) = (x, y);
            }
            result.Add(entry);
        }
        return result;
    }

    private static (double, double) NodeKey(object? p)
    {
        var list = (List<object?>)p!;
        return (JsMath.Round((double)list[0]! * 10), JsMath.Round((double)list[1]! * 10));
    }

    public static List<Row> GlobalChains(IReadOnlyList<Row> roads, string category = "major")
    {
        var rows = Edges([.. roads.Where(r => r.Str("cat") == category)]);
        var degree = new Dictionary<(double, double), int>();
        foreach (var e in rows)
            foreach (var end in (object?[])[e["a"], e["b"]])
                degree[NodeKey(end)] = degree.GetValueOrDefault(NodeKey(end)) + 1;
        var chains = new List<Row>();
        foreach (var list in rows.GroupBy(e => (double)e["g"]!))
        {
            Row? current = null;
            foreach (var e in list.OrderBy(e => (double)e["s"]!))
            {
                current ??= new Row
                {
                    ["pts"] = new List<object?> { e["a"] }, ["len"] = 0.0, ["spd"] = e["spd"], ["ow"] = e["ow"], ["acc"] = e["acc"],
                };
                ((List<object?>)current["pts"]!).Add(e["b"]);
                current["len"] = (double)current["len"]! + (double)e["len"]!;
                if (degree[NodeKey(e["b"])] != 2)
                {
                    chains.Add(current);
                    current = null;
                }
            }
            if (current is not null) chains.Add(current);
        }
        return [.. chains.Select(c =>
        {
            var points = (List<object?>)c["pts"]!;
            return new Row { ["a"] = points[0], ["b"] = points[^1], ["p"] = points, ["len"] = c["len"], ["spd"] = c["spd"], ["ow"] = c["ow"], ["acc"] = c["acc"] };
        })];
    }
}
