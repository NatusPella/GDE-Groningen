using Gde.Linked.Activities;
using Gde.Linked.Controls;
using Gde.Settings;

namespace Gde.Tests;

/// <summary>Playing on a phone: the words of the hints, and that every button and game has what it needs.</summary>
public static class TouchTests
{
    private static ActionCatalog Catalog() =>
        ActionCatalog.Parse(File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "input", "actions.json")));

    private static Dictionary<string, string> Words() => RulesSource.Texts().ToDictionary(t => t.Key, t => t.Value);

    [Test]
    public static void HintsNameTheButtonsWhileTouching()
    {
        var words = Words();
        var touching = false;
        var glyphs = new Glyphs(new Bindings(Catalog()), () => InputDevice.Keyboard, () => PadLayout.Letters) { Touching = () => touching };
        string Say(string text) => glyphs.Expand(text, k => words[k]);
        Check.Equal("E", Say("{E}"));
        touching = true;
        Check.Equal("Doe, Stick, Menu, Veeg", Say("{E}, {WASD}, {ESC}, {MOUSE}"));
        Check.Equal(words["input.action.phone_toggle"], Say("{action:phone_toggle}"));
        touching = false;
        Check.Equal("E", Say("{action:foot_interact}"));
    }

    [Test]
    public static void EveryActionHasATouchWord()
    {
        var words = Words();
        foreach (var action in Catalog().Actions) Check.That(words.ContainsKey(TouchWords.Key(action)), action.Id);
    }

    [Test]
    public static void SentencesSayTapAndHaveTheirOwnTouchLine()
    {
        var words = Words();
        words["test.a"] = "Druk op {E}. Of druk {E}.";
        Check.Equal("Tik op {E}. Of tik op {E}.", TouchText.Of(words, "test.a"));
        Check.Equal("Tik een plek aan", TouchText.Of(words, "explain.basis-kaart.1"));
        foreach (var key in words.Keys.Where(k => k.EndsWith("~touch", StringComparison.Ordinal)))
            Check.That(words.ContainsKey(key[..^"~touch".Length]), "no line without touch for " + key);
    }

    [Test]
    public static void EveryGameCanBeLeftAndPlayedByTouch()
    {
        var words = Words();
        var known = Catalog().Actions.Select(a => a.Id).ToHashSet();
        foreach (var rules in SportKeys.All.Keys)
        {
            var buttons = SportKeys.TouchActions(rules).ToList();
            Check.That(buttons.Any(b => b.Action.EndsWith("_quit", StringComparison.Ordinal)), "no way out of " + rules);
            foreach (var (action, word, _) in buttons)
            {
                Check.That(known.Contains(action), $"{rules}: {action}");
                Check.That(words.ContainsKey("activitiesui.key." + word), $"{rules}: {word}");
            }
        }
    }

    [Test]
    public static void TheWholeScreenUnlessThePlayerChoseAWindow()
    {
        Check.That(!new GameSettings().Windowed, "default");
        var directory = Directory.CreateTempSubdirectory().FullName;
        var file = Path.Combine(directory, "settings.json");
        // every file of before held "Fullscreen": false, chosen or not
        File.WriteAllText(file, """{ "Fullscreen": false }""");
        var store = new SettingsStore(file);
        Check.That(!store.Current.Windowed, "chosen");
        store.Set(s => s with { Windowed = true });
        Check.That(new SettingsStore(file).Current.Windowed, "remembered");
        Directory.Delete(directory, true);
    }
}
