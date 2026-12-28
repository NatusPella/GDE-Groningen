using Gde.Transit;

namespace Gde.Tests;

public static class PleasureBoatTests
{
    [Test]
    public static void ABoatSailsLiesMooredAndComesBack()
    {
        var boats = new PleasureBoats("""{"nodes":[[0,0],[320,0]],"edges":[[0,1,320,0,0]]}""");
        Check.Equal(1, boats.Count);
        Check.Equal(160.0, boats.At(0, 50).At.X);
        Check.Equal(320.0, boats.At(0, 100 + PleasureBoats.Moored / 2).At.X);
        Check.That(boats.At(0, 100 + PleasureBoats.Moored + 50).At.X < 200, "back");
    }
}
