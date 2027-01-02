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
    public static void NothingTallStandsInTheWayOfAPlaneThatLandsOrTakesOff()
    {
        var strip = Airfield.Runway;
        foreach (var along in (double[])[-590, -420, -200, -20, 0, strip.Length + 20, strip.Length + 590])
            foreach (var across in (double[])[-60, 0, 60])
            {
                var (x, y) = Airfield.Point(strip, along, across);
                Check.That(EeldeRunway.Clear(x, y), $"free at {along:F0}, {across:F0}");
            }
        var (farX, farY) = Airfield.Point(strip, -700);
        var (sideX, sideY) = Airfield.Point(strip, -300, 160);
        Check.That(!EeldeRunway.Clear(farX, farY) && !EeldeRunway.Clear(sideX, sideY), "trees stay beyond and beside the funnel");
    }

    // every aircraft the opening lands, rolls out or lets take off at Eelde stays inside that free space
    [Test]
    public static void TheAircraftOfTheOpeningStayInTheFreeSpace()
    {
        using var json = System.Text.Json.JsonDocument.Parse(File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "cutscenes", "cutscenes.act0.json")));
        var film = json.RootElement.GetProperty("cutscenes").EnumerateArray().Single(f => f.GetProperty("id").GetString() == "opening-2");
        var flown = 0;
        foreach (var cue in film.GetProperty("cues").EnumerateArray())
        {
            if (!cue.TryGetProperty("prop", out var prop) || prop.GetString() is not ("kist3" or "vertrek") || !cue.TryGetProperty("path", out var path)) continue;
            var points = path.EnumerateArray().Select(p => (X: p[0].GetDouble(), Y: p[1].GetDouble())).ToList();
            for (var i = 1; i < points.Count; i++)
                for (var share = 0.0; share <= 1; share += 0.05, flown++)
                    Check.That(EeldeRunway.Clear(points[i - 1].X + (points[i].X - points[i - 1].X) * share, points[i - 1].Y + (points[i].Y - points[i - 1].Y) * share),
                        $"{prop.GetString()} flies where trees may stand");
        }
        Check.That(flown > 40, "landing and take-off were both followed");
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
