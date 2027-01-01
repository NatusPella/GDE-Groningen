using Gde.Pedestrians;
using Gde.Wardrobe;

namespace Gde.Tests;

public static class AgeAndOutfitTests
{
    [Test]
    public static void SharesSumToOneAndFollowThePlace()
    {
        var (s, a, e) = AgeMix.Shares(0.2, 0.64, 0.16, 15, 3, AgePlace.StudentQuarter);
        Check.That(Math.Abs(s + a + e - 1) < 1e-9, "shares sum to one");
        var (plain, _, _) = AgeMix.Shares(0.2, 0.64, 0.16, 15, 3, AgePlace.Standard);
        Check.That(s > plain, "more students in the student quarter");
        var (_, _, night) = AgeMix.Shares(0.2, 0.64, 0.16, 2, 5, AgePlace.Nightlife);
        Check.That(night < 0.02, "hardly any elderly at night");
    }

    [Test]
    public static void OutfitLinesAndStares()
    {
        Check.That(ClothingRules.OutfitLine(null, 0, 0) is null, "no outfit, no line");
        Check.That(ClothingRules.OutfitLine("set:boer", 0.9, 0) is null, "only part of the greetings are about clothes");
        Check.Equal("outfit.set.boer.0", ClothingRules.OutfitLine("set:boer", 0, 0));
        Check.Equal("outfit.look.stud.2", ClothingRules.OutfitLine("look:stud_hoodie", 0, 0.99));
        Check.Equal(0.5, ClothingRules.OutfitStare("look:agent", 12));
        Check.Equal(0.0, ClothingRules.OutfitStare("set:incognito", 12));
        Check.Equal(0.4, ClothingRules.OutfitStare("set:incognito", 23));
    }

    [Test]
    public static void AShirtIsNotSpokenOfWithoutOne()
    {
        var catalog = WardrobeCatalog.Load(Path.Combine(RulesSource.Godot, "data-src", "wardrobe"));
        static Dictionary<string, string> Worn(params (string, string)[] pieces) => pieces.ToDictionary(p => p.Item1, p => p.Item2);
        Check.That(ClothingRules.WearsShirt(catalog, Worn(("top", "tshirt.wit"))), "a T-shirt");
        Check.That(!ClothingRules.WearsShirt(catalog, Worn(("outer", "jas.zwart"))), "only a jacket");
        Check.That(!ClothingRules.WearsShirt(catalog, Worn(("bottom", "badpak.marine"))), "a swimsuit");
    }
}
