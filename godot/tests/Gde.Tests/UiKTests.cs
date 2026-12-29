using System.Text.RegularExpressions;
using Gde.Core;
using Gde.Linked.Controls;
using Gde.Linked.Settings;
using Gde.Settings;
using Gde.Ui;

namespace Gde.Tests;

/// <summary>Group K of the design: settings, keys and about.</summary>
public static class UiKTests
{
    private static Dictionary<string, string> Texts()
    {
        var texts = new Dictionary<string, string>();
        foreach (var (_, key, value) in RulesSource.Texts()) texts[key] = value;
        return texts;
    }

    [Test]
    public static void ACategoryShowsAtMostFortyWords()
    {
        var texts = Texts();
        var page = File.ReadAllText(Path.Combine(RulesSource.Godot, "src/Gde.Game/Ui/SettingsPage.cs"));
        var catalog = File.ReadAllText(Path.Combine(RulesSource.Godot, "src/Gde.Game/Settings/SettingsCatalog.cs"));
        foreach (var id in SettingsCatalog.Basic)
            Check.That(Regex.IsMatch(catalog, $@"((Toggle|Choice|Slider|Option)(<\w+>)?\(|Id = )""{id}"""), $"basic row {id} is no setting");
        var store = new SettingsStore(Path.Combine(Path.GetTempPath(), $"gde-uik-{Guid.NewGuid():N}.json"));
        var rows = SettingsCatalog.Build(store, new InputOptions());
        foreach (var (group, _) in SettingsCatalog.Groups)
        {
            var shown = rows.Where(r => r.Group == group && SettingsCatalog.Basic.Contains(r.Id)).ToList();
            Check.That(shown.Count > 0, $"group {group} shows nothing");
            // names, the choices side by side, the chosen category, "Standaard" and "Meer"
            var words = shown.Sum(r => UiRules.Words(texts[r.Label])
                + (r.Kind == SettingKind.Choice && r.Options.Length <= 4 ? Enumerable.Range(0, r.Options.Length).Sum(i => UiRules.Words(texts[r.Option(i)])) : 0))
                + UiRules.Words(texts[$"ui.group.{group}"]) + 2;
            Check.That(words <= 40, $"group {group}: {words} words");
        }
        Check.That(page.Contains("SettingsCatalog.Basic"), "the page no longer keeps the rest behind More");
    }

    [Test]
    public static void MakersStandApartAndNameOnlyHandles()
    {
        var texts = Texts();
        var makers = Credits.Makers(key => texts[key.Id]);
        Check.That(makers.Contains("NatusPella"), "no maker");
        Check.That(!makers.Contains("Atkinson"), "the licences belong on their own page");
    }
}
