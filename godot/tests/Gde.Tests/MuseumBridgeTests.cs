using Gde.Moves;
using Gde.Terrain;
using Gde.World;

namespace Gde.Tests;

/// <summary>The open deck of the Groninger Museum: bridge, island, both squares and the crossing on the city side.</summary>
public static class MuseumBridgeTests
{
    // H.N. Werkmanbrug and Museumeiland as the map draws them, south to north, round the signpost on its west side
    private static readonly (double X, double Y)[] Way =
    [
        (68.3, 864.2), (65.7, 826.8), (64.2, 808), (62.2, 805.6), (61.7, 803), (62.3, 800.6), (63.5, 799), (61.3, 780.4), (60.1, 766.3),
    ];

    // from the signpost over both squares, the walkway to the round pavilion, the doors and on to the rainbow crossing
    private static readonly (double X, double Y)[] Tour =
    [
        (61.7, 803), (62.5, 798), (62, 787), (71, 786), (54, 788), (62, 787), (62.5, 800), (61.7, 803), (52, 804.5), (43.5, 804.5),
        (52, 804.5), (61.5, 804), (63, 810), (63.5, 820), (72, 819), (56, 821), (72, 819), (64, 815), (63, 806.5), (66, 802.6),
        (80, 802.6), (66, 802.6), (64, 799), (63, 790), (70, 785.2), (80, 785), (70, 785.2), (61, 782), (60.1, 766.3),
        (59.8, 758), (59.5, 752), (59.5, 737),
    ];

    private static void Walk((double X, double Y)[] way)
    {
        var terrain = TerrainWorld.Open(Check.World());
        var body = new WalkerBody(terrain, new Stance());
        body.Place(way[0].X, way[0].Y, terrain.GroundHeight(way[0].X, way[0].Y));
        foreach (var (x, y) in way[1..])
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
    public static void YouWalkAcrossTheBridgePastTheMuseum() => Walk(Way);

    [Test]
    public static void BothSquaresTheWalkwayTheDoorsAndTheCrossingAreOpen() => Walk(Tour);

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

    [Test]
    public static void TheRailingKeepsYouOutOfTheCanal()
    {
        var terrain = TerrainWorld.Open(Check.World());
        foreach (var (x, y, dx, dy) in new[]
                 {
                     (70.0, 786.0, 0.0, -1.0), (54.0, 788.0, -1.0, 0.0), (62.0, 821.0, 0.0, 1.0), (56.0, 821.0, -1.0, 0.0),
                     (64.5, 820.0, 0.0, -1.0), (50.0, 804.5, 0.0, 1.0), (61.4, 774.0, 1.0, 0.0),
                 })
        {
            var body = new WalkerBody(terrain, new Stance());
            body.Place(x, y, terrain.GroundHeight(x, y));
            var heading = Math.Atan2(dx, dy);
            for (var tick = 0; tick < 600; tick++) body.Step(1.0 / 60, new WalkInput(heading, 2, false, false, false, false), []);
            Check.That(MuseumDeck.Has(body.X, body.Y), $"over the edge from {x},{y}: at {body.X:0.0},{body.Y:0.0}");
        }
    }

    [Test]
    public static void TheDeckIsOpenAndItsBuildingsAreNot()
    {
        foreach (var (x, y) in new[] { (70.0, 786.0), (55.0, 788.0), (70.0, 820.0), (58.0, 820.0), (63.9, 800.0), (50.0, 804.5) })
            Check.That(MuseumDeck.Has(x, y) && !MuseumDeck.Built(x, y), $"deck at {x},{y}");
        foreach (var (x, y) in new[] { (85.0, 802.0), (85.0, 787.0), (88.0, 818.0), (25.0, 806.0), (130.0, 798.0) })
            Check.That(MuseumDeck.Built(x, y), $"building at {x},{y}");
        Check.That(MuseumDeck.Rails.Length > 60, $"railings {MuseumDeck.Rails.Length}");
    }
}
