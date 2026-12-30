using System.Text;
using Gde.WorldBuilder.City;

namespace Gde.WorldBuilder.Province;

/// <summary>
/// The city's tiles (pack_tiles.mjs): stad.json, the layers the province build gives for the city's tiles, the whole
/// ways with their profiles, the handwork, and the packing into index.json and its packs.
/// </summary>
internal static class CityStage
{
    public static void Write(string root, string province, string output, Action<string> log)
    {
        var stad = (Row)VerifyCity.Typed(Json.Parse(File.ReadAllBytes(DataFiles.Game(root, "stad.json"))))!;
        if (stad.Str("format") != "stad-1") throw new InvalidDataException("stad.json is not of format stad-1");
        var mask = (Row)stad["cover"]!;
        var keys = ((List<object?>)stad["tiles"]!).Cast<string>().ToHashSet(StringComparer.Ordinal);
        var data = new Row(StringComparer.Ordinal);
        foreach (var (key, value) in stad)
            if (key is not ("format" or "fromOsm" or "tiles" or "cover")) data[key] = value;

        // the whole ways of every pack without doubles (stad_wegen.mjs collector)
        var roads = new List<object?>();
        var lights = new List<object?>();
        var elements = new List<object?>();
        var seenRoad = new HashSet<(object?, double, double)>();
        var seenLight = new HashSet<(double, double)>();
        var seenElement = new HashSet<(string, object?)>();
        void Collect(List<Derive.PackFeature> feats, List<Row> packLights, List<Row> packElements)
        {
            foreach (var f in feats)
            {
                if (f.Kind != "roads") continue;
                var first = Js.Points(f.Row["pts"])[0];
                var added = seenRoad.Add((f.Row.Get("osm"), first[0], first[1]));
                if (!added && f.Row.ContainsKey("osm")) continue;
                roads.Add(f.Row);
            }
            foreach (var l in packLights)
                if (seenLight.Add(((double)l["x"]!, (double)l["y"]!))) lights.Add(l);
            foreach (var el in packElements)
            {
                var tags = el.Get("tags") as Row;
                if (!Js.Truthy(tags?.Get("railway")) && tags.Str("public_transport") != "platform") continue;
                if (seenElement.Add((el.Str("type")!, el.Get("id")))) elements.Add(el);
            }
        }

        var sources = new Sources(root, province, null, [], false, true, false);
        var built = ProvinceBuild.Run(sources, new HashSet<string>(), log, new CityMode(keys, Collect));

        var cover = City.CityCover.FromMask(mask);
        var sections = new Dictionary<int, List<Row>> { [1] = [], [3] = [], [4] = [], [5] = [], [7] = [] };
        foreach (var blob in built.Blobs.Values)
            foreach (var section in Gdt.Decode(blob.Bytes).Sections)
                if (section.Rows is not null && sections.TryGetValue(section.Type, out var list))
                    list.AddRange(section.Rows.Cast<Row>().Select(r => (Row)VerifyCity.Typed(r)!));
        var hand = ((data.Get("buildings") as List<object?>) ?? []).Cast<Row>().Where(CityTidy.IsHandBuilding).ToList();
        var layers = CityBuild.Layers(sections[1], sections[3], sections[4], sections[5], sections[7], hand, cover.Inside);

        // through JSON, so the point lists have the shape the city code reads
        var whole = Json.Parse(Encoding.UTF8.GetBytes(Js.Stringify(new Row { ["roads"] = roads, ["lights"] = lights, ["elements"] = elements })));
        CityBuild.Assemble(data, layers, (Row)VerifyCity.Typed(whole)!, DataFiles.Load(root), mask);
        log($"  city: {keys.Count} tiles, {roads.Count} whole ways");

        var packed = CityPack.FromJson(Encoding.UTF8.GetBytes(Js.Stringify(data)), root, Path.Combine(root, "data", "world"));
        CityPack.Write(output, packed);
    }
}
