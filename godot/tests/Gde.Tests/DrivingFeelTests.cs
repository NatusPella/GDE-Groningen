using Gde.Linked.Controls;
using Gde.Linked.Audio;

namespace Gde.Tests;

public static class DrivingFeelTests
{
    [Test]
    public static void HalfAPedalHoldsItsOwnSpeed()
    {
        Check.Equal(1.0, Feel.Pedal(1, 10, 40));
        Check.Equal(0.5, Feel.Pedal(0.5, 5, 40));
        Check.Equal(0.0, Feel.Pedal(0.5, 30, 40));
        // braking against the direction of travel keeps its amount
        Check.Equal(-0.5, Feel.Pedal(-0.5, 30, 40));
    }

    [Test]
    public static void OnlyADamagedEngineUnderThrottleCoughs()
    {
        var sputter = new EngineSputter();
        Check.That(!sputter.Step(30, 90, 20, 1), "a sound engine");
        Check.That(!sputter.Step(30, 20, 0, 1), "standing still");
        Check.That(sputter.Step(30, 20, 20, 1), "a damaged engine");
        Check.That(EngineSputter.Gap(1) < EngineSputter.Gap(39), "more often as it gets worse");
    }
}
