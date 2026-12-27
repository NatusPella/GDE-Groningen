using Gde.World;

namespace Gde.Tests;

public static class StreetRuleTests
{
    [Test]
    public static void PathsAndServiceRoadsAreLitAsInTheGame()
    {
        Check.Equal(new LampRules.Rule(InstanceKind.PathLamp, 30), LampRules.For("cycleway", "cycle"));
        Check.Equal(new LampRules.Rule(InstanceKind.PathLamp, 30), LampRules.For("track", "foot"));
        Check.Equal(new LampRules.Rule(InstanceKind.Lantern, 32), LampRules.For("service", "minor"));
        Check.Equal(new LampRules.Rule(InstanceKind.Lantern, 28), LampRules.For("living_street", "minor"));
        Check.Equal(new LampRules.Rule(InstanceKind.Lamp, 34), LampRules.For("primary", "major"));
        Check.Equal(new LampRules.Rule(InstanceKind.Mast, 50), LampRules.For("motorway", "major"));
    }
}

public static class RoadRuleTests
{
    private static RoadTraits Road(string type, float width, bool builtUp, bool oneWay = false, int cycling = 0, string category = "normal") =>
        new(category, type, width, oneWay, builtUp, Cycling: cycling);

    [Test]
    public static void TheMarkingFollowsTheRoadCategory()
    {
        var rural = RoadRules.Plan(Road("primary", 8, false));
        Check.That(rural is { Edge: LineStyle.Solid, Centre: LineStyle.Double, Red: true }, $"gow80 {rural}");
        var town = RoadRules.Plan(Road("secondary", 7, true));
        Check.That(town is { Edge: LineStyle.None, Centre: LineStyle.Dashed, LaneGap: 6 }, $"gow50 {town}");
        var country = RoadRules.Plan(Road("unclassified", 6, false));
        Check.That(country is { Edge: LineStyle.Dashed, Suggest: true }, $"etw60 {country}");
        Check.That(RoadRules.Plan(Road("residential", 6, true)) is { Edge: LineStyle.None, Centre: LineStyle.None, Red: false }, "etw30");
        Check.That(RoadRules.Plan(Road("residential", 6, true, cycling: RoadRules.LaneRight)).Red, "cycle lanes are red");
        Check.That(!RoadRules.Plan(Road("cycleway", 2, true, category: "cycle")).Car, "no plan for a path");
    }

    [Test]
    public static void LanesLieAroundTheDivider()
    {
        var layout = RoadRules.Layout(new RoadTraits("major", "primary", 14, false, true, LanesForward: 2, LanesBack: 1, LaneWidth: 3));
        Check.That(layout.Divider == -1.5f && layout.Lines.SequenceEqual([1.5f]) && layout.Lanes.Length == 3, $"{layout.Divider} {string.Join(' ', layout.Lines)}");
        Check.That(RoadRules.Layout(new RoadTraits("normal", "tertiary", 6.6f, false, true)).Lanes[1] == (-1.65f, -1), "two lanes without a lane model");
    }
}
