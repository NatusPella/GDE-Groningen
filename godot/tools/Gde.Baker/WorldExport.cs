using System.IO.Compression;
using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The first step of the bake (ADR 0111): there is one world. The build of the JavaScript game writes it as two indices
/// (the pinned tiles and the province layer); this merges them into one index.json in the output folder, with the packs
/// and the data files next to it, and gives the pinned tiles the same ground colour from the aerial photo as all other
/// tiles, on the copy. The source world is only read.
/// The ground colour needs the photo cache (data/cache/luchtfoto, or GDE_AERIAL_DIR) and takes the road surface from the
/// BGT cache (data/cache/bgt, GDE_BGT_DIR) when it is there; both are looked for in the repository of the source world
/// and in this one.
/// </summary>
internal static class WorldExport
{
    public static void Run(string source, string output, string game)
    {
        source = Path.GetFullPath(source);
        output = Path.GetFullPath(output);
        if (source == output) throw new InvalidOperationException("the output folder must not be the source world");
        var own = Json(source, "index.json");
        var land = Json(source, "index-provincie.json");

        // the built world keeps what the pinned tiles cover as empty entries of the province layer: they add nothing
        var ownTiles = own["tiles"]!.AsObject();
        var landTiles = land["tiles"]!.AsObject().Where(t => !Truthy(t.Value!["in"])).ToList();
        var taken = ownTiles.Select(t => ((int)t.Value!["i"]!, (int)t.Value!["j"]!)).ToHashSet();
        foreach (var (key, t) in landTiles)
            if (taken.Contains(((int)t!["i"]!, (int)t["j"]!)))
                throw new InvalidOperationException($"tile {key} is in both layers: build the world again (desktop/build.mjs)");

        Directory.CreateDirectory(output);
        var files = Used(own, ownTiles.Select(t => t.Value!)).Concat(Used(land, landTiles.Select(t => t.Value!))).Select(p => (string)p.Value!["file"]!);
        // the other indices and their packs are not part of the one world
        var rest = new DirectoryInfo(source).EnumerateFileSystemInfos().Select(f => f.Name)
            .Where(n => !(n.EndsWith(".gdp", StringComparison.Ordinal) || n.StartsWith("index", StringComparison.Ordinal) || n == "corridor-land.json"));
        foreach (var name in files.Concat(rest)) Copy(Path.Combine(source, name), Path.Combine(output, name));
        // the fuel stations: the terrain reads them with the world
        File.Copy(DataSrc.Place(game, "facilities.json"), Path.Combine(output, "facilities.json"), true);

        // ---------------------------------------------------------------- the same ground colour everywhere
        File.WriteAllText(Path.Combine(output, "index.json"), JsMath.Stringify(own));
        if (land["global"]?["groundColor"] is not null) Colour(source, output);

        // ---------------------------------------------------------------- one index
        var merged = Json(output, "index.json");
        var tiles = new JsonObject();
        foreach (var (key, t) in merged["tiles"]!.AsObject()) tiles[key] = t!.DeepClone();
        foreach (var (key, t) in landTiles) tiles[key] = t!.DeepClone();
        var global = land["global"]!.DeepClone().AsObject();
        foreach (var key in new[] { "pack", "off", "len", "raw", "hash" }) global[key] = merged["global"]![key]?.DeepClone();
        foreach (var key in new[] { "city", "overlays", "missing", "empty" }) global.Remove(key);
        var packs = new JsonObject();
        foreach (var (name, pack) in Used(merged, merged["tiles"]!.AsObject().Select(t => t.Value!)).Concat(Used(land, landTiles.Select(t => t.Value!))))
            packs[name] = pack!.DeepClone();
        // packs that the ground colour step has replaced stay behind on disk otherwise
        var keep = packs.Select(p => (string)p.Value!["file"]!).ToHashSet();
        foreach (var file in Directory.EnumerateFiles(output, "*.gdp"))
            if (!keep.Contains(Path.GetFileName(file))) File.Delete(file);
        var index = new JsonObject();
        foreach (var key in new[] { "format", "builder", "frame", "tileM", "grid", "rdTile0", "pois" })
            if (merged.ContainsKey(key)) index[key] = merged[key]?.DeepClone();
        index["packs"] = packs;
        index["tiles"] = tiles;
        index["global"] = global;
        File.WriteAllText(Path.Combine(output, "index.json"), JsMath.Stringify(index));
        Console.WriteLine($"world: {tiles.Count} tiles in one index");
        LevelSeams(output);
    }

