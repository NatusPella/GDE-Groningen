using System.Text.Json;
using Gde.Cutscenes;
using Gde.Story;

namespace Gde.Tests;

/// <summary>Talk sounds like talk (owner 31-12): the gaps between lines are measured from speech to speech.</summary>
public static class TalkTimingTests
{
    // what is left of the silence inside the kept margins of a recording (scripts/voice_trim.mjs)
    private const double Margin = 0.07;

    private static readonly string Data = Path.Combine(RulesSource.Godot, "data-src");

    private static Dictionary<string, string> Words() => Directory.GetFiles(Path.Combine(RulesSource.Godot, "text"), "*.nl.json")
        .SelectMany(f => JsonDocument.Parse(File.ReadAllText(f)).RootElement.EnumerateObject())
        .Where(p => p.Value.ValueKind == JsonValueKind.String)
        .GroupBy(p => p.Name).ToDictionary(g => g.Key, g => g.First().Value.GetString()!);

    private static void Load() => VoiceTimes.Load(Path.Combine(Data, "audio"));

    [Test]
    public static void EveryRecordingOfTheTalkIsMeasured()
    {
        Load();
        var missing = new List<string>();
        foreach (var bank in Directory.GetDirectories(Path.Combine(RulesSource.Repo, "game", "audio", "voicelines")))
        {
            var manifest = Path.Combine(bank, "manifest.json");
            if (!File.Exists(manifest)) continue;
            foreach (var entry in JsonDocument.Parse(File.ReadAllText(manifest)).RootElement.EnumerateObject())
            {
                if (entry.Value.ValueKind != JsonValueKind.Object || !entry.Value.TryGetProperty("src", out var src)) continue;
                var name = Path.GetFileName(bank);
                var file = src.GetString()!;
                if (!file.StartsWith(name + "/", StringComparison.Ordinal)) file = name + "/" + file;
                if (File.Exists(Path.Combine(RulesSource.Repo, "game", "audio", "voicelines", file)) && VoiceTimes.Bounds("voicelines/" + file) is null) missing.Add(file);
            }
        }
        Check.That(missing.Count == 0, $"run node scripts/voice_trim.mjs: {missing.Count} not measured, first {string.Join(", ", missing.Take(3))}");
    }

    [Test]
    public static void SomeoneElseAnswersFastAndACutOffIsTalkedInto()
    {
        var reply = TalkTiming.Gap(("a", "Daar ben je eindelijk."), ("b", "Ik stond bij de verkeerde deur."), null, "x");
        Check.That(reply is > 0.04 and < 0.2, $"a reply: {reply}");
        Check.That(TalkTiming.Gap(("a", "Ik stond—"), ("b", "Nee."), null, "x") < -0.1, "a line that breaks off is talked into");
        Check.Equal(0.9, TalkTiming.Gap(("a", "Ja."), ("b", "Ja."), 0.9, "x"));
        Check.Equal(-TalkTiming.MostOverlap, TalkTiming.Gap(("a", "Ja."), ("b", "Ja."), -3, "x"));
    }

