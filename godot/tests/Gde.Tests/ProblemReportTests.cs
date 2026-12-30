using System.Text.Json.Nodes;
using Gde.Linked.Controls;
using Gde.Linked.Reporting;

namespace Gde.Tests;

public static class ProblemReportTests
{
    [Test]
    public static void FrameHistoryKeepsTheLastMinuteWithItsHitches()
    {
        var history = new FrameHistory();
        history.Add(0.4);
        for (var i = 0; i < 3600; i++) history.Add(1.0 / 60);
        history.Add(0.12);
        history.Add(1.0 / 60);
        var summary = history.Summary();
        Check.That((int)summary["slowFrames"]! == 1, "the hitch of over a minute ago is gone, the recent one is kept");
        Check.That((double)summary["maxMs"]! == 120 && (double)summary["medianMs"]! == 16.7, summary.ToJsonString());
        Check.That((double)summary["seconds"]! is > 59 and <= 60.2, "a minute");
        Check.That((double)summary["hitches"]![0]!["ms"]! == 120, "the hitch with its length");
    }

    [Test]
    public static void FrameHistoryDoesNotAllocatePerFrame()
    {
        var history = new FrameHistory();
        history.Add(0.016);
        var before = GC.GetAllocatedBytesForCurrentThread();
        for (var i = 0; i < 100_000; i++) history.Add(0.016);
        Check.That(GC.GetAllocatedBytesForCurrentThread() == before, "allocated in the frame path");
    }

    [Test]
    public static void PathsNamesAndAddressesAreTakenOut()
    {
        var scrubber = new Scrubber(["Klaas", "jdevries", "DESKTOP-ABC", "speler"]);
        var text = scrubber.Text(@"Klaas: C:" + "\\Users\\" + @"jdevries\Mijn Spellen\save.json from 192.168.1.20:7777 and fe80::1c2b:3d4e:5f6a:7b8c on DESKTOP-ABC, /home/jdevries/a/b.log");
        foreach (var secret in new[] { "Klaas", "jdevries", "DESKTOP", "192.168", "fe80", "Mijn Spellen", "/home" })
            Check.That(!text.Contains(secret), $"{secret} is still in: {text}");
        Check.That(text.Contains("save.json") && text.Contains("b.log"), text);
        Check.That(scrubber.Text("12:34:56 res://Main.cs user://meldingen speler") == "12:34:56 res://Main.cs user://meldingen speler", "what says nothing stays");
    }

    [Test]
    public static void ASaveCopyHasNoNames()
    {
        var state = JsonNode.Parse("""
            {"players":[{"id":1,"name":"Sanne"},{"id":2,"name":"Jo"}],"systems":{"social":{"last":"Jo","list":["Sanne"],"job":"journaal"}}}
            """)!.AsObject();
        var copy = Scrubber.Save(state, []);
        var text = copy.ToJsonString();
        Check.That(!text.Contains("Sanne") && !text.Contains("\"Jo\""), text);
        Check.That(text.Contains("journaal"), "a word that only starts like a name stays");
        Check.That(state.ToJsonString().Contains("Sanne"), "the game's own state is not touched");
    }

    [Test]
    public static void AReportIsOneFolderPerAsking()
    {
        var root = Path.Combine(Path.GetTempPath(), "gde-meldingen-" + Guid.NewGuid().ToString("N"));
        try
        {
            var context = new JsonObject { ["district"] = "Binnenstad", ["errors"] = new JsonArray(@"oeps C:" + "\\Users\\" + @"iemand\x.cs") };
            var now = new DateTime(2026, 7, 1, 12, 30, 5);
            var first = ProblemReport.Write(root, now, "raar", "Ziet er raar uit", new string('a', 500), context, [1, 2], [3], new Scrubber([]));
            var second = ProblemReport.Write(root, now, "leuk", "Leuk", "", context, null, null, new Scrubber([]));
            Check.That(first == "2026-07-01_12-30-05" && second == first + "-2", $"{first} {second}");
            var folder = Path.Combine(root, first);
            var written = JsonNode.Parse(File.ReadAllText(Path.Combine(folder, ProblemReport.Data)))!;
            Check.That((string)written["category"]! == "raar" && (string)written["district"]! == "Binnenstad", "the facts");
            Check.That(((string)written["note"]!).Length == ProblemReport.NoteLength, "the note is kept short");
            Check.That(!written.ToJsonString().Contains("iemand"), "no user folder");
            Check.That(File.Exists(Path.Combine(folder, ProblemReport.Picture)) && File.Exists(Path.Combine(folder, ProblemReport.SaveFile)), "picture and save");
            Check.That(!File.Exists(Path.Combine(root, second, ProblemReport.Picture)), "no picture, no file");
            Check.That(!Directory.EnumerateDirectories(root, "*.tmp").Any(), "nothing half made stays");
        }
        finally
        {
            if (Directory.Exists(root)) Directory.Delete(root, true);
        }
    }

    [Test]
    public static void TheReportKeyIsFreeAndEveryCategoryHasItsWords()
    {
        var catalog = ActionCatalog.Parse(File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "input", "actions.json")));
        var report = catalog.Find("report_problem")!;
        foreach (var other in catalog.Actions.Where(a => a.Id != report.Id && catalog.Overlap(report.Context, a.Context)))
            Check.That(!other.Keys.Intersect(report.Keys).Any(), $"same key as {other.Id}");
        var texts = RulesSource.Texts().ToDictionary(t => t.Key, t => t.Value);
        foreach (var id in ProblemReport.Categories) Check.That(texts.ContainsKey("report.category." + id), id);
    }
}
