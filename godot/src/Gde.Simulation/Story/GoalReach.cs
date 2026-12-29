namespace Gde.Story;

/// <summary>
/// A goal inside a building (goalreach.js): nobody can stand in the hall of a landmark, so then the facade counts.
/// </summary>
public static class GoalReach
{
    public const double Reach = 8, Step = 0.5;

    /// <summary>No hall is so big that its facade lies farther than this from the pin in it.</summary>
    public const double Farthest = 200;

    /// <summary>Whether the wall between this spot and the goal is within reach.</summary>
    public static bool AtFacade(double x, double y, double goalX, double goalY, Func<double, double, bool> solid)
    {
        double dx = goalX - x, dy = goalY - y, distance = Math.Sqrt(dx * dx + dy * dy);
        for (var along = 0.0; along <= Math.Min(Reach, distance); along += Step)
        {
            var share = distance > 0 ? along / distance : 0;
            if (solid(x + dx * share, y + dy * share)) return true;
        }
        return false;
    }
}
