namespace Gde.Ui;

/// <summary>
/// A goal at a shop front is taken in two steps (interior_counter_goal.js): first the door, and from close by the desk inside.
/// </summary>
public static class CounterGoal
{
    public const double SwitchAt = 5, SwitchBack = 7;

    /// <summary>Whether the goal points at the desk; it does not flip back and forth on the doorstep.</summary>
    public static bool AtDesk(double toDoor, bool insideIt, bool was) => insideIt || toDoor <= (was ? SwitchBack : SwitchAt);
}
