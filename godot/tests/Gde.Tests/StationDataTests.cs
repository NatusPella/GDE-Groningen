using System.Globalization;
using System.Text.RegularExpressions;
using Gde.Baker;
using Gde.Linked.Transit;

namespace Gde.Tests;

public static class StationDataTests
{
    private static string Repo()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent!;
        return Path.GetDirectoryName(dir.FullName)!;
    }

    // the rows of a table of the JavaScript game with one of these types
    private static List<StationRect> Rows(string file, params string[] types)
    {
        var rows = new List<StationRect>();
        foreach (var line in File.ReadLines(Path.Combine(Repo(), "game/js/landmarks", file)))
        {
            var type = Regex.Match(line, "\"type\":\"(\\w+)\"");
            if (!type.Success || !types.Contains(type.Groups[1].Value)) continue;
            double N(string key) => double.Parse(Regex.Match(line, "\"" + key + "\":(-?[\\d.]+)").Groups[1].Value, CultureInfo.InvariantCulture);
            rows.Add(new(N("x"), N("y"), N("len"), N("wid"), N("angle")));
        }
        return rows;
    }

    [Test]
    public static void TheStationTablesAreThoseOfTheJavaScriptGame()
    {
        Check.That(StationData.Buildings.SequenceEqual(Rows("herostationfootprints.js", "streekstation", "stationsgebouw")), "station buildings");
        Check.That(StationData.Roofs.SequenceEqual(Rows("herostationfootprints.js", "perrondak")), "platform roofs");
        Check.That(StationData.Shelters.SequenceEqual(Rows("herostations_sites.js", "busoverkapping")), "shelters");
        Check.That(StationData.Mouths.SequenceEqual(Rows("herostations_sites.js", "liftkoker")), "tunnel mouths");
    }

    [Test]
    public static void ALongPlatformGetsSetsThatStayClearOfTheTrackAndTheEnds()
    {
        double[][] line = [[0, 0, 1.6, 1.02], [80, 0, 1.6, 1.02]];
        var spots = PlatformSets.On([("perron-a", line)]);
        Check.Equal(2, spots.Count);
        foreach (var s in spots)
        {
            Check.That(s.Wid / 2 <= 1.6 - PlatformSets.Margin, "clear of the edge");
            Check.That(s.X - s.Len / 2 >= PlatformSets.EndKeep && s.X + s.Len / 2 <= 80 - PlatformSets.EndKeep, "clear of the ends");
            Check.Equal(1.02, s.Z);
        }
    }

    [Test]
    public static void AHaltGetsASetAtBothSidesOfItsMiddle()
    {
        double[][] line = [[0, 0, 1.6, 1.02], [0, 40, 1.6, 1.02], [0, 80, 1.6, 1.02]];
        var spots = PlatformSets.On([("halte-a", line)]);
        Check.Equal(2, spots.Count);
        Check.That(Math.Abs(spots[0].Y - 16) < 1e-9 && Math.Abs(spots[1].Y - 64) < 1e-9, "at a fifth and four fifths");
        Check.Equal(10.0, spots[0].Len);
    }

    [Test]
    public static void NoSetOnAShortOrNarrowStripOrUnderARoofOfTheMap()
    {
        Check.Equal(0, PlatformSets.On([("a", [[0, 0, 2, 1], [20, 0, 2, 1]])]).Count);
        Check.Equal(0, PlatformSets.On([("a", [[0, 0, 1.2, 1], [80, 0, 1.2, 1]])]).Count);
        var roof = StationData.Roofs[0];
        double[][] under = [[roof.X - 20 * Math.Cos(roof.Angle), roof.Y - 20 * Math.Sin(roof.Angle), 2, 1], [roof.X + 20 * Math.Cos(roof.Angle), roof.Y + 20 * Math.Sin(roof.Angle), 2, 1]];
        Check.Equal(0, PlatformSets.On([("a", under)]).Count);
    }

    [Test]
    public static void TheStreetShelterGoesWhereAStationShelterStands()
    {
        var s = StationData.Shelters[0];
        Check.That(StationData.ShelterNear(s.X + 1, s.Y), "on the spot");
        Check.That(!StationData.ShelterNear(s.X + 40, s.Y), "further away");
        var b = StationData.Buildings[0];
        Check.That(StationData.IsStationBuilding(b.X + 3, b.Y) && !StationData.IsStationBuilding(b.X + 30, b.Y), "station building");
    }

    [Test]
    public static void EveryStationBoardHasAShelterAndDepartures()
    {
        var real = Gde.Transit.RealTimetable.Load(Path.Combine(Repo(), "game/data/dienstregeling_groningen.json"));
        var sites = File.ReadAllText(Path.Combine(Repo(), "game/js/landmarks/herostations_sites.js"));
        var names = Regex.Matches(sites, "\"board\":\"([^\"]+)\"").Select(m => m.Groups[1].Value).Distinct().ToList();
        Check.That(names.SequenceEqual(StationBoards.All.Select(b => b.Stop)), "the stop names of the JavaScript game");
        var stops = new List<int>();
        foreach (var board in StationBoards.All)
        {
            Check.That(Rows("herostations_sites.js", "busoverkapping").Any(r => r.X == board.X && r.Y == board.Y), board.Stop);
            StationBoards.Stops(real, board, stops);
            Check.That(stops.Count > 0, "a stop for " + board.Stop);
        }
    }

    [Test]
    public static void AtMostTwoBoardsNearestFirst()
    {
        var found = new List<int>();
        var first = StationBoards.All[0];
        StationBoards.Near(first.X, first.Y, found);
        Check.That(found.Count is >= 1 and <= StationBoards.Shown && found[0] == 0, "the board itself first");
        StationBoards.Near(first.X + 5000, first.Y + 5000, found);
        Check.Equal(0, found.Count);
    }

    [Test]
    public static void PlatformBoardsAreTheNearestCanopiesOfTheFile()
    {
        var spots = PlatformBoards.Parse("[[0,0,1.02,0],[40,0,1.02,0],[10,0,1.02,0],[500,0,1.02,0],[1,2]]");
        Check.Equal(4, spots.Length);
        var found = new List<int>();
        PlatformBoards.Near(spots, 0, 0, found);
        Check.That(found.SequenceEqual([0, 2]), "the two nearest, nearest first");
        PlatformBoards.Near(spots, 0, 300, found);
        Check.Equal(0, found.Count);
        Check.Equal(0, PlatformBoards.Load(Path.Combine(Repo(), "no-such-folder")).Length);
    }
}
