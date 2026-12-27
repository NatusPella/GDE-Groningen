using Gde.Linked;
using Gde.Vehicles;

namespace Gde.Tests;

public static class TallThingsTests
{
    [Test]
    public static void TheFeetOfTurbinesAndPylonsAreSolid()
    {
        var things = TallThings.Parse("""{"turbines":[[1000,2000,85]],"pylons":[[0,0,0.5],[100,0,0.5]],"spans":[[0,1],[0,9]]}""");
        Check.Equal(1, things.Spans.Count);
        Span<Obstacle> found = stackalloc Obstacle[8];
        Check.Equal(1, things.Feet(1003, 2000, 2, found));
        Check.Equal(3.2, Math.Round(found[0].Radius, 3));
        Check.Equal(0, things.Feet(1020, 2000, 2, found));
        Check.Equal(1, things.Feet(99, 2, 2, found));
    }
}
