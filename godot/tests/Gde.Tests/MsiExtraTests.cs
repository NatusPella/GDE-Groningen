using Gde.Province;

namespace Gde.Tests;

public static class MsiExtraTests
{
    // driving east: y runs south, so the right of the driver is +y
    private static readonly MsiPortal Portal = new(0, 0, "A7", "R", 1, 1, 0, 3);

    [Test]
    public static void AWreckAheadCrossesItsLaneAndPointsTheOthersAway()
    {
        var incident = MsiNetwork.Incident(Portal, [(-50, 0), (900, 40), (300, 3.5)]);
        Check.That(incident is { Lane: 2 }, "the wreck in the right lane, not the one behind or beside the road");
        Check.Equal(MsiLane.Cross, MsiNetwork.LaneImage(2, incident));
        Check.Equal(MsiLane.Left, MsiNetwork.LaneImage(1, incident));
        Check.Equal(MsiLane.Speed, MsiNetwork.LaneImage(0, incident));
    }

    [Test]
    public static void TheFlashersAlternateAndStayOnWhenCalm()
    {
        Check.That(MsiNetwork.Flashers(0.1, false) is (true, false), "upper");
        Check.That(MsiNetwork.Flashers(0.8, false) is (false, true), "lower");
        Check.That(MsiNetwork.Flashers(1.5, false) is (false, false), "dark");
        Check.That(MsiNetwork.Flashers(1.5, true) is (true, true), "calm");
    }
}
