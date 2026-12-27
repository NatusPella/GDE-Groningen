using Gde.Core;
using Gde.Cutscenes;
using Gde.Linked.Map;
using Gde.Pedestrians;
using Gde.Places;
using Gde.Transit;

namespace Gde.Tests;

/// <summary>Bugs of the JavaScript game that the rewrite brought back; each test names its issue.</summary>
public static class RegressionJsTests
{
    [Test]
    public static void Issue1551SkippingAFilmTakesHolding()
    {
        var hold = new SkipHold();
        Check.That(!hold.Step(1, true), "held without a fresh press");
        hold.Press();
        Check.That(!hold.Step(0.1, true) && !hold.Step(0.1, false) && !hold.Step(0.25, true), "a tap skips nothing");
        hold.Press();
        var skips = 0;
        for (var i = 0; i < 90; i++)
            if (hold.Step(1 / 30.0, true)) skips++;
        Check.Equal(1, skips, "one press skips one film, however long it is held");
    }

    [Test]
    public static void Issue1077NoCityQuarterFromOutsideTheCity()
    {
        var catalog = PlaceCatalog.Load(Path.Combine(RulesSource.Godot, "data-src", "places"));
        var quarter = catalog.AreasOf(AreaLevel.Neighbourhood).ToArray().First(a => a.Contains(a.X, a.Y));
        Check.That(AreaLabel.Quarter(catalog, quarter.X, quarter.Y) is not null, "no quarter inside one");
        // walk out of every quarter: there the label names none, however near its centre is
        var x = quarter.X;
        while (catalog.AreaAt(AreaLevel.Neighbourhood, x, quarter.Y) is not null) x += 25;
        Check.That(AreaLabel.Quarter(catalog, x, quarter.Y) is null, "a quarter outside every border");
    }

    [Test]
    public static void Issue1506ATripToTheStadiumEndsAtTheGate()
    {
        var at = JourneySystem.Entrance(new WorldPos(1771.6, 1450));
        Check.That(at.Y > 1540, $"on the pitch at {at.Y}");
        Check.Equal(new WorldPos(100, 76), JourneySystem.Entrance(new WorldPos(100, 76)));
    }
}
