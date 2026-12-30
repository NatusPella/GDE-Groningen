using System.Diagnostics;
using Gde.WorldBuilder.City;
using Gde.WorldBuilder.Derive;
using Gde.WorldBuilder.Nets;
using Gde.WorldBuilder.Profile;

namespace Gde.WorldBuilder.Province;

/// <summary>The files a province build reads; none of them is under game/ (the city data falls back to it until it moves).</summary>
internal sealed record Sources(string Root, string Province, CityCover? Cover, List<double[][]> CityRails, bool Terrain, bool Flat, bool FillOld)
{
    public string Data(string relative) => Path.Combine(Root, "data", relative);
    public string Static(string name) => Path.Combine(Root, "godot", "data-src", "world", name);
}

/// <summary>
/// The build the city takes its layers from (stad_laag.mjs osmCityLayers): only the city's tiles, the city's water
/// profile and greenery, no overlays, no old extent, no relief, flat decks and no global layer.
/// <see cref="Collect"/> gets every pack's whole features, its traffic lights and its OSM elements.
/// </summary>
internal sealed record CityMode(IReadOnlySet<string> Keys, Action<List<PackFeature>, List<Row>, List<Row>> Collect);

/// <summary>What buildProvince returns.</summary>
internal sealed class Built
{
    public readonly OrderedDictionary<string, TileBlob> Blobs = new(StringComparer.Ordinal);
    public Row Global = new();
    public Row Stats = new();
    public Row Land = new();
    public ProvinceMap.Raster? Map;
    public readonly List<Row> RoadNet = [];
}

/// <summary>buildProvince of scripts/world/build_province.mjs, pack by pack so the memory stays that of one 8 x 8 km pack.</summary>
internal static class ProvinceBuild
{
    private const int Builder = 1, FineM = 20;
    private const double Buffer = 3000, DrownedFrac = 0.8;
    private const int Land = 1, BuiltFlag = 4, Old = 8, BufferFlag = 16, Province = 32, OverlayFlag = 64;

    private static string PackOf(int i, int j) => $"{Math.Floor(i / 8.0)}_{Math.Floor(j / 8.0)}";

    private static int PackKey(string pack)
    {
        var parts = pack.Split('_').Select(int.Parse).ToArray();
        return parts[0] * 1000 + parts[1];
    }

    private static List<Row> Elements(IEnumerable<string> files) =>
        files.SelectMany(f => ((List<object?>)Json.ReadGzip(f)["elements"]!).Cast<Row>()).ToList();

    private static (double X, double Y) World(double lat, double lon) => RdNew.WgsToWorld(lat, lon);

    private static double R1(double v) => JsMath.Round(v * 10) / 10;

    /// <summary>The bounding box by which a feature is filed under tiles: a tree its point, a building the mean of its corners.</summary>
    private static double[] Box(PackFeature f)
    {
        if (f.Kind == "trees") { double x = f.Row.Dbl("x")!.Value, y = f.Row.Dbl("y")!.Value; return [x, y, x, y]; }
        var p = Js.Points(f.Row["pts"]);
        if (f.Kind is "buildings" or "canopies")
        {
            double x = 0, y = 0;
            var n = p.Length - 1;
            for (var q = 0; q < n; q++) { x += p[q][0]; y += p[q][1]; }
            return [x / n, y / n, x / n, y / n];
        }
        return Geo2.Bounds(p);
    }

    private static void FileUnder(Dictionary<string, List<PackFeature>> index, string key, PackFeature f)
    {
        if (!index.TryGetValue(key, out var list)) index[key] = list = [];
        list.Add(f);
    }

    private static List<Row> Rows(IEnumerable<PackFeature> feats, string kind) => feats.Where(f => f.Kind == kind).Select(f => f.Row).ToList();

    private static void ApplyDuals(IEnumerable<PackFeature> feats, Dictionary<Row, Road> roads) =>
        Roads.ApplyDuals(feats.Where(f => f.Kind == "roads").Select(f => roads[f.Row]).ToList());

