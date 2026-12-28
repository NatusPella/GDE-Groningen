using System.Runtime.CompilerServices;
using System.Text.Json;
using Gde.Trailer;

namespace Gde.Tests;

/// <summary>The shot lists of data-src/trailer and the camera that follows them.</summary>
public static class TrailerPlanTests
{
    private static string Root([CallerFilePath] string here = "") => Path.GetFullPath(Path.Combine(here, "..", "..", ".."));

    [Test]
    public static void ShotListsCanBeRecorded()
    {
        var texts = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(Root(), "text", "trailer.nl.json")))!;
        foreach (var file in Directory.GetFiles(Path.Combine(Root(), "data-src", "trailer"), "*.json"))
        {
            var plan = TrailerPlan.Parse(File.ReadAllText(file));
            Check.That(plan.Validate().Count == 0, $"{file}: {string.Join("; ", plan.Validate())}");
            var keys = plan.Shots.SelectMany(s => new[] { s.Card?.Title, s.Card?.Tagline }
                .Concat((s.Captions ?? []).SelectMany(c => new[] { c.Title, c.Kicker }))
                .Concat((s.Voices ?? []).Select(v => v.Subtitle))).OfType<string>();
            foreach (var key in keys) Check.That(texts.ContainsKey(key), "no text " + key);
            var sounds = plan.Shots.SelectMany(s => s.Voices ?? []).Select(v => v.File).Append(plan.Music).OfType<string>();
            foreach (var sound in sounds) Check.That(File.Exists(Path.Combine(Root(), "..", "game", sound)), "no sound " + sound);
        }
    }

    [Test]
    public static void CameraGoesThroughItsKeys()
    {
        var shot = new TrailerShot("a", 4, Camera: [new(0, [0, 0, 1], [10, 0, 1]), new(2, [4, 0, 3], [10, 0, 1]), new(4, [8, 0, 5], [10, 0, 1], 30)]);
        Check.Equal(0.0, TrailerPlan.Pose(shot, -1).X, "start:");
        Check.Equal(4.0, TrailerPlan.Pose(shot, 2).X, "middle key:");
        Check.Equal(8.0, TrailerPlan.Pose(shot, 9).X, "end:");
        Check.Equal(30.0, TrailerPlan.Pose(shot, 4).Fov, "fov:");
        Check.That(TrailerPlan.Pose(shot, 0.1).X < 0.1, "eased start");
        Check.Equal(TrailerPlan.Pose(shot, 1.3), TrailerPlan.Pose(shot, 1.3), "same time, same picture:");
    }

    [Test]
    public static void WrongListsAreRefused()
    {
        var plan = new TrailerPlan([new TrailerShot("a", 2), new TrailerShot("a", 2, Camera: [new(1, [0, 0], [0, 0, 0]), new(0.5, [0, 0, 0], [0, 0, 0])])]);
        var wrong = string.Join('\n', plan.Validate());
        foreach (var part in new[] { "first shot", "neither camera nor card", "used twice", "x, y, height", "must rise" })
            Check.That(wrong.Contains(part), "missing: " + part);
    }

    [Test]
    public static void ACardKeepsThePlaceBeforeIt()
    {
        var plan = new TrailerPlan([new TrailerShot("a", 2, Camera: [new(0, [0, 0, 1], [5, 6, 1])]), new TrailerShot("b", 2, Card: new("t", "s"))]);
        Check.Equal((5.0, 6.0), plan.FocusOf(1), "focus:");
    }
}
