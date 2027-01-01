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
    private IReadOnlyDictionary<(int I, int J), WorldTile>? _tiles;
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

    public static BuildingIndex Load(string worldDirectory, InteriorContent content, NavGraph streets, WorldIndex? tiles = null,
        string? bakedDirectory = null)
    {
        var baked = bakedDirectory is null ? null : BakedStore.Open(bakedDirectory);
        baked?.LoadShapes(); // this runs on a background task at the start
        var world = tiles ?? WorldIndex.Open(worldDirectory);
        var index = new BuildingIndex(content, baked)
        {
            _tiles = world.Tiles,
            Halls = baked is null ? HallSet.Empty : HallSet.Load(Path.Combine(baked.Directory, "halls.bin")).Without("forum"),
        };
        foreach (var node in streets.Nodes) index.AddStreet(node);
        foreach (var tile in world.Core.OrderBy(t => (t.I, t.J)))
            if (index._read.Add((tile.I, tile.J))) index.Read(tile);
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
        if (_tiles is null) return;
        var (i, j) = WorldIndex.TileOf(x, y);
        if (_around == (i, j)) return;
        _around = (i, j);
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (!_tiles.TryGetValue((a, b), out var tile)) continue;
            if (_read.Add((a, b))) Read(tile);
            Baked?.Prefetch(tile.Key);
        }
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
        var read = Baked?.ReadTile(tile.Key) ?? false;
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
        // the home flat is its tower alone, the plinth is the garage
        var home = Gde.World.HomeFootprint.Trim(points, table.Number("h", row, 0));
        if (home != points)
        {
            ring = home.Select(p => (p.X, p.Y)).ToList();
            height = Gde.World.HomeFootprint.RoofAbove;
        }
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
            else if (_baked.Contains(building)) plan = Baked!.Get(building) is { } baked ? OutInTheOpen(InteriorPlanner.Of(building, baked).WithBackDoor(b.Ring), b) : null;
            else
            {
                plan = _planner.Plan(b with { Street = Street(x, y) });
                if (plan is not null) plan = OutInTheOpen(plan, b);
            }
        }
        return _plans[building] = plan;
    }

    // a front door that lies under the building next door cannot be walked to: the same rooms behind another wall, when
    // one is free (rooms planned here, as the baked ones belong to their door)
    private InteriorPlan OutInTheOpen(InteriorPlan plan, BuildingInfo b)
    {
        if (!Buried(plan.Frame, b.Id)) return plan;
        double x = b.Ring.Average(p => p.X), y = b.Ring.Average(p => p.Y);
        var moved = _planner.Plan(b with { Street = Street(x, y) }, frame => Open(frame, b.Id));
        return moved?.Key == plan.Key ? moved : plan;
    }

    // the whole width of the doorway, a step out, stands in another building
    private bool Buried(DoorFrame frame, long building)
    {
        foreach (var u in (ReadOnlySpan<double>)[-0.5, 0, 0.5])
        {
            var at = frame.ToWorld(u, -InteriorPlan.DoorStep);
            if (!InAnother(at.X, at.Y, building)) return false;
        }
        return true;
    }

    // nothing of another building anywhere in the first metres before the door
    private bool Open(DoorFrame frame, long building)
    {
        foreach (var u in (ReadOnlySpan<double>)[-0.5, 0, 0.5])
        foreach (var out_ in (ReadOnlySpan<double>)[0.4, InteriorPlan.DoorStep, 2.5])
        {
            var at = frame.ToWorld(u, -out_);
            if (InAnother(at.X, at.Y, building)) return false;
        }
        return true;
    }

    private bool InAnother(double x, double y, long building)
    {
        // by the centres of the buildings: two cells reaches the largest ones
        for (var cx = Cell(x) - 2; cx <= Cell(x) + 2; cx++)
        for (var cy = Cell(y) - 2; cy <= Cell(y) + 2; cy++)
        {
            if (!_cells.TryGetValue((cx, cy), out var list)) continue;
            foreach (var id in list)
                if (id != building && Inside(_buildings[id].Ring, x, y)) return true;
        }
        return false;
    }

    private static bool Inside(IReadOnlyList<(double X, double Y)> ring, double x, double y)
    {
        var inside = false;
        for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
            if (ring[i].Y > y != ring[j].Y > y && x < (ring[j].X - ring[i].X) * (y - ring[i].Y) / (ring[j].Y - ring[i].Y) + ring[i].X) inside = !inside;
        return inside;
    }

    private readonly Dictionary<long, (BakedFront Front, WindowFront Look)?> _fronts = [];

    /// <summary>
    /// What is behind the windows of a building, from the same source as its plan but without planning or decoding its
    /// rooms: null when nobody can go in (the shader keeps its own picture there). Light is that of the hour.
    /// </summary>
    public (BakedFront Front, WindowFront Look)? WindowsOf(long building)
    {
        if (_fronts.TryGetValue(building, out var known)) return known;
        if (!_buildings.TryGetValue(building, out var b)) return null;
        double x = b.Ring.Average(p => p.X), y = b.Ring.Average(p => p.Y);
        BakedFront? front = null;
        if (Halls.At(x, y) is null)
        {
            if (_baked.Contains(building)) front = Baked!.Front(building);
            // planned rooms: the kind is enough, the door only says where the ground floor is
            else if (_planner.KindOf(b) is var (kind, variant))
            {
                var palette = _planner.PaletteOf(kind, variant);
                front = new BakedFront(new DoorFrame(x, y, 1, 0, 0, -1), [], kind, variant, InteriorPlanner.SeedOf(b.Id),
                    Colour(palette?.Wall), Colour(palette?.Accent));
            }
        }
        (BakedFront, WindowFront)? made = null;
        if (front is not null && WindowRooms.Of(front.Kind, front.Variant) is var (room, style) && room != WindowRoom.Unknown)
            made = (front, new WindowFront(room, style, WindowLight.Hour, front.Wall, front.Accent, WindowRooms.WholeBuilding(room, style)));
        return _fronts[building] = made;
    }

    private static int Colour(string? hex) => hex is null ? 0 : InteriorFurnishing.Hex(hex);

    /// <summary>The buildings of the read tiles whose centre lies within reach of a point.</summary>
    public void Around(double x, double y, double reach, List<long> found)
    {
        Ensure(x, y);
        found.Clear();
        for (var cx = Cell(x - reach); cx <= Cell(x + reach); cx++)
        for (var cy = Cell(y - reach); cy <= Cell(y + reach); cy++)
            if (_cells.TryGetValue((cx, cy), out var list)) found.AddRange(list);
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