    private static bool OmmelandBox(double[] box, int i, int j)
    {
        var (ox, oy) = TileGrid.Origin(i, j);
        double t = TileGrid.TileM;
        foreach (var (x, y) in new[] { (ox, oy), (ox + t, oy), (ox, oy + t), (ox + t, oy + t) })
        {
            var (lat, lon) = RdNew.WorldToWgs(x, y);
            if (lat >= box[0] && lat <= box[2] && lon >= box[1] && lon <= box[3]) return true;
        }
        return false;
    }

    /// <summary>clearPackTrees of tegel_schoon.mjs: the pack's trees beside the road, or gone where there is no room.</summary>
    private static List<PackFeature> ClearTrees(List<PackFeature> feats, Row stats)
    {
        var trees = feats.Where(f => f.Kind == "trees").ToList();
        if (trees.Count == 0) return feats;
        List<Row> Of(string kind, int minimum) => feats.Where(f => f.Kind == kind && f.Row.Get("pts") is not null && Js.Points(f.Row["pts"]).Length >= minimum)
            .Select(f => f.Row).ToList();
        var points = trees.Select(f => new[] { f.Row.Dbl("x")!.Value, f.Row.Dbl("y")!.Value }).ToList();
        var (kept, moved, removed) = TreeClear.Run(Of("roads", 2), Of("buildings", 2), Of("water", 3), points);
        var gone = new HashSet<PackFeature>(ReferenceEqualityComparer.Instance);
        for (var i = 0; i < trees.Count; i++)
        {
            trees[i].Row["x"] = points[i][0];
            trees[i].Row["y"] = points[i][1];
            if (!kept[i]) gone.Add(trees[i]);
        }
        Add(stats, "treesMoved", moved);
        Add(stats, "treesRemoved", removed);
        return feats.Where(f => !gone.Contains(f)).ToList();
    }

    private static void Add(Row stats, string key, double value) => stats[key] = (stats.Dbl(key) ?? 0) + value;

