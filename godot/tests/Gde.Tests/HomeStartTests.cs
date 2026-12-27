using Gde.Linked;
using Gde.Terrain;

namespace Gde.Tests;

public static class HomeStartTests
{
    [Test]
    public static void ANewGameStartsOnOpenGroundWithTheCarAtHand()
    {
        var terrain = TerrainWorld.Open(Check.World());
        Check.That(!terrain.InBuilding(HomeStart.WalkX, HomeStart.WalkY), "the player starts inside a building");
        Check.That(!terrain.InBuilding(HomeStart.CarX, HomeStart.CarY), "the car stands inside a building");
        // as close as E asks for (Main.NearVehicle)
        Check.That(Math.Abs(HomeStart.CarX - HomeStart.WalkX) < 3.5 && Math.Abs(HomeStart.CarY - HomeStart.WalkY) < 3.5, "the car is out of reach");
    }
}
