namespace Gde.WorldBuilder.City;

/// <summary>splitMeta of game/js/poisections.js and poiLayers of scripts/world/poilagen.mjs.</summary>
internal static class CityPois
{
    private static bool IsPoint(object? o) =>
        o is Row r && r.Get("x") is double x && double.IsFinite(x) && r.Get("y") is double y && double.IsFinite(y);

    private static bool IsPointList(object? v) => v is List<object?> { Count: > 0 } l && l.All(IsPoint);

    private static bool IsPointMap(object? v) => v is Row { Count: > 0 } r && r.Values.All(l => l is List<object?> list && list.All(IsPoint));

    private static List<(string Name, List<object?> Items, bool Single)> ListsOf(string key, object? v)
    {
        if (IsPointList(v)) return [(key, (List<object?>)v!, false)];
        if (IsPoint(v)) return [(key, [v], true)];
        if (IsPointMap(v)) return ((Row)v!).Select(p => ($"{key}.{p.Key}", (List<object?>)p.Value!, false)).ToList();
        return [];
    }

    /// <summary>The meta without its point lists, and the points as rows of the tile they lie in.</summary>
    public static (Row Meta, OrderedDictionary<string, List<object?>> Rows) Split(Row meta, Func<double, double, string> tileKeyOf, Func<string, bool> canHold)
    {
        var slim = new Row(StringComparer.Ordinal);
        var rows = new OrderedDictionary<string, List<object?>>(StringComparer.Ordinal);
        var rest = new List<object?>();
        var lists = new Row(StringComparer.Ordinal);
        foreach (var (key, value) in meta)
        {
            var found = ListsOf(key, value);
            if (found.Count == 0) { slim[key] = value; continue; }
            if (IsPointMap(value)) slim[key] = null;
            foreach (var (name, items, single) in found)
            {
                lists[name] = (double)(single ? -1 : items.Count);
                for (var n = 0; n < items.Count; n++)
                {
                    var item = (Row)items[n]!;
                    if (item.ContainsKey("_l") || item.ContainsKey("_n")) throw new InvalidDataException($"poisections: {name} has a field called _l or _n");
                    var row = new Row(StringComparer.Ordinal) { ["_l"] = name, ["_n"] = (double)(single ? -1 : n) };
                    foreach (var (k, v) in item) row[k] = v;
                    var tile = tileKeyOf((double)item["x"]!, (double)item["y"]!);
                    if (!canHold(tile)) { rest.Add(row); continue; }
                    if (!rows.TryGetValue(tile, out var list)) rows[tile] = list = [];
                    list.Add(row);
                }
            }
        }
        slim["poiLists"] = lists;
        if (rest.Count > 0) slim["poiRest"] = rest;
        return (slim, rows);
    }

    /// <summary>Per layer which tiles carry it, for the index.</summary>
    public static Row Layers(Row slim, OrderedDictionary<string, List<object?>> rows)
    {
        var layers = new Row(StringComparer.Ordinal);
        var seen = new Dictionary<string, HashSet<string>>(StringComparer.Ordinal);
        foreach (var name in ((Row)slim["poiLists"]!).Keys)
        {
            layers[name] = new Row { ["n"] = 0.0, ["rest"] = 0.0, ["tiles"] = null };
            seen[name] = new(StringComparer.Ordinal);
        }
        void Count(object? row, string field)
        {
            var layer = (Row)layers[((Row)row!).Str("_l")!]!;
            layer[field] = (double)layer[field]! + 1;
        }
        foreach (var (key, list) in rows)
            foreach (Row row in list.Cast<Row>())
            {
                seen[row.Str("_l")!].Add(key);
                Count(row, "n");
            }
        var rest = slim.Get("poiRest") as List<object?> ?? [];
        foreach (var row in rest) Count(row, "rest");
        foreach (var (name, tiles) in seen) ((Row)layers[name]!)["tiles"] = tiles.Order(StringComparer.Ordinal).Cast<object?>().ToList();
        return new Row { ["layers"] = layers, ["rest"] = (double)rest.Count };
    }
}
