using Gde.Core;
using Gde.Story;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>Ways a step could stay open for ever: what a step needs gets lost, and nothing says so.</summary>
public static class SoftlockTests
{
    private static readonly PlayerId One = new(1);

    private static Vehicle Lent(StoryPlaythroughTests.Game g) => g.Vehicles.Vehicles.Last(v => v.Lent);

    private static void Wreck(Vehicle v) => (v.Wrecked, v.Health, v.Speed) = (true, 0, 0);

    [Test]
    public static void AWreckedMissionVehicleFailsTheMissionEvenWithoutARuleOfItsOwn()
    {
        foreach (var (id, stage) in new[] { ("M11", 1), ("M11", 4), ("M12", 1), ("M12", 2), ("M15", 2), ("M17", 2), ("M26", 5) })
        {
            var g = new StoryPlaythroughTests.Game();
            var run = g.Reach(id, stage);
            Wreck(Lent(g));
            g.Step(5);
            Check.That(g.Story.Story.MissionOf(One) is null, $"{id} stage {stage} ({run.Stage}): still running after the wreck");
            Check.That(g.Story.Story.Failures(One, id) == 1, $"{id}: not a failure");
        }
    }

    [Test]
    public static void AMissionVehicleNoLongerNeededMayBeWrecked()
    {
        var g = new StoryPlaythroughTests.Game();
        var run = g.Reach("M11", 7);
        Wreck(Lent(g));
        g.Step(5);
        Check.That(g.Story.Story.MissionOf(One) == run, "M11 failed over a boat the story is done with: " + string.Join(",", g.Failures));
    }

    [Test]
    public static void AWreckedAircraftOfAnActivityIsReplaced()
    {
        var g = new StoryPlaythroughTests.Game();
        var content = g.Story.Content;
        foreach (var step in content.Steps.TakeWhile(s => s.Id != "dlx-vliegles")) g.Story.Story.MarkDone(One, step.Id);
        g.Do(new PickStoryStep(One, "dlx-vliegles"), 2);
        for (var i = 0; i < 30 * 600 && g.Story.Story.ActivityOf(One) is not { Step.Id: "dlx-vliegles", Stage: 1 }; i++)
        {
            if (g.Story.Story.ActivityOf(One) is { Current.Kind: StageKind.Scene } scene) g.Do(new SceneFinished(One, scene.Playing[^1]), 1);
            else if (g.Story.Story.ActivityOf(One) is { Current.At: { } at }) g.Do(new MoveCommand(One, new WorldPos(at.X, at.Y), 0), 1);
            else g.Step();
        }
        Check.Equal(1, g.Story.Story.ActivityOf(One)?.Stage ?? -1, "never reached the flight");
        g.Step(5);
        var wreck = Lent(g);
        Wreck(wreck);
        g.Step((int)(20 / Simulation.TickSeconds));
        Check.That(g.Vehicles.Vehicles.Any(v => v.Lent && v.Spec.Id == wreck.Spec.Id && !v.Wrecked), "no new aircraft");
    }
}
