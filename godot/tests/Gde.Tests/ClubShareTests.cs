using Gde.Football;

namespace Gde.Tests;

public static class ClubShareTests
{
    [Test]
    public static void ABetterPlacePaysMoreAndStandsSellTickets()
    {
        var share = new ClubShare { Percent = 51, Paid = 40_000 };
        var first = FootballCareerSystem.Dividend(share, 1);
        Check.That(first > FootballCareerSystem.Dividend(share, 8), "place");
        Check.That(first < share.Paid / 50, "quiet income");
        share.Built = 4;
        Check.That(FootballCareerSystem.Dividend(share, 1) > first, "tickets");
    }
}
