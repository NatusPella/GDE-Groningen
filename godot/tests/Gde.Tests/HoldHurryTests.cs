using Gde.Story;

namespace Gde.Tests;

public static class HoldHurryTests
{
    [Test]
    public static void ADesignedWaitKeepsItsLength()
    {
        var hold = new StageDef { Kind = StageKind.Hold, At = new AreaDef(0, 0, 5), Seconds = 10 };
        StepDef Step(StageDef stage) => new() { Id = "t", Kind = StepKind.Mission, Title = "t", Stages = [stage] };
        var none = new Dictionary<string, MissionBeatDef[]>();
        Check.That(HoldHurry.Allowed(Step(hold), 0, none), "plain wait");
        Check.That(!HoldHurry.Allowed(Step(hold with { TimeLimit = 20 }), 0, none), "time limit");
        Check.That(!HoldHurry.Allowed(Step(hold with { Ticks = ["a"] }), 0, none), "lines over the wait");
        Check.That(!HoldHurry.Allowed(Step(hold), 0, new Dictionary<string, MissionBeatDef[]> { ["t"] = [new MissionBeatDef("x", Stage: 0, Delay: 8)] }), "late line");
    }

    [Test]
    public static void ListOfWaitsThatKeepTheirLength()
    {
        var content = StoryContent.Load(Path.Combine(StoryRealWorldTests.Data(), "story"));
        var kept = new List<string>();
        var shortened = 0;
        foreach (var step in content.Steps)
            for (var i = 0; i < step.Stages.Length; i++)
                if (step.Stages[i].Kind == StageKind.Hold)
                {
                    if (HoldHurry.Allowed(step, i, content.Beats)) shortened++;
                    else kept.Add($"{step.Id}:{i}");
                }
        Console.WriteLine($"holds that may be hurried: {shortened}; full length: {string.Join(" ", kept)}");
        Check.That(shortened > 0, "something can be hurried");
    }
}
