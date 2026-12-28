using Gde.Core;
using Gde.SideJobs;
using Gde.World;

namespace Gde.Game.SideJobs;

/// <summary>
/// Street points anywhere in the province, read tile by tile, so a round never needs the whole road graph.
/// Hour, rain and job level come from the game.
/// </summary>
public sealed class ProvinceSideJobWorld(WorldIndex index, Func<double> hour, Func<bool> rain, Func<PlayerId, string, int> level) : ISideJobWorld
{
    private const int Attempts = 6, CacheSize = 64;
    private const Access Drivable = Access.Car | Access.Bike;

    private readonly Dictionary<(int, int), NavRow[]> _cache = [];
    private readonly List<(int, int)> _ring = [];

    public double Hour => hour();
    public bool Rain => rain();
    public int JobLevel(PlayerId player, string job) => level(player, job);

    public Func<PlayerId, (double Heading, double Speed)?>? Rig { get; init; }
    public Func<PlayerId, double>? Flash { get; init; }
    public double Showroom(PlayerId player) => Flash?.Invoke(player) ?? 0;
    public bool HasRigs => Rig is not null;

    public bool TryRig(PlayerId player, out double heading, out double speed)
    {
        var rig = Rig?.Invoke(player);
        (heading, speed) = rig ?? default;
        return rig is not null;
    }

    public WorldPos StreetPoint(WorldPos near, double min, double max, DeterministicRandom random)
    {
        _ring.Clear();
        var (i0, j0) = WorldIndex.TileOf(near.X - max, near.Y - max);
        var (i1, j1) = WorldIndex.TileOf(near.X + max, near.Y + max);
        for (var i = i0; i <= i1; i++)
        for (var j = j0; j <= j1; j++)
            if (index.Tiles.ContainsKey((i, j)) && Reaches(i, j, near, min, max)) _ring.Add((i, j));

        for (var attempt = 0; attempt < Attempts && _ring.Count > 0; attempt++)
        {
            var pick = random.Below(_ring.Count);
            var found = 0;
            var best = near;
            foreach (var row in Roads(_ring[pick]))
            {
                if ((row.Access & Drivable) == 0) continue;
                var dx = row.A.X - near.X;
                var dy = row.A.Y - near.Y;
                var d = dx * dx + dy * dy;
                if (d >= min * min && d <= max * max && random.Below(++found) == 0) best = new WorldPos(row.A.X, row.A.Y);
            }
            if (found > 0) return best;
            _ring.RemoveAt(pick);
        }
        return ((ISideJobWorld)new CalmStreets()).StreetPoint(near, min, max, random);
    }

    private const double OnRoad = 9;

    public bool MajorRoad(double x, double y)
    {
        var tile = WorldIndex.TileOf(x, y);
        if (!index.Tiles.ContainsKey(tile)) return false;
        foreach (var row in Roads(tile))
        {
            if (row.Rank < 3) continue;
            double ex = row.B.X - row.A.X, ey = row.B.Y - row.A.Y;
            var length = ex * ex + ey * ey;
            var u = length > 0 ? Math.Clamp(((x - row.A.X) * ex + (y - row.A.Y) * ey) / length, 0, 1) : 0;
            double dx = row.A.X + ex * u - x, dy = row.A.Y + ey * u - y;
            if (dx * dx + dy * dy <= OnRoad * OnRoad) return true;
        }
        return false;
    }

    private static bool Reaches(int i, int j, WorldPos near, double min, double max)
    {
        if (WorldIndex.Distance(i, j, near.X, near.Y) > max) return false;
        var x0 = WorldIndex.OriginX + i * WorldIndex.TileM;
        var y0 = WorldIndex.OriginY + j * WorldIndex.TileM;
        var dx = Math.Max(Math.Abs(near.X - x0), Math.Abs(near.X - x0 - WorldIndex.TileM));
        var dy = Math.Max(Math.Abs(near.Y - y0), Math.Abs(near.Y - y0 - WorldIndex.TileM));
        return dx * dx + dy * dy >= min * min;
    }

    private NavRow[] Roads((int, int) tile)
    {
        if (_cache.TryGetValue(tile, out var rows)) return rows;
        if (_cache.Count >= CacheSize) _cache.Clear();
        return _cache[tile] = ReadRoads(index.Tiles[tile]);
    }

    // a whole tile is parsed for its roads; on a worker, so the garbage stays off the simulation thread
    private static NavRow[] ReadRoads(WorldTile tile) => Task.Run(() => WorldIndex.Read(tile).Roads).GetAwaiter().GetResult();
}
