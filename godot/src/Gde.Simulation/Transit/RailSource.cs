using System.IO.Compression;
using System.Text;
using System.Text.Json;
using Gde.World;

namespace Gde.Transit;

public sealed record RailPiece(Point[] Points, bool Service);

/// <summary>An approach beacon (baken) before a crossing outside town: where, the heading of the road and 1 to 3 stripes.</summary>
public readonly record struct CrossingBeacon(double X, double Y, double Angle, int Stripes);

/// <summary>A road over a level crossing: where, which way it runs (radians) and how wide it is. From and To are how far
/// the rails reach along it from (X, Y); Barrier is "full", "half", "no" or empty (the rule by the road).</summary>
public sealed record CrossingRoad(double X, double Y, double Angle, double Width, string Category, bool OneWay,
    double From = 0, double To = 0, string Barrier = "", bool Light = true, IReadOnlyList<CrossingBeacon>? Beacons = null);

public sealed record CrossingSite(double X, double Y, double RailAngle, IReadOnlyList<CrossingRoad> Roads);

/// <summary>Track, stations and level crossings of a built world: the city layer and the province layer.</summary>
public sealed class RailData
{
    private const int RailSection = 6, MetaSection = 20;

    public List<RailPiece> Pieces { get; } = [];
    public Dictionary<string, Point> Stations { get; } = [];
    public List<CrossingSite> Crossings { get; } = [];

    public static RailData Load(string worldDirectory)
    {
        var data = new RailData();
        var seen = new HashSet<(Point, Point, int)>();
        data.ReadLayer(worldDirectory, "index-provincie.json", seen);
        data.ReadLayer(worldDirectory, "index.json", seen);
        var land = Path.Combine(worldDirectory, "provincie-land.json");
        if (File.Exists(land))
        {
            using var document = JsonDocument.Parse(File.ReadAllText(land));
            data.ReadCrossings(document.RootElement);
        }
        return data;
    }

    private void ReadLayer(string directory, string file, HashSet<(Point, Point, int)> seen)
    {
        var path = Path.Combine(directory, file);
        if (!File.Exists(path)) return;
        using var index = JsonDocument.Parse(File.ReadAllText(path));
        var root = index.RootElement;
        var packs = root.GetProperty("packs");
        byte[] Blob(JsonElement entry)
        {
            using var pack = File.OpenRead(Path.Combine(directory, packs.GetProperty(entry.GetProperty("pack").GetString()!).GetProperty("file").GetString()!));
            var blob = new byte[entry.GetProperty("len").GetInt32()];
            pack.Seek(entry.GetProperty("off").GetInt64(), SeekOrigin.Begin);
            pack.ReadExactly(blob);
            return blob;
        }

        foreach (var tile in root.GetProperty("tiles").EnumerateObject())
        {
            // the province index counts its rows: skip the tiles without track
            if (tile.Value.TryGetProperty("n", out var n) && !n.TryGetProperty("rails", out _)) continue;
            if (!Gdt.ReadTile(Blob(tile.Value)).TryGetValue(RailSection, out var rails)) continue;
            for (var r = 0; r < rails.Rows; r++)
            {
                var points = rails.Points("pts", r);
                if (points.Length < 2 || !seen.Add((points[0], points[^1], points.Length))) continue;
                Pieces.Add(new RailPiece(points, rails.Text("service", r) is "yard" or "siding" or "spur"));
            }
        }

        if (root.TryGetProperty("global", out var global))
        {
            if (global.TryGetProperty("stations", out var stations)) ReadStations(stations);
            // the city keeps its global data as a tile of its own
            else if (global.TryGetProperty("pack", out _))
                foreach (var meta in ReadMeta(Blob(global)))
                {
                    using (meta)
                    {
                        ReadCrossings(meta.RootElement);
                        if (meta.RootElement.TryGetProperty("stations", out var list)) ReadStations(list);
                    }
                }
        }
    }

    private void ReadStations(JsonElement list)
    {
        // the province layer is read first and wins
        foreach (var s in list.EnumerateArray())
            Stations.TryAdd(s.GetProperty("name").GetString()!, new Point(s.GetProperty("x").GetDouble(), s.GetProperty("y").GetDouble()));
    }

    private void ReadCrossings(JsonElement root)
    {
        if (!root.TryGetProperty("levelCrossings", out var list)) return;
        foreach (var c in list.EnumerateArray())
        {
            var roads = c.GetProperty("roads").EnumerateArray().Select(r => new CrossingRoad(r.GetProperty("x").GetDouble(), r.GetProperty("y").GetDouble(),
                r.GetProperty("angle").GetDouble(), r.GetProperty("width").GetDouble(), r.GetProperty("cat").GetString() ?? "",
                r.TryGetProperty("oneway", out var o) && o.ValueKind == JsonValueKind.True,
                r.TryGetProperty("t0", out var t0) ? t0.GetDouble() : 0, r.TryGetProperty("t1", out var t1) ? t1.GetDouble() : 0,
                r.TryGetProperty("barrier", out var b) && b.ValueKind == JsonValueKind.String ? b.GetString()! : "",
                !r.TryGetProperty("light", out var light) || light.ValueKind != JsonValueKind.False,
                r.TryGetProperty("beacons", out var beacons)
                    ? beacons.EnumerateArray().Select(e => new CrossingBeacon(e[0].GetDouble(), e[1].GetDouble(), e[2].GetDouble(), e[3].GetInt32())).ToList()
                    : null)).ToList();
            Crossings.Add(new CrossingSite(c.GetProperty("x").GetDouble(), c.GetProperty("y").GetDouble(), c.GetProperty("railAngle").GetDouble(), roads));
        }
    }

    /// <summary>The META sections of a .gdt blob (game/js/gdt.js); <see cref="Gdt"/> reads only the tables.</summary>
    private static List<JsonDocument> ReadMeta(byte[] deflated)
    {
        using var source = new DeflateStream(new MemoryStream(deflated), CompressionMode.Decompress);
        using var target = new MemoryStream();
        source.CopyTo(target);
        var b = target.ToArray();
        var p = 0;
        long Uv()
        {
            long v = 0;
            var shift = 0;
            byte c;
            do
            {
                c = b[p++];
                v |= (long)(c & 127) << shift;
                shift += 7;
            } while ((c & 128) != 0);
            return v;
        }

        // header: magic, format, flags, i, j, builder, count; then 16 bytes per section
        const int header = 24, entry = 16;
        var count = BitConverter.ToUInt16(b, 20);
        var strings = Array.Empty<string>();
        var result = new List<JsonDocument>();
        for (var k = 0; k < count; k++)
        {
            var type = BitConverter.ToUInt16(b, header + k * entry);
            p = (int)BitConverter.ToUInt32(b, header + k * entry + 4);
            if (type == 0)
            {
                strings = new string[Uv()];
                for (var s = 0; s < strings.Length; s++)
                {
                    var length = (int)Uv();
                    strings[s] = Encoding.UTF8.GetString(b, p, length);
                    p += length;
                }
            }
            else if (type == MetaSection) result.Add(JsonDocument.Parse(strings[Uv()]));
        }
        return result;
    }
}
