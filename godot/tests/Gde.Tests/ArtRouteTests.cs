using System.Numerics;
using Gde.Activities;
using Gde.World;

namespace Gde.Tests;

/// <summary>Issue 1733: placing the works of art, their booklet texts and the photo goal.</summary>
public static class ArtRouteTests
{
    private static Vector2[] Square(float x, float y, float size) => [new(x, y), new(x + size, y), new(x + size, y + size), new(x, y + size)];

    [Test]
    public static void AStatueStepsOffTheRoadAndFacesIt()
    {
        ArtPlacement.Segment[] roads = [new(new(-20, 0), new(20, 0), 3)];
        var (at, angle) = ArtPlacement.Place(Vector2.Zero, false, 1, 5, [], roads, _ => false);
        Check.That(MathF.Abs(at.Y) >= 3, "off the roadway");
        Check.That(MathF.Sign(MathF.Sin(angle)) == -MathF.Sign(at.Y), "front to the road");
        var again = ArtPlacement.Place(Vector2.Zero, false, 1, 5, [], roads, _ => false);
        Check.That(again == (at, angle), "the same for every player");
    }

    [Test]
    public static void AMuralHangsOnTheNearestFacade()
    {
        var (at, angle) = ArtPlacement.Place(new(5, -4), true, 6, 1, [Square(0, 0, 10)], [], _ => false);
        Check.That(MathF.Abs(at.Y + ArtPlacement.WallOff) < 0.01f && MathF.Abs(at.X - 5) < 0.01f, "against the wall, outside");
        Check.That(MathF.Sin(angle) < -0.99f, "painted side outward");
        var (alone, _) = ArtPlacement.Place(new(100, 100), true, 6, 1, [Square(0, 0, 10)], [], _ => false);
        Check.That(alone == new Vector2(100, 100), "without a facade it stays");
    }

    [Test]
    public static void EveryWorkHasAPlacementAndABookletLine()
    {
        var root = ActivityBed.Root();
        using var art = System.Text.Json.JsonDocument.Parse(File.ReadAllText(Path.Combine(root, "data-src", "landmarks", "art.json")));
        using var texts = System.Text.Json.JsonDocument.Parse(File.ReadAllText(Path.Combine(root, "text", "activities.nl.json")));
        Check.That(art.RootElement.GetArrayLength() == 100, "a hundred works");
        foreach (var work in art.RootElement.EnumerateArray())
        {
            var id = work.GetProperty("id").GetString();
            Check.That(texts.RootElement.TryGetProperty($"activities.item.kunstwerken.{id}.about", out _), $"{id} has a line");
        }
    }

    [Test]
    public static void APhotoFindsAWorkOfArtFromCloseBy()
    {
        var photo = new PhotoTaken(ActivityBed.One, 0, 0, 0, 1.2);
        Check.That(ActivitySystem.InPhoto(0, 0, 0, 1.2, 40, 0) && photo.From(40, 0) <= ActivitySystem.ArtPhotoReach, "in view");
        Check.That(photo.From(100, 0) > ActivitySystem.ArtPhotoReach, "too far for a statue");
    }
}
