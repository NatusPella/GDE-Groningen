using System.Runtime.InteropServices;
using Gde.Core;
using Gde.Terrain;
using Gde.Traffic;
using Gde.Vehicles;
using Surface = Gde.Vehicles.Surface;
using Gde.World;

namespace Gde.Game;

/// <summary>
/// The solid world for the simulation: building walls of the loaded tiles in a spatial grid, plus the
/// traffic of this tick. No physics engine, so the simulation answers the same everywhere.
/// </summary>
public sealed class GameWorld : IVehicleWorld
{
    private const double CellSize = 32;
    private Dictionary<(int, int), Obstacle[]> _walls = [];
    private Func<ReadOnlySpan<WorldPos>>? _cars;

    /// <summary>The walls of the loaded tiles; built away from the game thread and handed to <see cref="Use"/>.</summary>
    public sealed class Walls
    {
        internal readonly Dictionary<(int, int), Obstacle[]> Grid;

        public Walls(IReadOnlyList<TileContent> tiles, RoadClosures? closures = null)
        {
            var rings = new List<Point[]>();
            var seen = new HashSet<(long, long)>();
            foreach (var tile in tiles)
                foreach (var ring in tile.Buildings)
                    // a building on a tile border is written into both tiles
                    if (ring.Length >= 3 && seen.Add(((long)(ring[0].X * 100), (long)(ring[0].Y * 100)))) rings.Add(ring);

            // a barrier stands across the carriageway: walls from one post to the other
            foreach (var closure in closures?.All ?? [])
                foreach (var bar in closure.Bars)
                {
                    var (dx, dy) = (-Math.Sin(bar.Angle) * bar.Width / 2, Math.Cos(bar.Angle) * bar.Width / 2);
                    rings.Add([new Point(bar.X - dx, bar.Y - dy), new Point(bar.X + dx, bar.Y + dy)]);
                }

            // counted first, so that every cell gets an array of the right size at once
            var counts = new Dictionary<(int, int), int>();
            foreach (var ring in rings)
                for (var i = 0; i < ring.Length; i++)
                {
                    Point a = ring[i], b = ring[(i + 1) % ring.Length];
                    for (var x = Cell(Math.Min(a.X, b.X)); x <= Cell(Math.Max(a.X, b.X)); x++)
                    for (var y = Cell(Math.Min(a.Y, b.Y)); y <= Cell(Math.Max(a.Y, b.Y)); y++)
                        CollectionsMarshal.GetValueRefOrAddDefault(counts, (x, y), out _)++;
                }

            Grid = new(counts.Count);
            foreach (var (cell, count) in counts) Grid.Add(cell, new Obstacle[count]);
            foreach (var ring in rings)
                for (var i = 0; i < ring.Length; i++)
                {
                    Point a = ring[i], b = ring[(i + 1) % ring.Length];
                    var wall = new Obstacle(a.X, a.Y, b.X, b.Y);
                    for (var x = Cell(Math.Min(a.X, b.X)); x <= Cell(Math.Max(a.X, b.X)); x++)
                    for (var y = Cell(Math.Min(a.Y, b.Y)); y <= Cell(Math.Max(a.Y, b.Y)); y++)
                    {
                        var walls = Grid[(x, y)];
                        walls[walls.Length - counts[(x, y)]--] = wall;
                    }
                }
        }
    }

    public void Use(Walls walls) => _walls = walls.Grid;

    /// <summary>Paving, water, height and fuel; without it the world is a flat dry road.</summary>
    public TerrainWorld? Terrain { get; init; }

    public Func<double, double, Surface, double>? GripModel { get; set; }

