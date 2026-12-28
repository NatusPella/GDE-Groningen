using Gde.Moves;

namespace Gde.Tests;

public static class LandDustTests
{
    [Test]
    public static void WalkingRaisesNothingButALandingDoes()
    {
        var dust = new LandDust();
        Check.Equal(0, dust.Step(2, 0, false, 0.1));
        Check.That(dust.Step(0, 6, false, 0.1) >= 6, "a hard landing raises a cloud");
        // ducked too: only the trickle of running stops then (game/js/landfeel.js)
        Check.Equal(4, new LandDust().Step(8, 0, true, 0));
        Check.That(new LandDust().Step(8, 0, false, 0.01) >= 4, "pulling away from a standstill");
    }
}
