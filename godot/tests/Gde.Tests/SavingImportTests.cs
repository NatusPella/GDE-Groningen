using Gde.Core;
using Gde.Saving;
using static Gde.Tests.SavingSupport;
using Sim = Gde.Core.Simulation;

namespace Gde.Tests;

public static class SavingImportTests
{
    private static ImportedGame Parse(string text)
    {
        var (error, game) = JsImporter.Parse(text);
        Check.Equal(ImportError.None, error);
        return game!;
    }

    [Test]
    public static void ExportLandsInTheModel()
    {
        var game = Parse(Export());
        Check.Equal("Proefspel", game.Name);
        Check.Equal(4321L, game.Money);
        Check.Equal(HeroCharacter.Tessa, game.Character);
        Check.Equal(new WorldPos(1204.5, -88), game.Position!.Value);
        Check.Equal(3725.0, game.PlaySeconds);
        Check.Equal(80.0, game.Vitals.Health);
        Check.Equal((long?)null, game.Inventory.Ammo["fists"]);
        Check.Equal((long?)12, game.Inventory.Ammo["pistol"]);
        Check.Equal(2L, game.Inventory.Food["kroket"]);
        Check.Equal("M00,M01", string.Join(",", game.Progress.StepsDone));
        Check.Equal("M02", game.Progress.PickedStep);
        Check.Equal(4, game.Progress.CalendarDay);
        Check.Equal(2, game.Property.Vehicles.Count);
        Check.Equal(new WorldPos(10, 20), game.Property.Vehicles[0].Position!.Value);
        Check.That(game.Property.Vehicles[1].InGarage && game.Property.Vehicles[1].Position is null, "garage");
        Check.Equal(9000L, game.Property.Parcels[0].PricePaid);
        Check.Equal(100.0, game.Property.Debt);
        Check.Equal(1700000000000L, game.Achievements.Unlocked["eerste"]);
        Check.Equal(2, game.Achievements.Unlocked.Count);
        Check.Equal(2, game.Achievements.Sets["eierballen"].Count);
        Check.Equal(new ImportedRecord(61.5, 2, 3), game.Achievements.Missions["0"]);
        Check.Equal(250.0, game.Stats["spent"]);
    }

    [Test]
    public static void UnknownFieldsArePreserved()
    {
        var game = Parse(Export(""","iets_nieuws":{"diep":[1,2]}"""));
        Check.Equal("""{"diep":[1,2]}""", game.Unmodelled["iets_nieuws"]!.ToJsonString());
        Check.That(game.Unmodelled.ContainsKey("duif"), "known field without a property");
        Check.That(game.Property.Vehicles[0].Raw.ContainsKey("nieuwVeld"), "vehicle field");
        Check.Equal(1, game.Personal["toekomst"]!["a"]!.GetValue<int>());
        Check.Equal("geen json", game.Personal["visboek"]!.GetValue<string>());
        Check.That(game.Warnings.Contains(SavingTexts.WarnPersonalUnreadable), "warning");
    }

    [Test]
    public static void RejectsWhatIsNotASave()
    {
        (string, ImportError)[] cases =
        [
            ("", ImportError.Broken),
            ("{\"v\":11,", ImportError.Broken),
            ("{\"v\":11,\"money\":1,\"money\":2}", ImportError.Broken),
            (new string(' ', JsImporter.MaxChars) + "{}", ImportError.TooLarge),
            ("[1]", ImportError.NotASave),
            ("{\"hallo\":1}", ImportError.NotASave),
            ("{\"kind\":\"GDE-save\"}", ImportError.NotASave),
            (Export(version: "12"), ImportError.Newer),
            (Export(version: "0"), ImportError.Broken),
            (Export(version: "\"11\""), ImportError.Broken),
        ];
        foreach (var (text, expected) in cases) Check.Equal(expected, JsImporter.Parse(text).Error, text.Length > 60 ? text[..60] : text);
    }

    [Test]
    public static void WrongShapesAreLeftOut()
    {
        var game = Parse("""{"v":11,"arc":"nieuw","money":"veel","moneyBackup":70,"pos":{"x":1e400,"y":0},"ammo":[1],"story":{"done":[1,"M00"]},"shops":{"vehicles":[null,{}]},"stats":{"kills":"x"}}""");
        Check.Equal(70L, game.Money);
        Check.That(game.Position is null, "position");
        Check.Equal(0, game.Inventory.Ammo.Count);
        Check.Equal(1, game.Progress.StepsDone.Count);
        Check.Equal(0, game.Property.Vehicles.Count);
        Check.Equal(0, game.Stats.Count);
        Check.That(game.Warnings.Contains(SavingTexts.WarnMoneyUnreadable), "warning");
    }

    [Test]
    public static void OldSavesAreMigrated()
    {
        var game = Parse("""{"v":1,"money":5,"pos":{"x":1000,"y":-2000},"stats":{"kills":3,"copKills":1},"story":{"v":1,"done":["M00"]},"shops":{"vehicles":[{"key":"fiets","x":1000,"y":-2000,"angle":1}]}}""");
        Check.Equal(3.0, game.Stats["kills"]);
        Check.Equal(1.0, game.Stats["copKills"]);
        // reference values from game/js/rdnew.js
        Check.Equal(new WorldPos(967.9, -2028.9), game.Position!.Value);
        Check.Equal(1.0, game.Property.Vehicles[0].Heading);
        Check.Equal(0, game.Progress.StepsDone.Count);
        Check.That(game.Warnings.Contains(SavingTexts.WarnOldStory), "warning");
    }

    [Test]
    public static void ImportCommandBelongsToOnePlayerAndSurvivesSaving()
    {
        var simulation = new Sim();
        var imported = new ImportedGames();
        simulation.Add(imported);
        simulation.Join(new PlayerId(1), "een");
        simulation.Join(new PlayerId(2), "twee");
        simulation.Enqueue(new ImportGameCommand(new PlayerId(2), Export()));
        simulation.Enqueue(new ImportGameCommand(new PlayerId(1), "rommel"));
        simulation.Step();
        Check.That(simulation.LastEvents.Contains(new GameImported(new PlayerId(2))), "imported event");
        Check.That(simulation.LastEvents.Contains(new GameImportFailed(new PlayerId(1), SavingTexts.ImportBroken)), "failed event");
        Check.That(imported.Get(new PlayerId(1)) is null, "other player");
        Check.Equal(new WorldPos(1204.5, -88), simulation.Find(new PlayerId(2))!.Position);

        var loaded = new Sim();
        var again = new ImportedGames();
        loaded.Add(again);
        loaded.Load(simulation.Save());
        Check.Equal(4321L, again.Get(new PlayerId(2))!.Money);
    }

    [Test]
    public static void ImportGoesIntoAFreeSlot()
    {
        using var folder = new SavingFolder();
        var store = new SaveStore(folder.Path);
        var (game, _) = Game(1);
        store.Write(1, game, "eigen");
        var result = store.ImportAsNewSlot(Export(), "een");
        Check.Equal(ImportError.None, result.Error);
        Check.Equal(2, result.Slot);
        Check.Equal("Proefspel", store.Load(2).Document!.Name);
        Check.Equal("eigen", store.Load(1).Document!.Name);
        Check.Equal(ImportError.Broken, store.ImportAsNewSlot("x", "een").Error);
        Check.Equal(2, store.List().Count);
    }
}
