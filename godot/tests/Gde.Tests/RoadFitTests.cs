using Gde.Traffic;
using Gde.World;

namespace Gde.Tests;

public static class RoadFitTests
{
    [Test]
    public static void AStreetAlongAFacadeIsTooNarrowAndAFastRoadIsNot()
    {
        var fit = new RoadFit([[new Point(0, 0), new Point(20, 0), new Point(20, 10), new Point(0, 10)]]);
        Check.That(!fit.Fits(0, -0.5, 20, -0.5, 8), "scrapes the facade");
        Check.That(fit.Fits(0, -4, 20, -4, 8), "enough room");
        Check.That(fit.Fits(0, -0.5, 20, -0.5, 14), "a fast road is wide");
    }
}
