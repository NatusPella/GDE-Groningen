using System.Diagnostics;
using System.IO.Compression;
using Gde.WorldBuilder.City;
using Gde.WorldBuilder.Nets;

namespace Gde.WorldBuilder.Province;

/// <summary>
/// build-province: what scripts/world/build_province.mjs did, with merge_overlays and the property index, into a world
/// folder that already holds the city (index.json and its packs). build-world makes the city first: the whole world.
/// </summary>
internal static class ProvinceCommand
{
    public static int Run(string[] args, bool world = false)
    {
        string? Option(string name) => Array.IndexOf(args, name) is var i && i >= 0 && i + 1 < args.Length ? args[i + 1] : null;
        bool Has(string name) => args.Contains(name);
        var root = Path.GetFullPath(Option("--root") ?? FindRoot());
        var output = Path.GetFullPath(Option("--out") ?? Path.Combine(root, "godot", "data", "bron"));
        var province = Path.GetFullPath(Option("--src") ?? Environment.GetEnvironmentVariable("GDE_PROVINCE_SRC") ?? Path.Combine(root, "data", "cache", "province"));
        var cityIndex = Path.GetFullPath(Option("--city") ?? Path.Combine(output, "index.json"));
        if (!File.Exists(Path.Combine(province, "province.json.gz")))
        {
            Console.Error.WriteLine($"no province extract in {province}: run scripts/world/extract_province.py first");
            return 1;
        }
        var clock = Stopwatch.StartNew();
        if (world)
        {
            // only an earlier world (or nothing) is written over
            if (Directory.Exists(output) && Directory.EnumerateFileSystemEntries(output).Any() && !File.Exists(Path.Combine(output, "index.json")))
            {
                Console.Error.WriteLine($"{output} is not an earlier world; clear it yourself");
                return 1;
            }
            if (Directory.Exists(output)) Directory.Delete(output, true);
            Directory.CreateDirectory(output);
            cityIndex = Path.Combine(output, "index.json");
            CityStage.Write(root, province, output, Console.WriteLine);
            Console.WriteLine($"city built ({clock.Elapsed.TotalSeconds:F0} s)");
            GC.Collect();
        }
        if (!File.Exists(cityIndex))
        {
            Console.Error.WriteLine($"no city world at {cityIndex}: the city is built first");
            return 1;
        }
        var city = Layer.Read(Path.GetDirectoryName(cityIndex)!, Path.GetFileName(cityIndex));
        var cityKeys = city.Tiles.Keys.ToHashSet(StringComparer.Ordinal);
        CityCover? cover = null;
        var cityRails = new List<double[][]>();
        if (!Has("--no-overlay"))
        {
            var stad = (Row)Json.Parse(File.ReadAllBytes(ProvinceBuild.CityFile(root)))!;
            cover = new CityCover((Row)stad["cover"]!);
            // the city's track as its tiles draw it: the province's track is cut where it lies on it (#506)
            foreach (var (_, tile) in city.Tiles)
                foreach (var section in Gdt.Decode(city.Raw((Row)tile!)).Sections.Where(s => s.Type == 6))
                    foreach (var row in section.Rows!.Cast<Row>())
                        if (Js.Points(row.Get("pts")) is { Length: > 1 } p) cityRails.Add(p);
            if (cityRails.Count == 0) Console.WriteLine("  let op: geen stadse rails in de stadstegels; het spoor van de provincie wordt niet op de stadse track geknipt");
        }
        var sources = new Sources(root, province, cover, cityRails, Has("--terrain") && Environment.GetEnvironmentVariable("GDE_RELIEF") != "0",
            Has("--flat"), !Has("--no-fill"));
        var built = ProvinceBuild.Run(sources, cityKeys, Console.WriteLine);
        Write(output, built, sources);
        var merged = Overlays.Merge(output);
        if (merged > 0) Console.WriteLine($"  {merged} overlays merged into the city's tiles");
        var stats = built.Stats;
        Console.WriteLine($"province: {stats.Dbl("tiles")} tiles built, {stats.Dbl("buildings")} buildings, {stats.Dbl("roads")} road pieces, {stats.Dbl("trees")} trees ({clock.Elapsed.TotalSeconds:F0} s) -> {output}");
        return 0;
    }

    private static string FindRoot()
    {
        for (var d = new DirectoryInfo(Directory.GetCurrentDirectory()); d is not null; d = d.Parent)
            if (Directory.Exists(Path.Combine(d.FullName, "godot", "data-src"))) return d.FullName;
        return Directory.GetCurrentDirectory();
    }

    private static void Gzip(string file, object? value)
    {
        using var zip = new GZipStream(File.Create(file), CompressionLevel.SmallestSize);
        zip.Write(System.Text.Encoding.UTF8.GetBytes(Js.Stringify(value)));
    }

    /// <summary>writeProvince: the base map, the packs and the index, and the global files beside them.</summary>
    private static void Write(string output, Built built, Sources sources)
    {
        Directory.CreateDirectory(output);
        var global = new Row();
        foreach (var (k, v) in built.Global)
            if (k != "bus") global[k] = v;
        if (built.Map is not null) global["map"] = ProvinceMap.WritePyramid(built.Map, output);
        global["busFile"] = "provincie-bus.json";
        global["landFile"] = "provincie-land.json";
        global["bezitFile"] = Bezit.ParcelFile;
        global["bezitPandenFile"] = Bezit.BuildingFile;
        global["bezitVormenFile"] = Bezit.ShapeFile;
        global["roadsFile"] = "provincie-roads.json.gz";
        Layer.Write(output, built.Blobs, global, built.Stats);
        File.WriteAllText(Path.Combine(output, "provincie-bus.json"), Js.Stringify(new Row { ["builder"] = 1.0, ["bus"] = built.Global["bus"] }));
        var land = new Row { ["builder"] = 1.0 };
        foreach (var (k, v) in built.Land) land[k] = v;
        File.WriteAllText(Path.Combine(output, "provincie-land.json"), Js.Stringify(land));
        Bezit.Write(output, sources.Data("cache/brp/brp_gewassen.json.gz"));
        var net = NavRows.RoadNet(built.RoadNet);
        Gzip(Path.Combine(output, "provincie-roads.json.gz"), new Row { ["roads"] = net.Cast<object?>().ToList() });
        var places = (built.Global["places"] as List<object?>)!.Cast<Row>().ToList();
        Gzip(Path.Combine(output, "wegwijzers.json.gz"), Wayfinding.Run(net.Select(road => (IReadOnlyList<double>)road.Select(v => Convert.ToDouble(v)).ToArray()), places));
    }
}
