using Gde.Core;

namespace Gde.Story;

/// <summary>The own tip of a main mission after it failed twice (game/js/steptips.js); the lines are in text/story.tips.nl.json.</summary>
public static class StepTips
{
    public const int After = 2, Missions = 30;

    public static TextKey? For(string step, int failures) =>
        failures >= After && step.Length == 3 && step[0] == 'M' && int.TryParse(step.AsSpan(1), out var n) && n is >= 1 and <= Missions
            ? new TextKey("story.tip." + step) : null;
}