    // no steps in the terrain where two tiles meet (#1855): the game and the baker read the same rasters
    private static void LevelSeams(string output)
    {
        var index = Json(output, "index.json");
        var keys = new Dictionary<(int I, int J), string>();
        var rasters = new Dictionary<(int I, int J), TerrainRaster>();
        foreach (var (key, t) in index["tiles"]!.AsObject())
        {
            if (Truthy(t!["ov"]) || Truthy(t["in"]) || key.StartsWith('o')) continue;
            Gdt.ReadTile(Slice(output, index, t), out var raster, Gdt.RasterSection);
            if (raster is null) continue;
            var at = ((int)t["i"]!, (int)t["j"]!);
            keys[at] = key;
            rasters[at] = raster;
        }
        var replace = new Dictionary<string, byte[]>();
        foreach (var at in TerrainSeams.Level(rasters))
        {
            var raw = new MemoryStream();
            using (var inflate = new DeflateStream(new MemoryStream(Slice(output, index, index["tiles"]![keys[at]]!)), CompressionMode.Decompress)) inflate.CopyTo(raw);
            var bytes = raw.ToArray();
            if (Gdt.PatchRaster(bytes, rasters[at].Values)) replace[keys[at]] = bytes;
        }
        if (replace.Count == 0) return;
        Repack(output, index, replace);
        File.WriteAllText(Path.Combine(output, "index.json"), JsMath.Stringify(index));
        Console.WriteLine($"world: terrain steps on tile edges levelled in {replace.Count} tiles");
    }

    private static JsonObject Json(string directory, string name)
    {
        var file = Path.Combine(directory, name);
        if (!File.Exists(file)) throw new InvalidOperationException($"incomplete world: {file} is missing");
        return JsonNode.Parse(File.ReadAllBytes(file))!.AsObject();
    }

    private static bool Truthy(JsonNode? node) => node?.GetValueKind() switch
    {
        null or JsonValueKind.Null or JsonValueKind.False => false,
        JsonValueKind.Number => (double)node != 0,
        JsonValueKind.String => (string)node! != "",
        _ => true,
    };

    // the packs these tiles (and the global data) lie in, by name
    private static IEnumerable<KeyValuePair<string, JsonNode?>> Used(JsonObject index, IEnumerable<JsonNode> tiles)
    {
        var names = new SortedSet<string>(tiles.Select(t => (string)t["pack"]!), StringComparer.Ordinal);
        if (index["global"]?["pack"] is { } pack) names.Add((string)pack!);
        return names.Select(n => KeyValuePair.Create(n, index["packs"]![n]));
    }

    private static void Copy(string from, string to)
    {
        if (!Directory.Exists(from))
        {
            File.Copy(from, to, true);
            return;
        }
        Directory.CreateDirectory(to);
        foreach (var entry in new DirectoryInfo(from).EnumerateFileSystemInfos()) Copy(entry.FullName, Path.Combine(to, entry.Name));
    }

    private static byte[] Slice(string directory, JsonObject index, JsonNode tile)
    {
        var bytes = new byte[(long)tile["len"]!];
        using var f = File.OpenRead(Path.Combine(directory, (string)index["packs"]![(string)tile["pack"]!]!["file"]!));
        f.Position = (long)tile["off"]!;
        f.ReadExactly(bytes);
        return bytes;
    }

    // a tile without land is sea
    private static List<string> WithoutColour(string directory, JsonObject index) =>
        index["tiles"]!.AsObject()
            .Where(t => ((int)t.Value!["flags"]! & 1) != 0 && Gdt.ReadBlob(Slice(directory, index, t.Value), GroundColourBake.Name) is null)
            .Select(t => t.Key).ToList();

