using Gde.Moves;

namespace Gde.Tests;

public static class PlatformFloorTests
{
    [Test]
    public static void TheFloorIsOnlyOnTheStrip()
    {
        var floors = new PlatformFloors([[(0, 0, 2, 1.0), (40, 0, 2, 1.4)]]);
        Check.That(floors.At(20, 1) is > 1.19 and < 1.21, "halfway, inside the width");
        Check.That(floors.At(20, 3) is null, "beside it");
    }
}
