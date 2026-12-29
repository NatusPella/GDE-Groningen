using Gde.Province;
using Gde.World;

namespace Gde.Tests;

public static class RoadFeatureTests
{
    [Test]
    public static void EveryMatrixPictureLightsItsOwnDots()
    {
        var pictures = new[] { "50", "60", "70", "80", "90", "100", "120", MsiPicture.Cross, MsiPicture.Left, MsiPicture.Right, MsiPicture.Open, MsiPicture.End };
        var seen = new HashSet<string>();
        foreach (var picture in pictures)
        {
            var dots = MsiPicture.Dots(picture);
            Check.That(dots.Count > 30, $"{picture}: {dots.Count} dots");
            Check.Equal(dots.Count, dots.Select(d => (d.X, d.Y)).Distinct().Count(), $"{picture}: one LED per place");
            Check.That(dots.All(d => d.X is >= 0 and < MsiPicture.Size && d.Y is >= 0 and < MsiPicture.Size), $"{picture} stays on the board");
            Check.That(seen.Add(string.Join(' ', dots.Select(d => $"{d.X},{d.Y},{d.Colour}"))), $"{picture} looks like another");
        }
        Check.Equal(0, MsiPicture.Dots(MsiPicture.Blank).Count, "a blank board is dark");
    }

    [Test]
    public static void ALoadingWindowOpensAtItsTimesOnly()
    {
        var window = new LoadingWindow("delivery @ (Mo-Sa 07:00-12:00, 18:00-20:00)", [new Point(0, 0), new Point(10, 0)]);
        Check.That(window.Open(1, 7), "Monday seven o'clock");
        Check.That(window.Open(6, 19.5), "Saturday evening");
        Check.That(!window.Open(1, 12), "closed from twelve");
        Check.That(!window.Open(0, 8), "not on Sunday");
        Check.Equal("ma-za 7-12, 18-20 uur", window.Times());
        Check.That(!new LoadingWindow("no @ (Th 13:00-17:00)", window.Points).Open(4, 14), "closed is no window");
    }

    [Test]
    public static void TheShippedExitsHaveTheirNumberAndBoards()
    {
        var features = RoadFeatures.Shipped;
        Check.That(features.Exits.Count > 70, $"exits {features.Exits.Count}");
        foreach (var exit in features.Exits)
        {
            Check.That(exit.Number.Length > 0 && exit.Destinations.Length > 0, $"exit at {exit.Split.X},{exit.Split.Y}");
            Check.That(exit.ThroughLanes is >= 1 and <= 4 && exit.ExitLanes is >= 1 and <= 2, $"lanes at {exit.Number}");
            if (exit.At500 is { } at)
                Check.That(Math.Sqrt(Math.Pow(at.X - exit.Split.X, 2) + Math.Pow(at.Y - exit.Split.Y, 2)) <= 501, $"500 m board of {exit.Number}");
        }
        Check.That(features.Windows.Count > 10 && features.Islands.Count > 100 && features.Refuges.Count > 100, "islands and windows");
    }

    [Test]
    public static void DeliveryIsOnlyOnTheStreetOfTheWindow()
    {
        var features = RoadFeatures.Shipped;
        var window = features.Windows.First(w => w.When.StartsWith("delivery", StringComparison.Ordinal) && w.Open(2, 8));
        var (x, y) = (window.Points[0].X, window.Points[0].Y);
        Check.That(features.Delivery(x, y, 2, 8), "open on the street");
        Check.That(!features.Delivery(x, y + 500, 2, 8), "not half a kilometre away");
    }
}
