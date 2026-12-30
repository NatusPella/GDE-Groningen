using Gde.Core;
using Gde.Linked.Audio;

namespace Gde.Tests;

/// <summary>Text that is only shown still finds its recording.</summary>
public static class ShownVoiceTests
{
    private static VoiceIndex Index()
    {
        var root = Directory.CreateTempSubdirectory("gde-voice").FullName;
        Directory.CreateDirectory(Path.Combine(root, "voicelines", "lines"));
        string[] keys = ["Tammo|Kon minder.", "Anita|Kon minder.", "Toren|u mag gaan.", "~m|Moi!", "~f|Moi!", "Bernhard|Dat karretje is van mij.", "~m|t Is mooi weer."];
        File.WriteAllText(Path.Combine(root, "voicelines", "lines", "manifest.json"),
            "{" + string.Join(",", keys.Select((k, i) => $"\"{k}\":{{\"src\":\"{i}.mp3\",\"dur\":1}}")) + "}");
        var index = new VoiceIndex(root);
        Directory.Delete(root, true);
        return index;
    }

    private static string Found(VoiceIndex index, string shown, string hero = "Tammo", bool female = false) =>
        index.TryFindShown(shown, hero, female, out var recording) ? Path.GetFileName(recording.Path) : "";

    [Test]
    public static void TheNameInFrontIsTheSpeakerAndIsNotSaid()
    {
        var index = Index();
        Check.Equal("2.mp3", Found(index, "Toren: u mag gaan."));
        Check.Equal("5.mp3", Found(index, "Voorbijganger: \"Dat karretje is van mij.\""));
        Check.Equal("2.mp3", Found(index, "Toren: u mag gaan.\n2/3"), "only the first line was recorded");
        Check.Equal("", Found(index, "Toren: niet ingesproken."));
    }

    [Test]
    public static void ThePlayerAndThePasserbyKeepTheirOwnVoice()
    {
        var index = Index();
        Check.Equal("0.mp3", Found(index, "Kon minder."));
        Check.Equal("1.mp3", Found(index, "Kon minder.", "Anita"));
        Check.Equal("3.mp3", Found(index, "Moi!"));
        Check.Equal("4.mp3", Found(index, "Moi!", female: true));
    }

    [Test]
    public static void TheApostropheOfGroningsKeepsItsRecording() => Check.Equal("6.mp3", Found(Index(), "'t Is mooi weer."));

    [Test]
    public static void ABalloonDrawnEveryFrameIsSaidOnce()
    {
        var said = new List<string>();
        ShownText.Sink = (text, _, _, _) => said.Add(text);
        try
        {
            for (var frame = 0; frame < 3; frame++) ShownText.Overheard("test", 7, "Moi!", default);
            ShownText.Overheard("test", 7, "Mooi weer.", default);
            Check.Equal("Moi!,Mooi weer.", string.Join(',', said));
        }
        finally { ShownText.Sink = null; }
    }

    [Test]
    public static void ShortNamesAndTheNarratorFindTheirRecording()
    {
        var index = new VoiceIndex(Path.Combine(RulesSource.Repo, "game", "audio"));
        (string Speaker, string Text)[] lines =
        [
            ("Verteller", "De koster staat bij de deur en zoekt in zijn zakken."),
            ("Bert", "Omdat ze daar zijn, jongen."),
            ("Dries", "Dan rijden we twee uur."),
            ("Rikus (radio)", "Neem je fiets mee. Houd je frikandel vast."),
            ("Koe Grietje", "Veel blauw in de Stad vandaag."),
        ];
        Check.Equal("", string.Join(", ", lines.Where(l => !index.TryFind(l.Speaker, l.Text, out _))));
    }

    [Test]
    public static void TheAcquaintancesTheHitchhikerAndTheFarmerAreRecordedInBothVoices()
    {
        var index = new VoiceIndex(Path.Combine(RulesSource.Repo, "game", "audio"));
        var missing = new List<string>();
        foreach (var table in new[] { "acquaintances", "hitch" })
        {
            using var texts = System.Text.Json.JsonDocument.Parse(File.ReadAllText(Path.Combine(RulesSource.Godot, "text", table + ".nl.json")));
            foreach (var entry in texts.RootElement.EnumerateObject())
            {
                if (!System.Text.RegularExpressions.Regex.IsMatch(entry.Name, @"^(acq\.(greet|react|group|favour|phone\.call)|hitch\.(ask|left|story|thanks))")) continue;
                // the sentence with the place in it is not recorded (Main.Folk.cs)
                var said = string.Join(' ', System.Text.RegularExpressions.Regex.Split(entry.Value.GetString()!, "(?<=[.?!]) +").Where(s => !s.Contains('{')));
                if (said.Length == 0) continue;
                foreach (var female in new[] { false, true })
                    if (!index.TryFindShown(said, "Tammo", female, out _)) missing.Add($"{entry.Name} {(female ? "f" : "m")}");
            }
        }
        if (!index.TryFindShown("Hé, dat is mijn trekker! Blijf staan!", "Tammo", false, out _)) missing.Add("farmer");
        Check.Equal("", string.Join(", ", missing));
    }
}
