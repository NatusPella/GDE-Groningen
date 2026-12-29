namespace Gde.Cutscenes;

/// <summary>
/// Which vehicles of the world are left out of a film's picture (game/js/cinehide.js, #964): the films bring their own, so
/// anything of the world that drives by, or stands right before the lens, is in the way.
/// </summary>
public static class FilmClear
{
    private const double Around = 65, Moving = 0.6, Above = 22, Before = 10, Beside = 2, Shoulder = 0.35;

    /// <summary>
    /// True when somebody of the film walks, stands or sits where this vehicle of the world is parked (#861): it goes for
    /// the whole film, so it does not blink. Places are world metres, heading the way the vehicle points.
    /// </summary>
    public static bool InTheWay(double x, double y, double heading, double halfLength, double halfWidth, IReadOnlyList<(double X, double Y)> actors)
    {
        var (sin, cos) = Math.SinCos(heading);
        for (var i = 0; i < actors.Count; i++)
        {
            double dx = actors[i].X - x, dy = actors[i].Y - y;
            if (Math.Abs(dx * cos + dy * sin) <= halfLength + Shoulder && Math.Abs(dy * cos - dx * sin) <= halfWidth + Shoulder) return true;
        }
        return false;
    }

    /// <summary>The offset is from the camera to the vehicle, the forward the unit vector it looks along; y is up.</summary>
    public static bool Hides(double dx, double dy, double dz, double forwardX, double forwardY, double forwardZ, double speed)
    {
        // a viaduct below, or a shot from high above
        if (Math.Abs(dy) > Above) return false;
        if (Math.Abs(speed) >= Moving && dx * dx + dz * dz <= Around * Around) return true;
        var ahead = dx * forwardX + dy * forwardY + dz * forwardZ;
        return ahead > 0 && ahead <= Before && dx * dx + dy * dy + dz * dz - ahead * ahead < Beside * Beside;
    }
}
