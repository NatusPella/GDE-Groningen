using Gde.Baker;
using Gde.Parking;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

/// <summary>Fuel stations: the height of open roofs and the forecourt nobody parks on.</summary>
public static class ForecourtTests
{
    [Test]
    public static void ARoofOfUnknownHeightIsNoNineMetres()
    {
        Check.That(TileBaker.CanopyTop(9.3, 30) < 3.5f, "a shelter");
        Check.That(TileBaker.CanopyTop(9.3, 200) < 5f, "a bike store");
        Check.That(TileBaker.CanopyTop(9.3, 1000) < 6f, "a large roof");
        Check.Equal(3.2f, TileBaker.CanopyTop(3.2, 30), "a measured height stands");
        Check.Equal(9.3f, TileBaker.CanopyTop(9.3, 5000), "a hall keeps its height");
    }

    [Test]
    public static void NobodyParksOnAForecourt()
    {
        var data = new ParkingMap();
        data.Add(new ParkingMap.Bay(200, 6, BayGroup.Other, null, (float)(Math.PI / 2), 1, 1, 1));
        var (i, j) = WorldIndex.TileOf(200, 0);
        TileContent[] tiles = [new TileContent(new WorldTile("t", i, j, "", 0, 0), [], [], null)];
        var open = new ParkingBays(new NavGraph(), tiles, null, data);
        var closed = new ParkingBays(new NavGraph(), tiles, null, data, (x, _) => x > 190 && x < 210);
        Check.Equal(1, open.Count, "a bay elsewhere");
        Check.Equal(0, closed.Count, "none on the forecourt");
    }

    [Test]
    public static void AMadeUpForecourtKeepsOffBuildingsStreetsAndWater()
    {
        static Point[] Block(double x0, double y0, double x1, double y1) => [new(x0, y0), new(x1, y0), new(x1, y1), new(x0, y1)];
        var ground = new ForecourtGround();
        ground.Ways.Add(new([new(-100, -12), new(100, -12)], 3, true, false));
        ground.Buildings.Add(Block(-20, -4, 0, 20));
        ground.Water.Add(Block(14, -6, 40, 20));
        var site = ForecourtPlan.Find(0, 0, ground, null, out var why);
        Check.That(site is not null, why);
        Check.That(ForecourtPlan.Blocked(site!, ground) is null, "nothing in the way");
        Check.That(Math.Abs(site!.X) < 17 && Math.Abs(site.Y) < 17, "within reach of the station");

        ground.Buildings.Add(Block(-60, -8, 60, 60));
        Check.That(ForecourtPlan.Find(0, 0, ground, null, out why) is null, "no room left");
        Check.That(why.Contains("gebouwen"), why);
        Check.That(ForecourtPlan.Find(0, 0, new ForecourtGround(), null, out why) is null, "a station no car can reach");
    }

    [Test]
    public static void AForecourtHasAWayInFromTheRoadUnlessSomethingStandsBetween()
    {
        static Point[] Block(double x0, double y0, double x1, double y1) => [new(x0, y0), new(x1, y0), new(x1, y1), new(x0, y1)];
        var site = new ForecourtSite(0, 0, 1, 0, 6.5f, 4.5f, 3, 4);
        var ground = new ForecourtGround();
        ground.Ways.Add(new([new(-100, -20), new(100, -20)], 3, true, false, true));
        var drives = ForecourtPlan.Drives(site, ground);
        Check.Equal(1, drives.Count, "the side that looks at the road");
        Check.That(drives[0].Half > 9, "open over its whole width");
        Check.That(drives.All(d => d.Y0 > -9 && d.Y1 is < -16.5 and > -17.5), "from the paving to the edge of the road");

        ground.Buildings.Add(Block(-30, -14, 30, -12));
        Check.Equal(0, ForecourtPlan.Drives(site, ground).Count, "not through a building");
        ground.Ways.Add(new([new(16, -100), new(16, 100)], 2, true, true));
        Check.That(ForecourtPlan.Drives(site, ground).Count > 0, "else from a service road");
    }
}
