using System.Text.Json;

namespace Gde.World;

/// <summary>Whether a world folder of the bake (godot/data/wereld, ADR 0111) holds all the game needs.</summary>
public static class WorldData
{
    /// <summary>
    /// The first file that is missing, or null. With <paramref name="pictures"/> also the baked tiles and interiors (a
    /// server without a screen needs only the world itself).
    /// </summary>
    public static string? Missing(string directory, bool pictures = true)
    {
        try { return FirstMissing(directory, pictures); }
        // a damaged index or manifest is no world either
        catch (Exception e) when (e is IOException or JsonException or KeyNotFoundException or InvalidOperationException or FormatException)
        {
            return pictures && File.Exists(Path.Combine(directory, "manifest.json")) ? "manifest.json" : "index.json";
        }
    }

    private static string? FirstMissing(string directory, bool pictures)
    {
        string? Absent(string name) => File.Exists(Path.Combine(directory, name)) ? null : name;
        if ((Absent("index.json") ?? Absent("facilities.json") ?? Absent("provincie-land.json") ?? Absent("provincie-bus.json")) is { } file) return file;
        var tiles = 0;
        using (var index = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(directory, "index.json"))))
        {
            // the index of the JavaScript game itself holds only a part: the bake makes the one index
            if (index.RootElement.TryGetProperty("cityTiles", out _)) return "index.json";
            foreach (var pack in index.RootElement.GetProperty("packs").EnumerateObject())
                if (Absent(pack.Value.GetProperty("file").GetString()!) is { } missing) return missing;
            tiles = index.RootElement.GetProperty("tiles").EnumerateObject().Count();
        }
        if (!pictures) return null;
        if ((Absent("manifest.json") ?? Absent(Path.Combine("interiors", "shapes.bin"))) is { } part) return part;
        var manifest = JsonSerializer.Deserialize<BakedManifest>(File.ReadAllText(Path.Combine(directory, "manifest.json")))!;
        // a test area of a developer holds fewer tiles, and says so
        if (!manifest.TestArea && manifest.Tiles.Count != tiles) return "manifest.json";
        foreach (var tile in manifest.Tiles)
            if ((Absent(tile.Key + ".gtl") ?? Absent(Path.Combine("far", tile.Key + ".gtl"))) is { } baked) return baked;
        return null;
    }
}
