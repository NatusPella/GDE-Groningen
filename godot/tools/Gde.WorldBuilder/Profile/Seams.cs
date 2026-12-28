namespace Gde.WorldBuilder.Profile;

/// <summary>What the builders use of scripts/world/road_seams.mjs; the seam audit itself is a report and stays in JavaScript.</summary>
internal static class Seams
{
    /// <summary>road_facades.mjs cuts a way in parts (the later ones carry sp): the whole way of a row is all its parts.</summary>
    public static Func<Row, List<Row>> WholeWay(IReadOnlyList<Row> roads)
    {
        var cut = new Dictionary<object, List<Row>>();
        foreach (var r in roads) if (Js.Truthy(r.Get("sp")) && r.Get("osm") is { } osm) cut.TryAdd(osm, []);
        foreach (var r in roads) if (r.Get("osm") is { } osm && cut.TryGetValue(osm, out var parts)) parts.Add(r);
        return r => r.Get("osm") is { } osm && cut.TryGetValue(osm, out var parts) ? parts : [r];
    }
}
