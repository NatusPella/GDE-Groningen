using System.Text.Json;
using System.Text.RegularExpressions;

namespace Gde.Tests;

/// <summary>The shops and the closet (the design prototype of 21-12): every product has a picture and every place a word.</summary>
public static class UiFTests
{
    private static string Game(string file) => File.ReadAllText(Path.Combine(RulesSource.Godot, "src/Gde.Game", file));

    private static bool HasPicture(string name) => File.Exists(Path.Combine(RulesSource.Godot, "src/Gde.Game/Ui/Shops/pictures", name + ".webp"));

    private static IEnumerable<string> Ids(string file)
    {
        using var data = JsonDocument.Parse(File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", file)));
        return [.. data.RootElement.EnumerateArray().Select(e => e.GetProperty("id").GetString()!)];
    }

    [Test]
    public static void EveryNamedPictureIsThere()
    {
        var sources = Game("Ui/Shops/ShopBook.cs") + Game("Living/CounterPages.cs");
        foreach (Match m in Regex.Matches(sources, "\"item:([a-z_]+)\"(?!\\s*\\+)")) Check.That(HasPicture(m.Groups[1].Value), m.Groups[1].Value);
    }

    // weapons and food without a picture of their own fall back on a sign only when the design has no model
    [Test]
    public static void ItemsAndFurnitureHavePictures()
    {
        var book = Game("Ui/Shops/ShopBook.cs");
        foreach (var id in Ids("economy/items.json").Where(id => id is not ("frituurschep" or "eikea_tas" or "eikea_ballen")))
            Check.That(Regex.IsMatch(book, $"\"{id}\"") || HasPicture(id), "picture of " + id);
        foreach (var piece in new[] { "bank", "bed", "lamp", "plant", "kast", "tv", "bureau" }) Check.That(HasPicture(piece), piece);
    }

    [Test]
    public static void PlacesOfTheClosetHaveWords()
    {
        var texts = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(RulesSource.Godot, "text/ui_f.nl.json")))!;
        foreach (var place in new[] { "outfits", "sets", "hair", "hat", "glasses", "top", "outer", "bottom", "shoes", "back", "extra", "body" })
            Check.That(texts.ContainsKey("wardrobeui.place." + place), place);
    }
}
