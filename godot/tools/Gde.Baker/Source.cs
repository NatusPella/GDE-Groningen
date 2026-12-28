using System.Collections.Concurrent;
using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

internal sealed record Blob(string Pack, long Offset, int Length);

/// <summary>A tile to bake.</summary>
internal sealed record TileInfo(string Key, int I, int J, Blob Main);

/// <summary>The world: its one index.json (world_export.mjs) and the .gdp packs with the tile blobs.</summary>
internal sealed class Source
{
    private readonly string _directory;
    private long _buildings;
    public IReadOnlyCollection<TileInfo> Tiles { get; }
    public long ExpectedBuildings => _buildings;

    public Source(string directory)
    {
        _directory = directory;
        var tiles = new List<TileInfo>();
        using var index = JsonDocument.Parse(File.ReadAllText(Path.Combine(directory, "index.json")));
        var root = index.RootElement;
        var packs = root.GetProperty("packs");
        foreach (var t in root.GetProperty("tiles").EnumerateObject())
        {
            var v = t.Value;
            var blob = new Blob(packs.GetProperty(v.GetProperty("pack").GetString()!).GetProperty("file").GetString()!,
                v.GetProperty("off").GetInt64(), v.GetProperty("len").GetInt32());
            if (v.GetProperty("n").TryGetProperty("buildings", out var n)) _buildings += n.GetInt64();
            tiles.Add(new TileInfo(t.Name, v.GetProperty("i").GetInt32(), v.GetProperty("j").GetInt32(), blob));
        }
        Tiles = tiles.OrderBy(t => t.J).ThenBy(t => t.I).ToList();
    }

    /// <summary>A named BLOB section of the tile.</summary>
    public byte[]? Section(TileInfo tile, string name) => Gdt.ReadBlob(Bytes(tile.Main), name);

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

    public Dictionary<int, Table> Read(TileInfo tile, out TerrainRaster? terrain) => Read(tile.Main, out terrain);

    /// <summary>Height profiles of all roads by road id (section HEIGHTS): a road can be drawn in another tile than its profile is stored in.</summary>
    public (IReadOnlyDictionary<long, Profile> Heights, IReadOnlyDictionary<(int, int), TerrainRaster> Rasters) Heights(IEnumerable<TileInfo> tiles)
    {
        const int section = 10;
        var result = new ConcurrentDictionary<long, Profile>();
        var rasters = new ConcurrentDictionary<(int, int), TerrainRaster>();
        Parallel.ForEach(tiles, tile =>
        {
            var tables = Read(tile.Main, out var raster);
            if (raster is not null) rasters[(tile.I, tile.J)] = raster;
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
