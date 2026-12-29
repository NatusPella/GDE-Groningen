using Gde.Places;
using Gde.Vehicles;

namespace Gde.Tests;

public static class BourtangeCartTests
{
    [Test]
    public static void TheCartStandsInTheWayByDayOnly()
    {
        var hour = 12.0;
        var cart = new BourtangeCart(() => 900, () => hour);
        var (x, y, _) = BourtangeCart.At(900);
        var found = new Obstacle[4];
        Check.Equal(1, cart.Walls(x, y, 0.4, found));
        Check.Equal(0, cart.Walls(BourtangeCart.X, BourtangeCart.Y, 0.4, found));
        hour = 23;
        Check.Equal(0, cart.Walls(x, y, 0.4, found));
    }
}
