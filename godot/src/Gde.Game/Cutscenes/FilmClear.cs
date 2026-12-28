namespace Gde.Cutscenes;

/// <summary>
/// Which vehicles of the world are left out of a film's picture (game/js/cinehide.js, #964): the films bring their own, so
/// anything of the world that drives by, or stands right before the lens, is in the way.
/// </summary>
public static class FilmClear
{
    private const double Around = 65, Moving = 0.6, Above = 22, Before = 10, Beside = 2;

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
