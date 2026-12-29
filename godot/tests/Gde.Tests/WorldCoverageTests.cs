using System.IO.Compression;
using System.Text.Json;
using System.Text.RegularExpressions;
using Gde.Interiors;
using Gde.World;
using static Gde.Tests.InteriorSupport;

namespace Gde.Tests;

/// <summary>
/// Counts what the JavaScript game has against what the port has: every building interior, hall, building kit and world
/// detail. The tests on baked data do nothing when nothing was baked.
/// </summary>
public static class WorldCoverageTests
{
    private static string Interiors => Path.Combine(Root(), "data", "wereld", "interiors");
    // the hand made halls, frozen so the check stays when the JavaScript game is gone
    private static readonly string[] Halls =
        ["forum", "martinikerk", "aakerk", "korenbeurs", "hoofdstation", "jozefkathedraal", "schouwburg", "remonstrants", "goudkantoor", "groningermuseum"];

    [Test]
    public static void EveryGeometryModuleOfTheJavaScriptGameIsAccountedFor()
    {
        var shape = new Regex(@"new THREE\.(Mesh|InstancedMesh|BufferGeometry|[A-Za-z]+Geometry)\b|\b(BoxGeometry|CylinderGeometry)\(");
        var modules = Directory.GetFiles(JavaScriptGame.Folder, "*.js").Where(f => shape.IsMatch(File.ReadAllText(f))).Select(f => Path.GetFileName(f)!).ToHashSet();
        // loaded by a baker: its shapes (or its data) come across by baking
        var baked = Directory.GetFiles(Path.Combine(Root(), "tools"), "*.mjs", SearchOption.AllDirectories)
            .SelectMany(f => Regex.Matches(File.ReadAllText(f), @"[A-Za-z0-9_]+\.js\b").Select(m => m.Value)).ToHashSet();
        using var manifest = JsonDocument.Parse(File.ReadAllText(Path.Combine(Root(), "tests", "Gde.Tests", "world-coverage.json")));
        var listed = new List<string>();
        foreach (var group in manifest.RootElement.EnumerateObject().Where(g => !g.Name.StartsWith('_')))
            listed.AddRange(group.Value.ValueKind == JsonValueKind.Array
                ? group.Value.EnumerateArray().Select(v => v.GetString()!)
                : group.Value.EnumerateObject().Select(v => v.Name));
        var unknown = modules.Where(m => !baked.Contains(m) && !listed.Contains(m)).Order().ToList();
        Check.That(unknown.Count == 0, $"not in world-coverage.json: {string.Join(", ", unknown)}");
        var gone = listed.Where(m => !File.Exists(Path.Combine(JavaScriptGame.Folder, m))).ToList();
        Check.That(gone.Count == 0, $"no longer in the game: {string.Join(", ", gone)}");
        Check.Equal(listed.Count, listed.Distinct().Count(), "listed once");
    }

    [Test]
    public static void TheFrozenHallsAreThoseOfTheJavaScriptGame()
    {
        var ids = Regex.Matches(File.ReadAllText(JavaScriptGame.File("interieurplan.js")), @"INTERIEUREN\.push\(\{\s*id: '(\w+)'")
            .Select(m => m.Groups[1].Value).Append("groningermuseum");
        Check.That(ids.SequenceEqual(Halls), "halls of the game");
    }

    [Test]
    public static void EveryHandMadeHallIsBaked()
    {
        if (BakedStore.Open(Interiors) is null) return;
        var wanted = Halls;
        var baked = HallSet.Load(Path.Combine(Interiors, "halls.bin")).All;
        var missing = wanted.Where(id => !baked.Any(h => h.Id == id && h.Rooms.Length > 0 && h.Triangles.Length > 0)).ToList();
        Check.That(missing.Count == 0, $"halls missing: {string.Join(", ", missing)}");
    }

    [Test]
    public static void EveryTileAndEveryEnterableBuildingIsBaked()
    {
        if (BakedStore.Open(Interiors) is not { } store) return;
        using var counts = JsonDocument.Parse(File.ReadAllText(Path.Combine(Interiors, "counts.json")));
        Check.That(!counts.RootElement.TryGetProperty("errors", out var errors) || errors.GetInt32() == 0, "no building failed");
        var world = Check.World();
        var wanted = WorldIndex.Open(world).Tiles.Values.Select(t => t.Key).ToList();
        var missing = wanted.Where(n => !File.Exists(Path.Combine(Interiors, n + ".gin"))).ToList();
        Check.That(missing.Count == 0, $"{missing.Count} of {wanted.Count} tiles not baked, such as {string.Join(", ", missing.Take(5))}");
        var rooms = wanted.Sum(n => Records(Path.Combine(Interiors, n + ".gin")));
        Check.Equal(counts.RootElement.GetProperty("enterable").GetInt32(), rooms, "interiors in the files");
        // every item of furniture has a shape to draw
        var empty = new HashSet<string>();
        var drawn = 0;
        foreach (var name in wanted.Where((_, i) => i % 40 == 0))
        {
            Check.That(store.ReadTile(name), name);
            foreach (var id in Ids(Path.Combine(Interiors, name + ".gin")).Take(50))
                foreach (var item in store.Get(id)!.Levels.SelectMany(l => l.Layout.Items))
                {
                    drawn++;
                    if (store.Shape(item.Shape).Count == 0) empty.Add(item.Type);
                }
        }
        Check.That(drawn > 1000, $"items {drawn}");
        Check.That(empty.Count == 0, $"furniture without a shape: {string.Join(", ", empty)}");
    }

