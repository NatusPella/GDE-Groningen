using Gde.Core;

namespace Gde.Story;

/// <summary>A member at the spot helps the wait along by tapping: the ring runs up to twice as fast.</summary>
public sealed record HurryStoryHold(PlayerId Player) : ICommand;

/// <summary>Which waits may be shortened: not those where the length is the point.</summary>
public static class HoldHurry
{
    /// <summary>One tap keeps the double speed this long; tapping faster adds nothing.</summary>
    public const double Boost = 0.6, Factor = 2;

    public static bool Allowed(StepDef step, int stage, IReadOnlyDictionary<string, MissionBeatDef[]> beats)
    {
        var s = step.Stages[stage];
        if (s.Kind != StageKind.Hold || s.Fireworks is not null || s.Light is not null || s.Pursuer is not null || s.Posts is not null
            || s.ClockHold > 0 || s.TimeLimit > 0 || s.Ticks.Length > 0 || s.Cues.Length > 0) return false;
        // a line that comes late in the wait would be lost
        foreach (var beat in beats.GetValueOrDefault(step.Id) ?? [])
            if (beat.Stage == stage && beat.Delay >= s.Seconds / Factor) return false;
        return true;
    }
}
