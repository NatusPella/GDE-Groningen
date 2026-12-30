using Gde.Core;

namespace Gde.Story;

public sealed record Errand(StepDef Step, double? Metres);

/// <summary>The side work a player has come by and not done yet, nearest first.</summary>
public static class ErrandList
{
    public const int Short = 5;

    /// <param name="reached">Index of the current step: nothing beyond it is shown.</param>
    public static List<Errand> Of(IReadOnlyList<StepDef> steps, int reached, Func<string, bool> done, WorldPos from)
    {
        var found = new List<Errand>();
        for (var i = 0; i < Math.Min(reached + 1, steps.Count); i++)
        {
            var step = steps[i];
            if (!step.Optional || step.Side || done(step.Id)) continue;
            var at = step.Start;
            for (var s = 0; at is null && s < step.Stages.Length; s++) at = step.Stages[s].At;
            found.Add(new Errand(step, at is null ? null : from.DistanceTo(new WorldPos(at.X, at.Y))));
        }
        // stable: without a place they keep the order of the story, at the end
        return [.. found.OrderBy(e => e.Metres ?? double.PositiveInfinity)];
    }
}
