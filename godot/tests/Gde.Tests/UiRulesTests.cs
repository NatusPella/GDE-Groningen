using System.Text.RegularExpressions;
using Gde.Ui;

namespace Gde.Tests;

/// <summary>The design rules that can be read from the texts; whole screens are counted by scripts/ui_words.sh.</summary>
public static class UiRulesTests
{
    // still shown as a percentage, all of them in the HUD and the side jobs; taking one off this list is progress
    private static readonly HashSet<string> HudPercent =
    [
        "activitiesui.dive", "craft.hud.throttle", "craft.hud.rotor", "craft.hud.fuel", "eco.farm.label",
        "sidejobsui.cargo_left", "sidejobsui.quality.delivery", "sidejobsui.quality.freight", "sidejobsui.quality.other",
        "sidejobsui.quality.taxi", "vehicle.hud.boost", "vehicle.hud.boost_on", "activitiesui.drill_stamina",
        "sidejobs.lit.rij_blij_0", "sidejobs.lit.schade_aan_de_lading_0", "sidejobs.flavor.milestone.3", "sidejobs.flavor.milestone.5",
        "sidejobs.flavor.milestone.8", "sidejobs.flavor.milestone.10",
    ];

    // what stands on a tile, a tab or a part of the menu
    private static readonly Regex Tile = new(
        @"^(ui\.(tab|part|tile)\.|ui\.title\.together$|title\.(new|games)$|activities\.[^.]+\.title$|economy\.job\.[^.]+\.name$)");

    [Test]
    public static void Words()
    {
        Check.Equal(3, UiRules.Words("Bieten zijn rijp"));
        Check.Equal(2, UiRules.Words("€1.250 om 14:02 {action:pause} Zuidhorn"));
    }

    [Test]
    public static void NoPercentSignsOutsideTheHud()
    {
        var found = RulesSource.Texts().Where(t => Regex.IsMatch(t.Value, "%(?!s)") && !HudPercent.Contains(t.Key)).Select(t => t.Key).ToList();
        Check.That(found.Count == 0, "percent sign in " + string.Join(", ", found));
    }

    [Test]
    public static void TilesHaveAtMostTwoWords()
    {
        var texts = new Dictionary<string, string>();
        foreach (var (_, key, value) in RulesSource.Texts()) texts[key] = value;
        var tooLong = texts.Where(t => Tile.IsMatch(t.Key) && UiRules.Words(texts.GetValueOrDefault("tilename." + t.Key, t.Value)) > UiRules.TileWords)
            .Select(t => $"{t.Key} \"{t.Value}\"").ToList();
        Check.That(tooLong.Count == 0, "too long for a tile: " + string.Join(", ", tooLong));
    }

    [Test]
    public static void AgeAndFontsAreNamed()
    {
        var texts = new Dictionary<string, string>();
        foreach (var (_, key, value) in RulesSource.Texts()) texts[key] = value;
        Check.Equal("18+", texts["title.age"]);
        Check.That(texts["ui.about"].Contains("18+"), "no age notice on the about page");
        var credits = Credits.Build(key => texts.GetValueOrDefault(key.Id, key.Id), null);
        foreach (var font in new[] { "Atkinson Hyperlegible", "Barlow Condensed", "Big Shoulders" })
            Check.That(credits.Contains(font), "font not credited: " + font);
    }
}
