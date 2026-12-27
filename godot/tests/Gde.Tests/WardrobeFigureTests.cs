using System.Diagnostics;
using System.Text.Json;
using Gde.Linked.Characters;
using Gde.Wardrobe;

namespace Gde.Tests;

/// <summary>Every garment of the JavaScript game reaches the figure: the baked pack against the catalogue.</summary>
public static class WardrobeFigureTests
{
    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent;
        return dir?.FullName ?? throw new InvalidOperationException("godot root not found");
    }

    private static readonly Lazy<WardrobeCatalog> Data = new(() => WardrobeCatalog.Load(Path.Combine(Root(), "data-src", "wardrobe")));
    private static readonly Lazy<FigurePack> Pack = new(() => FigurePack.Load(Path.Combine(Root(), "data-src", "wardrobe", "figures.bin.gz")));

    // one triangle of skin stands in for the head of the person pack
    private static readonly FigureMesh Head = new([0, 1.6f, 0, 0.1f, 1.6f, 0, 0, 1.7f, 0], new float[12], new float[12],
        [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1], [0, 1, 2]);
    private static readonly Grip Hand = new(3, (x, y, z) => (x, y + 1, z));

    private static Figure Wear(bool female, int level, params string[] pieces) =>
        Pack.Value.Dressed(female, "short", pieces, Head, level, Hand, Hand);

    private static float[] ColoursOf(Figure figure, string source) =>
        [.. figure.Chunks.Where(c => c.Source == source).SelectMany(c => figure.Mesh.Colors.Skip(c.FirstVertex * 4).Take(c.Vertices * 4))];

    private static void Sound(Figure figure, string what)
    {
        var mesh = figure.Mesh;
        var vertices = mesh.Positions.Length / 3;
        Check.That(mesh.Bones.Length == vertices * 4 && mesh.Weights.Length == vertices * 4 && mesh.Colors.Length == vertices * 4, what + ": arrays");
        Check.That(mesh.Indices.Length % 3 == 0 && mesh.Indices.All(i => i >= 0 && i < vertices), what + ": indices");
        Check.That(mesh.Positions.All(p => float.IsFinite(p) && Math.Abs(p) < 4), what + ": positions");
        Check.That(mesh.Bones.All(b => b >= 0 && b < 64), what + ": bones");
    }

    [Test]
    public static void ThePackHoldsTheWholeCatalogue()
    {
        var items = Data.Value.Data.Items;
        Check.Equal(string.Join(' ', items.Select(i => i.Id).Order()), string.Join(' ', Pack.Value.Items.Order()), "garments");
        foreach (var item in items)
        {
            Check.Equal(item.Slot, Pack.Value.SlotOf(item.Id), item.Id);
            Check.Equal(string.Join(' ', item.Colors), string.Join(' ', Pack.Value.ColorsOf(item.Id)), item.Id);
        }
    }

    [Test]
    public static void StubbleIsPaintOnTheSkinNotBlocks()
    {
        var bare = Wear(false, 0);
        var stubbled = Wear(false, 0, "stoppels.natuur");
        Check.Equal(bare.Mesh.Indices.Length, stubbled.Mesh.Indices.Length, "no geometry");
        // the stand-in head is skin marked as jaw
        Check.That(stubbled.Mesh.Colors[4] < bare.Mesh.Colors[4], "the jaw is darker");
    }

    [Test]
    public static void TheCatalogueOfTheJavaScriptGameIsBaked()
    {
        var module = new Uri(Path.Combine(Root(), "..", "game", "js", "clothingdata.js")).AbsoluteUri;
        var start = new ProcessStartInfo("node") { RedirectStandardOutput = true, UseShellExecute = false };
        start.ArgumentList.Add("-e");
        start.ArgumentList.Add($"import('{module}').then(d => console.log(JSON.stringify(d.ITEMS.map(i => [i.id, i.slot, i.colors.join(' ')]))))");
        string output;
        try
        {
            using var node = Process.Start(start)!;
            output = node.StandardOutput.ReadToEnd();
            node.WaitForExit();
            Check.Equal(0, node.ExitCode, "node");
        }
        catch (System.ComponentModel.Win32Exception) { throw new Skip("node not found"); }
        using var document = JsonDocument.Parse(output);
        var rows = document.RootElement.EnumerateArray().ToList();
        Check.Equal(rows.Count, Pack.Value.Items.Count(), "number of garments");
        foreach (var row in rows)
        {
            var id = row[0].GetString()!;
            Check.That(Pack.Value.Items.Contains(id), id + " is missing: bake again");
            Check.Equal(row[1].GetString(), Pack.Value.SlotOf(id), id);
            Check.Equal(row[2].GetString(), string.Join(' ', Pack.Value.ColorsOf(id)), id + ": bake again");
        }
    }

    [Test]
    public static void EveryGarmentInEveryColourIsOnTheFigure()
    {
        var missing = new List<string>();
        var same = new List<string>();
        foreach (var female in (bool[])[false, true])
            foreach (var item in Data.Value.Data.Items)
            {
                var looks = new HashSet<string>();
                foreach (var color in item.Colors)
                {
                    var figure = Wear(female, 0, $"{item.Id}.{color}");
                    Sound(figure, item.Id);
                    var chunk = figure.Chunks.FirstOrDefault(c => c.Source == item.Id);
                    // stubble is paint on the head, see StubbleIsPaintOnTheSkinNotBlocks
                    if (chunk.Indices == 0 && item.Id != "stoppels") missing.Add($"{item.Id}.{color} {(female ? "vrouw" : "man")}");
                    looks.Add(string.Join(',', ColoursOf(figure, item.Id)));
                }
                // these three have a fixed colour in the JavaScript builders too (dark lenses, a gold clip)
                if (looks.Count != item.Colors.Length && item.Id is not ("zwembril" or "sportbril" or "haarclip")) same.Add($"{item.Id} {looks.Count}/{item.Colors.Length}");
            }
        Check.That(missing.Count == 0, $"not on the figure ({missing.Count}): {string.Join(' ', missing.Take(20))}");
        Check.That(same.Count == 0, $"colours that look alike ({same.Count}): {string.Join(' ', same)}");
    }

    [Test]
    public static void HairStaysUnderTheCrownOfACap()
    {
        var models = Path.Combine(RulesSource.Repo, "game", "models", "mensen");
        foreach (var female in (bool[])[false, true])
        {
            var rig = CharacterRig.Load(models, female ? "vrouw" : "man");
            foreach (var style in Data.Value.Appearance.HairStyles)
            {
                var near = Array.Find(rig.Slots[(int)PartSlot.Head], p => p.Id == Pack.Value.HeadOf(female, style))!.Levels[0];
                var head = new FigureMesh([.. near.Positions.SelectMany(p => new[] { p.X, p.Y, p.Z })], near.Bones, near.Weights, near.Colors, near.Indices);
                var figure = Pack.Value.Dressed(female, style, ["stadjerspet.roest"], head, 0, Hand, Hand);
                float Top(string source)
                {
                    var chunk = figure.Chunks.First(c => c.Source == source);
                    return Enumerable.Range(chunk.FirstVertex, chunk.Vertices).Max(v => figure.Mesh.Positions[v * 3 + 1]);
                }
                Check.That(Top("head") < Top("stadjerspet") - 0.012f, $"{style} {(female ? "vrouw" : "man")}: {Top("head")} under {Top("stadjerspet")}");
            }
        }
    }

    [Test]
    public static void ClothesStayOnAtADistance()
    {
        foreach (var female in (bool[])[false, true])
            foreach (var item in Data.Value.Data.Items.Where(i => i.Slot is "top" or "outer" or "bottom" or "shoes"))
                foreach (var level in (int[])[1, 2])
                    Check.That(Wear(female, level, $"{item.Id}.{item.Colors[0]}").Chunks.Any(c => c.Source == item.Id), $"{item.Id} at level {level}");
    }

    [Test]
    public static void EveryOutfitOfTheGameGivesAFigure()
    {
        var catalog = Data.Value;
        var outfits = catalog.Data.Sets.Select(s => s.Pieces.AsEnumerable())
            .Concat(catalog.Data.DefaultWorn.Values.Select(w => w.Values.AsEnumerable()))
            .Concat(catalog.Appearance.StartOutfits.Values.SelectMany(l => l).Select(l => l.Worn.Values.AsEnumerable()))
            .Concat(catalog.Data.Workwear.Values.Select(w => w.AsEnumerable()));
        foreach (var outfit in outfits)
        {
            var pieces = outfit.ToArray();
            foreach (var style in catalog.Appearance.HairStyles)
                foreach (var female in (bool[])[false, true])
                {
                    var figure = Pack.Value.Dressed(female, style, pieces, Head, 0, Hand, Hand);
                    Sound(figure, string.Join(' ', pieces));
                    foreach (var piece in pieces.Where(p => !p.StartsWith("stoppels.", StringComparison.Ordinal)))
                        Check.That(figure.Chunks.Any(c => c.Source == piece[..piece.IndexOf('.')]), $"{piece} missing in {string.Join(' ', pieces)}");
                }
        }
    }

    [Test]
    public static void ClothesHideTheSkinUnderThem()
    {
        var bare = Wear(false, 0).Chunks.First(c => c.Source == "body").Indices;
        var dressed = Wear(false, 0, "trui.blauw", "jeans.nachtblauw").Chunks.First(c => c.Source == "body").Indices;
        Check.That(dressed < bare, $"{dressed} < {bare}");
    }

    [Test]
    public static void ThePeopleOfTheStoryAndThePoliceHaveTheirClothes()
    {
        var pack = Pack.Value;
        foreach (var name in pack.Figures)
            for (var level = 0; level < FigurePack.Levels; level++)
            {
                var figure = pack.CastDressed(name, Head, level);
                Sound(figure, name);
                Check.That(figure.Chunks.Any(c => c.Source == "body" && c.Indices > 0), name);
                var cap = pack.Cast(name).Cap;
                if (cap is "cap" or "beanie" or "flatcap")
                    Check.That(figure.Chunks.Any(c => c.Source is "pet" or "mutsje" or "platpet" && c.Indices > 0), $"{name} has its cap");
            }
        Check.That(pack.Figures.Contains("politie") && pack.Figures.Contains("politie_vrouw"), "police");
        Check.That(pack.FigureOf("berend-bos") is not null, "a speaker finds the figure");
    }

    [Test]
    public static void EveryGarmentForSaleTurnsUpInAShop()
    {
        var catalog = Data.Value;
        var wanted = catalog.Data.Items.Where(i => !i.Npc && i.Colors.Any(c => !catalog.Data.Rewards.Contains($"{i.Id}.{c}"))).Select(i => i.Id).ToHashSet();
        for (var shop = 0; shop < 60 && wanted.Count > 0; shop++)
            for (var day = 0; day < 60 && wanted.Count > 0; day++)
                foreach (var piece in ShopStock.Stock(catalog, $"winkel|{shop}", day))
                    wanted.Remove(piece[..piece.IndexOf('.')]);
        Check.That(wanted.Count == 0, "never sold: " + string.Join(' ', wanted));
    }
}
