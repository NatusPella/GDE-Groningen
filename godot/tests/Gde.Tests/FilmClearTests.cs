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

    /// <summary>#861: a parked vehicle where an actor walks is left out; one beside the path stays.</summary>
    [Test]
    public static void NobodyWalksThroughAParkedVehicle()
    {
        var path = new List<(double, double)> { (0, 0), (0, 4), (0, 8) };
        // a tractor across the path, pointing east
        Check.That(FilmClear.InTheWay(1.5, 4, 0, 2.2, 0.9, path), "walked through");
        Check.That(!FilmClear.InTheWay(4, 4, 0, 2.2, 0.9, path), "a car beside the path went");
        // the same car pointing north along the path, a lane over
        Check.That(!FilmClear.InTheWay(1.5, 4, Math.PI / 2, 2.2, 0.9, path), "along the path, clear of it");
        Check.That(FilmClear.InTheWay(1, 4, Math.PI / 2, 2.2, 0.9, path), "shoulder through the door");
    }
}
