namespace Gde.Story;

/// <summary>
/// How close somebody has to come when a talk follows: the circles of the data are wide (up to 400 m), so a talk
/// started far from the person. The beacon and the cast stay at the centre; the big circle stays for every other stage.
/// </summary>
public static class ArrivalCircle
{
    public const double Foot = 25, Riding = 45;

    /// <summary>Stages whose centre cannot be reached in the real world: they keep the circle of the data.</summary>
    public static readonly HashSet<string> Wide = new(StringComparer.Ordinal);

    public static bool TalkFollows(StepDef step, int stage) =>
        stage + 1 < step.Stages.Length && step.Stages[stage + 1].Kind == StageKind.Scene;

    public static double Radius(StepDef step, int stage, bool riding)
    {
        var at = step.Stages[stage].At!;
        if (step.Stages[stage].Kind != StageKind.Goto || !TalkFollows(step, stage) || Wide.Contains($"{step.Id}:{stage}")) return at.Radius;
        return Math.Min(at.Radius, riding ? Riding : Foot);
    }
}
