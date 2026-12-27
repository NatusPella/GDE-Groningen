namespace Gde.Progress;

/// <summary>Done out of total of one part of the game; a part without a total does not count.</summary>
public readonly record struct Tally(int Done, int Total)
{
    public static Tally operator +(Tally a, Tally b) => new(a.Done + b.Done, a.Total + b.Total);

    /// <summary>100 only when everything is done, at least 1 as soon as anything is.</summary>
    public int Percentage => Total <= 0 ? 0 : Done >= Total ? 100
        : Math.Clamp((int)Math.Round(100.0 * Done / Total, MidpointRounding.AwayFromZero), Done > 0 ? 1 : 0, 99);
}

public enum ProgressPart { Story, Achievements, Map, Areas, Collected }

public sealed record PartScore(ProgressPart Part, Tally Tally);

/// <summary>The "N% klaar" of the JavaScript game (progress.js): weighted parts, the weight of a missing part spread over the rest.</summary>
public static class ProgressScore
{
    private static int Weight(ProgressPart part) => part switch
    {
        ProgressPart.Story => 40,
        ProgressPart.Achievements => 20,
        ProgressPart.Map or ProgressPart.Areas => 15,
        _ => 10,
    };

    public static int Combine(IReadOnlyList<PartScore> parts)
    {
        int sum = 0, weight = 0;
        bool all = true, any = false;
        foreach (var p in parts)
        {
            if (p.Tally.Total <= 0) continue;
            sum += p.Tally.Percentage * Weight(p.Part);
            weight += Weight(p.Part);
            all &= p.Tally.Percentage == 100;
            any |= p.Tally.Done > 0;
        }
        if (weight == 0) return 0;
        if (all) return 100;
        return Math.Clamp((int)Math.Round((double)sum / weight, MidpointRounding.AwayFromZero), any ? 1 : 0, 99);
    }
}
