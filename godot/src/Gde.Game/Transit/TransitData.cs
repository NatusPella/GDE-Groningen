using System.IO.Compression;
using System.Text;
using System.Text.Json;
using Gde.Transit;
using Gde.World;

namespace Gde.Game.Transit;

/// <summary>Stop of a rail line at distance <paramref name="S"/>; off map means the last stop lies beyond the built world.</summary>
public sealed record RailStop(string Name, double S, bool OffMap);

public sealed record RailLine(string Name, string Train, Route Route, IReadOnlyList<RailStop> Stops);

public sealed record RailStation(string Name, double X, double Y);

/// <summary>A platform strip: centre line with half width and height of the top at every point.</summary>
public sealed record Platform(string Station, (double X, double Y, double HalfWidth, double Top)[] Points);

public sealed record RailLift(double X, double Y, double Height, double Plateau, double Ramp);

/// <summary>Everything public transport needs from a built world and the game folder. Reading takes a moment; do it once.</summary>
public sealed class TransitData
{
    public const string CentralStation = "Groningen Hoofdstation";

    public required List<RailLine> Lines { get; init; }
    public required List<RailStation> Stations { get; init; }
    public required List<Platform> Platforms { get; init; }
    public required List<RailLift> Lifts { get; init; }
    /// <summary>Track polylines for drawing.</summary>
    public required List<(double X, double Y)[]> Tracks { get; init; }
    public required List<ServiceLine> Buses { get; init; }
    public required List<BridgeSpan> Bridges { get; init; }
    public required ServiceLine Boat { get; init; }
    public required TrainTimetable Timetable { get; init; }
    /// <summary>The real timetable of buses and trains; null without the data file.</summary>
    public RealTimetable? Real { get; init; }

    /// <summary>Track height above the street, from the rail lifts (game/js/railway.js railZ).</summary>
    public double RailHeight(double x, double y)
    {
        var height = 0.0;
        foreach (var lift in Lifts)
        {
            double dx = lift.X - x, dy = lift.Y - y, reach = lift.Plateau + lift.Ramp, d2 = dx * dx + dy * dy;
            if (d2 >= reach * reach) continue;
            var t = Math.Max(0, (Math.Sqrt(d2) - lift.Plateau) / lift.Ramp);
            height = Math.Max(height, lift.Height * (1 - t * t * (3 - 2 * t)));
        }
        return height;
    }

