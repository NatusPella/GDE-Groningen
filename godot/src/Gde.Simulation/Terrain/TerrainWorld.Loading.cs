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
    private readonly Dictionary<(int, int), TerrainRaster?> _rasters = [];
    private readonly Dictionary<(int, int), Task<TerrainTile?>> _coming = [];
    private readonly List<(int, int)> _drop = [];
    private Point[] _stations = [];
    private (int, int)? _whole;

    public int LoadedTiles { get; private set; }

    /// <summary>How many tiles have their road profiles held; bounded by the loaded tiles and their neighbours after a trim.</summary>
    public int ProfiledTiles
    {
        get { lock (_profiles) return _profiles.Count; }
    }

    /// <summary>A world without tiles of its own; fill it with <see cref="Add"/>.</summary>
    public TerrainWorld() { }

    /// <summary>Reads only the index (and the fuel stations of the province); tiles load on first use.</summary>
    public static TerrainWorld Open(string worldDirectory)
    {
        var world = new TerrainWorld();
        world.AddIndex(worldDirectory, "index.json");
        var facilities = Path.Combine(worldDirectory, "facilities.json");
        if (File.Exists(facilities)) world._stations = FuelStations.Read(facilities);
        return world;
    }

    private void AddIndex(string worldDirectory, string file)
    {
        using var index = JsonDocument.Parse(File.ReadAllText(Path.Combine(worldDirectory, file)));
        var root = index.RootElement;
        var packs = root.GetProperty("packs");
        foreach (var tile in root.GetProperty("tiles").EnumerateObject())
        {
            var v = tile.Value;
            var pack = Path.Combine(worldDirectory, packs.GetProperty(v.GetProperty("pack").GetString()!).GetProperty("file").GetString()!);
            _sources.TryAdd((v.GetProperty("i").GetInt32(), v.GetProperty("j").GetInt32()),
                new(pack, v.GetProperty("off").GetInt64(), v.GetProperty("len").GetInt32(), v.GetProperty("n").TryGetProperty("heights", out _)));
        }
    }

    public static (int I, int J) TileOf(double x, double y) => ((int)Math.Floor((x - GridX0) / TileM), (int)Math.Floor((y - GridY0) / TileM));

    /// <summary>
    /// Reads and builds a tile without adding it, or null where there is none. Safe on a worker thread; hand the result to
    /// <see cref="Add"/> on the simulation thread.
    /// </summary>
    public TerrainTile? Read(int i, int j)
    {
        if (!_sources.TryGetValue((i, j), out var source)) return null;
        var tables = ReadTables(source, TileSections, out var raster);
        // the profile of a road can be stored in a neighbouring tile
        var profiles = TerrainTile.ReadProfiles(tables);
        lock (_profiles) _profiles[(i, j)] = new(profiles);
        for (var x = i - 1; x <= i + 1; x++)
        for (var y = j - 1; y <= j + 1; y++)
            foreach (var (gid, profile) in ProfilesOf(x, y))
                profiles[gid] = profile;
        return TerrainTile.Build(i, j, tables, raster, profiles, (x, y) =>
        {
            var at = TileOf(x, y);
            return (at == (i, j) ? raster : RasterOf(at.I, at.J))?.Sample(x, y) ?? 0;
        });
    }

    // only for the few roads that run on over the border of a tile
    private TerrainRaster? RasterOf(int i, int j)
    {
        lock (_profiles)
            if (_rasters.TryGetValue((i, j), out var known)) return known;
        TerrainRaster? raster = null;
        if (_sources.TryGetValue((i, j), out var source)) ReadTables(source, Gdt.RasterSection, out raster);
        lock (_profiles) _rasters[(i, j)] = raster;
        return raster;
    }

    /// <summary>True when the tile is in, or there is none to load. For whoever streams tiles in the background.</summary>
    public bool IsLoaded(int i, int j) => _tiles.ContainsKey((i, j)) || !_sources.ContainsKey((i, j));

    /// <summary>How many tiles asked for with <see cref="Request"/> are not in yet.</summary>
    public int Requested => _coming.Count;

    /// <summary>
    /// Starts reading a tile on a worker, ahead of the query that needs it. A query that comes before it is in waits for this
    /// read instead of doing it again. On the simulation thread.
    /// </summary>
    public void Request(int i, int j)
    {
        if (!IsLoaded(i, j) && !_coming.ContainsKey((i, j))) _coming.Add((i, j), ReadAside(i, j));
    }

    /// <summary>Takes in what has been read since the last call. On the simulation thread.</summary>
    public void TakeRequested()
    {
        foreach (var (key, read) in _coming)
        {
            if (!read.IsCompleted) continue;
            if (!_tiles.ContainsKey(key)) Keep(key.Item1, key.Item2, read.GetAwaiter().GetResult());
            _coming.Remove(key);
        }
    }

    /// <summary>
    /// True when a query around the point will not have to read from disk; otherwise what is missing is started on workers.
    /// For what is only drawn: it asks first and skips a frame rather than wait.
    /// </summary>
    public bool Ready(double x, double y)
    {
        var (i, j) = TileOf(x, y);
        var ready = true;
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
        {
            if (IsLoaded(a, b)) continue;
            Request(a, b);
            ready = false;
        }
        return ready;
    }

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
        Need(i, j);
    }

    /// <summary>
    /// Drops the tiles farther than radius (at least 2000 m) from every point that is kept, except the block a query
    /// takes around each of the <paramref name="blocks"/>.
    /// </summary>
    public void Trim(ReadOnlySpan<WorldPos> keep, double radius = 2500, ReadOnlySpan<WorldPos> blocks = default)
    {
        radius = Math.Max(radius, 2 * TileM);
        _drop.Clear();
        foreach (var (key, _) in _tiles)
        {
            var near = false;
            foreach (var p in keep)
                near |= Math.Abs(GridX0 + (key.Item1 + 0.5) * TileM - p.X) <= radius && Math.Abs(GridY0 + (key.Item2 + 0.5) * TileM - p.Y) <= radius;
            foreach (var p in blocks)
            {
                var (i, j) = TileOf(p.X, p.Y);
                near |= Math.Abs(key.Item1 - i) <= 1 && Math.Abs(key.Item2 - j) <= 1;
            }
            if (!near) _drop.Add(key);
        }
        _whole = null;
        foreach (var key in _drop)
            if (_tiles.Remove(key, out var tile) && tile is not null) LoadedTiles--;
        TrimProfiles();
    }

    // only the profiles a kept tile could be built from again stay; a read under way just reads them anew
    private void TrimProfiles()
    {
        lock (_profiles)
        {
            _rasters.Clear();
            foreach (var key in _profiles.Keys)
            {
                var used = false;
                for (var i = key.Item1 - 1; i <= key.Item1 + 1; i++)
                for (var j = key.Item2 - 1; j <= key.Item2 + 1; j++)
                    used |= _tiles.ContainsKey((i, j));
                if (!used) _profiles.Remove(key);
            }
        }
    }

    private TerrainTile? Tile(int i, int j)
    {
        if (_tiles.TryGetValue((i, j), out var tile)) return tile;
        tile = _sources.ContainsKey((i, j)) ? Reading(i, j).GetAwaiter().GetResult() : null;
        Keep(i, j, tile);
        return tile;
    }

    private void Keep(int i, int j, TerrainTile? tile)
    {
        _tiles[(i, j)] = tile;
        if (tile is not null) LoadedTiles++;
    }

    // parsing on a worker keeps the garbage off the simulation thread; the answer is the same
    private Task<TerrainTile?> ReadAside(int i, int j) => Task.Run(() => Read(i, j));

    // the read under way, or a new one
    private Task<TerrainTile?> Reading(int i, int j) => _coming.Remove((i, j), out var read) ? read : ReadAside(i, j);

    /// <summary>
    /// Loads at once what is still missing of the block around a tile that a query is about to walk through:
    /// side by side the wait is that of one tile, not of nine.
    /// </summary>
    private void Need(int i, int j)
    {
        if (_whole == (i, j)) return;
        List<(int I, int J, Task<TerrainTile?> Read)>? reads = null;
        for (var a = i - 1; a <= i + 1; a++)
        for (var b = j - 1; b <= j + 1; b++)
            if (!_tiles.ContainsKey((a, b)) && _sources.ContainsKey((a, b)))
                (reads ??= []).Add((a, b, Reading(a, b)));
        var t1 = System.Diagnostics.Stopwatch.GetTimestamp(); var cold = reads?.Count(r => !r.Read.IsCompleted) ?? 0; var fly = _coming.Count;
        if (reads is not null)
            foreach (var (a, b, read) in reads)
                Keep(a, b, read.GetAwaiter().GetResult());
        if (reads is not null) Console.WriteLine($"DBG need {i},{j} tiles={reads.Count} unfinished={cold} otherInFlight={fly} {System.Diagnostics.Stopwatch.GetElapsedTime(t1).TotalMilliseconds:F1} ms");
        _whole = (i, j);
    }

    private Dictionary<long, RoadProfile> ProfilesOf(int i, int j)
    {
        lock (_profiles)
            if (_profiles.TryGetValue((i, j), out var known)) return known;
        var result = _sources.TryGetValue((i, j), out var source) && source.Heights ? TerrainTile.ReadProfiles(ReadTables(source, Gdt.Section(TerrainTile.Heights), out _)) : [];
        lock (_profiles) _profiles[(i, j)] = result;
        return result;
    }

    // trees, street furniture and the road network are not part of the ground
    private static readonly long TileSections = Gdt.RasterSection | Gdt.Section(TerrainTile.Buildings) | Gdt.Section(TerrainTile.Roads)
        | Gdt.Section(TerrainTile.Water) | Gdt.Section(TerrainTile.Green) | Gdt.Section(TerrainTile.Passages)
        | Gdt.Section(TerrainTile.Heights) | Gdt.Section(TerrainTile.Pois) | Gdt.Section(TerrainTile.Parcels)
        | Gdt.Section(TerrainTile.Furniture);

    private static Dictionary<int, Table> ReadTables(Source source, long sections, out TerrainRaster? raster)
    {
        var blob = new byte[source.Length];
        using (var f = File.OpenRead(source.Pack))
        {
            f.Position = source.Offset;
            f.ReadExactly(blob);
        }
        return Gdt.ReadTile(blob, out raster, sections);
    }
}
