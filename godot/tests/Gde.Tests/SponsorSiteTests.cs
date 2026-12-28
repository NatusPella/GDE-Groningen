using Gde.Economy;
using Gde.Football;

namespace Gde.Tests;

public static class SponsorSiteTests
{
    [Test]
    public static void ASponsorTakesTheNearestFittingPremises()
    {
        HoldingBuilding[] near =
        [
            new(1, 10, 0, 100, "house", 6, false), new(2, 20, 0, 100, "retail", 6, true),
            new(3, 90, 0, 100, "retail", 6, false), new(4, 60, 0, 900, "retail", 6, false), new(5, 50, 0, 100, "kiosk", 6, false),
        ];
        Check.Equal(5L, SponsorSites.Pick("bakker", 0, 0, near, _ => true));
        Check.Equal(3L, SponsorSites.Pick("bakker", 0, 0, near, id => id != 5));
        Check.Equal(0L, SponsorSites.Pick("onbekend", 0, 0, near, _ => true));
    }
}
