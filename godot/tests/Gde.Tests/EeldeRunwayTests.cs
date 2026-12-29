using Gde.Places;
using Gde.Aviation;
using Gde.World;

namespace Gde.Tests;

public static class EeldeRunwayTests
{
    [Test]
    public static void TheRunwayRunsFromSouthWestToNorthEastAsInTheMap()
    {
        var strip = Airfield.Runway;
        var (x, y) = Airfield.Point(strip, strip.Length);
        // the north-east threshold of OpenStreetMap way 4623372 in world metres
        Check.That(Math.Abs(x - 1861.8) < 2 && Math.Abs(y - 10494.1) < 2, "the far end");
        Check.That(strip.Length is > 2400 and < 2600, "about 2500 m");
        Check.That(EeldeRunway.Clear(strip.X, strip.Y) && EeldeRunway.Clear((strip.X + x) / 2, (strip.Y + y) / 2), "no tree on it");
        Check.That(!EeldeRunway.Clear(strip.X + 300, strip.Y + 300), "trees beside it stay");
    }

    [Test]
    public static void TheRunwayOfEeldeIsPartOfTheWorld()
    {
        // a border far north of the airport, as the one with Drenthe is
        var edge = new WorldEdge([], [new EdgeLine([new(5000, 7000), new(-5000, 7000)], "drenthe")]);
        var strip = Airfield.Runway;
        // whichever way round the line has to run to put the south outside
        if (edge.At(700, 14000, EdgeTravel.Land) is null) edge = new WorldEdge([], [new EdgeLine([new(-5000, 7000), new(5000, 7000)], "drenthe")]);
        Check.That(edge.At(700, 14000, EdgeTravel.Land) is not null, "Eelde edge");
        for (var along = 0.0; along <= strip.Length; along += 250)
        {
            var (x, y) = Airfield.Point(strip, along);
            Check.That(edge.At(x, y, EdgeTravel.Land) is null, "Eelde edge");
            Check.That(edge.At(x, y, EdgeTravel.Air) is null, "Eelde edge");
        }
    }
}