    public static Built Run(Sources sources, IReadOnlySet<string> cityKeys, Action<string> log, CityMode? mode = null)
    {
        var clock = Stopwatch.StartNew();
        var built = new Built();
        var prov = Json.ReadGzip(Path.Combine(sources.Province, "province.json.gz"));
        // the neighbours' strips: their places, stations and built-up cells join the province's
        var parent = Path.GetDirectoryName(Path.GetFullPath(sources.Province))!;
        var extra = Directory.GetDirectories(parent, Path.GetFileName(Path.GetFullPath(sources.Province)) + "-*")
            .Where(d => System.IO.File.Exists(Path.Combine(d, "province.json.gz"))).OrderBy(d => d, StringComparer.Ordinal).ToList();
        string[] directories = [sources.Province, .. extra];
        var urban = prov.Get("urban") as Row;
        foreach (var directory in extra)
        {
            var q = Json.ReadGzip(Path.Combine(directory, "province.json.gz"));
            foreach (var key in new[] { "places", "stations" })
            {
                var list = (List<object?>)prov[key]!;
                var known = list.Cast<Row>().Select(p => p.Get("id")).ToHashSet();
                list.AddRange(((List<object?>)q[key]!).Cast<Row>().Where(p => !known.Contains(p.Get("id"))).ToList());
            }
            if (q.Get("urban") is Row more && urban is not null) urban["cells"] = ((List<object?>)urban["cells"]!).Concat((List<object?>)more["cells"]!).ToList();
        }
        var rings = Outline.Rings((List<object?>)prov["boundary"]!);
        var tiles = Outline.Tiles(rings, Buffer);
        var old = Json.ReadGzip(sources.Data("ommeland_raw.json.gz"));
        var oldBox = Js.Numbers(old["bbox"])!;
        // the old Ommeland area past the strip: built from the old data
        var fill = sources.FillOld ? OldExtent.Gaps(oldBox, tiles, cityKeys) : new Dictionary<string, ProvinceTile>(StringComparer.Ordinal);
        foreach (var (k, t) in fill) tiles[k] = t;
        var keys = tiles.Keys.Order(StringComparer.Ordinal).ToList();
        var urbanAt = Outline.Urban(urban);
        var bag = Bag.Load(sources.Data("world/3dbag_province.json.gz"), sources.Data("world/bag_pand.json.gz"), sources.Data("world/3dbag_dak.json.gz"));
        var context = new OsmContext
        {
            UrbanAt = urbanAt, Village = (x, y) => urbanAt(x, y) >= 0.5, Bag3d = bag.Count > 0 ? Bag.Matcher(bag) : null,
            Monument = Bag.Monuments(sources.Data("world/rijksmonumenten.json.gz")), Dakkleur = Bag.RoofColours(sources.Data("world/dakkleur.json.gz")),
            Signs = true, Grassland = Brp.Grassland(sources.Data("cache/brp/brp_gewassen.json.gz")),
        };
        if (context.Grassland is null) log("  BRP: geen data/cache/brp (node scripts/world/fetch_brp.mjs); geen echte graslanden");
        var canopy = CanopyTrees.Load(sources.Data("world/ahn_chm"));
        var cover = sources.Cover;
        var clearings = mode is null ? Clearings.Load(sources.Static("vliegplekken.json"), CityFile(sources.Root)) : null;
        var greenery = new GreeneryContext { CrownsFor = canopy, CoverAt = cover is null ? null : cover.Inside, Clearings = clearings, City = mode is not null };

        var byPack = new OrderedDictionary<string, List<string>>(StringComparer.Ordinal);
        var city = new List<string>();
        var overlays = new List<string>();
        foreach (var k in keys)
        {
            var t = tiles[k];
            if (fill.ContainsKey(k) || (mode is not null && !mode.Keys.Contains(k))) continue;
            if (cityKeys.Contains(k))
            {
                city.Add(k);
                // a city tile the city's data leaves partly empty gets an overlay for the rest
                if (cover is null || cover.TileShare(t.I, t.J) >= 1) continue;
                overlays.Add(k);
            }
            var pack = PackOf(t.I, t.J);
            if (!byPack.TryGetValue(pack, out var list)) byPack[pack] = list = [];
            list.Add(k);
        }
        if (keys.Count > 0 && mode is null)
        {
            int i0 = tiles.Values.Min(t => t.I), j0 = tiles.Values.Min(t => t.J), i1 = tiles.Values.Max(t => t.I), j1 = tiles.Values.Max(t => t.J);
            var (x0, y0) = TileGrid.Origin(i0, j0);
            built.Map = new ProvinceMap.Raster(x0, y0, (int)Math.Ceiling((i1 - i0 + 1) * TileGrid.TileM / FineM),
                (int)Math.Ceiling((j1 - j0 + 1) * TileGrid.TileM / FineM), FineM);
        }

        OrderedDictionary<string, Raster>? terrain = null;
        HashSet<string>? terrainKeys = null;
        if (sources.Terrain)
        {
            var nap = TerrainRasters.Load(sources.Data("world/ahn"));
            terrain = nap.Count > 0 ? Relief.Of(nap) : nap;
            terrainKeys = terrain.Keys.ToHashSet(StringComparer.Ordinal);
            log($"  relief: {terrain.Count} rasters ({clock.Elapsed.TotalSeconds:F0} s)");
        }

        var ids = new Ids();
        var stats = built.Stats;
        stats["hsrc"] = new Row();
        var empty = new List<string>();
        var noPack = new List<string>();
        var railRows = new List<Row>();
        var gates = new List<LevelCrossings.Gate>();
        var gateSeen = new HashSet<double>();
        var solvedDecks = new Dictionary<object, List<(double[][] Pts, double[] Z)>>();
        var far = new FarProps();
        var roadSeen = new HashSet<(object?, double, double)>();
        var coast = new OrderedDictionary<double, Row>();
        var locks = new OrderedDictionary<double, Row>();
        var waterBodies = 0.0;

        List<Row> LocksOf(List<Row> elements)
        {
            var result = new List<Row>();
            foreach (var el in elements)
            {
                var tags = el.Get("tags") as Row;
                if (el.Str("type") != "way" || el.Get("g") is not List<object?> { Count: > 1 } g || (tags.Str("waterway") != "lock_gate" && tags.Str("lock") != "yes")) continue;
                var middle = (List<object?>)g[g.Count / 2]!;
                var (x, y) = World((double)middle[0]!, (double)middle[1]!);
                var width = tags.Str("maxwidth") is { } text ? Js.ParseFloat(text) : double.NaN;
                result.Add(new Row
                {
                    ["x"] = R1(x), ["y"] = R1(y), ["name"] = tags.Str("name") ?? "", ["w"] = double.IsNaN(width) ? 0.0 : width, ["id"] = el.Get("id"),
                });
            }
            return result;
        }

        List<string> PackFiles(string pack) => directories.Select(d => Path.Combine(d, $"c{pack}.json.gz")).Where(System.IO.File.Exists).ToList();

        // The city's profile (#90): the water of all the packs with tiles of the city is classified at once, as one water
        // (a canal that runs from one pack into the next is still a kanaal). The same rows come again in the pack loop.
        var cityWater = new Dictionary<string, List<Row>>(StringComparer.Ordinal);
        if (mode is not null)
        {
            var lockOf = new OrderedDictionary<double, Row>();
            var all = new List<Row>();
            var roadRows = new List<Row>();
            foreach (var pack in byPack.Keys.OrderBy(PackKey))
            {
                var elements = Elements(PackFiles(pack));
                foreach (var k in LocksOf(elements)) lockOf[k.Dbl("id")!.Value] = k;
                var rows = Rows(Lines.Features(elements.Where(el =>
                    el.Str("type") == "relation" || (el.Get("tags") is Row t && (t.Str("natural") == "water" || Js.Truthy(t.Get("waterway"))))).ToList(), context), "water");
                cityWater[pack] = rows;
                roadRows.AddRange(Rows(Lines.Features(elements.Where(el => el.Str("type") == "way" && Js.Truthy((el.Get("tags") as Row)?.Get("highway"))).ToList(), context), "roads"));
                all.AddRange(rows);
            }
            waterBodies += WaterLevels.AnnotateCityWater(all, waterBodies, context.Village, lockOf.Values.ToList(), InCity, roadRows);
        }
        bool InCity(double x, double y)
        {
            var (i, j) = TileGrid.IndexOf(x, y);
            return mode!.Keys.Contains(TileGrid.Key(i, j));
        }

        // a pack's features as far as the derivation
        (List<PackFeature> Feats, List<Row> Locks, double Bodies) PackFeatures(string pack, List<Row> elements)
        {
            var roads = new Dictionary<Row, Road>(ReferenceEqualityComparer.Instance);
            var feats = Lines.Features(elements, context, roads);
            BuildingType.RefineByNeighbours(Rows(feats, "buildings"));
            var packLocks = LocksOf(elements);
            var water = Rows(feats, "water");
            foreach (var w in water) w["flat"] = true;
            double bodies = 0;
            if (cityWater.GetValueOrDefault(pack) is { } found && found.Count == water.Count)
                for (var i = 0; i < water.Count; i++)
                    foreach (var key in (string[])["body", "kind", "lv", "dp", "nav", "bank", "lock"])
                    {
                        if (found[i].ContainsKey(key)) water[i][key] = found[i][key];
                        else if (key != "lock") water[i].Remove(key);
                    }
            else
                bodies = mode is null
                    ? WaterLevels.AnnotateProvinceWater(water, waterBodies, context.Village, packLocks)
                    : WaterLevels.AnnotateCityWater(water, waterBodies, context.Village, packLocks, InCity);
            ApplyDuals(feats, roads);
            return (feats, packLocks, bodies);
        }

        var packOrder = byPack.Keys.OrderBy(PackKey).ToList();
        // the roads over a pack edge: the facade spans of every pack first, so every copy of a way is cut alike (#1460)
        var maskAll = new List<PackFeature>();
        var collect = new OrderedDictionary<string, List<Span>>(StringComparer.Ordinal);
        foreach (var pack in packOrder)
        {
            var files = PackFiles(pack);
            if (files.Count == 0) continue;
            var feats = PackFeatures(pack, Elements(files)).Feats;
            // (#269: the structures and the water of every pack, for the relief mask of its neighbours)
            if (terrain is not null)
                maskAll.AddRange(feats.Where(f => f.Kind == "water" || (f.Kind is "roads" or "rails" && (Js.Truthy(f.Row.Get("bridge")) || Js.Truthy(f.Row.Get("tunnel"))))));
            Derivation.Run(feats, new Share(Collect: collect));
        }
        // (a footprint two packs both hold gives the same span twice)
        var shared = new Dictionary<string, List<Span>>(StringComparer.Ordinal);
        foreach (var (k, spans) in collect)
        {
            var seen = new HashSet<(double, double, double)>();
            shared[k] = spans.Where(q => seen.Add((q.S0, q.S1, q.W))).ToList();
        }
        log($"  pack edges: {shared.Count} roads, pass over all packs {clock.Elapsed.TotalSeconds:F0} s");

        var done = 0;
        foreach (var pack in packOrder)
        {
            var files = PackFiles(pack);
            var want = byPack[pack];
            if (files.Count == 0) { noPack.AddRange(want); continue; }
            Add(stats, "packs", 1);
            var elements = Elements(files);
            foreach (var el in elements)
                if ((el.Get("tags") as Row).Str("natural") == "coastline" && el.Get("g") is not null) coast.TryAdd(el.Dbl("id")!.Value, el);
            far.Collect(elements);
            // the level crossings (#1712): the nodes of every pack, matched to track and roads once all packs are read
            foreach (var el in elements)
                if (el.Str("type") == "node" && el.Get("tags") is Row tags && tags.Str("railway") == "level_crossing" && el.Dbl("lat") is { } lat && gateSeen.Add(el.Dbl("id")!.Value))
                {
                    var (x, y) = World(lat, el.Dbl("lon")!.Value);
                    gates.Add(LevelCrossings.Gate.Of(x, y, tags));
                }
            var (feats, packLocks, bodies) = PackFeatures(pack, elements);
            waterBodies += bodies;
            foreach (var k in packLocks)
                locks.TryAdd(k.Dbl("id")!.Value, new Row { ["x"] = k["x"], ["y"] = k["y"], ["name"] = k["name"], ["w"] = k["w"] });
            // what the city's map derives: footprints clear of the roads, canopies, roof steps, ways cut at a wall
            var derived = Derivation.Run(feats, new Share(Shared: shared));
            feats = derived.Features;
            // a green outline that lies (nearly) wholly in water is a mapped bank the water covers (issue #185)
            var wet = Placement.WaterIndex(Rows(feats, "water"));
            var dry = feats.Where(f => f.Kind != "green" || Js.Points(f.Row["pts"]) is var p && (p.Length < 4 || Placement.WetFraction(p, wet) < DrownedFrac)).ToList();
            Add(stats, "drowned", feats.Count - dry.Count);
            feats = dry;
            if (!sources.Flat)
            {
                var roadRows = Rows(feats, "roads");
                ProvinceProfile.ProfileFeats(roadRows, Rows(feats, "rails"), Rows(feats, "water"));
                // a bridge over a pack edge takes the first pack's profile, so the halves meet at the tile edge (#1712)
                Add(stats, "decksShared", ProvinceProfile.SameProfileAcrossPacks(Rows(feats, "roads"), solvedDecks));
            }
            Add(stats, "junctionWater", JunctionWater.Clear(Rows(feats, "roads"), Rows(feats, "water")));
            // the traffic lights snapped onto their roads, and the city's junction model over the pack's roads
            // (a Feature is a value: equal when it holds the same row object)
            var own = new Dictionary<Feature, PackFeature>();
            var view = feats.Select(f => { var v = new Feature(f.Kind, f.Row); own[v] = f; return v; }).ToList();
            var (snapped, lights) = Junctions.SnapSignals(view);
            var model = Junctions.Of(snapped, lights);
            feats = snapped.Concat(model.Auto).Select(v => own.GetValueOrDefault(v) ?? new PackFeature(v.Kind, v.Row!)).ToList();
            mode?.Collect(feats, lights, elements);
            var nodesIn = new Dictionary<string, List<Junctions.Node>>(StringComparer.Ordinal);
            foreach (var node in model.Nodes)
            {
                var (i, j) = TileGrid.IndexOf(node.X, node.Y);
                var k = TileGrid.Key(i, j);
                if (!nodesIn.TryGetValue(k, out var list)) nodesIn[k] = list = [];
                list.Add(node);
            }
            feats = ClearTrees(feats, stats);
            var mine = want.ToHashSet(StringComparer.Ordinal);
            var index = new Dictionary<string, List<PackFeature>>(StringComparer.Ordinal);
            foreach (var f in feats)
            {
                if (f.Kind == "rails") railRows.Add(f.Row);
                var box = Box(f);
                var (i0, j0) = TileGrid.IndexOf(box[0], box[1]);
                var (i1, j1) = TileGrid.IndexOf(box[2], box[3]);
                for (var i = i0; i <= i1; i++)
                    for (var j = j0; j <= j1; j++)
                        if (TileGrid.Key(i, j) is var k && mine.Contains(k)) FileUnder(index, k, f);
                // a building over a tile edge is an edge building of the other tiles it reaches, so no tree stands in it (#1460)
                if (f.Kind == "buildings")
                    foreach (var k in Outline.EdgeTiles(Js.Points(f.Row["pts"]), box[0], box[1]))
                        if (mine.Contains(k)) FileUnder(index, k, new PackFeature("edgeBuildings", f.Row));
                // the route graph's road net: every road piece of the packs, also under the city's tiles
                if (f.Kind == "roads")
                {
                    var first = Js.Points(f.Row["pts"])[0];
                    var osm = f.Row.Get("osm");
                    if (!f.Row.ContainsKey("osm") || roadSeen.Add((osm, first[0], first[1]))) built.RoadNet.Add(f.Row);
                }
            }
            var parts = pack.Split('_').Select(int.Parse).ToArray();
            var (bx, by) = TileGrid.Origin(parts[0] * 8, parts[1] * 8);
            double bx1 = bx + 8 * TileGrid.TileM, by1 = by + 8 * TileGrid.TileM;
            if (built.Map is not null) ProvinceMap.Paint(built.Map, feats, [bx, by, bx1, by1]);
            // the relief (#269): flat under and round the structures and along the water, also those of the packs within 100 m
            var relief = terrain;
            if (terrain is not null)
            {
                bool Near(PackFeature f) => Js.Points(f.Row["pts"]).Any(p => p[0] >= bx - 100 && p[0] <= bx1 + 100 && p[1] >= by - 100 && p[1] <= by1 + 100);
                var all = feats.Concat(maskAll.Where(Near)).ToList();
                var rasters = new OrderedDictionary<string, Raster>(StringComparer.Ordinal);
                foreach (var k in want)
                    if (terrain.TryGetValue(k, out var raster)) rasters[k] = raster;
                relief = ReliefMask.Apply(rasters, ReliefMask.Segments(Rows(all, "roads"), Rows(all, "rails"), Rows(all, "water")), terrainKeys);
            }
            foreach (var k in want)
            {
                var t = tiles[k];
                var list = index.GetValueOrDefault(k) ?? [];
                var oldFlag = OmmelandBox(oldBox, t.I, t.J) ? Old : 0;
                if (cityKeys.Contains(k))
                {
                    var outside = Outline.OutsideCover(list, cover!.Inside);
                    var overlay = outside.Count > 0
                        ? TileBuild.Build(t.I, t.J, outside, ids, Land | BuiltFlag | Province | OverlayFlag | oldFlag, Builder, stats, greenery)
                        : null;
                    if (overlay is null) continue;
                    overlay.Overlay = true;
                    built.Blobs["o" + k] = overlay;
                    continue;
                }
                var flags = Land | BuiltFlag | Province | (t.Buffer ? BufferFlag : 0) | oldFlag;
                var blob = TileBuild.Build(t.I, t.J, list, ids, flags, Builder, stats, greenery,
                    new TileExtras(nodesIn.GetValueOrDefault(k) ?? [], relief?.GetValueOrDefault(k)));
                if (blob is null) { empty.Add(k); continue; }
                built.Blobs[k] = blob;
            }
            if (++done % 20 == 0) log($"  {done}/{packOrder.Count} packs, {stats.Dbl("tiles") ?? 0} tiles ({clock.Elapsed.TotalSeconds:F0} s)");
        }
        if (mode is not null) return built;
        var fillPlaces = new List<Row>();
        if (fill.Count > 0)
        {
            (waterBodies, fillPlaces) = OldExtent.Fill(old, fill, ids, built, roadSeen, railRows, waterBodies, greenery, Builder,
                Land | BuiltFlag | Province | BufferFlag | Old);
            empty.AddRange(fill.Keys.Where(k => !built.Blobs.ContainsKey(k)));
        }

        // ------------------------------------------------------------ the global layer
        bool InSet(double x, double y)
        {
            var (i, j) = TileGrid.IndexOf(x, y);
            return tiles.ContainsKey(TileGrid.Key(i, j));
        }
        var places = ((List<object?>)prov["places"]!).Cast<Row>().Where(p => InSet((double)p["x"]!, (double)p["y"]!))
            .Select(p => new Row { ["name"] = p["name"], ["kind"] = p["kind"], ["x"] = p["x"], ["y"] = p["y"], ["pop"] = Js.Truthy(p.Get("pop")) ? p["pop"] : 0.0 })
            .ToList();
        static double Distance(Row a, Row b) => JsMath.Hypot((double)a["x"]! - (double)b["x"]!, (double)a["y"]! - (double)b["y"]!);
        foreach (var p in fillPlaces)
            if (!places.Any(q => q.Str("name") == p.Str("name") && Distance(q, p) < 400)) places.Add(p);
        // a suburb or neighbourhood belongs to the nearest town or village within 3 km
        var seats = places.Where(p => p.Str("kind") is "city" or "town" or "village").ToList();
        foreach (var p in places)
        {
            if (p.Str("kind") is not ("suburb" or "quarter" or "neighbourhood")) continue;
            Row? best = null;
            var nearest = 3000.0;
            foreach (var s in seats)
                if (Distance(s, p) is var d && d < nearest) { nearest = d; best = s; }
            if (best is not null) p["of"] = best["name"];
        }
        // Eemshaven has no place node: the harbour's own name at its centre
        if (!places.Any(p => p.Str("name") == "Eemshaven"))
        {
            var (x, y) = World(53.4417, 6.8333);
            places.Add(new Row { ["name"] = "Eemshaven", ["kind"] = "industrial", ["x"] = Js.R2(x), ["y"] = Js.R2(y), ["pop"] = 0.0 });
        }
        places = places.OrderBy(p => p.Str("name"), StringComparer.Ordinal).ThenBy(p => (double)p["x"]!).ToList();
        var stations = new OrderedDictionary<string, Row>(StringComparer.Ordinal);
        foreach (var s in ((List<object?>)prov["stations"]!).Cast<Row>())
        {
            if (!InSet((double)s["x"]!, (double)s["y"]!)) continue;
            var key = System.Text.RegularExpressions.Regex.Replace(s.Str("name")!, @"^Station\s+", "");
            stations.TryAdd(key, new Row { ["name"] = s["name"], ["x"] = s["x"], ["y"] = s["y"] });
        }
        if (stations.TryGetValue("Groningen", out var main)) stations.TryAdd("Groningen Hoofdstation", main);
        var routes = Lines.TrainLines((prov.Get("trains") as List<object?> ?? []).Cast<Row>(), railRows, stations);
        var bus = Lines.BusLines((prov.Get("bus") as List<object?> ?? []).Cast<Row>());
        var edgeCoast = Outlines.Coast(coast.Values);
        var border = Outlines.Borders((List<object?>)prov["boundary"]!, Buffer);
        var stationList = stations.OrderBy(q => q.Key, StringComparer.Ordinal).Select(q =>
        {
            var row = new Row { ["key"] = q.Key };
            foreach (var (k, v) in q.Value) row[k] = v;
            return (object?)row;
        }).ToList();
        // the province's level crossings (#1712), outside the city's cover
        var crossings = LevelCrossings.Build(gates, railRows, built.RoadNet, (x, y) => InSet(x, y) && !(cover is not null && cover.Inside(x, y)));
        foreach (var c in crossings) c["prov"] = 1.0;
        stats["levelCrossings"] = (double)crossings.Count;
        var land = built.Land;
        land["levelCrossings"] = crossings.Cast<object?>().ToList();
        var lines = (Row)Json.Parse(System.IO.File.ReadAllBytes(sources.Static("cityroutes_src.json")))!;
        foreach (var (k, v) in CityRoutes.Bake(lines, new Row { ["stations"] = stationList, ["routes"] = routes.Cast<object?>().ToList() }, true)) land[k] = v;
        land["rails"] = Outlines.RailLines(railRows, cover is null ? (_, _) => false : cover.Inside,
            sources.CityRails.Select(r => (IReadOnlyList<(double X, double Y)>)r.Select(p => (p[0], p[1])).ToList())).Cast<object?>().ToList();
        foreach (var (k, v) in far.Finish()) land[k] = v;
        built.Global = new Row
        {
            ["builder"] = (double)Builder, ["source"] = prov.Get("source"), ["places"] = places.Cast<object?>().ToList(),
            // the tiles carry the real ditches and the land use of OSM: the game turns its painted ones off
            ["osmDitches"] = true, ["osmParcels"] = true,
            ["stations"] = stationList, ["routes"] = routes.Cast<object?>().ToList(), ["bus"] = bus.Cast<object?>().ToList(),
            ["edge"] = new Row { ["coast"] = edgeCoast.Cast<object?>().ToList(), ["border"] = border.Cast<object?>().ToList(), ["seaM"] = 3000.0, ["airM"] = 3000.0 },
            ["outline"] = rings.Select(r => (object?)Outline.Simplify(r, 60).Select(p => new[] { JsMath.Round(p[0]), JsMath.Round(p[1]) }).ToArray()).ToList(),
            ["locks"] = locks.Values.OrderBy(a => (double)a["x"]!).ThenBy(a => (double)a["y"]!).Cast<object?>().ToList(),
            ["waterBodies"] = waterBodies, ["buffer"] = Buffer,
            ["empty"] = empty.Order(StringComparer.Ordinal).ToList<object?>(), ["city"] = city.Order(StringComparer.Ordinal).ToList<object?>(),
            ["overlays"] = overlays.Where(k => built.Blobs.ContainsKey("o" + k)).Order(StringComparer.Ordinal).ToList<object?>(),
            ["missing"] = noPack.Order(StringComparer.Ordinal).ToList<object?>(),
        };
        return built;
    }

    /// <summary>stad.json: in godot/data-src/world once the city build has moved it, until then in game/.</summary>
    public static string CityFile(string root)
    {
        var moved = Path.Combine(root, "godot", "data-src", "world", "stad.json");
        return System.IO.File.Exists(moved) ? moved : Path.Combine(root, "game", "stad.json");
    }
}
