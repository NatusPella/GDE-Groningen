using System.Text.Json;
using Gde.World;

namespace Gde.Breakables;

/// <summary>One piece of street furniture that can be hit: a capsule standing at height Z.</summary>
public readonly record struct Prop(long Key, InstanceKind Kind, PropClass Class, double X, double Y, double Z, double Hx, double Hy)
{
    public static long KeyOf(InstanceKind kind, double x, double y) =>
        (long)kind << 56 | ((long)Math.Round(x * 10) & 0xFFFFFFF) << 28 | ((long)Math.Round(y * 10) & 0xFFFFFFF);

    /// <summary>From a baked instance at world position (x, y); null when this kind cannot be hit.</summary>
    public static Prop? From(InstanceKind kind, double x, double y, in Instance item)
    {
        var c = TreeSpecies.Of(kind) is null ? PropTable.Of(kind) : PropTable.Tree(x, y, item.Scale);
        if (c is null) return null;
        // the scale of a fence is its length factor; the long side of a bench, bike or fence runs along the model's X
        var half = kind is InstanceKind.PicketFence or InstanceKind.SiteFence or InstanceKind.IndustrialFence or InstanceKind.BikeRack or InstanceKind.GardenHedge
            or InstanceKind.MappedFence or InstanceKind.MappedHedge or InstanceKind.GuardRail or InstanceKind.NoiseWall
            ? c.Half * Math.Clamp(item.Scale, 0.1f, 40) : c.Half;
        return new Prop(KeyOf(kind, x, y), kind, c, x, y, item.Y, Math.Cos(item.Yaw) * half, -Math.Sin(item.Yaw) * half);
    }
}

/// <summary>
/// The furniture round the players, for the simulation: read from the same baked tiles the picture comes from, on a
/// worker thread. Without baked tiles (no directory) nothing can be knocked over.
/// </summary>
public sealed class PropField
{
    private const double Cell = 8, Margin = 150, TileSize = 1000, OriginX = 330, OriginY = 75;

    private readonly Dictionary<(int, int), List<Prop>> _grid = [];
    private readonly HashSet<(int, int)> _tiles = [];
    private readonly Dictionary<(int, int), Task<(List<Prop> Props, List<Point> Furniture)>> _reading = [];
    private readonly Dictionary<(int, int), List<Point>> _furniture = [];
    // pieces put in while playing; the rest is as baked, the same on every computer
    private readonly HashSet<long> _made = [];
    private Dictionary<(int, int), string> _files = [];

    public void Open(string bakedDirectory)
    {
        var path = Path.Combine(bakedDirectory, "manifest.json");
        if (!File.Exists(path)) return;
        var manifest = JsonSerializer.Deserialize<BakedManifest>(File.ReadAllText(path));
        if (manifest is null) return;
        _files = manifest.Tiles.ToDictionary(t => (t.I, t.J), t => Path.Combine(bakedDirectory, t.Key + ".gtl"));
    }

    /// <summary>A piece that is not in the tiles (a camera post, the things of an event): length is half its long side.</summary>
    public static Prop Made(InstanceKind kind, PropClass c, double x, double y, double z, double yaw) =>
        new(Prop.KeyOf(kind, x, y), kind, c, x, y, z, Math.Cos(yaw) * c.Half, -Math.Sin(yaw) * c.Half);

    public bool Has(in Prop prop)
    {
        var key = prop.Key;
        return _grid.TryGetValue(CellOf(prop.X, prop.Y), out var list) && list.Any(p => p.Key == key);
    }

    public void Remove(in Prop prop)
    {
        if (!_grid.TryGetValue(CellOf(prop.X, prop.Y), out var list)) return;
        var key = prop.Key;
        list.RemoveAll(p => p.Key == key);
    }

    private static (int, int) CellOf(double x, double y) => ((int)Math.Floor(x / Cell), (int)Math.Floor(y / Cell));

    public void Add(in Prop prop)
    {
        _made.Add(prop.Key);
        Put(prop);
    }

    private void Put(in Prop prop)
    {
        var key = CellOf(prop.X, prop.Y);
        if (!_grid.TryGetValue(key, out var list)) _grid[key] = list = [];
        list.Add(prop);
    }

    /// <summary>Makes sure the tiles round a spot are (being) read.</summary>
    public void Want(double x, double y)
    {
        if (_files.Count == 0) return;
        for (var i = (int)Math.Floor((x - Margin - OriginX) / TileSize); i <= (int)Math.Floor((x + Margin - OriginX) / TileSize); i++)
        for (var j = (int)Math.Floor((y - Margin - OriginY) / TileSize); j <= (int)Math.Floor((y + Margin - OriginY) / TileSize); j++)
        {
            if (_tiles.Contains((i, j)) || _reading.ContainsKey((i, j)) || !_files.TryGetValue((i, j), out var file)) continue;
            double ox = OriginX + TileSize * i, oy = OriginY + TileSize * j;
            _reading[(i, j)] = Task.Run(() => Read(file, ox, oy));
        }
    }

