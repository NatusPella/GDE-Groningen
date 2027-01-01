using System.Diagnostics;
using System.Text.Json;
using Gde.Linked.Characters;
using Gde.Pedestrians;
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
        var module = new Uri(JavaScriptGame.File("clothingdata.js")).AbsoluteUri;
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
    public static void HairStylesLookDifferent()
    {
        var models = Path.Combine(RulesSource.Repo, "game", "models", "mensen");
        foreach (var female in (bool[])[false, true])
        {
            var rig = CharacterRig.Load(models, female ? "vrouw" : "man");
            var looks = new Dictionary<string, string>(StringComparer.Ordinal);
            var alike = new List<string>();
            foreach (var style in Data.Value.Appearance.HairStyles)
            {
                var near = Array.Find(rig.Slots[(int)PartSlot.Head], p => p.Id == Pack.Value.HeadOf(female, style))!.Levels[0];
                var head = new FigureMesh([.. near.Positions.SelectMany(p => new[] { p.X, p.Y, p.Z })], near.Bones, near.Weights, near.Colors, near.Indices);
                var mesh = Pack.Value.Dressed(female, style, [], head, 0, Hand, Hand).Mesh;
                var key = string.Join(',', mesh.Positions) + string.Join(',', mesh.Colors);
                // a man's buzz cut is the short head with a tint of the shader (HairCover.Buzz)
                if (!female && style == "buzz") continue;
                if (!looks.TryAdd(key, style)) alike.Add($"{style}={looks[key]}");
            }
            Check.That(alike.Count == 0, $"{(female ? "vrouw" : "man")} {looks.Count} looks, alike: {string.Join(' ', alike)}");
        }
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

    // worn on bare legs
    private static readonly string[] Swimwear = ["slip", "bikini", "badpak", "hipster", "brief", "boxer", "string"];

    // Looks at the hips from the front and from behind, standing and in mid stride: the first thing a ray meets may not
    // be the figure's own skin. Returns the number of rays that do.
    private static int SkinAtTheHips(Figure figure, bool female, float stride)
    {
        var mesh = figure.Mesh;
        var joint = female ? 1f : 0.936f;
        var vertices = mesh.Positions.Length / 3;
        var at = new (float X, float Y, float Z)[vertices];
        var trunk = new bool[vertices];
        for (var v = 0; v < vertices; v++)
        {
            float x = mesh.Positions[v * 3], y = mesh.Positions[v * 3 + 1], px = x, py = y;
            var heaviest = 0;
            for (var k = 0; k < 4; k++)
            {
                var (bone, weight) = ((int)mesh.Bones[v * 4 + k], mesh.Weights[v * 4 + k]);
                if (weight > mesh.Weights[v * 4 + heaviest]) heaviest = k;
                if (bone is < 16 or > 19 || weight <= 0) continue;
                // the thigh swings about the hip, one leg ahead and one behind
                var (sin, cos) = MathF.SinCos(bone < 18 ? stride : -stride);
                px += weight * (x * cos - (y - joint) * sin - x);
                py += weight * (x * sin + (y - joint) * cos + joint - y);
            }
            at[v] = (px, py, mesh.Positions[v * 3 + 2]);
            trunk[v] = (int)mesh.Bones[v * 4 + heaviest] is 1 or 2 or 3 or >= 16 and <= 19;
        }

        const float Step = 0.006f, Half = 0.12f;
        float low = joint - 0.12f, high = joint + 0.03f;
        int wide = (int)(2 * Half / Step) + 1, tall = (int)((high - low) / Step) + 1;
        var front = new (float Depth, bool Skin)[wide * tall];
        var back = new (float Depth, bool Skin)[wide * tall];
        Array.Fill(front, (float.MinValue, false));
        Array.Fill(back, (float.MinValue, false));
        for (var t = 0; t + 2 < mesh.Indices.Length; t += 3)
        {
            int i = mesh.Indices[t], j = mesh.Indices[t + 1], k = mesh.Indices[t + 2];
            if (!trunk[i] || !trunk[j] || !trunk[k]) continue;
            var (a, b, c) = (at[i], at[j], at[k]);
            var area = (b.Z - a.Z) * (c.Y - a.Y) - (c.Z - a.Z) * (b.Y - a.Y);
            if (MathF.Abs(area) < 1e-9f) continue;
            var skin = (int)mesh.Colors[i * 4 + 3] == 1;
            var row = Math.Max(0, (int)MathF.Ceiling((MathF.Min(a.Y, MathF.Min(b.Y, c.Y)) - low) / Step));
            for (; row < tall && low + row * Step <= MathF.Max(a.Y, MathF.Max(b.Y, c.Y)); row++)
                for (var column = Math.Max(0, (int)MathF.Ceiling((MathF.Min(a.Z, MathF.Min(b.Z, c.Z)) + Half) / Step));
                     column < wide && column * Step - Half <= MathF.Max(a.Z, MathF.Max(b.Z, c.Z)); column++)
                {
                    float z = column * Step - Half, y = low + row * Step;
                    var u = ((z - a.Z) * (c.Y - a.Y) - (c.Z - a.Z) * (y - a.Y)) / area;
                    var w = ((b.Z - a.Z) * (y - a.Y) - (z - a.Z) * (b.Y - a.Y)) / area;
                    if (u < 0 || w < 0 || u + w > 1) continue;
                    var x = a.X + u * (b.X - a.X) + w * (c.X - a.X);
                    var cell = row * wide + column;
                    if (x > front[cell].Depth) front[cell] = (x, skin);
                    if (-x > back[cell].Depth) back[cell] = (-x, skin);
                }
        }
        return front.Count(hit => hit.Skin) + back.Count(hit => hit.Skin);
    }

    [Test]
    public static void NoSkinShowsBetweenTopAndTrousers()
    {
        var pack = Pack.Value;
        var bare = new List<string>();
        foreach (var stride in (float[])[0, 0.5f])
        {
            foreach (var name in pack.Figures)
                for (var level = 0; level < FigurePack.Levels; level++)
                {
                    var seen = SkinAtTheHips(pack.CastDressed(name, Head, level), pack.Cast(name).Female, stride);
                    if (seen > 0) bare.Add($"{name}/{level}/{stride} {seen}");
                }
            foreach (var female in (bool[])[false, true])
                foreach (var item in Data.Value.Data.Items.Where(i => i.Slot == "bottom" && !Swimwear.Any(i.Id.Contains)))
                {
                    var seen = SkinAtTheHips(Wear(female, 0, "trui.blauw", $"{item.Id}.{item.Colors[0]}"), female, stride);
                    if (seen > 0) bare.Add($"{item.Id} {(female ? "vrouw" : "man")} {stride} {seen}");
                }
        }
        Check.That(bare.Count == 0, $"skin at the hips ({bare.Count}): {string.Join(", ", bare.Take(150))}");
    }

    [Test]
    public static void TheStreetShowsWhatTheJavaScriptStreetShowed()
    {
        var worn = StreetOutfits.All().SelectMany(p => StreetOutfits.Style(p).Pieces).Select(p => p[..p.IndexOf('.')]).ToHashSet();
        foreach (var item in (string[])["bouwhelm", "hivisvest", "overall", "uniformjas", "operatorpet", "schipperjas", "zuidwester", "horecaschort", "schort",
                     "wielershirt", "wielerbroek", "fietshelm", "cameratas", "rollator", "wandelstok", "koffiebeker", "bandshirt", "polsbandje", "kralen",
                     "parels", "ketting", "krans", "bucket_hat", "baret", "klompjes", "yogamat", "bidon", "noppen_semi", "scheenbeschermers"])
            Check.That(worn.Contains(item), $"nobody in the street wears {item}");
    }

    [Test]
    public static void TheTabsSortAndNeverHideFromBoth()
    {
        var items = Data.Value.Data.Items;
        foreach (var item in items)
            Check.That(ClothingRules.InCut(item, "alles") && (ClothingRules.InCut(item, "heren") || ClothingRules.InCut(item, "dames")), item.Id);
        var dress = items.First(i => i.Kind == "dress");
        var blazer = items.First(i => i.Kind == "blazer");
        var shirt = items.First(i => i.Id == "tshirt");
        Check.That(ClothingRules.InCut(dress, "dames") && !ClothingRules.InCut(dress, "heren") && !ClothingRules.InCut(dress, "uni"), "a dress");
        Check.That(ClothingRules.InCut(blazer, "heren") && !ClothingRules.InCut(blazer, "dames"), "a blazer");
        Check.That((string[])["heren", "dames", "uni"] is var tabs && tabs.All(c => ClothingRules.InCut(shirt, c)), "a t-shirt");
    }

    [Test]
    public static void TheStreetWearsTheWardrobeWithoutGaps()
    {
        var catalog = Data.Value;
        var pack = Pack.Value;
        // the pool is what bounds the meshes: every seed lands in it
        var met = new HashSet<StreetOutfits.Pick>();
        for (var i = 0; i < 40_000; i++)
        {
            var seed = StreetDresses.Seed(i * 37 % (1 << StreetDresses.Bits), (StreetDress)(i % 7));
            var age = (AgeGroup)(i % 3);
            var pick = StreetOutfits.Choose(seed, age);
            Check.That(pick == StreetOutfits.Choose(seed, age) && StreetOutfits.Style(pick).Key == StreetOutfits.Style(pick).Key, "the same person twice");
            Check.That(age == AgeGroup.Elderly == (pick.Kind == StreetOutfits.Kind.Elderly), "the old dress as the old do");
            met.Add(pick);
        }
        Check.Equal(StreetOutfits.All().Count(), met.Count, "every outfit is worn by somebody");

        var bare = new List<string>();
        string[] winter = ["mutsje", "sjaal", "trui", "visserstrui", "gewatteerde_jas", "teddy_jas", "lange_jas", "werkhandschoen"];
        foreach (var pick in StreetOutfits.All())
        {
            var style = StreetOutfits.Style(pick);
            foreach (var piece in style.Pieces)
            {
                var (item, colour) = (piece[..piece.IndexOf('.')], piece[(piece.IndexOf('.') + 1)..]);
                Check.That(catalog.Data.Items.Any(i => i.Id == item && i.Colors.Contains(colour)), $"{piece} is in the wardrobe");
                Check.That(!winter.Contains(item), $"{piece} in summer");
            }
            Check.That(style.Pieces.Any(p => catalog.SlotOf(p) == "shoes"), $"{pick} has shoes");
            for (var level = 0; level < FigurePack.Levels; level++)
            {
                var figure = pack.Dressed(style.Female, style.HairStyle, style.Pieces, Head, level, Hand, Hand);
                Sound(figure, pick.ToString());
                foreach (var stride in (float[])[0, 0.5f])
                {
                    var seen = SkinAtTheHips(figure, style.Female, stride);
                    // a cropped top leaves a midriff on purpose
                    if (seen > 0 && !style.Pieces.Any(p => p.StartsWith("crop_", StringComparison.Ordinal) || p.StartsWith("sportbh_", StringComparison.Ordinal) || p.StartsWith("halter_bloem", StringComparison.Ordinal))) bare.Add($"{pick}/{level}/{stride} {seen}: {string.Join(' ', style.Pieces)}");
                }
            }
        }
        foreach (var female in (bool[])[false, true])
            foreach (var sport in (bool[])[false, true])
                Check.Equal(sport ? 4 : 3, StreetOutfits.Colours(catalog, female, "short", 0xc02020, 0x202060, sport).Pieces.Count, "colours");
        Check.That(bare.Count == 0, $"skin at the hips ({bare.Count}): {string.Join("; ", bare.Take(60))}");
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
