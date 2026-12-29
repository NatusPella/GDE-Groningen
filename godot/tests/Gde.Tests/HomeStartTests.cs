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
        // through the garage door to the bay, without a wall in the way (the garage walls come from the game session)
        terrain.LowWalls.Add(new Gde.Vehicles.HomeGarageWalls(terrain.TerrainHeight));
        Check.That(terrain.Clear(HomeStart.WalkX, HomeStart.WalkY, HomeStart.CarX, HomeStart.CarY, terrain.TerrainHeight(HomeStart.CarX, HomeStart.CarY)), "a wall between door and car");
    }
}