    [Test]
    public static void BakedRoomsBelongToTheBuildingsOfTheWorld()
    {
        if (BakedStore.Open(Interiors) is null) return;
        var lost = 0;
        var found = 0;
        foreach (var tile in WorldIndex.Open(Check.World()).Tiles.Values.OrderBy(t => t.Key, StringComparer.Ordinal).Where((_, i) => i % 20 == 0))
        {
            var blob = new byte[tile.Length];
            using (var f = File.OpenRead(tile.File))
            {
                f.Position = tile.Offset;
                f.ReadExactly(blob);
            }
            var ids = new HashSet<long>();
            if (Gdt.ReadTile(blob).TryGetValue(Gdt.Buildings, out var table))
                for (var row = 0; row < table.Rows; row++)
                    if (table.Points("pts", row) is { Length: > 0 } p) ids.Add(BakedStore.IdOf(p[0].X, p[0].Y));
            foreach (var id in Ids(Path.Combine(Interiors, tile.Key + ".gin")))
                if (ids.Contains(id)) found++;
                else lost++;
        }
        Check.That(found > 1000 && lost == 0, $"interiors found {found}, without a building {lost}");
    }

    [Test]
    public static void EveryBuildingKitIsBaked()
    {
        if (Counts("heroes.counts.json") is not { } counts) return;
        Check.Equal(0, counts.RootElement.GetProperty("failed").GetInt32(), "no model failed");
        var kits = counts.RootElement.GetProperty("kits").GetInt32();
        Check.Equal(counts.RootElement.GetProperty("kitsWanted").GetInt32(), kits, "kits");
        Check.That(kits > 600, $"kits {kits}");
    }

    [Test]
    public static void TheWorldDetailsMatchTheData()
    {
        if (Counts("details.counts.json") is not { } counts) return;
        var root = counts.RootElement;
        int Made(string name) => root.TryGetProperty(name, out var v) ? v.GetInt32() : 0;
        var source = root.GetProperty("source");
        var province = source.GetProperty("turbines").GetInt32() > 0;
        foreach (var (data, made) in new[]
        {
            ("businesses", "businesses"), ("platformRows", "platformRows"), ("barriers", "barrierSpots"),
            ("sluices", "sluiceSpots"), ("turbines", "turbines"), ("pylons", "pylons"), ("soccerFields", "soccerFields"), ("waterSpots", "waterSpotPlaces"),
        })
            Check.That(Made(made) >= source.GetProperty(data).GetInt32(), $"{data}: {Made(made)} of {source.GetProperty(data).GetInt32()}");
        // city parks and doubled platforms of the list are left out by the game as well
        var places = source.GetProperty("streekPlaces").GetInt32();
        Check.That(Made("landSpotPlaces") >= places * 85 / 100, $"landSpotPlaces: {Made("landSpotPlaces")} of {places}");
        string[] parts = ["platforms", "barriers", "paddepoel", "shipyard", "signals", "horeca", "parking", "landspots", "garages",
            "padel", "sluices", "quays", "atmosphere", "streetPlates", "parkedBikes", "pitches", "waterspots"];
        if (province) parts = [.. parts, "discgolf", "skatepark", "airfields", "farprops", "sea", "sandFlats"];
        var absent = parts.Where(p => Made(p) == 0).ToList();
        Check.That(absent.Count == 0, $"nothing exported for: {string.Join(", ", absent)}");
    }

    private static JsonDocument? Counts(string name)
    {
        var file = new[] { Path.Combine(Root(), "data", "wereld", name) }.FirstOrDefault(File.Exists);
        return file is null ? null : JsonDocument.Parse(File.ReadAllText(file));
    }

    private static int Records(string file)
    {
        using var zipped = new GZipStream(File.OpenRead(file), CompressionMode.Decompress);
        using var r = new BinaryReader(zipped);
        r.ReadUInt32();
        return r.ReadInt32();
    }

    private static List<long> Ids(string file)
    {
        using var zipped = new GZipStream(File.OpenRead(file), CompressionMode.Decompress);
        using var r = new BinaryReader(zipped);
        r.ReadUInt32();
        var ids = new long[r.ReadUInt32()];
        for (var i = 0; i < ids.Length; i++)
        {
            ids[i] = r.ReadInt64();
            r.ReadInt64();
        }
        return [.. ids];
    }
}
