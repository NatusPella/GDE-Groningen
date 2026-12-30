using System.IO.Compression;
using Gde.WorldBuilder.Derive;
using Gde.WorldBuilder.Nets;
using Gde.WorldBuilder.Profile;

namespace Gde.WorldBuilder.City;

/// <summary>
/// The city's .gdt tiles, global blob, packs and index: build and writeWorld of scripts/world/pack_tiles.mjs. The baked
/// ambient light (GDE_BAKE_AO=1, off by default) is not here.
/// </summary>
internal static class CityPack
{
    private const int Builder = 1, PackTiles = 8;

    // the per-tile kinds with their section types, in the order the GameMap keeps them
    private static readonly (string Kind, int Type)[] Kinds =
        [("buildings", 1), ("roads", 2), ("water", 3), ("green", 4), ("trees", 5), ("rails", 6), ("canopies", 7), ("passageWays", 8), ("furniture", 12)];
    private static readonly (string Kind, int Type)[] Extra = [("heights", 10), ("junctions", 9), ("nav", 13), ("pois", 11)];
    private static readonly string[] Rules = ["free", "signal", "priority", "yield", "exit", "right"];
    private static readonly HashSet<string> Drop = ["bounds", "rooms", "passages"];

    private sealed class Tile(int i, int j, string key)
    {
        public readonly int I = i, J = j;
        public readonly string Key = key;
        public readonly Dictionary<string, List<object?>> Kinds = new(StringComparer.Ordinal);

        public void Add(string kind, object row)
        {
            if (!Kinds.TryGetValue(kind, out var list)) Kinds[kind] = list = [];
            list.Add(row);
        }
    }

    internal sealed record Packed(int I, int J, uint Flags, byte[] Bytes, Row Counts, double MaxH);

    internal sealed record Built(List<(string Key, Packed Tile)> Tiles, byte[] Global, Row Counts, Row Pois);

    /// <summary>A road, rail or water row as it goes into a tile: without what is worked out again at load.</summary>
    private static Row Clean(Row row)
    {
        var copy = new Row(StringComparer.Ordinal);
        foreach (var (key, value) in row)
            if (!Drop.Contains(key) && !(key.Length > 0 && key[0] == '_')) copy[key] = value;
        return copy;
    }

    // the network code of the province reads points and heights as plain lists
    private static Row Listed(Row row)
    {
        var copy = new Row(row, StringComparer.Ordinal);
        copy["pts"] = row.Pts().Select(p => (object?)new List<object?> { p[0], p[1] }).ToList();
        if (row.Get("z") is double[] z) copy["z"] = z.Select(v => (object?)v).ToList();
        return copy;
    }

    private static double[] Extent(string kind, object item)
    {
        if (item is double[] tree) return [tree[0], tree[1], tree[0], tree[1]];
        var row = (Row)item;
        var b = Geo2.Bounds(row.Pts());
        var margin = kind == "roads" ? (row.N("width") is { } w && w != 0 ? w : 4) / 2 + 2 : kind == "rails" ? 3 : 0;
        return [b[0] - margin, b[1] - margin, b[2] + margin, b[3] + margin];
    }

    private static Row TreeRow(int gid, double[] tree)
    {
        var row = new Row { ["g"] = (double)gid, ["p"] = new[] { new[] { tree[0], tree[1] } } };
        if (tree.Length > 2)
        {
            row["s"] = tree[2];
            if (tree.Length > 3) row["h"] = tree[3];
            if (tree.Length > 4 && tree[4] != 0) row["f"] = tree[4];
        }
        return row;
    }

    private static List<Row> Rows(object? v) => (v as List<object?>)?.Cast<Row>().ToList() ?? v as List<Row> ?? [];

