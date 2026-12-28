using Gde.SideJobs;

namespace Gde.Tests;

public static class ShowroomTipTests
{
    [Test]
    public static void AShinyCarEarnsMoreTip()
    {
        Check.Equal(12.0, TaxiRun.ShowroomTip(12, 0));
        Check.Equal(28.0, TaxiRun.ShowroomTip(10, 1));
        Check.Equal(10.0, TaxiRun.ShowroomTip(0, 1));
    }
}
