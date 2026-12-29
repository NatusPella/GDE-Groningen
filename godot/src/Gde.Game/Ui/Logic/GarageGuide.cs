namespace Gde.Ui;

/// <summary>
/// The arrow to "drive into a garage" (garageguide.js): first to the door on the street side, and only from close by into
/// the box, so it never points through the building.
/// </summary>
public static class GarageGuide
{
    public const double DoorOut = 5.5, Near = 12;

    public static (double X, double Y) Door(double x, double y, double roadX, double roadY)
    {
        double dx = roadX - x, dy = roadY - y, length = Math.Sqrt(dx * dx + dy * dy);
        return length < 0.5 ? (x, y) : (x + dx / length * DoorOut, y + dy / length * DoorOut);
    }

    /// <summary>Once near the door it stays on the box until the goal changes.</summary>
    public static bool Arrived(double toDoor, bool was) => was || toDoor < Near;
}