    public static TransitData Load(string worldDirectory, string gameDirectory)
    {
        using var index = JsonDocument.Parse(File.ReadAllText(Path.Combine(worldDirectory, "index.json")));
        var meta = GlobalMeta(worldDirectory, index.RootElement);
        var landPath = Path.Combine(worldDirectory, "provincie-land.json");
        using var land = File.Exists(landPath) ? JsonDocument.Parse(File.ReadAllText(landPath)) : null;

        var lines = new Dictionary<string, (string Train, List<(double, double)> Points, List<RailStop> Stops)>();
        if (meta.TryGetValue("railRoutes", out var cityRoutes))
            foreach (var r in cityRoutes.EnumerateArray())
                lines[Str(r, "name")] = (Str(r, "train"), [.. r.GetProperty("pts").EnumerateArray().Select(p => (p[0].GetDouble(), p[1].GetDouble()))],
                    [.. r.GetProperty("stops").EnumerateArray().Select(Stop)]);
        var city = new Dictionary<string, (string Train, List<(double, double)> Points, List<RailStop> Stops)>(lines);
        var tracks = new List<(double X, double Y)[]>();
        var stations = new Dictionary<string, RailStation>();
        if (meta.TryGetValue("stations", out var cityStations))
            foreach (var s in cityStations.EnumerateArray()) Add(stations, s);

        if (land is not null)
        {
            // the province's track is spliced onto the city's lines where the city's own track ends (game/js/corridorrail.js)
            foreach (var e in land.RootElement.GetProperty("routes").EnumerateArray())
            {
                if (!city.TryGetValue(Str(e, "base"), out var from)) continue;
                var cutS = e.GetProperty("cutS").GetDouble();
                double s = 0;
                var cut = from.Points.Count - 1;
                for (var i = 1; i < from.Points.Count; i++)
                {
                    s += Distance(from.Points[i - 1], from.Points[i]);
                    if (s < cutS - 0.5) continue;
                    cut = i;
                    break;
                }
                var points = from.Points.Take(cut).Concat(Pairs(e.GetProperty("pts"))).ToList();
                var keep = e.GetProperty("keep").EnumerateArray().Select(k => k.GetString()).ToHashSet();
                var stops = from.Stops.Where(q => keep.Contains(q.Name)).ToList();
                stops.AddRange(e.GetProperty("stops").EnumerateArray().Select(Stop).Select(q => q with { S = cutS + q.S }));
                var train = Str(e, "train");
                lines[Str(e, "name")] = (train.Length > 0 ? train : from.Train, points, stops);
            }
            foreach (var s in land.RootElement.GetProperty("stations").EnumerateArray()) Add(stations, s);
            foreach (var flat in land.RootElement.GetProperty("rails").EnumerateArray()) tracks.Add([.. Pairs(flat)]);
        }

        var platforms = new List<Platform>();
        if (meta.TryGetValue("perrons", out var perrons))
            foreach (var p in perrons.EnumerateArray())
                platforms.Add(new Platform(Str(p, "st"), [.. p.GetProperty("p").EnumerateArray()
                    .Select(q => (q[0].GetDouble(), q[1].GetDouble(), q[2].GetDouble(), q[3].GetDouble()))]));
        var lifts = new List<RailLift>();
        if (meta.TryGetValue("railLifts", out var list))
            foreach (var l in list.EnumerateArray())
                lifts.Add(new RailLift(Num(l, "x"), Num(l, "y"), Num(l, "h"), Num(l, "plateau"), Num(l, "ramp")));

        var bridges = new Dictionary<(long, long), BridgeSpan>();
        ReadTiles(worldDirectory, index.RootElement, bridges, tracks);

        var real = Path.Combine(gameDirectory, "data", "dienstregeling_groningen.json");
        var busPath = Path.Combine(worldDirectory, "provincie-bus.json");
        return new TransitData
        {
            Lines = [.. lines.Select(l => new RailLine(l.Key, l.Value.Train, new Route(l.Value.Points), [.. l.Value.Stops.OrderBy(q => q.S)]))],
            Stations = [.. stations.Values],
            Platforms = platforms,
            Lifts = lifts,
            Tracks = tracks,
            Buses = File.Exists(busPath) ? ServiceLine.LoadBusLines(File.ReadAllText(busPath)) : [],
            Bridges = [.. bridges.Values.OrderBy(b => b.Id)],
            Boat = TourBoat.Load(Path.Combine(gameDirectory, "vaarnet.json")),
            Timetable = TrainTimetable.Load(Path.Combine(gameDirectory, "trainschedule.json")),
            Real = File.Exists(real) ? RealTimetable.Load(real) : null,
        };
    }

