using Gde.Linked.Controls;
using Gde.Net;
using Gde.Saving;
using Gde.Settings;
using Gde.Ui;
using Sim = Gde.Core.Simulation;

namespace Gde.Tests;

public static class SavingOldGameTests
{
    [Test]
    public static void TheOldDesktopAppIsOnlyNoticedByItsStorageFolder()
    {
        using var folder = new SavingFolder();
        Check.That(!OldDesktopApp.Present(folder.Path), "nothing there");
        Check.That(!OldDesktopApp.Present(null) && !OldDesktopApp.Present(""), "no folder known");
        Directory.CreateDirectory(Path.Combine(folder.Path, "GDE Groningen", "Cache"));
        Check.That(!OldDesktopApp.Present(folder.Path), "a cache is not a game");
        foreach (var name in new[] { "GDE Groningen", "GTE VI" })
        {
            using var other = new SavingFolder();
            var storage = Directory.CreateDirectory(Path.Combine(other.Path, name, "Local Storage")).FullName;
            var file = Path.Combine(storage, "made-up");
            File.WriteAllText(file, "x");
            var before = File.GetLastWriteTimeUtc(file);
            Check.That(OldDesktopApp.Present(other.Path), name);
            Check.That(File.ReadAllText(file) == "x" && File.GetLastWriteTimeUtc(file) == before, "touched");
            Check.Equal(1, Directory.GetFileSystemEntries(storage).Length, "added");
        }
    }

    private static Dictionary<string, string> Choices(string json) => new() { ["gde-settings"] = json };

    [Test]
    public static void ARefusalToBeCountedComesAlong()
    {
        var refused = JsSettings.Release(new ReleaseChoices(), Choices("""{"webTelling":false}"""));
        Check.That(!refused.CountStart && refused.CheckForUpdate, "count off, update check stays");
        Check.That(!JsSettings.Release(new ReleaseChoices(), Choices("""{"updateControle":false}""")).CheckForUpdate, "no update check");
        var off = new ReleaseChoices(CheckForUpdate: false, CountStart: false);
        Check.Equal(off, JsSettings.Release(off, Choices("""{"webTelling":true,"updateControle":true}""")));
        Check.Equal(new ReleaseChoices(), JsSettings.Release(new ReleaseChoices(), Choices("broken")));
    }

    [Test]
    public static void MouseAndPadChoicesComeAlong()
    {
        var options = new InputOptions();
        JsInput.Apply(options, Choices("""{"mouseSensitivity":1.8,"padLookSensitivity":0.5,"invertY":true,"invertPadY":true,"padDeadzone":0.3,"padSteerCurve":0.1,"rumble":false,"rumbleStrength":1.4}"""));
        Check.Equal(1.8, options.MouseSensitivity);
        Check.Equal(0.5, options.LookSensitivity);
        Check.That(options.InvertY && options.InvertPadY && !options.Rumble, "switches");
        Check.Equal(0.3, options.Deadzone);
        Check.Equal(0.1, options.SteerCurve);
        Check.Equal(1.4, options.RumbleStrength);
        JsInput.Apply(options, Choices("""{"mouseSensitivity":99,"invertY":"ja"}"""));
        Check.That(options.MouseSensitivity == 1 && options.InvertY, "out of range is reset, another shape keeps");
    }

    [Test]
    public static void OnlyAnExportOfEverythingHandsItsChoicesOn()
    {
        using var folder = new SavingFolder();
        IReadOnlyDictionary<string, string>? seen = null;
        var menu = new SaveMenu(new SaveStore(folder.Path), new Sim(), new(1), "een") { OldChoices = old => seen = old };
        menu.Import("""{"v":11,"arc":"nieuw","money":5}""");
        Check.That(seen is null, "one save has no choices");
        menu.Import("""{"kind":"GDE-alles","v":1,"slots":[],"localStorage":{"gde-settings":"{\"webTelling\":false}"}}""");
        Check.That(seen is not null && !JsSettings.Release(new ReleaseChoices(), seen).CountStart, "refusal");
    }

    private static SaveResult Import(string folder, string text) =>
        new SaveMenu(new SaveStore(folder), new Sim(), new(1), "een").Import(text);

    [Test]
    public static void TheMenuSaysWhatCouldNotComeAlong()
    {
        using var folder = new SavingFolder();
        // a save from the days of the gte- keys: the first version, with the first story
        var old = Import(folder.Path, """{"v":1,"money":5,"story":{"v":1,"done":["M00"]}}""");
        Check.That(old.Ok, "imported");
        Check.Equal(SavingTexts.WarnOldStory, old.Message);
        var broke = Import(folder.Path, """{"v":11,"arc":"nieuw","money":"veel","moneyBackup":70}""");
        Check.Equal(SavingTexts.WarnMoneyUnreadable, broke.Message);
        var whole = Import(folder.Path, """{"v":11,"arc":"nieuw","money":5}""");
        Check.Equal(SaveMenu.Imported, whole.Message);
        Check.Equal(3, new SaveStore(folder.Path).List().Count);
    }
}
