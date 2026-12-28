using Gde.Linked.Vr;

namespace Gde.Tests;

public static class VrTests
{
    private static bool Near(double a, double b) => Math.Abs(a - b) < 1e-9;

    // where a point of the tracking space lies, seen from the body
    private static (double X, double Z) World(VrRig rig, double x, double z)
    {
        var (ox, oz) = rig.OriginOffset();
        var a = rig.NodeYaw;
        return (ox + x * Math.Cos(a) + z * Math.Sin(a), oz - x * Math.Sin(a) + z * Math.Cos(a));
    }

    [Test]
    public static void RecentrePutsTheHeadOnTheBodyLookingAlongTheHeading()
    {
        var rig = new VrRig();
        rig.Recentre(0.4, -0.3, 1, 0, 1.2);
        Check.That(Near(rig.HeadYaw(1, 0), 1.2), "heading");
        var head = World(rig, 0.4, -0.3);
        Check.That(Near(head.X, 0) && Near(head.Z, 0), "head on the body");
        var ahead = World(rig, 1.4, -0.3);
        Check.That(Near(ahead.X, Math.Sin(1.2)) && Near(ahead.Z, Math.Cos(1.2)), "a step ahead in the room is a step along the heading");
    }

    [Test]
    public static void TurningRightOfTheHeadIsTheRightOfTheGame()
    {
        var rig = new VrRig();
        rig.Recentre(0, 0, 0, -1, 0);
        Check.That(Near(rig.HeadYaw(1, 0), -Math.PI / 2), "right is heading minus a quarter turn, as in walking");
    }

    [Test]
    public static void SnapTurnTurnsOnceAPushAboutTheHead()
    {
        var rig = new VrRig();
        rig.Recentre(0, 0, 0, -1, 0);
        var before = World(rig, 0.5, 0.2);
        Check.That(rig.SnapTurn(1, 0.5, 0.2), "turns");
        Check.That(!rig.SnapTurn(1, 0.5, 0.2), "held does not turn again");
        Check.That(Near(rig.Yaw, -VrRig.SnapStep), "to the right");
        var after = World(rig, 0.5, 0.2);
        Check.That(Near(before.X, after.X) && Near(before.Z, after.Z), "the head stays");
        rig.SnapTurn(0, 0.5, 0.2);
        Check.That(rig.SnapTurn(-1, 0.5, 0.2) && Near(rig.Yaw, 0), "back");
    }

    [Test]
    public static void TeleportAimsAndJumpsOnRelease()
    {
        var rig = new VrRig();
        Check.That(rig.Teleport(0.5) == (false, false), "a small push does nothing");
        Check.That(rig.Teleport(0.9) == (true, false) && rig.Teleport(0.5) == (true, false), "aiming");
        Check.That(rig.Teleport(0) == (false, true) && rig.Teleport(0) == (false, false), "one jump");
    }

    [Test]
    public static void ArcLandsOnTheGroundWithinReach()
    {
        Span<(float X, float Y, float Z)> points = stackalloc (float, float, float)[40];
        var hit = VrRig.Arc((0, 1.2, 0), (0, 0.3, 0.95), (_, _) => 0, 8, points, out var at, out var used);
        Check.That(hit && at.Z > 1 && at.Z < 8 && at.Y == 0 && used > 1, "lands ahead");
        Check.That(!VrRig.Arc((0, 1.2, 0), (0, 0.7, 0.7), (_, _) => -100, 8, points, out _, out _), "no ground");
    }
}
