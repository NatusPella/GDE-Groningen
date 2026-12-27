using System.Text.Json;
using Gde.Core;
using Gde.Services;
using Gde.World;

namespace Gde.Game.Services;

/// <summary>Road segments in a grid and the water of the built city tiles: what finding a spot needs.</summary>
public sealed class ServiceGeography
{
    private const double CellSize = 100, LakeCell = 200;

    public readonly record struct Segment(WorldPos A, WorldPos B, bool Car);

    private readonly Dictionary<(int, int), List<Segment>> _roads = [];
    private readonly Dictionary<(int, int), List<Point[]>> _water = [];
    private readonly List<Lake> _lakes = [];

    public IReadOnlyList<Lake> Lakes => _lakes;

    public static ServiceGeography Load(NavGraph graph, string worldDirectory)
    {
        var geography = new ServiceGeography();
        var seen = new HashSet<(int, int)>();
        foreach (var edge in graph.Edges)
        {
            if (edge.Bridge || (edge.Access & (Access.Car | Access.Foot)) == 0) continue;
            // two-way roads are in the graph twice
            if (!seen.Add((Math.Min(edge.From, edge.To), Math.Max(edge.From, edge.To)))) continue;
            var (a, b) = (graph.Nodes[edge.From], graph.Nodes[edge.To]);
            geography.Add(new Segment(new WorldPos(a.X, a.Y), new WorldPos(b.X, b.Y), (edge.Access & Access.Car) != 0));
        }
        geography.LoadWater(worldDirectory);
        return geography;
    }

    private void Add(Segment segment)
    {
        var (a, b) = (segment.A, segment.B);
        for (var x = Cell(Math.Min(a.X, b.X), CellSize); x <= Cell(Math.Max(a.X, b.X), CellSize); x++)
        for (var y = Cell(Math.Min(a.Y, b.Y), CellSize); y <= Cell(Math.Max(a.Y, b.Y), CellSize); y++)
        {
            if (!_roads.TryGetValue((x, y), out var list)) _roads[(x, y)] = list = [];
            list.Add(segment);
        }
    }

    private void LoadWater(string worldDirectory)
    {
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
            if (!Gdt.ReadTile(blob).TryGetValue(Gdt.Water, out var water)) continue;
            for (var r = 0; r < water.Rows; r++)
            {
                var ring = water.Points("pts", r);
                if (ring.Length < 3 || !seen.Add(((long)(ring[0].X * 100), (long)(ring[0].Y * 100)))) continue;
                AddWater(ring);
            }
        }
    }

    private void AddWater(Point[] ring)
    {
        double minX = double.MaxValue, minY = double.MaxValue, maxX = double.MinValue, maxY = double.MinValue, area = 0;
        for (var i = 0; i < ring.Length; i++)
        {
            var (p, q) = (ring[i], ring[(i + 1) % ring.Length]);
            area += p.X * q.Y - q.X * p.Y;
            (minX, minY) = (Math.Min(minX, p.X), Math.Min(minY, p.Y));
            (maxX, maxY) = (Math.Max(maxX, p.X), Math.Max(maxY, p.Y));
        }
        _lakes.Add(new Lake(_lakes.Count + 1, minX, minY, maxX, maxY, Math.Abs(area) / 2));
        for (var x = Cell(minX, LakeCell); x <= Cell(maxX, LakeCell); x++)
        for (var y = Cell(minY, LakeCell); y <= Cell(maxY, LakeCell); y++)
        {
            if (!_water.TryGetValue((x, y), out var list)) _water[(x, y)] = list = [];
            list.Add(ring);
        }
    }

    private static int Cell(double v, double size) => (int)Math.Floor(v / size);

    public bool InWater(double x, double y)
    {
        if (!_water.TryGetValue((Cell(x, LakeCell), Cell(y, LakeCell)), out var rings)) return false;
        foreach (var ring in rings)
        {
            var inside = false;
            for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
                if (ring[i].Y > y != ring[j].Y > y && x < (ring[j].X - ring[i].X) * (y - ring[i].Y) / (ring[j].Y - ring[i].Y) + ring[i].X)
                    inside = !inside;
            if (inside) return true;
        }
        return false;
    }

    /// <summary>Fills <paramref name="found"/> with the segments of the cells around a point; long ones can appear twice.</summary>
    public void SegmentsNear(WorldPos near, double radius, List<Segment> found)
    {
        found.Clear();
        for (var x = Cell(near.X - radius, CellSize); x <= Cell(near.X + radius, CellSize); x++)
        for (var y = Cell(near.Y - radius, CellSize); y <= Cell(near.Y + radius, CellSize); y++)
            if (_roads.TryGetValue((x, y), out var list)) found.AddRange(list);
    }

    /// <summary>A barrier across every car road where it enters the closed area, and how it is turned.</summary>
    public List<(WorldPos At, double Yaw)> Barriers(CityEvent e)
    {
        var radius = e.Kind.Closure * 0.75;
        var segments = new List<Segment>();
        SegmentsNear(e.Where, radius, segments);
        var placed = new List<(WorldPos At, double Yaw)>();
        foreach (var segment in segments)
        {
            if (!segment.Car) continue;
            var (a, b) = (segment.A, segment.B);
            var (da, db) = (a.DistanceTo(e.Where), b.DistanceTo(e.Where));
            if (da < radius == db < radius) continue;
            var t = (radius - da) / (db - da);
            var at = new WorldPos(a.X + (b.X - a.X) * t, a.Y + (b.Y - a.Y) * t);
            if (placed.Any(p => p.At.DistanceTo(at) < 5)) continue;
            placed.Add((at, -Math.Atan2(b.Y - a.Y, b.X - a.X) + Math.PI / 2));
        }
        return placed;
    }
}
