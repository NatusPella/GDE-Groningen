using System.Text.Json;
using Gde.Core;
using Gde.Interiors;
using Gde.World;

namespace Gde.Game.Interiors;

/// <summary>The buildings of the built tiles by place and id, with their interior plan made on first use.</summary>
public sealed class BuildingIndex
{
    private const double CellSize = 64, StreetReach = 40;
    private readonly InteriorPlanner _planner;
    private readonly Dictionary<long, BuildingInfo> _buildings = [];
    private readonly Dictionary<(int, int), List<long>> _cells = [];
    private readonly Dictionary<(int, int), List<NavNode>> _streets = [];
    private readonly Dictionary<long, InteriorPlan?> _plans = [];

    private BuildingIndex(InteriorContent content) => _planner = new InteriorPlanner(content);

    private static int Cell(double v) => (int)Math.Floor(v / CellSize);

    /// <summary>Stable over runs and peers: the first corner of the footprint, in centimetres.</summary>
    private static long IdOf(Point corner) => ((long)Math.Round(corner.X * 100) << 32) | (uint)Math.Round(corner.Y * 100);

    public static BuildingIndex Load(string worldDirectory, InteriorContent content, NavGraph streets)
    {
        var index = new BuildingIndex(content);
        foreach (var node in streets.Nodes)
        {
            var key = (Cell(node.X), Cell(node.Y));
            if (!index._streets.TryGetValue(key, out var list)) index._streets[key] = list = [];
            list.Add(node);
        }
        using var json = JsonDocument.Parse(File.ReadAllText(Path.Combine(worldDirectory, "index.json")));
        var root = json.RootElement;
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
            if (!Gdt.ReadTile(blob).TryGetValue(Gdt.Buildings, out var table)) continue;
            for (var row = 0; row < table.Rows; row++) index.Add(table, row);
        }
        return index;
    }

    private void Add(Table table, int row)
    {
        var points = table.Points("pts", row);
        if (points.Length < 3) return;
        var id = IdOf(points[0]);
        var ring = points.Select(p => (p.X, p.Y)).ToList();
        if (ring[0] == ring[^1]) ring.RemoveAt(ring.Count - 1);
        var height = table.Number("hm", row, table.Number("h", row, 2) * 3);
        double x = ring.Average(p => p.X), y = ring.Average(p => p.Y);
        if (!_buildings.TryAdd(id, new BuildingInfo(id, ring, table.Text("type", row), height))) return;
        var key = (Cell(x), Cell(y));
        if (!_cells.TryGetValue(key, out var list)) _cells[key] = list = [];
        list.Add(id);
    }

    private WorldPos? Street(double x, double y)
    {
        WorldPos? best = null;
        var from = new WorldPos(x, y);
        var bestDistance = StreetReach;
        for (var cx = Cell(x) - 1; cx <= Cell(x) + 1; cx++)
        for (var cy = Cell(y) - 1; cy <= Cell(y) + 1; cy++)
        {
            if (!_streets.TryGetValue((cx, cy), out var list)) continue;
            foreach (var node in list)
                if (new WorldPos(node.X, node.Y).DistanceTo(from) is var d && d < bestDistance) (best, bestDistance) = (new WorldPos(node.X, node.Y), d);
        }
        return best;
    }

    public IReadOnlyCollection<BuildingInfo> All => _buildings.Values;

    public BuildingInfo? Info(long building) => _buildings.GetValueOrDefault(building);

    public InteriorPlan? Plan(long building)
    {
        if (_plans.TryGetValue(building, out var plan)) return plan;
        if (_buildings.TryGetValue(building, out var b))
            plan = _planner.Plan(b with { Street = Street(b.Ring.Average(p => p.X), b.Ring.Average(p => p.Y)) });
        return _plans[building] = plan;
    }

    /// <summary>Buildings whose centre lies in the cells around a point.</summary>
    public void Near(double x, double y, List<long> found)
    {
        found.Clear();
        for (var cx = Cell(x) - 1; cx <= Cell(x) + 1; cx++)
        for (var cy = Cell(y) - 1; cy <= Cell(y) + 1; cy++)
            if (_cells.TryGetValue((cx, cy), out var list)) found.AddRange(list);
    }
}

/// <summary>The interiors' view of the game. The session supplies clock and police.</summary>
public sealed class InteriorSurroundings(BuildingIndex buildings, Func<double> hour, Func<int> day, Func<PlayerId, int> stars) : IInteriorSurroundings
{
    public BuildingIndex Buildings => buildings;
    public InteriorPlan? Plan(long building) => buildings.Plan(building);
    public double Hour => hour();
    public int Day => day();
    public int Stars(PlayerId player) => stars(player);
}
