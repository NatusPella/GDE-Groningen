using Gde.Transit;

namespace Gde.Tests;

public static class CrossingTests
{
    // a track that runs east, a road that crosses it northwards (angle 90 degrees)
    private static CrossingSite Site(params CrossingRoad[] roads) => new(0, 0, 0, roads);
    private static CrossingRoad Road(string category, double width, bool oneWay = false, string barrier = "") =>
        new(0, 0, Math.PI / 2, width, category, oneWay, -2, 2, barrier);

    [Test]
    public static void PostsStandRightOfTheTrafficBeforeTheTrack()
    {
        var posts = CrossingLayout.Posts(Site(Road("minor", 4)));
        Check.Equal(2, posts.Count);
        // northbound traffic (+y) meets the track at From - 3.4, its right hand side is -x
        Check.That(Math.Abs(posts[0].Y + 5.4) < 1e-9 && Math.Abs(posts[0].X + 2.55) < 1e-9, $"{posts[0].X} {posts[0].Y}");
        Check.That(Math.Abs(posts[1].Y - 5.4) < 1e-9 && Math.Abs(posts[1].X - 2.55) < 1e-9, $"{posts[1].X} {posts[1].Y}");
        Check.That(posts.All(p => p is { Boom: true, Light: true }) && Math.Abs(posts[0].BoomLength - 2.3) < 1e-9, "half barrier");
        // the boom points back over the road
        Check.That(Math.Cos(posts[0].BoomAngle) > 0.99, $"{posts[0].BoomAngle}");
    }

    [Test]
    public static void WideAndMajorRoadsGetFarSidePostsAndFullBarriers()
    {
        Check.Equal(4, CrossingLayout.Posts(Site(Road("normal", 7))).Count(p => p.Motor || p.Light));
        Check.Equal(2, CrossingLayout.Posts(Site(Road("normal", 7))).Count(p => p.Boom));
        Check.Equal(4, CrossingLayout.Posts(Site(Road("major", 7))).Count(p => p.Boom));
        Check.Equal(1, CrossingLayout.Posts(Site(Road("major", 7, oneWay: true))).Count);
        Check.Equal(0, CrossingLayout.Posts(Site(Road("major", 7, barrier: "no"))).Count(p => p.Boom));
    }
}
