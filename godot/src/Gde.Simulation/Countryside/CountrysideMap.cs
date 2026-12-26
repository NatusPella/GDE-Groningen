using System.Text.Json;
using Gde.World;

namespace Gde.Countryside;

public enum ParcelUse : byte { Field, Meadow, Orchard }

/// <summary>One land-use parcel (tile section PARCELS). Id is stable across runs and machines.</summary>
public sealed class Parcel
{
    public Parcel(Point[] ring, ParcelUse use)
    {
        Ring = ring;
        Use = use;
        (MinX, MinY, MaxX, MaxY) = (double.MaxValue, double.MaxValue, double.MinValue, double.MinValue);
        double area = 0, cx = 0, cy = 0;
        for (var i = 0; i < ring.Length; i++)
        {
            Point a = ring[i], b = ring[(i + 1) % ring.Length];
            var cross = a.X * b.Y - b.X * a.Y;
            area += cross;
            cx += (a.X + b.X) * cross;
            cy += (a.Y + b.Y) * cross;
            (MinX, MinY, MaxX, MaxY) = (Math.Min(MinX, a.X), Math.Min(MinY, a.Y), Math.Max(MaxX, a.X), Math.Max(MaxY, a.Y));
        }
        Area = Math.Abs(area) / 2;
        (CentreX, CentreY) = Math.Abs(area) > 1e-6 ? (cx / (3 * area), cy / (3 * area)) : (MinX, MinY);
        Id = (long)Hash((ulong)(long)Math.Round(MinX * 100), (ulong)(long)Math.Round(MinY * 100) ^ (ulong)ring.Length << 40) & long.MaxValue;
    }

    public Point[] Ring { get; }
    public ParcelUse Use { get; }
    public long Id { get; }
    public double Area { get; }
    public double CentreX { get; }
    public double CentreY { get; }
    public double MinX { get; }
    public double MinY { get; }
    public double MaxX { get; }
    public double MaxY { get; }

    public static ulong Hash(ulong a, ulong b)
    {
        var x = a * 0x9E3779B97F4A7C15 ^ (b + 0x6A09E667F3BCC909);
        x = (x ^ x >> 30) * 0xBF58476D1CE4E5B9;
        x = (x ^ x >> 27) * 0x94D049BB133111EB;
        return x ^ x >> 31;
    }

    public bool Contains(double x, double y) => x >= MinX && x <= MaxX && y >= MinY && y <= MaxY && InRing(Ring, x, y);

    public static bool InRing(Point[] ring, double x, double y)
    {
        var inside = false;
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
            if (ring[i].Y > y != ring[j].Y > y && x < (ring[j].X - ring[i].X) * (y - ring[i].Y) / (ring[j].Y - ring[i].Y) + ring[i].X)
                inside = !inside;
        return inside;
    }
}

/// <summary>What the countryside needs of one world tile of 1 km.</summary>
public sealed class CountryTile
{
    public List<Parcel> Parcels { get; } = [];
    public List<Point[]> Water { get; } = [];
    /// <summary>First corner of every building: enough to tell village, yard and open land apart.</summary>
    public List<Point> Buildings { get; } = [];
}

public interface ICountrysideMap
{
    /// <summary>The tile (i, j) with origin (330 + 1000 i, 75 + 1000 j), or null when the world has none there.</summary>
    CountryTile? Read(int i, int j);
}

/// <summary>Reads tiles on demand from a built world (index json plus packs).</summary>
public sealed class WorldCountrysideMap : ICountrysideMap
{
    private readonly record struct Entry(string File, long Offset, int Length);

    private readonly Dictionary<(int, int), Entry> _entries = [];

    public static WorldCountrysideMap Load(string directory, string index = "index.json")
    {
        using var document = JsonDocument.Parse(File.ReadAllText(Path.Combine(directory, index)));
        var root = document.RootElement;
        var packs = root.GetProperty("packs").EnumerateObject().ToDictionary(p => p.Name, p => Path.Combine(directory, p.Value.GetProperty("file").GetString()!));
        var map = new WorldCountrysideMap();
        foreach (var tile in root.GetProperty("tiles").EnumerateObject())
        {
            var v = tile.Value;
            map._entries[(v.GetProperty("i").GetInt32(), v.GetProperty("j").GetInt32())] =
                new(packs[v.GetProperty("pack").GetString()!], v.GetProperty("off").GetInt64(), v.GetProperty("len").GetInt32());
        }
        return map;
    }

    public int TileCount => _entries.Count;

    public CountryTile? Read(int i, int j)
    {
        if (!_entries.TryGetValue((i, j), out var entry)) return null;
        var blob = new byte[entry.Length];
        using (var file = File.OpenRead(entry.File))
        {
            file.Position = entry.Offset;
            file.ReadExactly(blob);
        }
        return Parse(Gdt.ReadTile(blob));
    }

    public static CountryTile Parse(Dictionary<int, Table> sections)
    {
        var tile = new CountryTile();
        // section 16 is PARCELS (game/js/gdt.js)
        if (sections.TryGetValue(16, out var parcels))
            for (var r = 0; r < parcels.Rows; r++)
            {
                var ring = parcels.Points("pts", r);
                if (ring.Length < 3) continue;
                var use = parcels.Text("use", r) switch { "akker" => ParcelUse.Field, "boomgaard" => ParcelUse.Orchard, _ => ParcelUse.Meadow };
                tile.Parcels.Add(new Parcel(ring, use));
            }
        if (sections.TryGetValue(Gdt.Water, out var water))
            for (var r = 0; r < water.Rows; r++)
                if (water.Points("pts", r) is { Length: >= 3 } ring) tile.Water.Add(ring);
        if (sections.TryGetValue(Gdt.Buildings, out var buildings))
            for (var r = 0; r < buildings.Rows; r++)
                if (buildings.Points("pts", r) is { Length: > 0 } ring) tile.Buildings.Add(ring[0]);
        return tile;
    }
}