    [Test]
    public static void TheGapsOfAllTalkAreShortAndTheSameEveryTime()
    {
        Load();
        var words = Words();
        string Say(string key) => words.GetValueOrDefault(key, "");
        var story = StoryContent.Load(Path.Combine(Data, "story"));
        var sets = new Dictionary<string, (List<double> Before, List<double> After)>();
        (List<double> Before, List<double> After) Set(string name) => sets.TryGetValue(name, out var set) ? set : sets[name] = ([], []);
        static (double From, double To)? Speech(string? clip) => clip is null ? null : VoiceTimes.Bounds(clip);

        // films: what was written, and what is played
        var written = CutsceneLibrary.Load(Path.Combine(Data, "cutscenes")).All;
        var played = CutsceneLibrary.Load(Path.Combine(Data, "cutscenes"), film => FilmTiming.Retime(film, cue =>
            story.Scene(cue.Scene) is { } scene && cue.Line < scene.Lines.Length && scene.Lines[cue.Line] is var line
                ? new SpokenCue(line.Speaker, Say(line.Text), VoiceTimes.Speech(line.Clip, cue.Dur), line.Gap) : null)).All;
        foreach (var (old, now) in written.Zip(played))
            for (var i = 1; i < old.Lines.Length; i++)
            {
                LineDef? Line(int n) => story.Scene(old.Lines[n].Scene) is { } s && old.Lines[n].Line < s.Lines.Length ? s.Lines[old.Lines[n].Line] : null;
                if (Speech(Line(i - 1)?.Clip) is not var (_, to) || Speech(Line(i)?.Clip) is not var (from, _)) continue;
                var set = Set("films");
                set.Before.Add(old.Lines[i].At - (old.Lines[i - 1].At + to) + from);
                set.After.Add(now.Lines[i].At - (now.Lines[i - 1].At + now.Lines[i - 1].Dur) + Margin);
            }

        // talk without a film
        foreach (var scene in story.Scenes)
            for (var i = 1; i < scene.Lines.Length; i++)
            {
                var (a, b) = (scene.Lines[i - 1], scene.Lines[i]);
                if (Speech(a.Clip) is not var (from0, to) || Speech(b.Clip) is not var (from, _)) continue;
                var set = Set("talk");
                var old = a.Cut > 0 && a.Cut < a.Seconds ? a.Cut : a.Seconds + (a.Pause > 0 ? a.Pause : 0.25);
                set.Before.Add(old - to + from);
                set.After.Add(DialogueForm.UntilNext(a, b, to - from0, Say) - (to - from0) + Margin);
            }

        // in the car
        using (var banter = JsonDocument.Parse(File.ReadAllText(Path.Combine(Data, "talk", "banter.json"))))
            foreach (var exchange in banter.RootElement.GetProperty("exchanges").EnumerateArray())
            {
                var lines = exchange.GetProperty("lines").EnumerateArray().Select(l => (
                    Speaker: l.TryGetProperty("speaker", out var s) ? s.GetString()! : "", Text: l.GetProperty("text").GetString()!,
                    Clip: l.TryGetProperty("clip", out var c) ? c.GetString() : null, Seconds: l.TryGetProperty("seconds", out var d) ? d.GetDouble() : 0,
                    Gap: l.TryGetProperty("gap", out var g) ? g.GetDouble() : (double?)null)).ToArray();
                for (var i = 1; i < lines.Length; i++)
                {
                    if (Speech(lines[i - 1].Clip) is not var (_, to) || Speech(lines[i].Clip) is not var (from, _)) continue;
                    var set = Set("car");
                    set.Before.Add(lines[i - 1].Seconds + 0.25 + 0.3 - to + from);
                    set.After.Add(TalkTiming.Gap((lines[i - 1].Speaker, Say(lines[i - 1].Text)), (lines[i].Speaker, Say(lines[i].Text)), lines[i].Gap, lines[i].Text) + Margin);
                }
            }

        static string Spread(List<double> gaps)
        {
            var sorted = gaps.Order().ToArray();
            double At(double p) => sorted[(int)((sorted.Length - 1) * p)];
            int Between(double a, double b) => sorted.Count(g => g >= a && g < b);
            return FormattableString.Invariant(
                $"n={sorted.Length} p10={At(.1):0.00} p50={At(.5):0.00} p90={At(.9):0.00} | overlap {Between(-9, -0.001)}, 0-0.1: {Between(-0.001, 0.1)}, 0.1-0.25: {Between(0.1, 0.25)}, 0.25-0.6: {Between(0.25, 0.6)}, 0.6-1.5: {Between(0.6, 1.5)}, >1.5: {Between(1.5, 999)}");
        }

        foreach (var (name, set) in sets)
        {
            Console.WriteLine($"gaps {name} before: {Spread(set.Before)}");
            Console.WriteLine($"gaps {name} after:  {Spread(set.After)}");
            var sorted = set.After.Order().ToArray();
            var median = sorted[sorted.Length / 2];
            Check.That(median is > 0.08 and < 0.3, $"{name}: the usual gap is {median:0.00} s");
            Check.That(sorted.Count(g => g > TalkTiming.Meant) <= sorted.Length / 20, $"{name}: long silences are meant ones, not the usual");
        }
        Check.Equal(3, sets.Count);
    }
}
