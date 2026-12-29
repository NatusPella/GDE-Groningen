using Gde.Story;
using Gde.World;

namespace Gde.Tests;

public static class GuidePaceTests
{
    [Test]
    public static void TheGuideWalksAFewMetresAheadAlongTheRoute()
    {
        Point[] route = [new(0, 0), new(2, 0), new(2, 10)];
        Check.Equal((2d, 2d), GuidePace.Spot(route, 1, 0, 0), "round the corner");
        Check.Equal((2d, 10d), GuidePace.Spot(route, 2, 2, 8), "no farther than the end");
        Check.Equal((1d, 1d), GuidePace.Spot([], 0, 1, 1), "no route");
    }
}
