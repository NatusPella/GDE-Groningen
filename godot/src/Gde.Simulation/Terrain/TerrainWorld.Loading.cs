using System.Text.Json;
using Gde.Core;
using Gde.World;

namespace Gde.Terrain;

public sealed partial class TerrainWorld
{
    private const double TileM = 1000, GridX0 = 330, GridY0 = 75;

    private readonly record struct Source(string Pack, long Offset, int Length, bool Heights);

    private readonly Dictionary<(int, int), Source> _sources = [];
    private readonly Dictionary<(int, int), TerrainTile?> _tiles = [];
    private readonly Dictionary<(int, int), Dictionary<long, RoadProfile>> _profiles = [];
    private readonly List<(int, int)> _drop = [];
    private Point[] _stations = [];

    public int LoadedTiles { get; private set; }

    /// <summary>A world without tiles of its own; fill it with <see cref="Add"/>.</summary>
    public TerrainWorld() { }

    /// <summary>Reads only the index (and the fuel stations of the province); tiles load on first use.</summary>
    public static TerrainWorld Open(string worldDirectory)
    {
        var world = new TerrainWorld();
        using var index = JsonDocument.Parse(File.ReadAllText(Path.Combine(worldDirectory, "index.json")));
        var root = index.RootElement;
        var packs = root.GetProperty("packs");
        foreach (var tile in root.GetProperty("tiles").EnumerateObject())
        {
            var v = tile.Value;
            var pack = Path.Combine(worldDirectory, packs.GetProperty(v.GetProperty("pack").GetString()!).GetProperty("file").GetString()!);
            world._sources[(v.GetProperty("i").GetInt32(), v.GetProperty("j").GetInt32())] =
                new(pack, v.GetProperty("off").GetInt64(), v.GetProperty("len").GetInt32(),
                    v.GetProperty("n").TryGetProperty("heights", out _));
        }
        var facilities = Path.Combine(worldDirectory, "..", "facilities.json");
        if (File.Exists(facilities)) world._stations = FuelStations.Read(facilities);
        return world;
    }

    public static (int I, int J) TileOf(double x, double y) => ((int)Math.Floor((x - GridX0) / TileM), (int)Math.Floor((y - GridY0) / TileM));

    /// <summary>
    /// Reads and builds a tile without adding it, or null where there is none. Safe on a worker thread; hand the result to
    /// <see cref="Add"/> on the simulation thread.
    /// </summary>
    public TerrainTile? Read(int i, int j)
    {
        if (!_sources.TryGetValue((i, j), out var source)) return null;
        var tables = ReadTables(source, out var raster);
        // the profile of a road can be stored in a neighbouring tile
        var profiles = TerrainTile.ReadProfiles(tables);
        lock (_profiles) _profiles[(i, j)] = new(profiles);
        for (var x = i - 1; x <= i + 1; x++)
        for (var y = j - 1; y <= j + 1; y++)
            foreach (var (gid, profile) in ProfilesOf(x, y))
                profiles[gid] = profile;
        return TerrainTile.Build(i, j, tables, raster, profiles);
    }

    /// <summary>True when the tile is in, or there is none to load. For whoever streams tiles in the background.</summary>
    public bool IsLoaded(int i, int j) => _tiles.ContainsKey((i, j)) || !_sources.ContainsKey((i, j));

    public void Add(TerrainTile tile)
    {
        if (_tiles.GetValueOrDefault((tile.I, tile.J)) is null) LoadedTiles++;
        _tiles[(tile.I, tile.J)] = tile;
    }

    /// <summary>Loads what a query near the point needs, so that it does not happen during a tick.</summary>
    public void Preload(double x, double y)
    {
        var (i, j) = TileOf(x, y);
        // features reach up to a tile beyond their own
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
            Tile(a, b);
    }

    /// <summary>Drops the tiles farther than radius (at least 2000 m) from every point that is kept.</summary>
    public void Trim(ReadOnlySpan<WorldPos> keep, double radius = 2500)
    {
        radius = Math.Max(radius, 2 * TileM);
        _drop.Clear();
        foreach (var (key, _) in _tiles)
        {
            var near = false;
            foreach (var p in keep)
                near |= Math.Abs(GridX0 + (key.Item1 + 0.5) * TileM - p.X) <= radius && Math.Abs(GridY0 + (key.Item2 + 0.5) * TileM - p.Y) <= radius;
            if (!near) _drop.Add(key);
        }
        foreach (var key in _drop)
            if (_tiles.Remove(key, out var tile) && tile is not null) LoadedTiles--;
    }

    private TerrainTile? Tile(int i, int j)
    {
        if (_tiles.TryGetValue((i, j), out var tile)) return tile;
        tile = Read(i, j);
        _tiles[(i, j)] = tile;
        if (tile is not null) LoadedTiles++;
        return tile;
    }

    private Dictionary<long, RoadProfile> ProfilesOf(int i, int j)
    {
        lock (_profiles)
            if (_profiles.TryGetValue((i, j), out var known)) return known;
        var result = _sources.TryGetValue((i, j), out var source) && source.Heights ? TerrainTile.ReadProfiles(ReadTables(source, out _)) : [];
        lock (_profiles) _profiles[(i, j)] = result;
        return result;
    }

    private static Dictionary<int, Table> ReadTables(Source source, out TerrainRaster? raster)
    {
        var blob = new byte[source.Length];
        using (var f = File.OpenRead(source.Pack))
        {
            f.Position = source.Offset;
            f.ReadExactly(blob);
        }
        return Gdt.ReadTile(blob, out raster);
    }
}
