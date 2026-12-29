using System.Text.Json;
using System.Text.RegularExpressions;

namespace Gde.Tests;

/// <summary>The screens of Spelen, Bedrijven and Spullen: every word they name is in a text file.</summary>
public static class UiITests
{
    [Test]
    public static void EveryOwnWordExists()
    {
        var texts = Directory.GetFiles(Path.Combine(RulesSource.Godot, "text"), "*.nl.json")
            .SelectMany(f => JsonDocument.Parse(File.ReadAllText(f)).RootElement.EnumerateObject().Select(p => p.Name)).ToHashSet();
        var missing = Directory.GetFiles(Path.Combine(RulesSource.Godot, "src/Gde.Game/Menu"), "*.cs")
            .SelectMany(f => Regex.Matches(File.ReadAllText(f), @"""((?:ui|menu|eco|businessui|football|ledger|savings|supply|story|progressui|cheats|activitiesui)\.[a-z0-9_.]*[a-z0-9_])""").Select(m => m.Groups[1].Value))
            .Where(k => !texts.Contains(k) && !texts.Any(t => t.StartsWith(k + ".", StringComparison.Ordinal)) && !k.StartsWith("ui.story.", StringComparison.Ordinal))
            .Distinct().ToList();
        Check.Equal("", string.Join(", ", missing));
    }
}
