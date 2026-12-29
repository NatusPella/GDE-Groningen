using Gde.Core;
using Gde.Cutscenes;
using Gde.Places;
using Gde.Settings;
using Gde.Story;

namespace Gde.Tests;

/// <summary>Closed bugs of the JavaScript game that had come back in the port.</summary>
public static class ReintroducedBugTests
{
    [Test]
    public static void Issue714_TheOwnMenuHoldsTheOwnFilm()
    {
        Check.That(FilmRules.Holds(ready: true, lobby: false, menu: true, screen: false), "a film plays behind the menu");
        Check.That(FilmRules.Holds(true, false, false, true), "a film plays behind a shop or the phone");
        Check.That(!FilmRules.Holds(true, false, false, false), "a film never starts");
    }

    [Test]
    public static void Issue729_AloneTheWorldWaitsForAFilm()
    {
        Check.That(!FilmRules.WorldRuns(online: false, menu: false, photo: false, filming: true), "the world goes on behind a film");
        Check.That(FilmRules.WorldRuns(true, false, false, true), "one player's film stops the world of the others");
        Check.That(FilmRules.WorldRuns(false, false, false, false), "the world never runs");
    }

    [Test]
    public static void Issue730_AFilmStandsOnTheGround()
    {
        Check.Equal(7.5, FilmRules.Base(set: false, floor: 200, ground: 7.5), "film on a dike");
        Check.Equal(200.0, FilmRules.Base(true, 200, 7.5), "film in a set");
    }

    [Test]
    public static void Issue656_AMinimisedWindowDoesNotRunFlatOut()
    {
        Check.Equal(20, FilmRules.FrameCap(saver: false, minimised: true));
        Check.Equal(30, FilmRules.FrameCap(true, false));
        Check.Equal(0, FilmRules.FrameCap(false, false));
    }

    [Test]
    public static void Issue465_478_489_NoEnglishOrRealEventOnScreen()
    {
        var banned = new System.Text.RegularExpressions.Regex(
            @"\b(GO|Kneel|Grinds|midrange|Made with)\b|\bKEI\b|^Perfect!$|^Schijf: (driver|putter)$");
        RulesSource.NoFindings(
            RulesSource.Texts().Where(t => banned.IsMatch(t.Value)).Select(t => $"{t.File} {t.Key}: \"{t.Value}\""),
            "Engels of echt evenement in speltekst");
    }

    [Test]
    public static void Issue578_781_SettingsOfANewerVersionSurvive()
    {
        var path = Path.Combine(Directory.CreateTempSubdirectory("gde-set").FullName, "settings.json");
        File.WriteAllText(path, """{ "Saver": true, "Graphics": "IetsNieuws", "Brightness": "veel", "FromLater": { "a": 1 } }""");
        var store = new SettingsStore(path);
        Check.That(store.Current.Saver, "one unreadable value threw all settings away");
        Check.That(store.Set(s => s with { Mono = !s.Mono }), "not written");
        var written = File.ReadAllText(path);
        foreach (var kept in new[] { "FromLater", "IetsNieuws", "veel" }) Check.That(written.Contains(kept), $"{kept} is gone: {written}");

        store.Set(s => s with { Brightness = 1.2 });
        written = File.ReadAllText(path);
        Check.That(!written.Contains("veel") && written.Contains("IetsNieuws"), $"a changed setting must be written, the others kept: {written}");
    }

    [Test]
    public static void Issue350_AMissingBikeSendsTheArrowToTheBikeShop()
    {
        var sites = new SiteIndex([
            new Site(SiteKind.Shop, "kapper", null, 10, 0), new Site(SiteKind.Shop, "fietsen", null, 900, 0), new Site(SiteKind.Shop, "fietsen", null, 300, 0),
        ]);
        Check.Equal(new WorldPos(300, 0), StoryErrand.Shop("owns:bike", sites, new WorldPos(0, 0)) ?? default);
        Check.That(StoryErrand.Shop("night", sites, new WorldPos(0, 0)) is null && StoryErrand.Shop(null, sites, new WorldPos(0, 0)) is null, "nothing to buy");
    }
}
