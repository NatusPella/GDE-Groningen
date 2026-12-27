using System.Text.Json;
using Gde.Core;
using Gde.Interiors;
using Gde.World;

namespace Gde.Game.Interiors;

/// <summary>
/// Buildings by place and id, with their interior plan made on first use. The city is read at once, the rest of the
/// province a tile at a time when somebody comes near.
/// </summary>
public sealed class BuildingIndex
{
    private const double CellSize = 64, StreetReach = 40;
    private readonly InteriorPlanner _planner;
    private readonly Dictionary<long, BuildingInfo> _buildings = [];
    private readonly Dictionary<(int, int), List<long>> _cells = [];
    private readonly Dictionary<(int, int), List<NavNode>> _streets = [];
    private readonly Dictionary<long, InteriorPlan?> _plans = [];

    private readonly HashSet<(int, int)> _read = [];
    private readonly List<BuildingInfo> _fresh = [];
    private IReadOnlyDictionary<(int I, int J), WorldTile>? _province;
    private (int, int)? _around;

    private readonly HashSet<long> _baked = [];

    private BuildingIndex(InteriorContent content, BakedStore? baked) => (_planner, Baked) = (new InteriorPlanner(content), baked);

    /// <summary>The rooms of the JavaScript game, when they were baked (tools/interior-bake).</summary>
    public BakedStore? Baked { get; }

    /// <summary>The hand made halls (Forum, Martinikerk, ...): no rooms of their own are planned inside them.</summary>
    public HallSet Halls { get; private init; } = HallSet.Empty;

    /// <summary>The buildings of a tile that was read later.</summary>
    public event Action<IReadOnlyList<BuildingInfo>>? Added;

    private static int Cell(double v) => (int)Math.Floor(v / CellSize);

    /// <summary>Stable over runs and peers: the first corner of the footprint, in centimetres.</summary>
    private static long IdOf(Point corner) => BakedStore.IdOf(corner.X, corner.Y);

    public static BuildingIndex Load(string worldDirectory, InteriorContent content, NavGraph streets, WorldIndex? province = null,
        string? bakedDirectory = null)
    {
        var baked = bakedDirectory is null ? null : BakedStore.Open(bakedDirectory);
        baked?.LoadShapes(); // this runs on a background task at the start
        var index = new BuildingIndex(content, baked)
        {
            _province = province?.Tiles,
            Halls = baked is null ? HallSet.Empty : HallSet.Load(Path.Combine(baked.Directory, "halls.bin")),
        };
        foreach (var node in streets.Nodes) index.AddStreet(node);
        foreach (var tile in index._province?.Values ?? [])
            if (tile.City) index._read.Add((tile.I, tile.J));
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
            var read = baked?.ReadTile("c_" + key) ?? false;
            for (var row = 0; row < table.Rows; row++)
                if (index.Add(table, row) is { } added && read) index._baked.Add(added.Id);
        }
        return index;
    }

    private void AddStreet(NavNode node)
    {
        var key = (Cell(node.X), Cell(node.Y));
        if (!_streets.TryGetValue(key, out var list)) _streets[key] = list = [];
        list.Add(node);
    }

    // the tiles around a spot, so that a building at its edge is there too
    private void Ensure(double x, double y)
    {
        if (_province is null) return;
        var (i, j) = WorldIndex.TileOf(x, y);
        if (_around == (i, j)) return;
        _around = (i, j);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
            if (_province.TryGetValue((a, b), out var tile) && _read.Add((a, b))) Read(tile);
    }

    private void Read(WorldTile tile)
    {
        foreach (var road in WorldIndex.Read(tile).Roads)
        {
            AddStreet(road.A);
            AddStreet(road.B);
        }
        var blob = new byte[tile.Length];
        using (var f = File.OpenRead(tile.File))
        {
            f.Position = tile.Offset;
            f.ReadExactly(blob);
        }
        if (!Gdt.ReadTile(blob).TryGetValue(Gdt.Buildings, out var table)) return;
        _fresh.Clear();
        var read = Baked?.ReadTile($"p_{tile.I}_{tile.J}") ?? false;
        for (var row = 0; row < table.Rows; row++)
        {
            if (Add(table, row) is not { } added) continue;
            _fresh.Add(added);
            if (read) _baked.Add(added.Id);
        }
        if (_fresh.Count > 0) Added?.Invoke(_fresh);
    }

    private BuildingInfo? Add(Table table, int row)
    {
        var points = table.Points("pts", row);
        if (points.Length < 3) return null;
        var id = IdOf(points[0]);
        var ring = points.Select(p => (p.X, p.Y)).ToList();
        if (ring[0] == ring[^1]) ring.RemoveAt(ring.Count - 1);
        var height = table.Number("hm", row, table.Number("h", row, 2) * 3);
        double x = ring.Average(p => p.X), y = ring.Average(p => p.Y);
        var info = new BuildingInfo(id, ring, table.Text("type", row), height, Osm: (long)table.Number("osm", row, 0));
        if (!_buildings.TryAdd(id, info)) return null;
        var key = (Cell(x), Cell(y));
        if (!_cells.TryGetValue(key, out var list)) _cells[key] = list = [];
        list.Add(id);
        return info;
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
        {
            double x = b.Ring.Average(p => p.X), y = b.Ring.Average(p => p.Y);
            if (Halls.At(x, y) is not null) plan = null;
            // a baked tile says which buildings can be entered; a tile that was not baked is planned here
            else if (_baked.Contains(building)) plan = Baked!.Get(building) is { } baked ? InteriorPlanner.Of(building, baked) : null;
            else plan = _planner.Plan(b with { Street = Street(x, y) });
        }
        return _plans[building] = plan;
    }

    /// <summary>Buildings whose centre lies in the cells around a point; load reads the tiles there first.</summary>
    public void Near(double x, double y, List<long> found, bool load = true)
    {
        if (load) Ensure(x, y);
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
    /// <summary>Set by the session: opening hours and who may come in regardless.</summary>
    public Func<PlayerId, InteriorPlan, bool>? ShutNow { get; set; }
    public bool Closed(PlayerId player, InteriorPlan plan) => ShutNow?.Invoke(player, plan) ?? false;
}
