using Gde.Cutscenes;

namespace Gde.Tests;

public static class FilmClearTests
{
    /// <summary>#964: what drives by or stands before the lens is left out, the parked cars of the street stay.</summary>
    [Test]
    public static void TrafficDoesNotDriveThroughAFilm()
    {
        static bool Hides(double x, double y, double z, double speed) => FilmClear.Hides(x, y, z, 0, 0, -1, speed);
        Check.That(Hides(20, -1.6, -30, 8), "a passing car stayed in the shot");
        Check.That(Hides(0.5, -1, -5, 0), "a parked car before the lens stayed");
        Check.That(!Hides(8, -1.6, -10, 0), "a parked car beside the view is part of the street");
        Check.That(!Hides(0, -1.6, -40, 0), "a parked car far down the street went");
        Check.That(!Hides(90, -1.6, 0, 8) && !Hides(5, -30, -5, 8), "far off or far below");
    }
}
