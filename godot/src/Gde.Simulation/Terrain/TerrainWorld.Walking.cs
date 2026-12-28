using Gde.Core;

namespace Gde.Terrain;

/// <summary>What somebody on foot or in the water asks the ground.</summary>
public sealed partial class TerrainWorld
{
    /// <summary>Water too deep to wade, whether or not a bridge runs over it.</summary>
    public bool IsDeepWater(double x, double y) => WaterAt(x, y) is { Shallow: false };

    /// <summary>Metres the sea stands above its baked level at a spot (the tide); the other waters are held at their level.</summary>
    public Func<double, double, double>? SeaLift { get; set; }

    /// <summary>The height of the water surface here, 0 where there is no water.</summary>
    public double WaterLevel(double x, double y) => WaterAt(x, y) is { } water ? HeightOf(water, x, y) : 0;

    /// <summary>Where a boat floats here, null on land; asks only the tiles that are loaded, so a boat far off loads nothing.</summary>
    public double? FloatHeight(double x, double y)
    {
        var (i, j) = TileOf(x, y);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
            if (_tiles.TryGetValue((a, b), out var tile) && tile is not null && tile.Waters.Find(x, y) is var n and >= 0)
                return HeightOf(tile.Bodies[n], x, y);
        return PatchAt(x, y) is { } patch ? HeightOf(patch, x, y) : null;
    }

    private double HeightOf(in WaterBody water, double x, double y) => water.Level + (water.Sea ? SeaLift?.Invoke(x, y) ?? 0 : 0);

    /// <summary>A grass bank: a swimmer who pushes against it walks out.</summary>
    public bool IsBank(double x, double y) => IsGreen(x, y);

    /// <summary>
    /// Where to put somebody who is sent to a place that lies inside a building (a shop's map point does), with their car
    /// <paramref name="car"/> and themselves <paramref name="walker"/> beside it. False when the place itself is fine.
    /// </summary>
    public bool OpenSpot(double x, double y, double beside, out WorldPos car, out WorldPos walker)
    {
        (car, walker) = (new WorldPos(x, y), new WorldPos(x + beside, y));
        var (i, j) = TileOf(x, y);
        Need(i, j);
        if (!InBuilding(x, y) && !InBuilding(walker.X, walker.Y) || !NearestRoad(x, y, out car, out var heading)) return false;
        // left or right of the road, else on it behind the car
        double ax = -Math.Sin(heading) * beside, ay = Math.Cos(heading) * beside;
        walker = new WorldPos(car.X + ax, car.Y + ay, car.Height);
        if (InBuilding(walker.X, walker.Y)) walker = new WorldPos(car.X - ax, car.Y - ay, car.Height);
        if (InBuilding(walker.X, walker.Y)) walker = new WorldPos(car.X - Math.Cos(heading) * beside, car.Y - Math.Sin(heading) * beside, car.Height);
        return true;
    }

    /// <summary>The closest point on a road or path outside every building, for whoever is stuck. Not on the fixed path.</summary>
    public bool NearestRoad(double x, double y, out WorldPos spot, out double heading)
    {
        var best = double.MaxValue;
        (spot, heading) = (default, 0);
        var (i, j) = TileOf(x, y);
        Need(i, j);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (Tile(a, b) is not { } tile) continue;
            foreach (var s in tile.Segments)
            {
                if (s.Tunnel) continue;
                double dx = s.Bx - s.Ax, dy = s.By - s.Ay, l2 = dx * dx + dy * dy;
                var t = l2 > 1e-9 ? Math.Clamp(((x - s.Ax) * dx + (y - s.Ay) * dy) / l2, 0, 1) : 0;
                double px = s.Ax + dx * t, py = s.Ay + dy * t;
                var d = (px - x) * (px - x) + (py - y) * (py - y);
                if (d >= best || InBuilding(px, py)) continue;
                (best, spot, heading) = (d, new WorldPos(px, py, s.Za + (s.Zb - s.Za) * t), Math.Atan2(dy, dx));
            }
        }
        return best < double.MaxValue;
    }
}
