using System.Text.Json;
using Gde.Core;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Game;

/// <summary>
/// The solid world for the simulation: building walls of the built tiles in a spatial grid, plus the
/// traffic of this tick. No physics engine, so the simulation answers the same everywhere.
/// </summary>
public sealed class GameWorld : IVehicleWorld
{
    private const double CellSize = 32;
    private readonly Dictionary<(int, int), List<Obstacle>> _walls = [];
    private Func<ReadOnlySpan<WorldPos>>? _cars;

    public static GameWorld Load(string worldDirectory)
    {
        var world = new GameWorld();
        using var index = JsonDocument.Parse(File.ReadAllText(Path.Combine(worldDirectory, "index.json")));
        var root = index.RootElement;
        var seen = new HashSet<(long, long)>();
        foreach (var key in root.GetProperty("cityTiles").EnumerateArray().Select(k => k.GetString()!))
        {
            var tile = root.GetProperty("tiles").GetProperty(key);
            var pack = root.GetProperty("packs").GetProperty(tile.GetProperty("pack").GetString()!).GetProperty("file").GetString()!;
            var blob = new byte[tile.GetProperty("len").GetInt32()];
            using (var f = File.OpenRead(Path.Combine(worldDirectory, pack)))
            {
                f.Position = tile.GetProperty("off").GetInt64();
                f.ReadExactly(blob);
            }
            if (!Gdt.ReadTile(blob).TryGetValue(Gdt.Buildings, out var buildings)) continue;
            for (var r = 0; r < buildings.Rows; r++)
            {
                var ring = buildings.Points("pts", r);
                // a building on a tile border is written into both tiles
                if (ring.Length < 3 || !seen.Add(((long)(ring[0].X * 100), (long)(ring[0].Y * 100)))) continue;
                for (var i = 0; i < ring.Length; i++) world.Add(ring[i], ring[(i + 1) % ring.Length]);
            }
        }
        return world;
    }

    private void Add(Point a, Point b)
    {
        var wall = new Obstacle(a.X, a.Y, b.X, b.Y);
        for (var x = Cell(Math.Min(a.X, b.X)); x <= Cell(Math.Max(a.X, b.X)); x++)
        for (var y = Cell(Math.Min(a.Y, b.Y)); y <= Cell(Math.Max(a.Y, b.Y)); y++)
        {
            if (!_walls.TryGetValue((x, y), out var list)) _walls[(x, y)] = list = [];
            list.Add(wall);
        }
    }

    private static int Cell(double v) => (int)Math.Floor(v / CellSize);

    public void Cars(Func<ReadOnlySpan<WorldPos>> cars) => _cars = cars;

    public int Obstacles(double x, double y, double radius, Span<Obstacle> found)
    {
        var count = 0;
        if (_cars is not null)
            foreach (var car in _cars())
                if (count < found.Length && Math.Abs(car.X - x) < radius && Math.Abs(car.Y - y) < radius)
                    found[count++] = Obstacle.Circle(car.X, car.Y, 1.3);
        for (var cx = Cell(x - radius); cx <= Cell(x + radius); cx++)
        for (var cy = Cell(y - radius); cy <= Cell(y + radius); cy++)
        {
            if (!_walls.TryGetValue((cx, cy), out var list)) continue;
            foreach (var wall in list)
                if (count < found.Length) found[count++] = wall;
        }
        return count;
    }

    /// <summary>True when the straight line from a to b crosses no wall.</summary>
    public bool Clear(double ax, double ay, double bx, double by)
    {
        for (var cx = Cell(Math.Min(ax, bx)); cx <= Cell(Math.Max(ax, bx)); cx++)
        for (var cy = Cell(Math.Min(ay, by)); cy <= Cell(Math.Max(ay, by)); cy++)
        {
            if (!_walls.TryGetValue((cx, cy), out var list)) continue;
            foreach (var w in list)
            {
                if (Side(ax, ay, bx, by, w.Ax, w.Ay) * Side(ax, ay, bx, by, w.Bx, w.By) >= 0) continue;
                if (Side(w.Ax, w.Ay, w.Bx, w.By, ax, ay) * Side(w.Ax, w.Ay, w.Bx, w.By, bx, by) < 0) return false;
            }
        }
        return true;
    }

    private static double Side(double ax, double ay, double bx, double by, double px, double py) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);
}
