using Gde.Services;

namespace Gde.Tests;

public static class EventLingerTests
{
    [Test]
    public static void ThePublicLeavesInThirdsAfterTheEnd()
    {
        Check.Equal(12, EventLinger.Remaining(12, 0));
        Check.Equal(12, EventLinger.Remaining(12, 29));
        Check.Equal(8, EventLinger.Remaining(12, 30));
        Check.Equal(4, EventLinger.Remaining(12, 60));
        Check.Equal(0, EventLinger.Remaining(12, EventLinger.Seconds));
        Check.Equal(0, EventLinger.Remaining(0, 10));
    }
}
