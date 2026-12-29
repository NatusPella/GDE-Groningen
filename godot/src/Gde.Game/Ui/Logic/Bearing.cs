namespace Gde.Ui;

/// <summary>
/// Where the goal is (goal_compass.js). World x is east and y south. The arrow is in radians clockwise from
/// straight ahead for a camera with this yaw, atan2(x, y).
/// </summary>
public readonly record struct Bearing(double Arrow, double North, double Metres, int Wind)
{
    /// <summary>This close the arrow says nothing any more.</summary>
    public const double Near = 15;

    public static Bearing To(double fromX, double fromY, double toX, double toY, double cameraYaw)
    {
        double dx = toX - fromX, dy = toY - fromY;
        var degrees = Math.Atan2(dx, -dy) * 180 / Math.PI;
        return new Bearing(Math.IEEERemainder(cameraYaw - Math.Atan2(dx, dy), Math.Tau), Math.IEEERemainder(cameraYaw - Math.PI, Math.Tau),
            Math.Sqrt(dx * dx + dy * dy), ((int)Math.Round(degrees / 45) + 8) % 8);
    }
}
