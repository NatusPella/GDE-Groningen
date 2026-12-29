using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;
using Gde.Ui;
using Sim = Gde.Core.Simulation;

namespace Gde.Tests;

public static class SavingExportAllTests
{
    private static void Put(SavingFolder folder, string name, string text) => File.WriteAllText(Path.Combine(folder.Path, name), text);

    [Test]
    public static void EverythingComesBackInFreeSlots()
    {
        using var from = new SavingFolder();
        using var user = new SavingFolder();
        var source = new SaveStore(from.Path);
        source.Write(1, SavingSupport.Game(1).Item1, "eerste");
        source.Write(7, SavingSupport.Game(1).Item1, "tweede");
        File.WriteAllBytes(source.PathOf(7) + ".jpg", [1, 2, 3]);
        Directory.CreateDirectory(Path.Combine(from.Path, "js-export"));
        Put(from, Path.Combine("js-export", "alles-0123456789abcdef.json"), "oud");
        foreach (var name in SaveStore.ChoiceFiles) Put(user, name, name == "release.json" ? """{"CheckForUpdate":true,"CountStart":true}""" : "keus " + name);
        Put(user, "gde-seats.json", "geheime plek");
        var file = Path.Combine(user.Path, "alles.json");
        var exporter = new SaveMenu(source, new Sim(), new(1), "een") { ChoiceFolder = user.Path };
        Check.That(exporter.ExportAll(file).Ok, "export");
        var text = File.ReadAllText(file);
        Check.That(!text.Contains("gde-seats"), "no seats");

        using var to = new SavingFolder();
        using var other = new SavingFolder();
        var target = new SaveStore(to.Path);
        target.Write(1, SavingSupport.Game(1).Item1, "eigen");
        Put(other, "release.json", """{"CheckForUpdate":true,"CountStart":false}""");
        var restored = new List<string>();
        var menu = new SaveMenu(target, new Sim(), new(1), "een") { ChoiceFolder = other.Path, ChoicesRestored = names => restored.AddRange(names) };
        var result = menu.Import(text);
        Check.That(result.Ok, "import");
        Check.Equal(SavingTexts.ImportedAll, result.Message);
        Check.Equal("eigen", target.Load(1).Document!.Name);
        Check.Equal("eerste|tweede", string.Join("|", target.List().Where(s => s.Slot > 1).OrderBy(s => s.Slot).Select(s => s.Name)));
        Check.Equal(source.Load(7).Document!.SavedAt, target.Load(3).Document!.SavedAt);
        Check.Equal(source.Load(7).Document!.State.ToJsonString(), target.Load(3).Document!.State.ToJsonString());
        Check.Equal(3, File.ReadAllBytes(target.PathOf(3) + ".jpg").Length);
        Check.Equal("oud", File.ReadAllText(Path.Combine(to.Path, "js-export", "alles-0123456789abcdef.json")));
        Check.Equal(SaveStore.ChoiceFiles.Length, restored.Count);
        Check.Equal("keus settings.json", File.ReadAllText(Path.Combine(other.Path, "settings.json")));
        Check.That(!(bool)JsonNode.Parse(File.ReadAllText(Path.Combine(other.Path, "release.json")))!["CountStart"]!, "a refusal stays");
        Check.That(!File.Exists(Path.Combine(other.Path, "gde-seats.json")), "seats stay behind");
    }

    [Test]
    public static void NamesInTheFileCannotLeaveTheFolder()
    {
        using var folder = new SavingFolder();
        var saves = Path.Combine(folder.Path, "saves");
        var menu = new SaveMenu(new SaveStore(saves), new Sim(), new(1), "een") { ChoiceFolder = folder.Path };
        var result = menu.Import("""{"kind":"GDE-godot-alles","v":1,"saves":{"../buiten.json":"eA==","js-export/../x":"eA=="},"choices":{"gde-seats.json":"eA==","../y.json":"eA=="}}""");
        Check.Equal(SavingTexts.ImportedNoGame, result.Message);
        Check.Equal(0, Directory.EnumerateFiles(folder.Path, "*", SearchOption.AllDirectories).Count());
        Check.Equal(SavingTexts.ImportNewer, menu.Import("""{"kind":"GDE-godot-alles","v":2}""").Message);
        Check.Equal(SavingTexts.ImportBroken, menu.Import("""{"kind":"GDE-godot-alles","v":1,""").Message);
    }
}
