using Gde.Kade;

namespace Gde.Tests;

public static class SailingTests
{
    [Test]
    public static void ACleanPilotRoundPaysMoreAndHasATip()
    {
        Check.That(SailingJobSystem.PilotPay(100, 260, 0, 0) > SailingJobSystem.PilotPay(100, 260, 2, 0) + 20, "clean");
        Check.Equal(SailingJobSystem.PilotPay(100, 260, 0, 0) + 20, SailingJobSystem.PilotPay(100, 260, 0, 20));
    }
}
