using Gde.Ui;

namespace Gde.Tests;

public static class RingWheelRulesTests
{
    [Test]
    public static void TheFirstSectorIsOnTopAndTheRestRunClockwise()
    {
        Check.Equal(0, WheelRules.Sector(0, -1, 6, WheelRules.StickDead));
        Check.Equal(0, WheelRules.Sector(-0.2, -1, 6, WheelRules.StickDead));
        Check.Equal(1, WheelRules.Sector(0.87, -0.5, 6, WheelRules.StickDead));
        Check.Equal(3, WheelRules.Sector(0, 1, 6, WheelRules.StickDead));
        Check.Equal(5, WheelRules.Sector(-0.87, -0.5, 6, WheelRules.StickDead));
    }

    [Test]
    public static void ANudgeInTheDeadZoneChangesNothing()
    {
        Check.Equal(-1, WheelRules.Sector(0.3, 0.3, 8, WheelRules.StickDead));
        Check.Equal(-1, WheelRules.Sector(0.1, -0.2, 8, WheelRules.MouseDead));
        Check.Equal(-1, WheelRules.Sector(1, 0, 0, 0));
        Check.Equal(-1, WheelRules.Sector(double.NaN, 0, 8, 0));
    }

    [Test]
    public static void TheMousePointerStaysWithinReach()
    {
        var (x, y) = WheelRules.Move(0, 0, 3000, 0, 150);
        Check.That(Math.Abs(x - 1) < 1e-9 && Math.Abs(y) < 1e-9, "held at the rim");
        // back from the rim takes no more than the reach: no drifting off
        (x, _) = WheelRules.Move(x, y, -225, 0, 150);
        Check.That(x < -0.4, "one swing back points the other way");
    }

    [Test]
    public static void ArrowsGoRound()
    {
        Check.Equal(0, WheelRules.Step(-1, 1, 5));
        Check.Equal(4, WheelRules.Step(-1, -1, 5));
        Check.Equal(0, WheelRules.Step(4, 1, 5));
        Check.Equal(4, WheelRules.Step(0, -1, 5));
        Check.Equal(-1, WheelRules.Step(0, 1, 0));
    }

    [Test]
    public static void AShortPressIsATapAndAHeldKeyOpensOnce()
    {
        var key = new HoldKey();
        Check.Equal(HoldKey.Result.None, key.Step(false, 0.1));
        key.Press();
        Check.Equal(HoldKey.Result.None, key.Step(true, 0.1));
        Check.Equal(HoldKey.Result.Tap, key.Step(false, 0.1));
        Check.That(!key.Waiting, "done after the tap");
        key.Press();
        Check.Equal(HoldKey.Result.Open, key.Step(true, WheelRules.HoldSeconds));
        Check.Equal(HoldKey.Result.None, key.Step(false, 0.1));
        key.Press();
        key.Cancel();
        Check.Equal(HoldKey.Result.None, key.Step(false, 0.1));
    }
}
