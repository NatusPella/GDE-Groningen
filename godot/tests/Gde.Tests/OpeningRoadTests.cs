using System.Text.Json;
using Gde.Cutscenes;

namespace Gde.Tests;

/// <summary>The cab of the opening keeps to its own side of the road.</summary>
public static class OpeningRoadTests
{
    [Test]
    public static void TheCabKeepsRight()
    {
        var folder = Path.Combine(RulesSource.Godot, "data-src", "cutscenes");
        using var road = JsonDocument.Parse(File.ReadAllText(Path.Combine(folder, "taxi-route.json")));
        var points = road.RootElement.GetProperty("points").EnumerateArray().Select(p => (X: p[0].GetDouble(), Y: p[1].GetDouble())).ToArray();
        var keep = road.RootElement.GetProperty("keep").EnumerateArray().Select(k => k.GetDouble()).ToArray();
        var film = CutsceneLibrary.Parse(File.ReadAllText(Path.Combine(folder, "cutscenes.act0.json"))).All.Single(f => f.Id == "opening-3");
        var paths = film.Cues.Where(c => c.Prop == "taxi" && c.Path is not null).Select(c => c.Path!).ToArray();
        int all = 0, right = 0;
        foreach (var path in paths)
            for (var i = 0; i + 1 < path.Length; i++)
            {
                var (x, y) = ((path[i][0] + path[i + 1][0]) / 2, (path[i][1] + path[i + 1][1]) / 2);
                if (Math.Abs(path[i + 1][0] - path[i][0]) + Math.Abs(path[i + 1][1] - path[i][1]) < 4) continue;
                // the segment of the road this is on, and how far right of its middle
                var (gap, off) = (double.MaxValue, 0.0);
                for (var k = 0; k + 1 < points.Length; k++)
                {
                    double dx = points[k + 1].X - points[k].X, dy = points[k + 1].Y - points[k].Y, length = Math.Sqrt(dx * dx + dy * dy);
                    if (length == 0) continue;
                    var t = Math.Clamp(((x - points[k].X) * dx + (y - points[k].Y) * dy) / (length * length), 0, 1);
                    double ex = x - points[k].X - dx * t, ey = y - points[k].Y - dy * t, d = Math.Sqrt(ex * ex + ey * ey);
                    if (d < gap) (gap, off) = (d, (ey * dx - ex * dy) / length - keep[k]);
                }
                all++;
                Check.That(gap < 5, $"off the road at {x:0}, {y:0}: {gap:0.0} m");
                if (Math.Abs(off) < 0.8) right++;
            }
        Check.That(all > 60, $"{all} stretches");
        Check.That(right >= all * 0.93, $"{right} of {all} in their own lane");
    }

    [Test]
    public static void TheGameGoesOnWhereTheLastFilmLeftThem()
    {
        var folder = Path.Combine(RulesSource.Godot, "data-src", "cutscenes");
        var film = CutsceneLibrary.Parse(File.ReadAllText(Path.Combine(folder, "cutscenes.act0.json"))).All.Single(f => f.Id == "opening-4");
        var place = film.Place!;
        var (sin, cos) = Math.SinCos(place.Facing);
        (double X, double Y) World(double[] p) => (place.X + p[0] * cos - p[1] * sin, place.Y + p[0] * sin + p[1] * cos);
        var walk = film.Cues.Last(c => c.Actor == "tammo" && c.Walk is not null).Walk!;
        var (at, from) = (World(walk[^1]), World(walk[^2]));
        var off = Math.Sqrt(Math.Pow(at.X - Gde.Linked.HomeStart.WalkX, 2) + Math.Pow(at.Y - Gde.Linked.HomeStart.WalkY, 2));
        Check.That(off < 0.3, $"{off:0.00} m from where play starts");
        // and facing the door, as the game turns the player (Main.OpeningHandOver)
        var door = Math.Atan2(Gde.Linked.HomeStart.DoorY - at.Y, Gde.Linked.HomeStart.DoorX - at.X);
        var turned = Math.Abs(Math.IEEERemainder(Math.Atan2(at.Y - from.Y, at.X - from.X) - door, Math.Tau));
        Check.That(turned < 0.2, $"turned {turned * 180 / Math.PI:0} degrees from the door");
    }
}
