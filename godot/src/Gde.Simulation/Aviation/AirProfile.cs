using Gde.Vehicles;

namespace Gde.Aviation;

/// <summary>
/// The height at which the air route stays clear of what stands under it (game/js/airprofile.js): the buildings and at
/// least tree height in a strip around the line, plus a margin. Allocates nothing.
/// </summary>
public static class AirProfile
{
    public const double Step = 25, HalfWidth = 30, Tree = 20, EndFree = 45, PlaneMargin = 40, HeliMargin = 25;

    /// <summary>The least safe height between two distances along the line from (x, y) to the goal.</summary>
    public static double Safe(IVehicleWorld world, double x, double y, double goalX, double goalY, double from, double to, bool plane)
    {
        double dx = goalX - x, dy = goalY - y, length = Math.Sqrt(dx * dx + dy * dy);
        if (!(length > 0)) return 0;
        Span<Obstacle> found = stackalloc Obstacle[64];
        var safe = 0.0;
        // the landing spot itself does not count
        to = Math.Min(to, length - EndFree);
        for (var along = Math.Max(0, from); along <= to; along += Step)
        {
            double px = x + dx / length * along, py = y + dy / length * along;
            var top = world.GroundHeight(px, py) + Tree;
            var count = world.Obstacles(px, py, HalfWidth, found);
            foreach (ref readonly var w in found[..count])
                if (w.Top < double.PositiveInfinity && w.Top > top) top = w.Top;
            safe = Math.Max(safe, top + (plane ? PlaneMargin : HeliMargin));
        }
        return safe;
    }
}
