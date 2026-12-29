using Gde.Traffic;

namespace Gde.Tests;

public static class BlinkerTests
{
    [Test]
    public static void OnlyTheCarBesideOnTheSignalledSideLetsIn()
    {
        var right = new Blinking(1, 0, 0, 0, 8);
        Check.That(Blinkers.LetsIn(right, -5, 3, 0, 8), "the car slightly behind on the right eases off");
        Check.That(!Blinkers.LetsIn(right, -5, -3, 0, 8), "the other side keeps going");
        Check.That(!Blinkers.LetsIn(right, 12, 3, 0, 8), "a car far ahead keeps going");
        Check.That(!Blinkers.LetsIn(right, -5, 3, Math.PI, 8), "oncoming traffic keeps going");
    }
}