    // the folder of a cache: from the environment, else in the repository of the source world or in this one
    private static string Cache(string variable, string source, string name)
    {
        if (System.Environment.GetEnvironmentVariable(variable) is { Length: > 0 } set) return set;
        // the source is <repo>/desktop/build/game/world
        var repos = new[] { Path.GetFullPath(Path.Combine(source, "..", "..", "..", "..")), Repository() };
        var found = repos.Where(r => r.Length > 0).Select(r => Path.Combine(r, "data", "cache", name)).FirstOrDefault(Directory.Exists);
        return found ?? Path.Combine(repos[1], "data", "cache", name);
    }

    private static string Repository()
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
            if (File.Exists(Path.Combine(dir.FullName, "godot", "Gde.slnx"))) return dir.FullName;
        return "";
    }

    private static void Colour(string source, string output)
    {
        var index = Json(output, "index.json");
        var missing = WithoutColour(output, index);
        if (missing.Count == 0) return;
        var bake = new GroundColourBake(Cache("GDE_AERIAL_DIR", source, "luchtfoto"), Cache("GDE_BGT_DIR", source, "bgt"));
        var replace = new Dictionary<string, byte[]>();
        var wanted = missing.ToHashSet();
        foreach (var (key, t) in index["tiles"]!.AsObject().OrderBy(t => t.Key, StringComparer.Ordinal))
        {
            if (Truthy(t!["ov"]) || Truthy(t["in"]) || key.StartsWith('o') || !wanted.Contains(key)) continue;
            var raw = new MemoryStream();
            using (var inflate = new DeflateStream(new MemoryStream(Slice(output, index, t)), CompressionMode.Decompress)) inflate.CopyTo(raw);
            if (bake.Bake(key, (int)t["flags"]!, raw.ToArray()) is { } changed) replace[key] = changed;
        }
        if (replace.Count > 0)
        {
            Repack(output, index, replace);
            var global = index["global"]?.AsObject() ?? [];
            global["groundColor"] = new JsonObject
            {
                ["version"] = GroundColourBake.Version,
                ["layer"] = GroundColourBake.Layer,
                ["tiles"] = replace.Count,
            };
            if (index["global"] is null) index["global"] = global;
            File.WriteAllText(Path.Combine(output, "index.json"), JsMath.Stringify(index));
        }
        var left = WithoutColour(output, index);
        if (left.Count > 0)
            throw new InvalidOperationException($"no ground colour for {left.Count} tiles ({string.Join(", ", left.Take(5))}): " +
                "the aerial photo cache is missing, set GDE_AERIAL_DIR");
        Console.WriteLine($"world: ground colour added to {missing.Count} tiles");
    }

    // writes the packs with a changed tile again (new file name); the other tiles go over as their compressed slice
    private static void Repack(string directory, JsonObject index, Dictionary<string, byte[]> replace)
    {
        var tiles = index["tiles"]!.AsObject();
        foreach (var pack in replace.Keys.Select(k => (string)tiles[k]!["pack"]!).Distinct().ToList())
        {
            var old = (string)index["packs"]![pack]!["file"]!;
            var bytes = File.ReadAllBytes(Path.Combine(directory, old));
            var all = new MemoryStream();
            foreach (var (key, t) in tiles.Where(t => (string)t.Value!["pack"]! == pack).OrderBy(t => (long)t.Value!["off"]!).ToList())
            {
                var offset = all.Length;
                if (replace.TryGetValue(key, out var raw))
                {
                    using (var deflate = new DeflateStream(all, CompressionLevel.SmallestSize, true)) deflate.Write(raw);
                    t!["raw"] = raw.Length;
                    t["hash"] = JsMath.Hash64(raw);
                }
                else all.Write(bytes, (int)(long)t!["off"]!, (int)t["len"]!);
                t["off"] = offset;
                t["len"] = all.Length - offset;
            }
            var packed = all.ToArray();
            var file = $"{pack}-{JsMath.Hash64(packed)[..12]}.gdp";
            File.WriteAllBytes(Path.Combine(directory, file), packed);
            if (file != old) File.Delete(Path.Combine(directory, old));
            index["packs"]![pack] = new JsonObject { ["file"] = file, ["size"] = packed.Length };
        }
    }
}
