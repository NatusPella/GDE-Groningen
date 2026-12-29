using Gde.Core;
using Gde.SideJobs;
using Gde.Story;
using StageDef = Gde.Story.StageDef;

namespace Gde.Tests;

/// <summary>Every stage of the story that is not a talk or a question says where it is done (StepGoal).</summary>
public static class StoryGoalTests
{
    private static readonly string[] Kinds = ["egg", "padel", "garage", "station", "kermis"];

    private static StepPlaces Places()
    {
        var data = StoryRealWorldTests.Data();
        var world = StoryWorldData.Load(data);
        var jobs = SideJobData.Load(Path.Combine(data, "sidejobs")).Jobs;
        return new StepPlaces(world.Tasks, world.Shops, world.Landmarks,
            job => jobs.TryGetValue(job, out var def) ? def.Start : null,
            (kind, _) => Kinds.Contains(kind) ? new WorldPos(1, 1) : null);
    }

    [Test]
    public static void EveryStageHasAGoal()
    {
        var content = StoryContent.Load(Path.Combine(StoryRealWorldTests.Data(), "story"));
        var places = Places();
        var missing = new List<string>();
        foreach (var step in content.Steps)
            for (var i = 0; i < step.Stages.Length; i++)
                if (step.Stages[i].Kind is not (StageKind.Scene or StageKind.Choice)
                    && StepGoal.Of(step, i, default, places) is null)
                    missing.Add($"{step.Id}:{i} {step.Stages[i].Kind} {step.Stages[i].Signal}");
        Check.That(missing.Count == 0, "no goal: " + string.Join(", ", missing));
    }

    [Test]
    public static void SideJobStageBeaconsTheStartOfThatJob()
    {
        var places = Places();
        var step = new StepDef
        {
            Id = "t", Kind = StepKind.Activity, Title = "t",
            Stages = [new StageDef { Kind = StageKind.Signal, Signal = "sidejob:taxi", Count = 1 }],
        };
        Check.That(places.SideJob("taxi") is { } start && StepGoal.Of(step, 0, default, places) == start, "taxi start");
    }

    [Test]
    public static void LandmarkSearchPointsAtTheNearestOneNotYetFound()
    {
        var places = Places() with { Landmarks = [("a", 10, 0), ("b", 20, 0), ("far", 5000, 0)] };
        var step = new StepDef
        {
            Id = "t", Kind = StepKind.Activity, Title = "t",
            Stages = [new StageDef { Kind = StageKind.Signal, Signal = "landmark", Count = 2, At = new AreaDef(0, 0, 100) }],
        };
        Check.Equal(new WorldPos(10, 0), StepGoal.Of(step, 0, default, places)!.Value);
        Check.Equal(new WorldPos(20, 0), StepGoal.Of(step, 0, default, places, seen: id => id == "a")!.Value);
        // everything inside the circle found: the circle itself
        Check.Equal(new WorldPos(0, 0), StepGoal.Of(step, 0, default, places, seen: id => id != "far")!.Value);
    }

    [Test]
    public static void RouteGoalFollowsTheCheckpoints()
    {
        var step = new StepDef
        {
            Id = "t", Kind = StepKind.Mission, Title = "t",
            Stages = [new StageDef { Kind = StageKind.Route, Points = [new(1, 2), new(3, 4)], Radius = 5 }],
        };
        Check.Equal(new WorldPos(3, 4), StepGoal.Of(step, 0, default, Places(), count: 1)!.Value);
    }
}