    public static Built Build(CityMap map, CityHeights.Attributes attrs, OrderedDictionary<string, Raster> terrain)
    {
        var joined = CityHeights.Join(map.Buildings, attrs);
        var tiles = new Dictionary<string, Tile>(StringComparer.Ordinal);
        Tile At((int I, int J) at)
        {
            var key = TileGrid.Key(at.I, at.J);
            if (!tiles.TryGetValue(key, out var t)) tiles[key] = t = new Tile(at.I, at.J, key);
            return t;
        }
        var lists = new Dictionary<string, IReadOnlyList<object>>(StringComparer.Ordinal)
        {
            ["buildings"] = map.Buildings, ["roads"] = map.Roads, ["water"] = map.Water, ["green"] = map.Green, ["trees"] = map.Trees,
            ["rails"] = map.Rails, ["canopies"] = map.Canopies, ["passageWays"] = map.PassageWays, ["furniture"] = map.Furniture,
        };
        var counts = new Row();
        var ways = Way.All(map.Roads);
        var profiles = new Dictionary<Row, Row>(ReferenceEqualityComparer.Instance);
        foreach (var (way, profile) in RoadNet.HeightRows(ways)) profiles[way.Row!] = profile;
        foreach (var (kind, _) in Kinds)
        {
            var list = lists[kind];
            counts[kind] = (double)list.Count;
            for (var gid = 0; gid < list.Count; gid++)
            {
                var box = Extent(kind, list[gid]);
                var (i0, j0) = TileGrid.IndexOf(box[0], box[1]);
                var (i1, j1) = TileGrid.IndexOf(box[2], box[3]);
                for (var i = i0; i <= i1; i++)
                    for (var j = j0; j <= j1; j++)
                    {
                        var tile = At((i, j));
                        if (kind == "trees") { tile.Add(kind, TreeRow(gid, (double[])list[gid])); continue; }
                        var o = (Row)list[gid];
                        var row = new Row(StringComparer.Ordinal) { ["gid"] = (double)gid };
                        var profiled = kind == "roads" && profiles.ContainsKey(o);
                        foreach (var (k, v) in Clean(o)) if (!(profiled && k == "z")) row[k] = v;
                        if (kind == "buildings")
                            foreach (var (k, v) in joined[o]) row[k] = v;
                        tile.Add(kind, row);
                        if (!profiled) continue;
                        var height = new Row(StringComparer.Ordinal) { ["gid"] = (double)gid };
                        foreach (var (k, v) in profiles[o]) height[k] = v;
                        tile.Add("heights", height);
                    }
            }
        }

        // the junction model, a junction in the tile of its node
        var listed = map.Roads.Select(Listed).ToList();
        var gids = new Dictionary<Row, int>(ReferenceEqualityComparer.Instance);
        for (var n = 0; n < listed.Count; n++) gids[listed[n]] = n;
        var lights = Rows(map.Meta.Get("trafficLights"));
        var (nodes, _, _) = Junctions.Of(listed.Select(r => new Feature("roads", r)).ToList(), lights);
        foreach (var node in nodes.OrderBy(n => n.Key, StringComparer.Ordinal))
            At(TileGrid.IndexOf(node.X, node.Y)).Add("junctions", new Row
            {
                ["k"] = node.Key, ["p"] = new[] { new[] { node.X, node.Y } }, ["c"] = node.Control,
                ["a"] = node.Arms.Select(a => (object?)new List<object?>
                {
                    (double)gids[a.Road.Row], (double)a.Index, (double)a.Direction, (double)Array.IndexOf(Rules, a.Rule),
                    JsMath.Round(a.Stop * 100) / 100, a.Enter ? 1.0 : 0.0,
                }).ToList(),
            });
        // the route graph, an edge in the tile of its midpoint
        foreach (var edge in NavRows.Edges(listed))
        {
            List<object?> a = (List<object?>)edge["a"]!, b = (List<object?>)edge["b"]!;
            var row = new Row(StringComparer.Ordinal);
            foreach (var (k, v) in edge) if (k is not ("a" or "b")) row[k] = v;
            row["p"] = new List<object?> { a, b };
            At(TileGrid.IndexOf(((double)a[0]! + (double)b[0]!) / 2, ((double)a[1]! + (double)b[1]!) / 2)).Add("nav", row);
        }
        // the places of the meta as rows of their tile
        var (meta, places) = CityPois.Split(map.Meta, (x, y) => { var (i, j) = TileGrid.IndexOf(x, y); return TileGrid.Key(i, j); }, tiles.ContainsKey);
        foreach (var (key, rows) in places) tiles[key].Kinds["pois"] = rows;

        // the relief: flat under and round the structures and along the water
        if (terrain.Count > 0)
        {
            var own = new OrderedDictionary<string, Raster>(StringComparer.Ordinal);
            foreach (var (key, raster) in terrain)
                if (tiles.ContainsKey(key)) own[key] = raster;
            var segments = ReliefMask.Segments(map.Roads, map.Rails, map.Water, Rows(map.Perrons), Rows(map.LevelCrossings));
            terrain = ReliefMask.Apply(own, segments, terrain.Keys.ToHashSet());
        }

        var packed = new List<(string, Packed)>();
        foreach (var t in tiles.Values.OrderBy(t => t.I).ThenBy(t => t.J))
        {
            var sections = new List<Section>();
            var n = new Row();
            foreach (var (kind, type) in Kinds.Concat(Extra))
                if (t.Kinds.TryGetValue(kind, out var rows))
                {
                    sections.Add(new Section { Type = type, Rows = rows });
                    n[kind] = (double)rows.Count;
                }
            if (terrain.TryGetValue(t.Key, out var raster)) sections.Add(new Section { Type = Gdt.RasterType, Raster = raster });
            var maxH = t.Kinds.TryGetValue("buildings", out var built)
                ? built.Cast<Row>().Select(b => b.N("h") is { } h && !double.IsNaN(h) ? h : 0).Append(0).Max()
                : 0;
            packed.Add((t.Key, new Packed(t.I, t.J, 1, Gdt.Encode(new Blob(t.I, t.J, 1, Builder, sections)), n, maxH)));
        }

        // the global layer
        var buildingIds = new Dictionary<Row, int>(ReferenceEqualityComparer.Instance);
        for (var n = 0; n < map.Buildings.Count; n++) buildingIds[map.Buildings[n]] = n;
        var clipped = map.Clipped.Select(c => (object?)new Row
        {
            ["road"] = Clean(c.Road), ["building"] = (double)(buildingIds.TryGetValue(c.Building, out var g) ? g : -1),
            ["x"] = c.X, ["y"] = c.Y, ["len"] = c.Len,
        }).ToList();
        var second = new Row { ["meta"] = meta, ["counts"] = counts, ["dryCrossings"] = (double)map.DryCrossings, ["clippedWays"] = clipped };
        if (terrain.Count > 0) second["reliefMask"] = 1.0;
        static Section Meta(object? json) => new() { Type = Gdt.Meta, HasJson = true, Json = json };
        var global = new List<Section>
        {
            Meta(new Row { ["nav"] = NavRows.GlobalChains(listed).Cast<object?>().ToList() }),
            Meta(second),
            new() { Type = 2, Version = 1, Rows = [] },
            Meta(new Row { ["stations"] = map.Stations }),
            Meta(new Row { ["levelCrossings"] = map.LevelCrossings }),
            Meta(new Row { ["railRoutes"] = map.RailRoutes }),
            Meta(new Row { ["railLifts"] = map.RailLifts }),
            Meta(new Row { ["perrons"] = map.Perrons }),
        };
        return new Built(packed, Gdt.Encode(new Blob(0, 0, 0, Builder, global)), counts, CityPois.Layers(meta, places));
    }

