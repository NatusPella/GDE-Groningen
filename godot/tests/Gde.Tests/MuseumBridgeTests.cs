using Gde.Moves;
using Gde.Terrain;

namespace Gde.Tests;

/// <summary>The open cycle bridge through the Groninger Museum: from the station side to the city side, on foot and by bike.</summary>
public static class MuseumBridgeTests
{
    // H.N. Werkmanbrug and Museumeiland as the map draws them, south to north
    private static readonly (double X, double Y)[] Way =
        [(68.3, 864.2), (65.7, 826.8), (64.2, 808), (63.5, 799), (61.3, 780.4), (60.1, 766.3)];

    [Test]
    public static void YouWalkAcrossTheBridgeThroughTheMuseum()
    {
        var terrain = TerrainWorld.Open(Check.World());
        var body = new WalkerBody(terrain, new Stance());
        body.Place(Way[0].X, Way[0].Y, terrain.GroundHeight(Way[0].X, Way[0].Y));
        foreach (var (x, y) in Way[1..])
        {
            for (var tick = 0; tick < 3000 && Math.Abs(body.X - x) + Math.Abs(body.Y - y) > 0.3; tick++)
            {
                body.Step(1.0 / 60, new WalkInput(Math.Atan2(x - body.X, y - body.Y), 2, false, false, false, false), []);
                Check.That(body.Water == WaterState.Dry, $"in the water at {body.X:0.0},{body.Y:0.0}");
                Check.That(Math.Abs(body.Z) < 1, $"off street level ({body.Z:0.0} m) at {body.X:0.0},{body.Y:0.0}");
            }
            Check.That(Math.Abs(body.X - x) + Math.Abs(body.Y - y) <= 0.3, $"stuck at {body.X:0.0},{body.Y:0.0} on the way to {x},{y}");
        }
    }

    [Test]
    public static void NoWallStandsInTheWayOfABike()
    {
        var terrain = TerrainWorld.Open(Check.World());
        terrain.GroundHeight(Way[2].X, Way[2].Y);
        Span<Gde.Vehicles.Obstacle> walls = stackalloc Gde.Vehicles.Obstacle[64];
        for (var i = 1; i < Way.Length; i++)
            for (var s = 0.0; s <= 1; s += 0.02)
            {
                var (x, y) = (Way[i - 1].X + (Way[i].X - Way[i - 1].X) * s, Way[i - 1].Y + (Way[i].Y - Way[i - 1].Y) * s);
                Check.That(!terrain.InBuilding(x, y), $"inside a building at {x:0.0},{y:0.0}");
                Check.Equal(0, terrain.Obstacles(x, y, 0.7, walls), $"wall at {x:0.0},{y:0.0}");
            }
    }
}
