using System.Text.Json;
using Gde.Core;
using Gde.Pedestrians;

namespace Gde.Tests;

public static class AcquaintanceTests
{
    private static readonly LifeContent Content = LifeContent.Load(Path.Combine(RulesSource.Godot, "data-src", "life"));

    [Test]
    public static void FiveStandingsByTheDaysMet()
    {
        Standing[] expected = [Standing.Stranger, Standing.Face, Standing.Face, Standing.Known, Standing.Known, Standing.Good, Standing.Friend];
        int[] days = [0, 1, 2, 3, 6, 7, 15];
        for (var i = 0; i < days.Length; i++) Check.Equal(expected[i], Acquaintances.Of(days[i]), $"after {days[i]} days");
        Check.Equal(Standing.Good, Acquaintances.Of(14));
        Check.That(Acquaintances.GreetWeight(Standing.Friend) > Acquaintances.GreetWeight(Standing.Known), "a friend greets sooner");
        Check.Equal(1.0, Acquaintances.SorryShare(Standing.Stranger));
        Check.Equal(0.25, Acquaintances.SorryShare(Standing.Friend));
    }

    [Test]
    public static void WhatIsNoticedFirst()
    {
        Check.Equal(Notice.Wanted, Acquaintances.Notices(true, 10, 1, 1, 9000));
        Check.Equal(Notice.Hurt, Acquaintances.Notices(false, 10, 1, 1, 9000));
        Check.Equal(Notice.Night, Acquaintances.Notices(false, 100, 1, 1, 9000));
        Check.Equal(Notice.Wet, Acquaintances.Notices(false, 100, 14, 1, 9000));
        Check.Equal(Notice.Rich, Acquaintances.Notices(false, 100, 14, 0, 9000));
        Check.Equal(Notice.None, Acquaintances.Notices(false, 100, 14, 0, 100));
    }

    [Test]
    public static void EveryStandingHasLinesWithTheRightName()
    {
        var texts = JsonSerializer.Deserialize<Dictionary<string, string>>(
            File.ReadAllText(Path.Combine(RulesSource.Godot, "text", "acquaintances.nl.json")))!;
        foreach (var key in Content.Voices.TextKeys()) Check.That(texts.ContainsKey(key.Id), "no text " + key.Id);
        foreach (var standing in new[] { Standing.Face, Standing.Known, Standing.Good, Standing.Friend })
        {
            Check.That(Content.Voices.Greet[standing].Length >= 3, $"greetings for {standing}");
            Check.That(Content.Voices.Group[standing].Length >= 2, $"group lines for {standing}");
            foreach (var notice in new[] { Notice.Wanted, Notice.Hurt, Notice.Night, Notice.Wet, Notice.Rich })
                Check.Equal(2, Content.Voices.React[(notice, standing)].Length, $"{notice} {standing}");
            foreach (var line in Content.Voices.Greet[standing])
            {
                Check.That(!texts[line.Tammo.Id].Contains("Tessa") && !texts[line.Tessa.Id].Contains("Tammo"), line.Tammo.Id);
                if (standing >= Standing.Known)
                    Check.That(texts[line.Tammo.Id].Contains("Tammo") && texts[line.Tessa.Id].Contains("Tessa"), "by name: " + line.Tammo.Id);
            }
        }
    }
}
