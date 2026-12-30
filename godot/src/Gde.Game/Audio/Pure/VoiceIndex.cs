using System.Text.Json;

namespace Gde.Game.Audio;

/// <summary>
/// Every voice bank under game/audio/voicelines, keyed "speaker|text" (voicebank.js): an edited line goes silent
/// instead of playing the wrong recording. Scenes name some speakers differently from their recordings, and a line
/// recorded with a leading ellipsis is also found without it.
/// </summary>
public sealed class VoiceIndex
{
    public static readonly string[] Banks = ["lines", "radio", "atc", "jobs", "sms", "hints", "story", "banter", "dayroutine", "loopbaan"];
    private static readonly Dictionary<string, string> Aliases = new() { ["Tessa"] = "Anita", ["Berend"] = "Berend Bos", ["Jelle"] = "Jelle Terpstra",
        // the narrator of the side stories is recorded as Anita; the days at home use short names
        ["Verteller"] = "Anita", ["Bert"] = "Duivenmelker Bert", ["Dries"] = "Chauffeur Dries Oltmans", ["Veldkamp"] = "Meneer Veldkamp", ["Rikus (radio)"] = "Rikus",
    };

    public readonly record struct Recording(string Path, double Duration);

    private readonly Dictionary<string, Recording> _voices = new(StringComparer.Ordinal);
    private readonly Dictionary<string, Recording> _loose = new(StringComparer.Ordinal);
    private readonly Dictionary<string, Recording> _byText = new(StringComparer.Ordinal);

    public VoiceIndex(string audioRoot)
    {
        foreach (var bank in Banks)
        {
            var manifest = Path.Combine(audioRoot, "voicelines", bank, "manifest.json");
            if (!File.Exists(manifest)) continue;
            using var document = JsonDocument.Parse(File.ReadAllText(manifest));
            foreach (var entry in document.RootElement.EnumerateObject())
            {
                // no minors (owner): the recordings of a child are never played
                if (entry.Name.StartsWith("Kind|", StringComparison.Ordinal)) continue;
                if (entry.Value.ValueKind != JsonValueKind.Object || !entry.Value.TryGetProperty("src", out var src)) continue;
                var file = src.GetString()!;
                if (!file.StartsWith(bank + "/", StringComparison.Ordinal)) file = bank + "/" + file;
                var duration = entry.Value.TryGetProperty("dur", out var d) ? d.GetDouble() : 0;
                var recording = new Recording("voicelines/" + file, duration);
                _voices.TryAdd(entry.Name, recording);
                var bar = entry.Name.IndexOf('|');
                if (bar >= 0) _byText.TryAdd(entry.Name[(bar + 1)..], recording);
                if (bar >= 0 && entry.Name.AsSpan(bar + 1).StartsWith("…"))
                    _loose.TryAdd(entry.Name[..(bar + 1)] + entry.Name[(bar + 2)..].TrimStart(), recording);
            }
        }
    }

    public IReadOnlyDictionary<string, Recording> All => _voices;

    public static string Recorded(string speaker) => Aliases.GetValueOrDefault(speaker, speaker);

    public bool TryFind(string speaker, string text, out Recording recording) =>
        TryExact(speaker, text, out recording) || (Recorded(speaker) is var other && other != speaker && TryExact(other, text, out recording));

    /// <summary>A recording of exactly this text, whoever speaks it: for text that is shown without a speaker.</summary>
    public bool TryFindText(string text, out Recording recording) => _byText.TryGetValue(text, out recording) || _byText.TryGetValue(Bare(text), out recording);

    /// <summary>
    /// A recording for text as it stands on screen: with or without "Name: " and quotes in front, spoken by that name, by
    /// the player (<paramref name="hero"/>), by a passer-by or by whoever recorded exactly these words.
    /// </summary>
    public bool TryFindShown(string shown, string hero, bool female, out Recording recording)
    {
        var first = shown.IndexOf('\n');
        return TryShownLine(shown, hero, female, out recording) || (first > 0 && TryShownLine(shown[..first], hero, female, out recording));
    }

    private bool TryShownLine(string shown, string hero, bool female, out Recording recording)
    {
        var colon = shown.IndexOf(": ", StringComparison.Ordinal);
        var named = colon is >= 2 and <= 40;
        var rest = named ? Unquoted(shown[(colon + 2)..]) : "";
        if (named && TryFind(shown[..colon], rest, out recording)) return true;
        var text = Unquoted(shown);
        return TryFind(hero, text, out recording) || TryExact(female ? "~f" : "~m", text, out recording)
            || TryExact(female ? "~m" : "~f", text, out recording) || TryFindText(text, out recording)
            || (named && TryFindText(rest, out recording));
    }

    private static string Unquoted(string text)
    {
        text = text.Trim();
        return text.Length > 2 && text[0] is '"' or '“' or '‘' && text[^1] is '"' or '”' or '’' ? text[1..^1] : text;
    }

    private static readonly Dictionary<string, string> Senders = new()
    {
        ["Kiekdoar"] = "Kiekdoar-redactie", ["GDE"] = "Ubbo", ["Bank"] = "Ubbo", ["snackwagen"] = "Ubbo",
        ["Gerrit Krolbrug"] = "Verkeersinformatie", ["Onbekend nummer (058)"] = "Mem Terpstra", ["Henk (Garage Knalpot)"] = "Henk",
    };

    /// <summary>A phone message read aloud (smsvoice.js): the voice of the sender, without the app prefix and a trailing amount.</summary>
    public bool TryFindMessage(string from, string text, out Recording recording)
    {
        var sender = from.Trim().Length == 0 ? "Kiekdoar" : from.Trim();
        if (text.StartsWith("KIEKDOAR", StringComparison.OrdinalIgnoreCase)) sender = "Kiekdoar";
        var bare = sender.Split('·', '(')[0].Trim();
        var speaker = Senders.GetValueOrDefault(sender) ?? Senders.GetValueOrDefault(bare) ?? bare;
        return TryFind(speaker, Spoken(text), out recording) || TryFind(speaker, text, out recording);
    }

    public static string Spoken(string text) => System.Text.RegularExpressions.Regex.Replace(
        System.Text.RegularExpressions.Regex.Replace(text.Trim(), "^KIEKDOAR( MELDT)?:[ ]*", "", System.Text.RegularExpressions.RegexOptions.IgnoreCase),
        "[ ]*[(][+]?€[ ]?[0-9.,]+[)]$", "").Trim();

    private bool TryExact(string speaker, string text, out Recording recording)
    {
        var key = speaker + "|" + text;
        if (_voices.TryGetValue(key, out recording) || _loose.TryGetValue(key, out recording)) return true;
        var bare = Bare(key);
        return bare != key && (_voices.TryGetValue(bare, out recording) || _loose.TryGetValue(bare, out recording));
    }

    // Gronings 't and 'n: recorded before the apostrophe was written
    private static string Bare(string text) => System.Text.RegularExpressions.Regex.Replace(text, @"(?<!\p{L})'([tTnN])(?= )", "$1");
}
