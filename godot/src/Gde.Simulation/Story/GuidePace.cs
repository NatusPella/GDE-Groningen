namespace Gde.Story;

/// <summary>
/// The companion as a guide: on foot near the goal they walk a few metres ahead along the route, wait there and look
/// round. Without a route they follow again.
/// </summary>
public static class GuidePace
{
    public const double Within = 500, Ahead = 4;

    /// <summary>The spot <paramref name="metres"/> along the route from where the player is, or the end of the route.</summary>
    /// <param name="next">The first point of the route that still lies ahead of the player.</param>
    public static (double X, double Y) Spot(IReadOnlyList<Gde.World.Point> route, int next, double x, double y, double metres = Ahead)
    {
        for (var i = Math.Max(0, next); i < route.Count; i++)
        {
            double dx = route[i].X - x, dy = route[i].Y - y, length = Math.Sqrt(dx * dx + dy * dy);
            if (length >= metres) return (x + dx / length * metres, y + dy / length * metres);
            (x, y, metres) = (route[i].X, route[i].Y, metres - length);
        }
        return (x, y);
    }
}
