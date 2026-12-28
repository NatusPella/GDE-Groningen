using Gde.Linked.Effects;

namespace Gde.Tests;

public static class SkyTrafficTests
{
    [Test]
    public static void TheHelicopterLandsOnTheRoofAndLeavesAgain()
    {
        var waiting = SkyTraffic.Helicopter(SkyTraffic.Approach + SkyTraffic.Descend + 10)!.Value;
        Check.Equal(SkyTraffic.RoofHeight, waiting.Height);
        Check.Equal(SkyTraffic.PadX, waiting.X);
        Check.That(SkyTraffic.Helicopter(0)!.Value.Height > 100, "it comes in high");
        Check.Equal(null, SkyTraffic.Helicopter(SkyTraffic.HeliCycle - 1));
        // no jumps from one moment to the next
        var last = SkyTraffic.Helicopter(0)!.Value;
        for (var t = 0.1; t < 140; t += 0.1)
        {
            if (SkyTraffic.Helicopter(t) is not { } now) break;
            Check.That(Math.Abs(now.X - last.X) < 10 && Math.Abs(now.Y - last.Y) < 10 && Math.Abs(now.Height - last.Height) < 4, $"jump at {t:0.0}");
            last = now;
        }
    }

    [Test]
    public static void BalloonsDriftHighOverTheCity()
    {
        for (var i = 0; i < SkyTraffic.Balloons; i++)
            Check.That(SkyTraffic.Balloon(i, 1234)!.Value.Height is > 140 and < 400, "height");
    }
}
