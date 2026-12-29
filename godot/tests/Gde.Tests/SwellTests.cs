using Gde.Linked.VehicleModels;

namespace Gde.Tests;

internal static class SwellTests
{
    [Test]
    public static void BoatsLieOnTheSameWavesAsTheWater()
    {
        var tilted = false;
        for (var time = 0.0; time < 10; time += 0.37)
        {
            var float_ = Swell.Under(120, 340, 0.7, 3, 1.1, time, 0);
            Check.That(Math.Abs(float_.Heave) <= 0.061 && Math.Abs(float_.Pitch) < 0.1 && Math.Abs(float_.Roll) < 0.2, "gentle");
            tilted |= Math.Abs(float_.Pitch) > 0.005;
        }
        Check.That(tilted, "a hull pitches on the waves");
        Check.That(Math.Abs(Swell.Height(5, 6, 1, 0) - Swell.Height(5, 6, 1 + Swell.Period, 0)) < 1e-4, "the clock wraps without a jump");
        // the water under the middle of the hull, along a wave running east
        var bowUp = Swell.Under(0, 0, 0, 2, 1, 0, 0);
        var ahead = Swell.Height(2, 0, 0, 0) - Swell.Height(-2, 0, 0, 0);
        Check.That(Math.Sign(bowUp.Pitch) == Math.Sign(ahead), "the bow rises with the water under it");
    }
}