    private static string Str(JsonElement e, string name) => e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString()! : "";
    private static double Num(JsonElement e, string name) => e.GetProperty(name).GetDouble();
    private static double Distance((double X, double Y) a, (double X, double Y) b) => Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y));
    private static RailStop Stop(JsonElement e) => new(Str(e, "name"), Num(e, "s"), e.TryGetProperty("offmap", out var o) && o.GetBoolean());

    private static IEnumerable<(double, double)> Pairs(JsonElement flat)
    {
        for (var i = 0; i + 1 < flat.GetArrayLength(); i += 2) yield return (flat[i].GetDouble(), flat[i + 1].GetDouble());
    }

    private static void Add(Dictionary<string, RailStation> stations, JsonElement s) =>
        stations.TryAdd(Str(s, "name"), new RailStation(Str(s, "name"), Num(s, "x"), Num(s, "y")));

    private static byte[] Blob(string directory, JsonElement index, JsonElement entry)
    {
        var file = index.GetProperty("packs").GetProperty(entry.GetProperty("pack").GetString()!).GetProperty("file").GetString()!;
        var blob = new byte[entry.GetProperty("len").GetInt32()];
        using var stream = File.OpenRead(Path.Combine(directory, file));
        stream.Position = entry.GetProperty("off").GetInt64();
        stream.ReadExactly(blob);
        return blob;
    }

    private const int RailSection = 6, MetaSection = 20;

    // Movable roads become bridge spans; the tiles round the middle also give the track yards (further out the rails of
    // provincie-land.json have the track).
    private static void ReadTiles(string directory, JsonElement index, Dictionary<(long, long), BridgeSpan> bridges, List<(double X, double Y)[]> tracks)
    {
        var blobs = new List<(byte[] Bytes, bool Core)>();
        foreach (var tile in index.GetProperty("tiles").EnumerateObject())
            if (tile.Value.TryGetProperty("n", out var n) && (n.TryGetProperty("roads", out _) || n.TryGetProperty("rails", out _)))
                blobs.Add((Blob(directory, index, tile.Value), WorldIndex.InCore(tile.Value.GetProperty("i").GetInt32(), tile.Value.GetProperty("j").GetInt32())));
        foreach (var (tables, core) in blobs.AsParallel().AsOrdered().Select(b => (RoadsAndRails(b.Bytes), b.Core)))
        {
            if (core && tables.TryGetValue(RailSection, out var rails))
                for (var r = 0; r < rails.Rows; r++)
                {
                    var points = rails.Points("pts", r);
                    if (points.Length > 1) tracks.Add([.. points.Select(p => (p.X, p.Y))]);
                }
            if (!tables.TryGetValue(Gdt.Roads, out var roads)) continue;
            var kinds = MovableDecks.Kinds(roads);
            for (var r = 0; r < roads.Rows; r++)
            {
                if (kinds[r] == "") continue;
                var points = roads.Points("pts", r);
                if (points.Length < 2) continue;
                Point a = points[0], b = points[^1];
                // only the middle of the bridge by the museum opens; the rest is the fixed deck
                var werkman = roads.Text("name", r) == "H.N. Werkmanbrug";
                if (werkman) (a, b) = (MuseumDeck.LeafSouth, MuseumDeck.LeafNorth);
                double x = (a.X + b.X) / 2, y = (a.Y + b.Y) / 2;
                if (Distance((a.X, a.Y), (b.X, b.Y)) < 3) continue;
                var wide = roads.Text("cat", r) is "major" or "normal" or "minor";
                var half = werkman ? MuseumDeck.BridgeHalf : roads.Number("width", r, 4) / 2 + (wide ? 1.8 : 0.15);
                // the id follows from the place, so saves and other players agree on it
                (long, long) key = ((long)Math.Round(x), (long)Math.Round(y));
                bridges.TryAdd(key, new BridgeSpan((key.Item1 + 1_000_000) * 4_000_000 + key.Item2 + 1_000_000, a.X, a.Y, b.X, b.Y, half, roads.Text("name", r), kinds[r], roads.Text("cat", r)));
            }
        }
    }

    // Only the roads and rails: the reader skips META sections, so the rest is marked as such (decoding all takes seconds).
    private static Dictionary<int, Table> RoadsAndRails(byte[] deflated)
    {
        var b = Inflate(deflated);
        for (int k = 0, count = BitConverter.ToUInt16(b, 20); k < count; k++)
        {
            var at = 24 + k * 16;
            if (BitConverter.ToUInt16(b, at) is not (0 or Gdt.Roads or RailSection)) b[at] = MetaSection;
        }
        using var target = new MemoryStream();
        using (var deflate = new DeflateStream(target, CompressionLevel.NoCompression, leaveOpen: true)) deflate.Write(b);
        return Gdt.ReadTile(target.ToArray());
    }

    private static byte[] Inflate(byte[] deflated)
    {
        using var source = new DeflateStream(new MemoryStream(deflated), CompressionMode.Decompress);
        using var target = new MemoryStream();
        source.CopyTo(target);
        return target.ToArray();
    }

    // The META sections of the global blob (game/js/gdt.js); the tile reader skips them.
    private static Dictionary<string, JsonElement> GlobalMeta(string directory, JsonElement index)
    {
        var b = Inflate(Blob(directory, index, index.GetProperty("global")));
        var count = BitConverter.ToUInt16(b, 20);
        var p = 0;
        uint Varint()
        {
            uint value = 0;
            for (var shift = 0; ; shift += 7)
            {
                var next = b[p++];
                value |= (uint)(next & 0x7f) << shift;
                if (next < 0x80) return value;
            }
        }
        var strings = Array.Empty<string>();
        var meta = new List<int>();
        for (var k = 0; k < count; k++)
        {
            var at = 24 + k * 16;
            int type = BitConverter.ToUInt16(b, at), offset = (int)BitConverter.ToUInt32(b, at + 4);
            if (type == MetaSection) meta.Add(offset);
            if (type != 0) continue;
            p = offset;
            strings = new string[Varint()];
            for (var i = 0; i < strings.Length; i++)
            {
                var length = (int)Varint();
                strings[i] = Encoding.UTF8.GetString(b, p, length);
                p += length;
            }
        }
        var result = new Dictionary<string, JsonElement>();
        foreach (var offset in meta)
        {
            p = offset;
            var value = JsonSerializer.Deserialize<JsonElement>(strings[Varint()]);
            if (value.ValueKind != JsonValueKind.Object) continue;
            foreach (var property in value.EnumerateObject()) result[property.Name] = property.Value;
        }
        return result;
    }
}
