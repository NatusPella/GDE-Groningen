using Gde.WorldBuilder.Derive;
using Gde.WorldBuilder.Profile;

namespace Gde.WorldBuilder.City;

/// <summary>
/// The city's map data (pack_tiles.mjs loadCityDataLaag): stad.json, the layers the province build gives for the city
/// tiles, the whole ways with their profiles, the tidying and the handwork. The province build itself is package P11.
/// </summary>
internal static class CityBuild
{
    /// <summary>The files the city build reads besides the province rows.</summary>
    internal sealed record Files(Row Extras, Row Sights, Row Courts, List<double[]> OldTrees, Row? Municipal, Clearings Clearings);

    private static List<Row> Rows(object? v) => v switch
    {
        List<Row> rows => rows,
        List<object?> list => list.Cast<Row>().ToList(),
        _ => [],
    };

    /// <summary>A list of tree rows [x, y, species, height, flags].</summary>
    public static List<double[]> Trees(object? v) => v switch
    {
        List<double[]> list => list,
        double[][] a => [.. a],
        List<object?> l => l.Cast<double[]>().ToList(),
        _ => [],
    };

    /// <summary>
    /// The layers of the province rows the city takes (stad_laag.mjs): buildings, water, green as rows with "pts",
    /// trees as tile rows ("p", "s", "h", "f"), canopies as tile rows. Only rows inside the cover.
    /// </summary>
    public static Row Layers(IEnumerable<Row> buildings, IEnumerable<Row> water, IEnumerable<Row> green, IEnumerable<Row> trees,
        IEnumerable<Row> canopies, IReadOnlyList<Row> handBuildings, Func<double, double, bool> inside)
    {
        static Row Without(Row row, params string[] keys)
        {
            var copy = new Row(StringComparer.Ordinal);
            foreach (var (k, v) in row) if (!keys.Contains(k)) copy[k] = v;
            return copy;
        }
        bool In(Row r) => CityTidy.InCity((double[][])r["pts"]!, inside);
        var built = buildings.Where(In).Select(r => Without(r, "gid", "g", "passages")).ToList();
        var all = CityTidy.WithHand(built, handBuildings);
        // the canopies go back as buildings with canopy, without a second row of one OSM object
        var seen = new HashSet<object>(all.Where(b => b.Get("osm") is not null).Select(b => b["osm"]!));
        foreach (var c in canopies)
        {
            if (c.Get("pts") is not double[][] { Length: > 2 } || !In(c)) continue;
            var row = Without(c, "gid", "g", "passages");
            row["canopy"] = true;
            if (row.Get("osm") is not { } osm || !seen.Contains(osm)) all.Add(row);
        }
        return new Row
        {
            ["buildings"] = all,
            ["water"] = water.Where(In).Select(r => Without(r, "gid", "g")).ToList(),
            ["green"] = green.Where(In).Select(r => Without(r, "gid", "g")).ToList(),
            ["trees"] = trees.Select(r => (Row: r, P: ((double[][])r["p"]!)[0])).Where(t => inside(t.P[0], t.P[1]))
                .Select(t => new[] { t.P[0], t.P[1], t.Row.Dbl("s") ?? 0, t.Row.Dbl("h") ?? 0, t.Row.Dbl("f") ?? 0 }).ToList(),
        };
    }

    /// <summary>tidyCity of stad_na.mjs on data with the OSM layers in it.</summary>
    public static Row Tidy(Row data, Files files, CityCover? cover)
    {
        var buildings = Rows(data["buildings"]);
        var extraBuildings = Rows(files.Extras.Get("buildings"));
        var before = buildings.Count;
        buildings = CityTidy.DropOverlapped(buildings, [.. buildings.Where(CityTidy.IsHandBuilding), .. extraBuildings]);
        data["buildings"] = buildings;
        var trees = Trees(data.Get("trees"));
        data["trees"] = trees;
        var report = new Row { ["extrasDup"] = (double)(before - buildings.Count), ["courts"] = (double)CityTidy.CutCourts(buildings, files.Courts) };
        report["oldTrees"] = (double)CityTidy.TreeSpecies(trees, files.OldTrees);
        var water = Rows(data.Get("water"));
        var roads = Rows(data.Get("roads"));
        var all = buildings.Concat(extraBuildings).ToList();
        report["treesDropped"] = (double)CityTidy.TreesClear(trees, roads, Rows(data.Get("rails")), all, water, files.Clearings);
        if (files.Municipal is null) return report;
        var municipal = Municipal.Decode(files.Municipal, id => SpeciesIndex(id));
        var furniture = Rows(data.Get("furniture")).ToList();
        data["furniture"] = furniture;
        var index = new WaterIndex(water);
        var filter = Municipal.Filter(roads, all, index.InWater);
        // only inside the city's cover: the overlay tiles outside it do not know the municipal data
        report["gemeente"] = Municipal.Merge(trees, furniture, municipal, (x, y, kind) => (cover?.Inside(x, y) ?? true) && filter(x, y, kind));
        return report;
    }

    private static int? SpeciesIndex(string id)
    {
        try { return Greenery.IndexOf(id); }
        catch (KeyNotFoundException) { return null; }
    }

    /// <summary>
    /// loadCityDataLaag after the province rows: the OSM layers into the data, roads and track with their profiles,
    /// tidying, the handwork and the paths flattened over bus lanes. Changes <paramref name="data"/>.
    /// </summary>
    public static Row Assemble(Row data, Row layers, Row? ways, Files files, Row coverMask)
    {
        var cover = CityCover.FromMask(coverMask);
        var report = new Row();
        foreach (var (key, value) in layers) data[key] = value;
        if (ways is not null) report["wegen"] = CityProfile.Run(data, ways, files.Extras, cover.Inside);
        report["na"] = Tidy(data, files, cover);
        MapExtras.Apply(data, files.Extras, files.Sights);
        report["pathFlats"] = (double)RoadSolver.FlattenBusLaneCrossings(Way.All(Rows(data["roads"])));
        return report;
    }
}
