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
}