    private static byte[] Deflate(byte[] bytes)
    {
        var result = new MemoryStream();
        using (var z = new DeflateStream(result, CompressionLevel.SmallestSize, true)) z.Write(bytes);
        return result.ToArray();
    }

    /// <summary>writeWorld: the packs of 8 x 8 tiles, the global blob and index.json into <paramref name="folder"/>.</summary>
    public static Row Write(string folder, Built built)
    {
        Directory.CreateDirectory(folder);
        foreach (var f in Directory.GetFiles(folder))
            if (f.EndsWith(".gdp", StringComparison.Ordinal) || Path.GetFileName(f) == "index.json") File.Delete(f);
        var packs = new SortedDictionary<string, List<(string Key, Packed Tile)>>(StringComparer.Ordinal);
        foreach (var (key, tile) in built.Tiles)
        {
            var name = $"p{Math.Floor((double)tile.I / PackTiles)}_{Math.Floor((double)tile.J / PackTiles)}";
            if (!packs.TryGetValue(name, out var list)) packs[name] = list = [];
            list.Add((key, tile));
        }
        var files = new Row(StringComparer.Ordinal);
        var tiles = new Row(StringComparer.Ordinal);
        List<(string Key, Row Entry)> WritePack(string name, IReadOnlyList<(string Key, byte[] Bytes)> entries)
        {
            var all = new MemoryStream();
            var result = new List<(string, Row)>();
            foreach (var (key, bytes) in entries)
            {
                var z = Deflate(bytes);
                result.Add((key, new Row { ["off"] = (double)all.Length, ["len"] = (double)z.Length, ["raw"] = (double)bytes.Length, ["hash"] = JsMath.Hash64(bytes) }));
                all.Write(z);
            }
            var whole = all.ToArray();
            var file = $"{name}-{JsMath.Hash64(whole)[..12]}.gdp";
            File.WriteAllBytes(Path.Combine(folder, file), whole);
            files[name] = new Row { ["file"] = file, ["size"] = (double)whole.Length };
            return result;
        }
        foreach (var (name, list) in packs)
        {
            var written = WritePack(name, list.Select(e => (e.Key, e.Tile.Bytes)).ToList());
            for (var n = 0; n < written.Count; n++)
            {
                var (tile, at) = (list[n].Tile, written[n].Entry);
                tiles[written[n].Key] = new Row
                {
                    ["i"] = (double)tile.I, ["j"] = (double)tile.J, ["pack"] = name, ["off"] = at["off"], ["len"] = at["len"], ["raw"] = at["raw"],
                    ["hash"] = at["hash"], ["flags"] = (double)tile.Flags, ["n"] = tile.Counts, ["maxH"] = tile.MaxH,
                };
            }
        }
        var g = WritePack("global", [("global", built.Global)])[0].Entry;
        var index = new Row
        {
            ["format"] = 1.0, ["builder"] = (double)Builder, ["frame"] = "rd-new", ["tileM"] = TileGrid.TileM,
            ["grid"] = new[] { TileGrid.GridX0, TileGrid.GridY0 }, ["rdTile0"] = new[] { (double)TileGrid.RdTileX0, TileGrid.RdTileY0 },
            ["counts"] = built.Counts, ["pois"] = built.Pois, ["packs"] = files, ["tiles"] = tiles,
            ["global"] = new Row { ["pack"] = "global", ["off"] = g["off"], ["len"] = g["len"], ["raw"] = g["raw"], ["hash"] = g["hash"] },
            ["pins"] = new Row(),
            ["sparse"] = new List<object?> { "roads", "buildings", "water", "trees", "rails", "furniture", "green" },
            ["cityTiles"] = built.Tiles.Select(t => t.Key).Order(StringComparer.Ordinal).Cast<object?>().ToList(),
        };
        File.WriteAllText(Path.Combine(folder, "index.json"), Js.Stringify(index));
        return index;
    }

    /// <param name="data">The city's data after loadCityDataLaag, as JSON.</param>
    /// <param name="root">The repository, for the floor plans.</param>
    /// <param name="world">data/world: the building records and the AHN rasters.</param>
    public static Built FromData(string data, string root, string world)
    {
        return FromJson(File.ReadAllBytes(data), root, world);
    }

    public static Built FromJson(byte[] data, string root, string world)
    {
        var rows = (Row)VerifyCity.Typed(Json.Parse(data))!;
        var plans = (Row)VerifyCity.Typed(Json.Parse(File.ReadAllBytes(Path.Combine(DataFiles.Dir(root), "interiors.json"))))!;
        var nap = Environment.GetEnvironmentVariable("GDE_RELIEF") == "0" ? [] : TerrainRasters.Load(Path.Combine(world, "ahn"));
        return Build(CityMap.Of(rows, plans), CityHeights.Load(world), nap.Count > 0 ? Relief.Of(nap) : nap);
    }
}
