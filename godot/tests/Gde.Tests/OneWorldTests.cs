using System.Text.Json;
using System.Text.RegularExpressions;
using Gde.World;

namespace Gde.Tests;

/// <summary>There is one world (ADR 0111): the province, in which the city is a place.</summary>
public static class OneWorldTests
{
    private static string Godot => Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../.."));

    // the names of the old split; only the files that make or read the two layers of the world build may use its two
    // indices; what comes after the step "world" of the baker reads one world
    private static readonly Regex Split = new(@"index-provincie|cityTiles|cityOnly|data/(city|provincie|interiors)\b|--(city|province)\b|CITY_DIR|PROVINCE_DIR");

    private static readonly Dictionary<string, string> Allowed = new()
    {
        ["tools/Gde.Baker/WorldExport.cs"] = "merges the two into one",
        ["tools/Gde.Baker/hero_export.mjs"] = "runs on the build of the JavaScript game",
        ["tools/Gde.Baker/DetailMap.cs"] = "reads the built-up tiles of the two indices for the quays and the game's places",
        ["tools/Gde.Baker/DetailParts.cs"] = "reads the tile order of the two indices, as WorldExport.cs merges them",
        ["tools/Gde.Baker/DetailFarProps.cs"] = "reads the turbines and pylons of the province index, as WorldExport.cs merges it",
        ["tools/interior-bake/places.mjs"] = "loads the build of the JavaScript game",
        ["tools/Gde.Baker/street_reference.mjs"] = "makes the reference cases from the build of the JavaScript game",
        ["tools/Gde.WorldBuilder/"] = "writes and checks the two layers that the step world merges (a folder)",
        ["tools/Gde.WorldBuilder/Verify.cs"] = "compares with a world the JavaScript build made, with its two indices",
        ["src/Gde.World/WorldData.cs"] = "rejects the index that has not been merged",
    };

    [Test]
    public static void NothingSplitsCityAndProvince()
    {
        var files = new[] { "src", "tools", "scripts" }
            .SelectMany(d => Directory.EnumerateFiles(Path.Combine(Godot, d), "*", SearchOption.AllDirectories))
            .Where(f => Path.GetExtension(f) is ".cs" or ".sh" or ".mjs")
            .Concat(Directory.EnumerateFiles(Path.Combine(Godot, "..", ".github", "workflows"), "godot*.yml"))
            .Select(f => (Path: f, Name: Path.GetRelativePath(Godot, f).Replace('\\', '/')))
            .Where(f => !f.Name.Contains("/obj/") && !f.Name.Contains("/bin/") && !f.Name.Contains("/.godot/"));
        var found = new List<string>();
        foreach (var (path, name) in files)
        {
            if (Allowed.Keys.Any(a => name == a || a.EndsWith('/') && name.StartsWith(a, StringComparison.Ordinal))) continue;
            // the photo tool of the JavaScript game calls its pinned tiles the city
            foreach (var line in File.ReadAllLines(path).Where(l => !l.Contains("aerialphoto.mjs")))
                if (Split.IsMatch(line)) found.Add($"{name}: {line.Trim()}");
        }
        Check.That(found.Count == 0, string.Join("\n", found));
    }

    [Test]
    public static void AnIncompleteWorldSaysWhatIsMissing()
    {
        var folder = Directory.CreateDirectory(Path.Combine(AppContext.BaseDirectory, "one-world-" + Guid.NewGuid().ToString("N"))).FullName;
        try
        {
            void Write(string name, string text = "")
            {
                var path = Path.Combine(folder, name);
                Directory.CreateDirectory(Path.GetDirectoryName(path)!);
                File.WriteAllText(path, text);
            }
            Check.Equal("index.json", WorldData.Missing(folder));
            foreach (var name in new[] { "facilities.json", "provincie-land.json", "provincie-bus.json", "a.gdp", "interiors/shapes.bin" }) Write(name);
            Write("index.json", """{"cityTiles":[],"packs":{},"tiles":{}}""");
            Check.Equal("index.json", WorldData.Missing(folder), "the index that was not merged");
            Write("index.json", """{"packs":{"a":{"file":"a.gdp"}},"tiles":{"1_1":{},"1_2":{}}}""");
            Check.Equal(null, WorldData.Missing(folder, pictures: false), "enough for a server");
            Check.Equal("manifest.json", WorldData.Missing(folder));
            void Manifest(bool testArea) => Write("manifest.json", JsonSerializer.Serialize(new BakedManifest([new("1_1", 0, 0)], [], testArea)));
            Manifest(false);
            Check.Equal("manifest.json", WorldData.Missing(folder), "a tile short");
            Manifest(true);
            Check.Equal("1_1.gtl", WorldData.Missing(folder));
            Write("1_1.gtl");
            Write("far/1_1.gtl");
            Check.Equal(null, WorldData.Missing(folder), "a test area says so itself");
        }
        finally
        {
            Directory.Delete(folder, true);
        }
    }

    [Test]
    public static void EveryTileHasTheSameGroundColour()
    {
        var index = WorldIndex.Open(Check.World());
        var bare = new List<string>();
        var coloured = 0;
        foreach (var tile in index.Core)
        {
            var blob = new byte[tile.Length];
            using (var f = File.OpenRead(tile.File))
            {
                f.Position = tile.Offset;
                f.ReadExactly(blob);
            }
            if (Gdt.ReadBlob(blob, "gk1") is null) bare.Add(tile.Key);
            else coloured++;
        }
        if (coloured == 0) throw new Skip("a world without aerial photos");
        // only the sea has none
        Check.That(bare.Count * 10 < coloured, $"without ground colour: {string.Join(", ", bare)}");
    }
}
