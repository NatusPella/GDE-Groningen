using Gde.Saving;
using Gde.Settings;
using Gde.Ui;
using Sim = Gde.Core.Simulation;

namespace Gde.Tests;

/// <summary>The fixture is made by the export of the JavaScript game itself (tools/js-export-fixture.mjs).</summary>
public static class SavingImportAllTests
{
    private static string Export() =>
        File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "../../../fixtures/js-export-alles.json"));

    [Test]
    public static void EveryGameGetsASlot()
    {
        using var folder = new SavingFolder();
        var store = new SaveStore(folder.Path);
        var (running, _) = SavingSupport.Game(1);
        store.Write(1, running, "eigen");
        var text = Export();
        var result = store.ImportAll(text, "een");
        Check.Equal(ImportError.None, result.Error);
        // slot 5 of the export is junk
        Check.Equal(1, result.Skipped);
        Check.Equal(5, result.Slots.Count);
        Check.Equal("eigen", store.Load(1).Document!.Name);
        var names = store.List().Where(s => s.Slot > 1).OrderBy(s => s.SavedAt).Select(s => s.Name);
        Check.Equal("Zomerrit - Voor de missie|Zomerrit - Snelle savegame|Zomerrit|Opgeslagen spel 12|Opgeslagen spel 3", string.Join("|", names));
        Check.Equal(File.ReadAllText(result.Archive!), text);
    }

    [Test]
    public static void SlotsCarryTheirOwnMoneyAndProgress()
    {
        using var folder = new SavingFolder();
        var store = new SaveStore(folder.Path);
        var result = store.ImportAll(Export(), "een");
        var games = result.Slots.Select(slot =>
        {
            var simulation = new Sim();
            var imported = new ImportedGames();
            simulation.Add(imported);
            simulation.Load(store.Load(slot).Document!.State);
            return imported.Get(new(1))!;
        }).ToDictionary(g => g.Money);
        Check.Equal("55,66,100,300,1200", string.Join(",", games.Keys.Order()));
        Check.Equal(12, games[100].Personal["boerderij"]!["graan"]!.GetValue<int>());
        Check.Equal(12, games[55].Personal["boerderij"]!["graan"]!.GetValue<int>());
        Check.Equal(1700000000000L, games[300].Achievements.Unlocked["eerste"]);
        Check.Equal(0, games[1200].Achievements.Unlocked.Count);
    }

    [Test]
    public static void EverythingElseIsKeptAndSecretsAreNotThere()
    {
        var (error, all) = JsExportAll.Parse(Export());
        Check.Equal(ImportError.None, error);
        Check.Equal("blijft woordelijk", all!.LocalStorage["gde-onbekend-later"]);
        Check.That(!all.LocalStorage.ContainsKey("gde-coop-sessie") && !Export().Contains("ABCDE-FGHJK"), "session code");
    }

    [Test]
    public static void SettingsAreTakenOverThroughTheMenu()
    {
        using var folder = new SavingFolder();
        var settings = new SettingsStore(Path.Combine(folder.Path, "settings.json"));
        var menu = new SaveMenu(new SaveStore(folder.Path), new Sim(), new(1), "een") { Settings = settings };
        var result = menu.Import(Export());
        Check.That(result.Ok, "ok");
        Check.Equal(SavingTexts.ImportedPartly, result.Message);
        var now = settings.Current;
        Check.Equal(0.5, now.Volume);
        Check.Equal(80.0, now.Fov);
        Check.Equal(HudMode.All, now.Hud);
        Check.Equal(GraphicsLevel.Laag, now.Graphics);
        Check.Equal(SubtitleBack.Soft, now.SubtitleBack);
        Check.Equal(RageLevel.Off, now.Rage);
        Check.That(now.Muted && !now.LiveTransit, "muted and no live data");
    }

    [Test]
    public static void RejectsBrokenAndNewerExports()
    {
        using var folder = new SavingFolder();
        var store = new SaveStore(folder.Path);
        Check.Equal(ImportError.Broken, store.ImportAll("""{"kind":"GDE-alles","v":1,""", "een").Error);
        Check.Equal(ImportError.Newer, store.ImportAll("""{"kind":"GDE-alles","v":2,"slots":[]}""", "een").Error);
        Check.That(!JsExportAll.Matches(SavingSupport.Export()), "a single export is not everything");
        Check.Equal(0, store.List().Count);
    }
}
