using System.Numerics;

namespace Gde.World;

/// <summary>One planted tree: the place in the tile, its kind and its height in metres.</summary>
public readonly record struct PlantedTree(Vector2 At, InstanceKind Kind, float Height);

/// <summary>A building seen from above, as far as planting cares.</summary>
public readonly record struct Footprint(Vector2 Centre, float Radius, float Area);

/// <summary>
/// The trees the map does not know in open country (#1884): a belt of high trees round a farm yard and small groves on land
/// that nothing else uses. A pure function of the place, so a bake gives the same trees every time.
/// </summary>
public static class RuralPlanting
{
    /// <summary>More buildings than this within <see cref="VillageReach"/> is a village, which gets no planting.</summary>
    public const int VillageSize = 7;
    public const float VillageReach = 150, GroveCell = 130, BeltSpacing = 6.5f;

    private static float Unit(double x, double y, int salt)
    {
        var h = unchecked((ulong)(long)Math.Floor(x) * 0x9E3779B97F4A7C15 ^ (ulong)(long)Math.Floor(y) * 0xC2B2AE3D27D4EB4F ^ (ulong)salt * 0x165667B19E3779F9);
        h = unchecked((h ^ h >> 31) * 0xBF58476D1CE4E5B9);
        return ((h ^ h >> 29) >> 40) / (float)(1 << 24);
    }

    private static int Neighbours(IReadOnlyList<Footprint> buildings, Vector2 at)
    {
        var n = 0;
        foreach (var b in buildings)
            if (Vector2.DistanceSquared(b.Centre, at) < VillageReach * VillageReach) n++;
        return n;
    }

    /// <summary>
    /// Belts of trees round the farm yards. The side of the road stays open. <paramref name="road"/> gives the nearest road
    /// point of a place (null when there is none near), <paramref name="free"/> says whether a tree may stand there.
    /// </summary>
    public static List<PlantedTree> Yards(IReadOnlyList<Footprint> buildings, double originX, double originY,
        Func<Vector2, Vector2?> road, Func<Vector2, bool> free)
    {
        var result = new List<PlantedTree>();
        var taken = new bool[buildings.Count];
        foreach (var i in Enumerable.Range(0, buildings.Count).OrderByDescending(i => buildings[i].Area).ThenBy(i => buildings[i].Centre.X))
        {
            var main = buildings[i];
            if (taken[i] || main.Area < 110 || Neighbours(buildings, main.Centre) > VillageSize) continue;
            var reach = main.Radius + 9;
            for (var k = 0; k < buildings.Count; k++)
            {
                var distance = Vector2.Distance(buildings[k].Centre, main.Centre);
                if (distance > 55) continue;
                taken[k] = true;
                reach = Math.Max(reach, distance + buildings[k].Radius + 7);
            }
            double wx = originX + main.Centre.X, wy = originY + main.Centre.Y;
            if (Unit(wx, wy, 1) > 0.75f) continue;
            // the open front, towards the road or a fixed side of its own
            var front = road(main.Centre) is { } point && Vector2.DistanceSquared(point, main.Centre) > 1
                ? MathF.Atan2(point.Y - main.Centre.Y, point.X - main.Centre.X) : Unit(wx, wy, 2) * MathF.Tau;
            var kind = Unit(wx, wy, 3) switch { < 0.35f => InstanceKind.Poplar, < 0.6f => InstanceKind.Ash, < 0.8f => InstanceKind.Oak, _ => InstanceKind.Maple };
            for (var row = 0; row < 2; row++)
            {
                var radius = reach + row * 5.5f;
                var count = (int)(MathF.Tau * radius / BeltSpacing);
                for (var k = 0; k < count; k++)
                {
                    var angle = (k + row * 0.5f) / count * MathF.Tau;
                    if (MathF.Abs(MathF.IEEERemainder(angle - front, MathF.Tau)) < 1.0f) continue;
                    var at = main.Centre + new Vector2(MathF.Cos(angle), MathF.Sin(angle)) * (radius + Unit(wx + k, wy + row, 4) * 1.5f);
                    if (Unit(wx + k, wy + row, 5) < 0.12f || !free(at)) continue;
                    var height = (kind == InstanceKind.Poplar ? 17 : 11) + Unit(wx + k, wy + row, 6) * 6;
                    result.Add(new(at, kind, height));
                }
            }
        }
        return result;
    }

    /// <summary>Groves of five to ten trees on open land far from houses: the dark blocks on a polder horizon.</summary>
    public static List<PlantedTree> Groves(IReadOnlyList<Footprint> buildings, double originX, double originY, Func<Vector2, bool> open)
    {
        var result = new List<PlantedTree>();
        // cells of the world, not of the tile, so the grid has no seam
        int x0 = (int)Math.Floor(originX / GroveCell), x1 = (int)Math.Floor((originX + 1000) / GroveCell);
        int y0 = (int)Math.Floor(originY / GroveCell), y1 = (int)Math.Floor((originY + 1000) / GroveCell);
        for (var i = x0; i <= x1; i++)
        for (var j = y0; j <= y1; j++)
        {
            double wx = i * GroveCell, wy = j * GroveCell;
            if (Unit(wx, wy, 7) > 0.3f) continue;
            var centre = new Vector2((float)(wx - originX) + (0.2f + 0.6f * Unit(wx, wy, 8)) * GroveCell,
                (float)(wy - originY) + (0.2f + 0.6f * Unit(wx, wy, 9)) * GroveCell);
            if (centre.X is < 0 or >= 1000 || centre.Y is < 0 or >= 1000 || Neighbours(buildings, centre) > 0 || !open(centre)) continue;
            var kind = Unit(wx, wy, 10) switch { < 0.4f => InstanceKind.Willow, < 0.7f => InstanceKind.Alder, _ => InstanceKind.Oak };
            var count = 5 + (int)(Unit(wx, wy, 11) * 6);
            for (var k = 0; k < count; k++)
            {
                var at = centre + new Vector2(MathF.Cos(k * 2.4f), MathF.Sin(k * 2.4f)) * (3.6f * MathF.Sqrt(k + 0.5f));
                if (open(at)) result.Add(new(at, kind, 8 + Unit(wx + k, wy, 12) * 7));
            }
        }
        return result;
    }
}
