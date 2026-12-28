using System.Collections.Concurrent;
using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

internal sealed record Blob(string Pack, long Offset, int Length);

/// <summary>A tile to bake: one blob, or for a city tile with a province overlay two.</summary>
internal sealed record TileInfo(string Key, int I, int J, Blob Main, bool City)
{
    public Blob? Overlay { get; set; }
}

/// <summary>A built world directory: index.json (the city), index-provincie.json (the rest) and the .gdp packs with the tile blobs.</summary>
internal sealed class Source
{
    private readonly string _directory;
    private readonly Dictionary<(int, int), TileInfo> _tiles = [];
    private long _buildings;
    public IReadOnlyCollection<TileInfo> Tiles { get; private set; } = [];
    public long ExpectedBuildings => _buildings;

    public Source(string directory, bool province)
    {
        _directory = directory;
        Add("index.json", province);
        if (province) Add("index-provincie.json", province);
        Tiles = _tiles.Values.OrderBy(t => t.J).ThenBy(t => t.I).ToList();
    }

    // the city comes first; a province tile on the same place is its overlay (the part the city data leaves empty)
    private void Add(string file, bool all)
    {
        using var index = JsonDocument.Parse(File.ReadAllText(Path.Combine(_directory, file)));
        var root = index.RootElement;
        var packs = root.GetProperty("packs");
        var city = root.TryGetProperty("cityTiles", out var keys) ? keys.EnumerateArray().Select(k => k.GetString()!).ToHashSet() : null;
        foreach (var t in root.GetProperty("tiles").EnumerateObject())
        {
            if (!all && city?.Contains(t.Name) != true) continue;
            var v = t.Value;
            var blob = new Blob(packs.GetProperty(v.GetProperty("pack").GetString()!).GetProperty("file").GetString()!,
                v.GetProperty("off").GetInt64(), v.GetProperty("len").GetInt32());
            var at = (v.GetProperty("i").GetInt32(), v.GetProperty("j").GetInt32());
            if (v.GetProperty("n").TryGetProperty("buildings", out var n)) _buildings += n.GetInt64();
            if (_tiles.TryGetValue(at, out var present)) present.Overlay = blob;
            else _tiles[at] = new TileInfo(t.Name, at.Item1, at.Item2, blob, city is not null);
        }
    }

    /// <summary>A named BLOB section of the tile, from the city data or else its overlay.</summary>
    public byte[]? Section(TileInfo tile, string name) =>
        Gdt.ReadBlob(Bytes(tile.Main), name) ?? (tile.Overlay is null ? null : Gdt.ReadBlob(Bytes(tile.Overlay), name));

    private Dictionary<int, Table> Read(Blob blob, out TerrainRaster? terrain) => Gdt.ReadTile(Bytes(blob), out terrain);

    private byte[] Bytes(Blob blob)
    {
        var bytes = new byte[blob.Length];
        using (var f = File.OpenRead(Path.Combine(_directory, blob.Pack)))
        {
            f.Position = blob.Offset;
            f.ReadExactly(bytes);
        }
        return bytes;
    }

    public Dictionary<int, Table> Read(TileInfo tile, out TerrainRaster? terrain)
    {
        var tables = Read(tile.Main, out terrain);
        if (tile.Overlay is null) return tables;
        foreach (var (section, table) in Read(tile.Overlay, out var other))
        {
            tables[section] = tables.TryGetValue(section, out var mine) ? mine.Concat(table) : table;
            terrain ??= other;
        }
        return tables;
    }

    /// <summary>Height profiles of all roads by road id (section HEIGHTS): a road can be drawn in another tile than its profile is stored in.</summary>
    public (IReadOnlyDictionary<long, Profile> Heights, IReadOnlyDictionary<(int, int), TerrainRaster> Rasters) Heights(IEnumerable<TileInfo> tiles)
    {
        const int section = 10;
        var result = new ConcurrentDictionary<long, Profile>();
        var rasters = new ConcurrentDictionary<(int, int), TerrainRaster>();
        Parallel.ForEach(tiles.SelectMany(tile => new[] { (tile, blob: tile.Main), (tile, blob: tile.Overlay) }).Where(b => b.blob is not null), pair =>
        {
            var tables = Read(pair.blob!, out var raster);
            // the city's raster first, as when the tile is baked
            if (raster is not null)
            {
                if (pair.blob == pair.tile.Main) rasters[(pair.tile.I, pair.tile.J)] = raster;
                else rasters.TryAdd((pair.tile.I, pair.tile.J), raster);
            }
            if (!tables.TryGetValue(section, out var t)) return;
            for (var r = 0; r < t.Rows; r++)
                if (t.Get("z", r) is double[] z)
                    result[(long)t.Number("gid", r, -1)] = new Profile(z, t.Get("st", r) as double[] ?? []);
        });
        return (result, rasters);
    }
}

/// <summary>Height per vertex in metres above street level, structure per segment (roadprofile.js STRUCT).</summary>
internal sealed record Profile(double[] Z, double[] Structure)
{
    public const int Ground = 0, Deck = 1, Embankment = 2, Cutting = 3, Tunnel = 4;
}