    public bool Floatable(double x, double y) => Terrain?.Floatable(x, y) ?? false;
    public Surface SurfaceAt(double x, double y) => Terrain?.SurfaceAt(x, y) ?? Surface.Road;
    public bool Kerb(double fromX, double fromY, double x, double y) => Terrain?.Kerb(fromX, fromY, x, y) ?? false;
    public bool Wades(double x, double y) => Terrain?.Wades(x, y) ?? false;
    public double GroundHeight(double x, double y) => Terrain?.GroundHeight(x, y) ?? 0;
    public double GroundHeight(double x, double y, double from) => Terrain?.GroundHeight(x, y, from) ?? 0;
    public double LandingHeight(double x, double y, double z) => Terrain?.LandingHeight(x, y, z) ?? 0;
    public (double Dx, double Dy) Carry(double x, double y, double z, double seconds) => Terrain?.Carry(x, y, z, seconds) ?? default;
    public double SpeedCap(double x, double y, double z) => Terrain?.SpeedCap(x, y, z) ?? double.PositiveInfinity;
    public (double X, double Y, double Z, double Heading)? Dock(double x, double y, double z) => Terrain?.Dock(x, y, z);

    // wider than the garage and its ramp
    private const double ForumAround = 250;

    public int ObstaclesFor(double x, double y, double z, double radius, Span<Obstacle> found)
    {
        // below the street there is no traffic, only the walls of the level
        // far from the Forum its height is not asked: a vehicle at the other end would read the city tile for it
        if (Terrain is null || Math.Abs(x - Gde.Forum.ForumPlan.CentreX) > ForumAround || Math.Abs(y - Gde.Forum.ForumPlan.CentreY) > ForumAround)
            return Obstacles(x, y, radius, found, z);
        var foot = Terrain.ForumFoot;
        if (z - foot <= Gde.Forum.ForumGarage.Under && Gde.Forum.ForumGarage.Contains(x, y, z - foot))
            return Terrain.ObstaclesFor(x, y, z, radius, found);
        var count = Obstacles(x, y, radius, found, z);
        return count + Gde.Forum.ForumGarage.StreetObstacles(x, y, foot, radius, found[count..]);
    }
    public bool InBank(double x, double y, double z) => Terrain?.InBank(x, y, z) ?? false;
    public double WaterLevel(double x, double y) => Terrain?.WaterLevel(x, y) ?? -2.3;
    public double? FloatHeight(double x, double y) => Terrain?.FloatHeight(x, y);
    public double Grip(double x, double y) => GripModel?.Invoke(x, y, SurfaceAt(x, y)) ?? 1;
    public double FuelPrice(double x, double y) => Terrain?.FuelPrice(x, y) ?? 0;

    private static int Cell(double v) => (int)Math.Floor(v / CellSize);

    public void Cars(Func<ReadOnlySpan<WorldPos>> cars) => _cars = cars;

    public int Gates(double x, double y, double radius, Span<Obstacle> found)
    {
        return Terrain?.Gates(x, y, radius, found) ?? 0;
    }

    /// <summary>The level crossings of the world, once the trains are built.</summary>
    public Gde.Transit.TrainSystem? Trains { get; set; }

    public int Booms(double x, double y, double radius, Span<Obstacle> found, Span<int> arms)
    {
        if (Trains is null) return 0;
        var count = Trains.Booms(x, y, radius, found, arms);
        for (var i = 0; i < count; i++) found[i] = found[i] with { Top = GroundHeight(found[i].Ax, found[i].Ay) + 1.5 };
        return count;
    }

    public void SnapBoom(int arm) => Trains?.SnapBoom(arm);

    public int Obstacles(double x, double y, double radius, Span<Obstacle> found) => Obstacles(x, y, radius, found, double.PositiveInfinity);

    // the traffic on a viaduct is not in the way of who drives under it
    private int Obstacles(double x, double y, double radius, Span<Obstacle> found, double z)
    {
        var count = 0;
        if (_cars is not null)
            foreach (var car in _cars())
                if (count < found.Length && Math.Abs(car.X - x) < radius && Math.Abs(car.Y - y) < radius && car.Height < z + Gde.Vehicles.VehicleSystem.TrafficOver)
                    // not higher than a car is: an aircraft passes over the traffic
                    found[count++] = Obstacle.Circle(car.X, car.Y, 1.3, Math.Max(car.Height, Terrain?.TerrainHeight(car.X, car.Y) ?? 0) + 2);
        // the terrain knows how high a building is, so that an aircraft passes over it, and where a passage runs through one
        if (Terrain is not null) return count + Terrain.Obstacles(x, y, radius, found[count..]);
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
