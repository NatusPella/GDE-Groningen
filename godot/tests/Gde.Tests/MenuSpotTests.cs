using Gde.Places;

namespace Gde.Tests;

public static class MenuSpotTests
{
    [Test]
    public static void TheNextViewIsSomewhereElse()
    {
        var first = MenuSpots.Pick([], 3);
        var next = MenuSpots.Pick([first.Id], 3);
        Check.That(next.Id != first.Id && next.Region != first.Region, $"{first.Id} then {next.Id}");
    }
}
