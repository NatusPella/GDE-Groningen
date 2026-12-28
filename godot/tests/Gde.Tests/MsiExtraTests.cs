using Gde.Core;
using Gde.Linked.Multiplayer;
using Gde.Net;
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

    [Test]
    public static void ThreeCrawlingCarsAheadMakeAJam()
    {
        Check.That(MsiNetwork.Jam(Portal, [(100, 0), (400, 3), (20, 0), (500, 40)]) is null, "two on the road are no jam");
        var jam = MsiNetwork.Jam(Portal, [(900, 0), (400, 3), (650, -3)]);
        Check.That(jam is > 399 and < 401, "the nearest of three");
        Check.Equal(50, MsiNetwork.Show(Portal, 0, null, jam).Kmh);
        Check.Equal(70, MsiNetwork.Show(Portal, 0, null, 1500).Kmh);
    }

    [Test]
    public static void AGuestGetsTheSpeedOfTheTraffic()
    {
        var w = new PacketWriter();
        TrafficRecord.Write(w, new WorldPos(10, 20), 1.5, 2, 7, -8.4);
        var back = TrafficRecord.Read(w.Span);
        Check.That(back.Kind == 2 && back.Variant == 7 && back.Speed == 8, "kind, variant and whole metres per second");
        Check.That(MsiNetwork.Crawls(back.Speed) == MsiNetwork.Crawls(-8.4), "host and guest agree");
        Check.That(Math.Abs(back.Position.X - 10) < 0.1, "position first, as the interpolation reads it");
    }
}