    /// <summary>Takes in the tiles that were read since the last call.</summary>
    public void Collect()
    {
        if (_reading.Count == 0) return;
        foreach (var (tile, task) in _reading)
        {
            if (!task.IsCompleted) continue;
            if (task.IsCompletedSuccessfully)
            {
                foreach (var prop in task.Result.Props) Put(prop);
                _furniture[tile] = task.Result.Furniture;
            }
            _tiles.Add(tile);
            _reading.Remove(tile);
        }
    }

    /// <summary>Whether every tile within reach of the point has been read; asks for them when not.</summary>
    public bool Loaded(double x, double y, double reach)
    {
        Want(x, y);
        Collect();
        for (var i = (int)Math.Floor((x - reach - OriginX) / TileSize); i <= (int)Math.Floor((x + reach - OriginX) / TileSize); i++)
        for (var j = (int)Math.Floor((y - reach - OriginY) / TileSize); j <= (int)Math.Floor((y + reach - OriginY) / TileSize); j++)
            if (_files.ContainsKey((i, j)) && !_tiles.Contains((i, j))) return false;
        return true;
    }

    /// <summary>As <see cref="Near"/>, but only what was baked: what every computer has, however long it has been playing.</summary>
    public void BakedNear(double x, double y, double reach, List<Prop> into)
    {
        Near(x, y, reach, into);
        into.RemoveAll(p => _made.Contains(p.Key));
    }

    /// <summary>Where the terraces of a read tile have their tables and parasols, as baked; null while not read.</summary>
    public IReadOnlyList<Point>? Furniture((int, int) tile) => _furniture.GetValueOrDefault(tile);

    private static (List<Prop>, List<Point>) Read(string file, double originX, double originY)
    {
        var props = new List<Prop>();
        var furniture = new List<Point>();
        foreach (var cell in BakedTileFile.Cells(file))
        {
            foreach (var (kind, items) in cell.Instances)
            foreach (var item in items)
            {
                if (Clearance.Blocks(kind, originX + item.X, originY + item.Z)) continue;
                if (kind is InstanceKind.CafeTable or InstanceKind.Parasol) furniture.Add(new Point(originX + item.X, originY + item.Z));
                if (Prop.From(kind, originX + item.X, originY + item.Z, item) is { } prop) props.Add(prop);
            }
            // only the instances are wanted; the lists of the meshes go back to the reader
            BakedTileFile.Recycle(cell);
        }
        return (props, furniture);
    }

    /// <summary>The nearest tree or bus shelter to stand under.</summary>
    public bool Cover(double x, double y, double reach, out double cx, out double cy)
    {
        (cx, cy) = (x, y);
        var best = reach * reach;
        var found = false;
        var (i0, j0) = CellOf(x - reach, y - reach);
        var (i1, j1) = CellOf(x + reach, y + reach);
        for (var i = i0; i <= i1; i++)
        for (var j = j0; j <= j1; j++)
        {
            if (!_grid.TryGetValue((i, j), out var list)) continue;
            foreach (var p in list)
            {
                var d = (p.X - x) * (p.X - x) + (p.Y - y) * (p.Y - y);
                if (d >= best || !GivesCover(p.Kind)) continue;
                (best, cx, cy, found) = (d, p.X, p.Y, true);
            }
        }
        return found;
    }

    private static bool GivesCover(InstanceKind kind) => kind is InstanceKind.Tree or InstanceKind.Shelter or InstanceKind.Willow
        or InstanceKind.Plane or InstanceKind.Oak or InstanceKind.Beech or InstanceKind.Ash or InstanceKind.Maple or InstanceKind.Chestnut
        or InstanceKind.Alder or InstanceKind.Birch;

    /// <summary>Appends the props whose middle lies within reach of the point.</summary>
    public void Near(double x, double y, double reach, List<Prop> into)
    {
        // the longest capsules reach a few metres past their middle
        var (i0, j0) = CellOf(x - reach - 4, y - reach - 4);
        var (i1, j1) = CellOf(x + reach + 4, y + reach + 4);
        for (var i = i0; i <= i1; i++)
        for (var j = j0; j <= j1; j++)
            if (_grid.TryGetValue((i, j), out var list)) into.AddRange(list);
    }
}
