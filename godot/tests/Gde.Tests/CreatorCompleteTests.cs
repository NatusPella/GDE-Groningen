using Gde.Core;
using Gde.Economy;
using Gde.Ui;
using Gde.Wardrobe;
using ItemDef = Gde.Wardrobe.ItemDef;

namespace Gde.Tests;

/// <summary>Everything a player character can wear is offered by the creator, is taken over by the game and travels.</summary>
public static class CreatorCompleteTests
{
    private static readonly PlayerId Me = new(1);

    private sealed class NoMoney : IWallet
    {
        public long Balance(PlayerId player) => 0;
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) { }
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context) => false;
    }

    private static readonly WardrobeCatalog Catalog = WardrobeCatalog.Load(Path.Combine(RulesSource.Godot, "data-src", "wardrobe"));

    private static bool Offered(Creator creator, ItemDef item) => item.Slot == "face"
        ? creator.Options("gezicht").Any(o => o.Piece?.StartsWith(item.Id + ".", StringComparison.Ordinal) == true)
        : Creator.Slots.Contains(item.Slot) && creator.Items(item.Slot).Contains(item.Id);

    [Test]
    public static void EveryGarmentIsOffered()
    {
        foreach (var hero in (Hero[])[Hero.Tammo, Hero.Anita])
        {
            var creator = new Creator(Catalog) { Hero = hero };
            var missing = Catalog.Data.Items.Where(i => !Offered(creator, i)).Select(i => i.Id).ToList();
            Check.That(missing.Count == 0, $"{hero}: not in the creator: {string.Join(", ", missing)}");

            var outfits = creator.Outfits().Select(o => o.Id).ToHashSet();
            foreach (var set in Catalog.Data.Sets.Where(s => s.Character is null || s.Character == hero.Id()))
                Check.That(outfits.Contains("set:" + set.Id), $"{hero}: set {set.Id}");
            foreach (var trade in Catalog.Data.Workwear.Keys) Check.That(outfits.Contains("werk:" + trade), $"{hero}: work clothes {trade}");
            foreach (var outfit in outfits) Check.That(Creator.Groups.Contains(creator.GroupOf(outfit)), $"{outfit} has no heading");
        }
    }

    [Test]
    public static void EveryGarmentIsTakenOverByTheGameAndTravels()
    {
        var round = 0;
        var wardrobe = new WardrobeSystem(Catalog, new NoMoney(), () => 1);
        var simulation = new Simulation();
        simulation.Add(wardrobe);
        foreach (var hero in (Hero[])[Hero.Tammo, Hero.Anita])
            foreach (var slot in Creator.Slots)
                foreach (var item in new Creator(Catalog) { Hero = hero }.Items(slot).Where(i => i != ""))
                {
                    var creator = new Creator(Catalog) { Hero = hero };
                    creator.PickItem(slot, item);
                    var player = new PlayerId(100 + ++round);
                    simulation.Join(player, "a");
                    foreach (var command in creator.Commands(player)) simulation.Enqueue(command);
                    simulation.Step();
                    var piece = creator.Clothes().GetValueOrDefault(slot);
                    Check.That(piece?.StartsWith(item + ".", StringComparison.Ordinal) == true, $"{hero} {item}: not on in the creator");
                    // the start clothes send nothing: they are on as it is
                    if (!creator.Commands(player).Any()) continue;
                    Check.Equal(piece, wardrobe.OwnOutfit(player).GetValueOrDefault(slot));
                    var sent = Codes.DecodeOutfit(Catalog, wardrobe.OutfitCode(player));
                    Check.Equal(piece, sent?.GetValueOrDefault(slot));
                }
    }

    [Test]
    public static void TheFilterHidesNothingForGood()
    {
        foreach (var hero in (Hero[])[Hero.Tammo, Hero.Anita])
        {
            var creator = new Creator(Catalog) { Hero = hero };
            Check.Equal(hero == Hero.Tammo ? "m" : "v", creator.Style);
            var seen = Creator.Slots.SelectMany(creator.Shown).ToHashSet();
            creator.Style = "alles";
            foreach (var slot in Creator.Slots) Check.Equal(creator.Items(slot).Count, creator.Shown(slot).Count);
            Check.Equal(creator.Outfits().Count, creator.ShownOutfits().Count);
            foreach (var field in (string[])["haarstijl", "gezicht"]) Check.Equal(creator.Options(field).Length, creator.Shown(creator.Options(field), field).Length);
            // and "Mannelijk" and "Vrouwelijk" together are everything too
            creator.Style = hero == Hero.Tammo ? "v" : "m";
            seen.UnionWith(Creator.Slots.SelectMany(creator.Shown));
            Check.That(Creator.Slots.SelectMany(creator.Items).All(seen.Contains), "a piece that neither shows");
        }
    }

    [Test]
    public static void TheStyleHintsNameRealThings()
    {
        var creator = new Creator(Catalog);
        var styles = System.Text.Json.JsonDocument.Parse(File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "wardrobe", "styles.json")));
        foreach (var style in styles.RootElement.EnumerateObject())
            foreach (var field in style.Value.EnumerateObject())
                foreach (var id in field.Value.EnumerateArray().Select(e => e.GetString()!))
                    Check.That(field.Name == "items" ? Catalog.Item(id) is not null : creator.Options(field.Name).Any(o => o.Id == id), $"{field.Name}: {id}");
    }

    [Test]
    public static void TheDiceStayWithTheFilter()
    {
        foreach (var hero in (Hero[])[Hero.Tammo, Hero.Anita])
        {
            var creator = new Creator(Catalog) { Hero = hero };
            for (var i = 0; i < 40; i++)
            {
                creator.Random();
                foreach (var field in (string[])["haarstijl", "gezicht"])
                    Check.That(creator.Shown(creator.Options(field), field).Any(o => o.Id == creator.Value(field)), $"{hero}: {field} {creator.Value(field)}");
                Check.That(creator.Outfit() == "" || creator.ShownOutfits().Any(o => o.Id == creator.Outfit()), $"{hero}: {creator.Outfit()}");
            }
        }
    }

    [Test]
    public static void AChangeCanBeUndoneAndCountsAsSomethingToLose()
    {
        var creator = new Creator(Catalog);
        Check.That(!creator.Changed && !creator.CanUndo, "changed at the start");
        var before = creator.Worn().GetValueOrDefault("top");
        creator.Mark();
        creator.PickItem("top", "polo");
        Check.That(creator.Changed && creator.CanUndo, "nothing to lose");
        creator.Undo();
        Check.Equal(before, creator.Worn().GetValueOrDefault("top"));
        Check.That(!creator.Changed && !creator.CanUndo, "still changed");
    }

    [Test]
    public static void ASwimsuitNeedsNoShirtAndGivesOneBack()
    {
        var creator = new Creator(Catalog) { Hero = Hero.Anita };
        creator.PickItem("bottom", "badpak");
        Check.That(!creator.Clothes().ContainsKey("top"), "a shirt over the swimsuit");
        Check.That(ClothingRules.IsDressed(Catalog, new Dictionary<string, string>(creator.Clothes())), "undressed in a swimsuit");
        creator.PickItem("bottom", "jeans");
        Check.That(creator.Clothes().ContainsKey("top"), "topless after the swimsuit");
    }

    [Test]
    public static void AFullFigureTravelsInOneOutfitCode()
    {
        var creator = new Creator(Catalog);
        foreach (var slot in Creator.Slots) creator.PickItem(slot, creator.Items(slot).First(i => i != "" && Catalog.Item(i)!.Kind != "dress"));
        var worn = creator.Worn();
        var back = Codes.DecodeOutfit(Catalog, Codes.EncodeOutfit(Catalog, worn));
        Check.That(back is not null && Catalog.Data.Slots.All(s => back.GetValueOrDefault(s) == worn.GetValueOrDefault(s)), "the code loses pieces");
    }

    [Test]
    public static void EveryHeadingHasAText()
    {
        var keys = RulesSource.Texts().Select(t => t.Key).ToHashSet();
        var creator = new Creator(Catalog);
        foreach (var group in Creator.Groups) Check.That(keys.Contains($"wardrobeui.creator.group.{group}"), group);
        foreach (var trade in Catalog.Data.Workwear.Keys) Check.That(keys.Contains($"wardrobeui.creator.work.{trade}"), trade);
        creator.Style = "alles";
        foreach (var style in Creator.Styles) Check.That(keys.Contains($"wardrobeui.creator.style.{style}"), style);
        foreach (var category in Creator.Slots.SelectMany(creator.Categories).Distinct())
            Check.That(keys.Contains($"wardrobeui.creator.cat.{category}") || keys.Contains($"wardrobe.profile.{category}"), category);
    }
}
