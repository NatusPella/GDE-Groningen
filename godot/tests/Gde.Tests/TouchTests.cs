using Gde.Linked.Activities;
using Gde.Linked.Controls;
using Gde.Linked.Settings;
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
    public static void EveryTouchButtonHasItsPicture()
    {
        var words = Words();
        foreach (var (key, icon) in Gde.Ui.TouchSpace.Icons)
        {
            Check.That(words.ContainsKey(key), key);
            Check.That(File.Exists(Path.Combine(RulesSource.Godot, "src", "Gde.Game", "Ui", "icons", icon + ".svg")), icon);
        }
        foreach (var key in new[] { "act", "jump", "run", "hit", "wheel", "gas", "brake", "handbrake", "horn", "menu", "more", "back" })
            Check.That(Gde.Ui.TouchSpace.Icons.ContainsKey("touch." + key), key);
    }

    [Test]
    public static void APhoneDoesNotSmearItselfToKeepUp()
    {
        Check.Equal(0.45, Math.Round(AutoResolution.Drawn(0.75, 0.6, phone: false), 2));
        Check.Equal(0.62, AutoResolution.Drawn(0.75, 0.6, phone: true));
        // what the player chose lower stays
        Check.Equal(0.5, AutoResolution.Drawn(0.5, 0.6, phone: true));
        Check.Equal(0.75, AutoResolution.Drawn(0.75, 1, phone: true));
    }

    [Test]
    public static void APhoneLosesTheHalfResolutionItNeverChose()
    {
        var directory = Directory.CreateTempSubdirectory().FullName;
        var file = Path.Combine(directory, "settings.json");
        var was = GameSettings.Phone;
        GameSettings.Phone = true;
        try
        {
            File.WriteAllText(file, """{ "Resolution": 0.75 }""");
            var store = new SettingsStore(file);
            Check.Equal(1.0, store.Current.Resolution);
            store.Set(s => s with { Resolution = 0.75 });
            Check.Equal(0.75, new SettingsStore(file).Current.Resolution);
        }
        finally
        {
            GameSettings.Phone = was;
            Directory.Delete(directory, true);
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
