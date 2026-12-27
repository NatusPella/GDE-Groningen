using System.Text.Json;
using Gde.Core;
using Gde.Linked.Multiplayer;
using Gde.Ui;

namespace Gde.Tests;

/// <summary>The screens of playing together: one shape per seat, short questions, and a short start page.</summary>
public static class UiHTests
{
    private static Dictionary<string, string> Texts(string file) =>
        JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(RulesSource.Godot, "text", file)))!;

    [Test]
    public static void EverySeatHasItsOwnShape()
    {
        var shapes = Enumerable.Range(1, 4).Select(i => PlayerMark.Of(new PlayerId(i))).ToList();
        Check.Equal(4, shapes.Distinct().Count());
        Check.Equal(PlayerMark.Of(new PlayerId(1)), PlayerMark.Of(new PlayerId(5)));
        Check.Equal(PlayerShape.Circle, PlayerMark.Of(new PlayerId(1)));
    }

    [Test]
    public static void DistanceIsShort()
    {
        Check.Equal("120 m", PlayerMark.Distance(117));
        Check.Equal("1,4 km", PlayerMark.Distance(1432));
    }

    [Test]
    public static void TheStartPageSaysLittle()
    {
        var texts = Texts("multiplayer.nl.json").Concat(Texts("ui_h.nl.json")).ToDictionary();
        var words = new[] { "multiplayer.host", "multiplayer.join", "multiplayer.ip_line", "multiplayer.public", "multiplayer.internet.title" }
            .Sum(key => UiRules.Words(texts[key]));
        Check.That(words <= 30, $"{words} words on the start page");
    }

    [Test]
    public static void AVoteIsOneShortLine()
    {
        foreach (var (key, text) in Texts("multiplayer.nl.json").Where(t => t.Key is "multiplayer.vote.kick" or "multiplayer.vote.group" or "multiplayer.vote.join"))
            Check.That(UiRules.Words(text) <= 6, $"{key}: {text}");
    }
}
