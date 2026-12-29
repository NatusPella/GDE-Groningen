using Gde.World;

namespace Gde.Tests;

public static class RoadsideTests
{
    [Test]
    public static void TheShippedRoadsideHoldsScreensLampsAndStretches()
    {
        var side = Roadside.Shipped;
        Check.That(side.Screens.Count > 200, $"screens {side.Screens.Count}");
        Check.That(side.Lamps.Count > 500, $"lamps {side.Lamps.Count}");
        Check.That(side.Stretches.Count > 0 && side.Stretches.All(s => s.Height is > 1 and < 8 && s.From != s.To), "stretches");
        Check.That(side.Screens.All(l => l.Length > 1), "every screen is a line");
    }

    [Test]
    public static void TheA7AtHoogkerkHasScreens()
    {
        var at = Roadside.Shipped.Screens.SelectMany(l => l).Count(p => p.X is > -4300 and < -3600 && p.Y is > 1500 and < 3500);
        Check.That(at > 1, $"points {at}");
    }
}
