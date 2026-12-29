using Gde.Transit;

namespace Gde.Tests;

public static class PleasureBoatTests
{
    [Test]
    public static void ABoatSailsLiesMooredAndComesBack()
    {
        var routes = new PleasureRoutes(// only every third long stretch has a boat: from the first point to the fourth is one
"""{"nodes":[[0,0],[0,0],[0,0],[320,0]],"edges":[[0,3,320,0,0]]}""");
        Check.Equal(1, routes.Count);
        Check.Equal(160.0, routes.At(0, 50).At.X);
        Check.Equal(320.0, routes.At(0, 100 + PleasureRoutes.Moored / 2).At.X);
        Check.That(routes.At(0, 100 + PleasureRoutes.Moored + 50).At.X < 200, "back");
    }
}
