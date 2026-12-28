using Gde.Town;
using Gde.World;

namespace Gde.Tests;

public static class WorldEndsTests
{
    [Test]
    public static void TwelveSpotsOnTheRimWithTheFrisiansInTheWest()
    {
        var roads = new NavGraph();
        for (var i = 0; i < 40; i++)
        {
            var end = new NavNode(Math.Cos(i * Math.Tau / 40) * 1000, Math.Sin(i * Math.Tau / 40) * 1000);
            roads.AddEdge(new NavNode(0, 0), end, 1000, 10, Access.Car);
            roads.AddEdge(end, new NavNode(0, 0), 1000, 10, Access.Car);
        }
        var spots = WorldEndsSystem.Pick(roads);
        Check.Equal(12, spots.Length);
        Check.Equal(12, spots.Distinct().Count());
        for (var i = 0; i < spots.Length; i++)
            if (WorldEndsSystem.All[i].West) Check.That(spots[i].X < -500, $"{WorldEndsSystem.All[i].Id} is not in the west");
    }
}
