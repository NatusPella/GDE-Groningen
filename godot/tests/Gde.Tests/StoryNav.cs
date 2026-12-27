using Gde.Terrain;
using Gde.Vehicles;

namespace Gde.Tests;

public enum StoryNavMode { Foot, Car, Boat }

/// <summary>Grid path finding over the real terrain, with the same rules the game moves by. For tests only.</summary>
public sealed class StoryNav(TerrainWorld terrain)
{
    private readonly Obstacle[] _walls = new Obstacle[8];

    /// <summary>Extra room a boat keeps from the bank.</summary>
    public double Margin { get; set; }

    private bool Wide(double x, double y) => Margin <= 0 || terrain.Floatable(x + Margin, y) && terrain.Floatable(x - Margin, y)
        && terrain.Floatable(x, y + Margin) && terrain.Floatable(x, y - Margin);

    public bool Passable(double x, double y, StoryNavMode mode) => mode switch
    {
        StoryNavMode.Foot => terrain.CanStand(x, y, terrain.GroundHeight(x, y)),
        StoryNavMode.Car => terrain.SurfaceAt(x, y) is not (Surface.Water or Surface.OpenWater) && terrain.Obstacles(x, y, 1.4, _walls) == 0,
        _ => terrain.Floatable(x, y) && Wide(x, y) && terrain.Obstacles(x, y, 1.6, _walls) == 0,
    };

    private bool Edge(double ax, double ay, double bx, double by, StoryNavMode mode) => mode switch
    {
        StoryNavMode.Foot => terrain.CanWalk(ax, ay, bx, by, terrain.GroundHeight(ax, ay)),
        _ => terrain.Clear(ax, ay, bx, by) && Passable(bx, by, mode),
    };

    /// <summary>
    /// Waypoints from the start to within <paramref name="reach"/> of the target, or null. With <paramref name="escape"/>
    /// above zero the search ends as soon as it is that far from the start: is this spot connected to the world at all?
    /// </summary>
    public List<(double X, double Y)>? Find(double fromX, double fromY, double toX, double toY, double reach, StoryNavMode mode,
        double cell = 2, double escape = 0, int limit = 600_000)
    {
        var open = new PriorityQueue<(int, int), double>();
        var came = new Dictionary<(int, int), (int, int)>();
        var cost = new Dictionary<(int, int), double> { [(0, 0)] = 0 };
        open.Enqueue((0, 0), 0);
        (double X, double Y) At((int I, int J) n) => (fromX + n.I * cell, fromY + n.J * cell);
        while (open.TryDequeue(out var node, out _) && cost.Count < limit)
        {
            var (x, y) = At(node);
            var goal = escape > 0
                ? Math.Max(Math.Abs(x - fromX), Math.Abs(y - fromY)) >= escape
                : (x - toX) * (x - toX) + (y - toY) * (y - toY) <= reach * reach;
            if (goal)
            {
                var path = new List<(double, double)> { (x, y) };
                while (came.TryGetValue(node, out var previous)) path.Add(At(node = previous));
                path.Reverse();
                return path;
            }
            for (var di = -1; di <= 1; di++)
            for (var dj = -1; dj <= 1; dj++)
            {
                if (di == 0 && dj == 0) continue;
                var next = (node.Item1 + di, node.Item2 + dj);
                var (nx, ny) = At(next);
                if (!Edge(x, y, nx, ny, mode)) continue;
                var step = cell * (di != 0 && dj != 0 ? 1.414 : 1);
                if (mode == StoryNavMode.Car && terrain.SurfaceAt(nx, ny) == Surface.Grass) step *= 2;
                var total = cost[node] + step;
                if (cost.TryGetValue(next, out var old) && old <= total) continue;
                cost[next] = total;
                came[next] = node;
                open.Enqueue(next, total + (escape > 0 ? 0 : Math.Sqrt((nx - toX) * (nx - toX) + (ny - toY) * (ny - toY)) * 1.05));
            }
        }
        return null;
    }

    /// <summary>Whether somebody can get from within the circle to the rest of the world.</summary>
    public bool Reachable(double x, double y, double radius, StoryNavMode mode, double escape = 120)
    {
        var cell = mode == StoryNavMode.Foot ? 1.0 : 2.0;
        var step = Math.Max(cell, radius / 6);
        var tried = 0;
        for (var r = 0.0; r <= radius; r += step)
        for (var a = 0.0; a < (r == 0 ? 0.1 : Math.PI * 2); a += step / Math.Max(r, step))
        {
            var (px, py) = (x + Math.Cos(a) * r, y + Math.Sin(a) * r);
            if (!Passable(px, py, mode)) continue;
            if (Find(px, py, 0, 0, 0, mode, cell, escape, 120_000) is not null) return true;
            if (++tried > 6) return false;
        }
        return false;
    }
}
