using System.Text.Json;
using Gde.Core;
using Gde.Ui;

namespace Gde.Tests;

public static class CreditsTests
{
    private static string Manifest() => File.ReadAllText(Path.Combine(RulesSource.Repo, "game", "audio", "sfx", "manifest.json"));

    private static string Page(string? manifest)
    {
        var texts = RulesSource.Texts().ToDictionary(t => t.Key, t => t.Value);
        return Credits.Build((TextKey key) => texts[key.Id], manifest);
    }

    [Test]
    public static void EveryAttributionRecordingIsCredited()
    {
        var page = Page(Manifest());
        var recordings = Credits.Recordings(Manifest());
        Check.That(recordings.Count(r => r.Attribution) >= 40, "too few CC BY recordings");
        foreach (var r in recordings.Where(r => r.Attribution))
            Check.That(page.Contains(r.Author) && page.Contains(r.Url) && page.Contains(r.LicenceUrl), $"missing {r.Id} of {r.Author}");
        foreach (var r in recordings) Check.That(page.Contains(r.Author), $"missing author {r.Author}");
    }

    [Test]
    public static void EveryAuthorOfTheLicenceDocumentIsCredited()
    {
        var page = Page(Manifest());
        var rows = File.ReadAllLines(Path.Combine(RulesSource.Repo, "docs", "AUDIO-LICENTIES.md")).Where(l => l.Contains("CC BY ") && l.StartsWith("| `"));
        foreach (var row in rows) Check.That(page.Contains(row.Split('|')[4].Trim()), $"missing from document: {row[..40]}");
    }

    [Test]
    public static void DataSourcesAreNamed()
    {
        var page = Page(Manifest());
        foreach (var source in (string[])["NatusPella", "OpenStreetMap", "ODbL", "3DBAG", "Beeldmateriaal", "Rijksdienst", "gemeente Groningen", "Mapillary",
                     "CBS", "Quaternius", "Phosphor", "Atkinson", "Godot", "Kenney"])
            Check.That(page.Contains(source), $"missing {source}");
        Check.That(Page(null).Contains("ontbreekt"), "no warning without the manifest");
    }
}
