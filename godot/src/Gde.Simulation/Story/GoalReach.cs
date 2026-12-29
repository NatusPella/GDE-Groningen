namespace Gde.Story;

/// <summary>
/// A goal inside a building (goalreach.js): nobody can stand in the hall of a landmark, so then the facade counts: within
/// reach of the outline of the building that holds the pin, on any side.
/// </summary>
public static class GoalReach
{
    public const double Reach = 8;

    /// <summary>No hall is so big that its facade lies farther than this from the pin in it.</summary>
    public const double Farthest = 200;
}
