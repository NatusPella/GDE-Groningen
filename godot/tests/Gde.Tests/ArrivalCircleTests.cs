using Gde.Core;
using Gde.Story;
using Gde.Terrain;

namespace Gde.Tests;

/// <summary>A talk starts at the person (ArrivalCircle), and every narrowed centre can still be reached.</summary>
public static class ArrivalCircleTests
{
    private static StepDef Step(params StageDef[] stages) => new() { Id = "t", Kind = StepKind.Activity, Title = "t", Stages = stages };

    private static readonly StageDef Wide = new() { Kind = StageKind.Goto, At = new AreaDef(0, 0, 200) };
    private static readonly StageDef Talk = new() { Kind = StageKind.Scene, Scenes = ["x"] };

    [Test]
    public static void OnlyAGotoBeforeATalkIsNarrowed()
    {
        Check.Equal(ArrivalCircle.Foot, ArrivalCircle.Radius(Step(Wide, Talk), 0, false));
        Check.Equal(ArrivalCircle.Riding, ArrivalCircle.Radius(Step(Wide, Talk), 0, true));
        Check.Equal(200d, ArrivalCircle.Radius(Step(Wide), 0, false));
        Check.Equal(200d, ArrivalCircle.Radius(Step(Wide, Wide), 0, false));
        Check.Equal(10d, ArrivalCircle.Radius(Step(Wide with { At = new AreaDef(0, 0, 10) }, Talk), 0, false));
    }

    [Test]
    public static void EveryNarrowedCentreCanBeReached()
    {
        var terrain = TerrainWorld.Open(Check.World());
        var nav = new StoryNav(terrain);
        var data = StoryRealWorldTests.Data();
        var content = StoryContent.Load(Path.Combine(data, "story"));
        var world = StoryWorldData.Load(data);
        var bad = new List<string>();
        foreach (var step in content.Steps)
        {
            var model = world.Tasks.GetValueOrDefault(step.Id)?.Vehicle?.Model;
            for (var i = 0; i < step.Stages.Length; i++)
            {
                var stage = step.Stages[i];
                var task = world.Tasks.GetValueOrDefault($"{step.Id}:{i}");
                if (task?.Vehicle is { } vehicle) model = vehicle.Model;
                if (task?.Warp is not null) model = null;
                if (stage.At is not { } at || stage.Kind != StageKind.Goto || !ArrivalCircle.TalkFollows(step, i)
                    || ArrivalCircle.Wide.Contains($"{step.Id}:{i}") || world.Tasks.GetValueOrDefault(step.Id)?.Open?.Contains(new(at.X, at.Y)) == true) continue;
                var boat = model is "rubberboot" or "sloep" || stage.Mode == StageMode.Boat;
                var radius = Math.Min(at.Radius, boat ? ArrivalCircle.Riding : ArrivalCircle.Foot);
                if (!nav.Reachable(at.X, at.Y, radius, boat ? StoryNavMode.Boat : StoryNavMode.Foot))
                    bad.Add($"{step.Id}:{i} ({at.X:0.#},{at.Y:0.#}) r{at.Radius}->{radius}");
            }
        }
        Check.That(bad.Count == 0, $"{bad.Count} unreachable: " + string.Join("; ", bad));
    }
}
