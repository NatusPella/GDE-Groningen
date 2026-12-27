using Gde.Baker;

namespace Gde.Tests;

public static class BakerHeightTests
{
    [Test]
    public static void AVillageHouseGetsLowWallsAndARoof()
    {
        // a row of the province tiles near Garnwerd: levels 0.8, measured ridge 8 m
        var house = Heights.Of(0.8, 8, null, "gable", "detached", "3dbag", false, 90, 0);
        Check.That(house.Walls is > 2.3f and < 2.6f, $"walls {house.Walls}");
        Check.Equal(8f, house.Ridge);
        Check.Equal("gable", house.Roof);
    }

    [Test]
    public static void FlatRoofsStopAtTheWalls()
    {
        var shop = Heights.Of(2, 7, null, "flat", "detached", "3dbag", false, 400, 0);
        Check.That(shop.Walls == shop.Ridge && shop.Walls < 6.3f, $"walls {shop.Walls}, ridge {shop.Ridge}");
    }

    [Test]
    public static void UnmeasuredHomesGetATiledRoofAndBigHallsStayLow()
    {
        var home = Heights.Of(2, 6.2, null, "", "house", "default", false, 80, 0);
        Check.That(home.Roof == "gable" && home.Ridge - home.Walls >= 2, "guessed roof");
        var barn = Heights.Of(5, 18, null, "gable", "barn", "3dbag", false, 900, 0);
        Check.That(barn.Walls <= 6.3f && barn.Ridge <= 12.5f, $"walls {barn.Walls}, ridge {barn.Ridge}");
    }
}
