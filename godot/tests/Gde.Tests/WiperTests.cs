using Gde.Vehicles;

namespace Gde.Tests;

public static class WiperTests
{
    [Test]
    public static void ParkedWhenDryAndFasterInHarderRain()
    {
        Check.Equal(0.0, Wipers.Period(0));
        Check.Equal(0.0, Wipers.Sweep(0, 12.3));
        Check.That(Wipers.Period(0.1) > Wipers.Period(0.5) && Wipers.Period(0.5) > Wipers.Period(0.9), "faster");
        var period = Wipers.Period(0.9);
        Check.That(Wipers.Sweep(0.9, 0) < 0.01 && Wipers.Sweep(0.9, period / 2) > 0.99 && Wipers.Sweep(0.9, period) < 0.01, "there and back");
        Check.Equal(-1L, Wipers.Stroke(0, 5));
        Check.Equal(0L, Wipers.Stroke(0.9, period * 0.25));
        Check.Equal(1L, Wipers.Stroke(0.9, period * 0.75));
    }
}
