using Gde.Terrain;

namespace Gde.Game.Audio;

/// <summary>What the map under the listener says to the ears: the ground, and how green, open and wet it is around.</summary>
public static class GroundSound
{
    private const double CityReach = 3000, CountryReach = 7000, FarFromWater = 1000;
    private static readonly double[] Rings = [30, 80, 160];

    /// <summary>The surface name <see cref="Footsteps.Surface"/> knows.</summary>
    public static string Feet(GroundKind kind) => kind switch
    {
        GroundKind.Asphalt => "asfalt",
        GroundKind.Unpaved => "onverhard",
        GroundKind.Grass => "gras",
        GroundKind.Water => "water",
        _ => "klinkers",
    };

    /// <summary>Samples rings around the spot; dear enough for once a second, not for every frame.</summary>
    public static (double Density, double Green, double Rural, double Open, double Water) Around(TerrainWorld terrain, double x, double y)
    {
        int samples = 0, built = 0, green = 0;
        var water = FarFromWater;
        foreach (var radius in Rings)
            for (var k = 0; k < 16; k++)
            {
                var (sin, cos) = Math.SinCos(k * Math.PI / 8);
                double px = x + cos * radius, py = y + sin * radius;
                samples++;
                if (terrain.InBuilding(px, py)) built++;
                else if (terrain.IsWater(px, py)) water = Math.Min(water, radius);
                else if (terrain.KindAt(px, py) == GroundKind.Grass) green++;
            }
        if (terrain.IsWater(x, y)) water = 0;
        var rural = Math.Clamp((Math.Sqrt(x * x + y * y) - CityReach) / (CountryReach - CityReach), 0, 1);
        // in a street a quarter of the spots around is inside a house
        var density = Math.Clamp(built * 4.0 / samples, 0, 1);
        return (density, (double)green / samples, rural, 1 - density, water);
    }
}
