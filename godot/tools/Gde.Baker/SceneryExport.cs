using System.IO.Compression;
using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The parts of the scenery file (format: Scenery.cs) that the baker makes itself: the shop types and shops, the signs of
/// the catalogue, the routed signposts and the marinas. The rest comes from StreetExport.cs and SignExport.cs and is added to.
/// </summary>
internal static class SceneryExport
{
    /// <param name="world">The one world (index.json, packs, wegwijzers.json.gz).</param>
    public static void Complete(string file, string world, string game)
    {
        var data = Path.GetFullPath(Path.Combine(game, "..", "godot", "data-src", "scenery"));
        JsonNode Read(string path) => JsonNode.Parse(File.ReadAllBytes(path))!;
        var scenery = File.Exists(file) && new FileInfo(file).Length > 0 ? Read(file).AsObject() : [];

        var kinds = Read(Path.Combine(data, "shop-kinds.json")).AsArray();
        var (bounds, tiles) = Extent(world);
        // facilities.js inBuiltWorld: the city map, or any tile of the world
        bool Built(double x, double y) => x > bounds[0] && x < bounds[2] && y > bounds[1] && y < bounds[3]
            || tiles.Contains(((int)Math.Floor((x - 330) / 1000), (int)Math.Floor((y - 75) / 1000)));
        scenery["shops"] = Shops.List(game, bounds, Built, kinds);
        scenery["kinds"] = kinds;

        // only the signs that stand somewhere
        var signs = Read(Path.Combine(data, "signs.json")).AsObject();
        var catalog = new JsonObject();
        foreach (var sign in scenery["signs"]?.AsArray() ?? [])
        {
            var id = (string)sign![4]!;
            if (!catalog.ContainsKey(id)) catalog[id] = signs[id]!.DeepClone();
        }
        scenery["catalog"] = catalog;

        var boards = Path.Combine(world, "wegwijzers.json.gz");
        if (File.Exists(boards))
        {
            using var inflate = new GZipStream(File.OpenRead(boards), CompressionMode.Decompress);
            scenery["boards"] = SignBoards.Read(JsonNode.Parse(inflate)!);
        }
        else scenery["boards"] = new JsonArray();

        scenery["marinas"] = new JsonArray(Read(DataSrc.Place(game, "marinas.json"))["marinas"]!.AsArray().Select(m => (JsonNode)new JsonObject
        {
            ["name"] = m!["name"]!.DeepClone(),
            ["fingers"] = m["fingers"]!.DeepClone(),
            ["berths"] = new JsonArray(m["berths"]!.AsArray().Select(b => (JsonNode)new JsonArray(
                b!["x"]!.DeepClone(), b["y"]!.DeepClone(), b["a"]!.DeepClone(), b["k"]!.DeepClone())).ToArray()),
        }).ToArray());
        File.WriteAllText(file, scenery.ToJsonString());
    }

    // the bounds of the city map (global meta of the world) and the tiles there are
    private static (double[] Bounds, HashSet<(int, int)> Tiles) Extent(string world)
    {
        using var index = JsonDocument.Parse(File.ReadAllText(Path.Combine(world, "index.json")));
        var root = index.RootElement;
        var tiles = root.GetProperty("tiles").EnumerateObject().Select(t => (t.Value.GetProperty("i").GetInt32(), t.Value.GetProperty("j").GetInt32())).ToHashSet();
        var global = root.GetProperty("global");
        var bytes = new byte[global.GetProperty("len").GetInt32()];
        using (var pack = File.OpenRead(Path.Combine(world, root.GetProperty("packs").GetProperty(global.GetProperty("pack").GetString()!).GetProperty("file").GetString()!)))
        {
            pack.Position = global.GetProperty("off").GetInt64();
            pack.ReadExactly(bytes);
        }
        foreach (var text in Gdt.ReadMetaText(bytes))
        {
            using var meta = JsonDocument.Parse(text);
            if (meta.RootElement.TryGetProperty("meta", out var m) && m.TryGetProperty("bounds", out var b))
                return (b.EnumerateArray().Select(v => v.GetDouble()).ToArray(), tiles);
        }
        throw new InvalidOperationException("the global data of the world has no bounds");
    }
}
