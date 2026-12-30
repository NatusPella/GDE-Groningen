using Gde.WorldBuilder.Derive;
using Gde.WorldBuilder.Profile;

namespace Gde.WorldBuilder.City;

/// <summary>Every step of package P12 against reference/city.mjs, on the same rows, without tolerance.</summary>
internal static class VerifyCity
{
    // the value model the builder has in memory: number lists and points as arrays
    internal static object? Typed(object? v)
    {
        switch (v)
        {
            case Row row:
                foreach (var key in row.Keys.ToList()) row[key] = Typed(row[key]);
                return row;
            case List<object?> list:
                var items = list.Select(Typed).ToList();
                if (items.Count > 0 && items.All(x => x is double)) return items.Select(x => (double)x!).ToArray();
                if (items.Count > 0 && items.All(x => x is double[])) return items.Cast<double[]>().ToArray();
                return items;
            default: return v;
        }
    }

    private static object? Copy(object? v) => v switch
    {
        Row row => CopyRow(row),
        double[] a => a.ToArray(),
        double[][] p => p.Select(q => q.ToArray()).ToArray(),
        List<Row> l => l.Select(CopyRow).ToList(),
        List<double[]> l => l.Select(q => q.ToArray()).ToList(),
        List<object?> l => l.Select(Copy).ToList(),
        _ => v,
    };

    private static Row CopyRow(Row row)
    {
        var copy = new Row(StringComparer.Ordinal);
        foreach (var (key, value) in row) copy[key] = Copy(value);
        return copy;
    }

    private static List<Row> Rows(object? v) => v switch
    {
        List<Row> rows => rows,
        List<object?> list => list.Cast<Row>().ToList(),
        _ => [],
    };

    /// <param name="reference">city.txt of reference/city.mjs.</param>
    /// <param name="root">The repository: stad_bomen.json, binnenplaatsen.json, the sights and the municipal file.</param>
    public static int Run(string reference, string root)
    {
        var want = new Dictionary<string, List<string>>(StringComparer.Ordinal);
        foreach (var line in File.ReadLines(reference))
        {
            var tab = line.IndexOf('\t');
            var tag = line[..tab];
            if (!want.TryGetValue(tag, out var list)) want[tag] = list = [];
            list.Add(line[(tab + 1)..]);
        }
        object? Input(string tag) => Typed(Json.Parse(want[tag][0]));

        var checkedRows = 0;
        var failed = new List<string>();
        void Same(string tag, object? mine, int index = 0)
        {
            checkedRows++;
            var text = Js.Stringify(mine);
            var theirs = want.TryGetValue(tag, out var list) && index < list.Count ? list[index] : "(absent)";
            if (text == theirs) return;
            if (failed.Contains(tag)) return;
            failed.Add(tag);
            var at = 0;
            while (at < Math.Min(text.Length, theirs.Length) && text[at] == theirs[at]) at++;
            string Cut(string s) => s.Substring(Math.Max(0, at - 120), Math.Min(260, s.Length - Math.Max(0, at - 120)));
            Console.WriteLine($"  {tag} row {index}\n    c#: {Cut(text)}\n    js: {Cut(theirs)}");
        }
        void SameRows<T>(string tag, IReadOnlyList<T> mine)
        {
            Same(tag + ":n", (double)mine.Count);
            for (var i = 0; i < mine.Count; i++) Same(tag, mine[i], i);
        }

        var data = (Row)Input("data")!;
        var ways = (Row)Input("wegen")!;
        var extras = (Row)Input("extras")!;
        var mask = (Row)Input("mask")!;
        var meta = (Row)data["meta"]!;
        var bounds = (double[])meta["bounds"]!;
        var cover = CityCover.FromMask(mask);
        var files = DataFiles.Load(root, extras);

        // the tiles of the city, "rdx_rdy"
        var stad = Json.Parse(File.ReadAllBytes(DataFiles.Game(root, "stad.json")));
        Same("shares", ((List<object?>)((Row)stad!)["tiles"]!).Cast<string>().Select(k =>
        {
            var parts = k.Split('_');
            return (object?)cover.TileShare((int)Js.ParseInt(parts[0]), (int)Js.ParseInt(parts[1]));
        }).ToList());
        Same("built", CityCover.Build(bounds, Rows(ways["roads"]), Rows(data.Get("buildings")).Select(b => Geo2.Bounds((double[][])b["pts"]!)),
            Rows(data.Get("water")).Where(w => w.Get("pts") is double[][]).Select(w => (double[][])w["pts"]!), CityBuild.Trees(data.Get("trees"))).Mask());

        var cut = CityRoads.CutToCover(Rows(ways["roads"]).Select(r => CityRoads.CityRoadRow(CopyRow(r))).ToList(), cover.Inside);
        SameRows("cut", cut);
        Same("chainDuals", (double)CityRoads.ChainDuals(cut));
        Same("gaps1", (double)CityRoads.CloseGaps(cut));
        var r = CityRoads.SeparateRibbons(cut);
        Same("ribbons", new Row { ["pairs"] = (double)r.Pairs, ["narrowed"] = (double)r.Narrowed, ["left"] = (double)r.Left, ["smoothed"] = (double)r.Smoothed });
        Same("gaps2", (double)CityRoads.CloseGaps(cut));
        SameRows("joined", cut);

        var forRail = cut.Select(CopyRow).ToList();
        var rail = CityRail.Build(Rows(ways["elements"]), forRail, bounds);
        SameRows("rail.rails", rail.Rails);
        SameRows("rail.stations", rail.Stations);
        SameRows("rail.levelCrossings", rail.LevelCrossings);
        SameRows("rail.railRoutes", rail.RailRoutes);
        SameRows("rail.railLifts", rail.RailLifts);
        Same("rail.cut", (double)rail.Cut);
        SameRows("rail.roads", forRail);

        var d = CopyRow(data);
        var ex = CopyRow(extras);
        CityProfile.Run(d, CopyRow(ways), ex, cover.Inside);
        foreach (var key in new[] { "roads", "rails", "stations", "levelCrossings", "railRoutes", "railLifts", "perrons" })
            SameRows("profile." + key, Rows(d[key]));
        Same("profile.lights", ((Row)d["meta"]!)["trafficLights"]);
        Same("profile.extras", ex);

        var stats = CityBuild.Tidy(d, files with { Extras = ex }, cover);
        SameRows("tidy.buildings", Rows(d["buildings"]));
        SameRows("tidy.trees", CityBuild.Trees(d["trees"]));
        SameRows("tidy.furniture", Rows(d.Get("furniture")));
        Same("tidy.stats", stats);
        MapExtras.Apply(d, ex, files.Sights);
        SameRows("extras.buildings", Rows(d["buildings"]));
        SameRows("extras.roads", Rows(d["roads"]));
        SameRows("extras.passageWays", Rows(d["passageWays"]));
        Same("extras.meta", d["meta"]);
        Same("flats", (double)RoadSolver.FlattenBusLaneCrossings(Way.All(Rows(d["roads"]))));
        SameRows("final.roads", Rows(d["roads"]));

        Console.WriteLine($"city: {checkedRows} rows compared, {failed.Count} steps differ" + (failed.Count > 0 ? ": " + string.Join(", ", failed) : ""));
        return failed.Count == 0 && checkedRows > 0 ? 0 : 1;
    }
}
