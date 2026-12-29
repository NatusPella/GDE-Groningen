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
        string[] keys = ["Tammo|Kon minder.", "Anita|Kon minder.", "Toren|u mag gaan.", "~m|Moi!", "~f|Moi!", "Bernhard|Dat karretje is van mij."];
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
}
