using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

internal sealed record TileInfo(string Key, int I, int J, string Pack, long Offset, int Length);

/// <summary>A built world directory: index.json and the .gdp packs with the tile blobs.</summary>
internal sealed class Source
{
    private readonly string _directory;
    public List<TileInfo> Tiles { get; } = [];
    public HashSet<string> City { get; } = [];
    public long BuildingsInIndex { get; private set; }
    private readonly Dictionary<string, long> _buildings = [];

    public Source(string directory)
    {
        _directory = directory;
        using var index = JsonDocument.Parse(File.ReadAllText(Path.Combine(directory, "index.json")));
        var root = index.RootElement;
        var packs = root.GetProperty("packs");
        foreach (var key in root.GetProperty("cityTiles").EnumerateArray()) City.Add(key.GetString()!);
        foreach (var t in root.GetProperty("tiles").EnumerateObject())
        {
            var v = t.Value;
            Tiles.Add(new TileInfo(t.Name, v.GetProperty("i").GetInt32(), v.GetProperty("j").GetInt32(),
                packs.GetProperty(v.GetProperty("pack").GetString()!).GetProperty("file").GetString()!,
                v.GetProperty("off").GetInt64(), v.GetProperty("len").GetInt32()));
            if (v.GetProperty("n").TryGetProperty("buildings", out var n)) _buildings[t.Name] = n.GetInt64();
        }
    }

    public long ExpectedBuildings(IEnumerable<TileInfo> tiles) => tiles.Sum(t => _buildings.GetValueOrDefault(t.Key));

    public Dictionary<int, Table> Read(TileInfo tile, out TerrainRaster? terrain)
    {
        var blob = new byte[tile.Length];
        using (var f = File.OpenRead(Path.Combine(_directory, tile.Pack)))
        {
            f.Position = tile.Offset;
            f.ReadExactly(blob);
        }
        return Gdt.ReadTile(blob, out terrain);
    }

    /// <summary>Height profiles of all roads by road id (section HEIGHTS): a road can be drawn in another tile than its profile is stored in.</summary>
    public Dictionary<long, Profile> Heights(IEnumerable<TileInfo> tiles)
    {
        const int section = 10;
        var result = new Dictionary<long, Profile>();
        foreach (var tile in tiles)
        {
            if (!Read(tile, out _).TryGetValue(section, out var t)) continue;
            for (var r = 0; r < t.Rows; r++)
                if (t.Get("z", r) is double[] z)
                    result[(long)t.Number("gid", r, -1)] = new Profile(z, t.Get("st", r) as double[] ?? []);
        }
        return result;
    }
}

/// <summary>Height per vertex in metres above street level, structure per segment (roadprofile.js STRUCT).</summary>
internal sealed record Profile(double[] Z, double[] Structure)
{
    public const int Ground = 0, Deck = 1, Embankment = 2, Cutting = 3, Tunnel = 4;
}
