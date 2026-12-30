using Gde.Story;
using Gde.Ui;

namespace Gde.Tests;

/// <summary>
/// The weak spots of the story as a whole, with the level of today as ceiling: it may only get better. Lower a
/// ceiling when the story improves; raise one only with the owner's approval of the story change.
/// </summary>
public static class StoryPaceTests
{
    [Test]
    public static void TheStoryGetsNoWorse()
    {
        var steps = StoryContent.Load(Path.Combine(StoryRealWorldTests.Data(), "story")).Steps.Where(s => s.Built).OrderBy(s => s.Order).ToArray();
        var silent = steps.Count(ResultCard.EndsSilently);
        var jumps = new Dictionary<int, int>();
        AreaDef? last = null;
        int pairs = 0, longest = 0;
        StageKind? before = null;
        foreach (var step in steps)
            foreach (var stage in step.Stages)
            {
                if (stage.At is { } at)
                {
                    if (last is not null && Math.Sqrt(Math.Pow(at.X - last.X, 2) + Math.Pow(at.Y - last.Y, 2)) > 10_000)
                        jumps[step.Act] = jumps.GetValueOrDefault(step.Act) + 1;
                    last = at;
                }
                // walking somewhere and listening, again and again
                if (stage.Kind == StageKind.Scene && before == StageKind.Goto) longest = Math.Max(longest, ++pairs);
                else if (stage.Kind != StageKind.Goto || before == StageKind.Goto) pairs = 0;
                before = stage.Kind;
            }

        var measured = $"silent endings {silent}; jumps {string.Join(" ", jumps.OrderBy(j => j.Key).Select(j => $"{j.Key}:{j.Value}"))}; walk and talk in a row {longest}";
        Console.WriteLine(measured);
        Check.That(silent <= SilentEndings, measured);
        Check.That(jumps.All(j => j.Value <= Jumps.GetValueOrDefault(j.Key)), measured);
        Check.That(longest <= WalkAndTalk, measured);
    }

    private const int SilentEndings = 51, WalkAndTalk = 13;
    private static readonly Dictionary<int, int> Jumps = new() { [2] = 29, [3] = 19, [4] = 8, [5] = 1, [6] = 3, [8] = 19 };
}
