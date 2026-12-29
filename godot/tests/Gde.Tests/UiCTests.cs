using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Linked.Activities;
using Gde.Linked.Controls;

namespace Gde.Tests;

/// <summary>Group C of the UI repair: the card of a job or sport, its keys and the short goals.</summary>
public static class UiCTests
{
    private static string Root()
    {
        var at = AppContext.BaseDirectory;
        while (!Directory.Exists(Path.Combine(at, "data-src"))) at = Path.GetDirectoryName(at)!;
        return at;
    }

    private static Dictionary<string, string> Texts(string file) =>
        JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(Root(), "text", file)))!;

    [Test]
    public static void EveryGameWithKeysShowsThemAsCaps()
    {
        var actions = JsonNode.Parse(File.ReadAllText(Path.Combine(Root(), "data-src", "input", "actions.json")))!.ToJsonString();
        foreach (var (key, help) in Texts("activitiesui.nl.json"))
        {
            if (!key.StartsWith("activitiesui.help.", StringComparison.Ordinal) || !help.Contains("{action:")) continue;
            var rules = key["activitiesui.help.".Length..];
            Check.That(SportKeys.All.ContainsKey(rules), "no keys for " + rules);
        }
        foreach (var keys in SportKeys.All.Values)
        foreach (var action in keys.SelectMany(k => k.Actions))
            Check.That(actions.Contains($"\"{action}\""), "unknown action " + action);
    }

    [Test]
    public static void ACapNeverSpellsOutThePad()
    {
        var up = new Glyph(GlyphShape.Dpad, "", "input.pad.up", "up");
        Check.Equal("↑", CardModel.Cap(up, k => k));
        var padel = SportKeys.All["padel"];
        Check.Equal("L", string.Join(' ', CardModel.Caps(padel[0], _ => up, true, k => k)));
        Check.Equal("↑ ↑ ↑ ↑", string.Join(' ', CardModel.Caps(padel[0], _ => up, false, k => k)));
        Check.Equal("minigame_quit", SportKeys.For("padel").Last().Actions[0]);
    }

    [Test]
    public static void ShortGoalsAreTwoToFourWords()
    {
        foreach (var (key, text) in Texts("ui_c.nl.json"))
        {
            if (!key.StartsWith("ui_c.goal.", StringComparison.Ordinal)) continue;
            var words = text.Split(' ').Length;
            Check.That(words is >= 2 and <= 4, $"{key}: {text}");
        }
    }

    [Test]
    public static void TheClockAndAnEmptyCard()
    {
        Check.Equal("1:17", CardModel.Time(76.2));
        Check.Equal("0:00", CardModel.Time(-1));
        var card = new CardModel();
        Check.That(card.Empty, "empty");
        var before = card.Signature;
        card.Clock = "1:17";
        Check.That(!card.Empty && card.Signature != before, "a clock is shown");
    }
}
