using System.IO.Compression;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Gde.Baker;

/// <summary>
/// What the roads need of OpenStreetMap and the built world does not keep: the motorways with their destinations and turn
/// lanes, the numbered junctions, the traffic islands and the loading windows of car free streets. Read from an extract
/// that is already on disk (nothing is fetched) into data-src/roads/osm-road-features.json, in world metres.
/// </summary>
internal static class OsmRoadFeatures
{
    private sealed record Way(long Id, Dictionary<string, string> Tags, long[] Nodes);

    private static readonly string[] Conditional = ["motor_vehicle:conditional", "vehicle:conditional", "motorcar:conditional", "access:conditional"];
    private static readonly string[] MotorTags = ["ref", "lanes", "turn:lanes", "destination", "destination:ref", "destination:lanes", "destination:ref:lanes", "junction:ref"];

    private static bool Motor(Dictionary<string, string> t) => t.GetValueOrDefault("highway") is "motorway" or "motorway_link" or "trunk" or "trunk_link";
    private static bool Island(Dictionary<string, string> t) =>
        t.GetValueOrDefault("area:highway") == "traffic_island" || t.GetValueOrDefault("traffic_calming") == "island";
    // a raised crossroads or stretch of street (plateau); humps and cushions are not taken
    private static bool Table(Dictionary<string, string> t) => t.GetValueOrDefault("traffic_calming") is "table" or "choked_table";
    private static string? Window(Dictionary<string, string> t) => t.GetValueOrDefault("highway") != "pedestrian" ? null
        : Conditional.Select(k => t.GetValueOrDefault(k)).FirstOrDefault(v => v is not null && Regex.IsMatch(v, @"\d\d:\d\d-\d\d:\d\d"));

    public static void Run(string pbf, string output)
    {
        var ways = new List<Way>();
        Read(pbf, null, way =>
        {
            if (Motor(way.Tags) || Island(way.Tags) || Table(way.Tags) || Window(way.Tags) is not null) ways.Add(way);
        });
        var wanted = ways.SelectMany(w => w.Nodes).ToHashSet();
        var at = new Dictionary<long, (double X, double Y)>();
        var junctions = new List<object>();
        var refuges = new List<double[]>();
        var signals = new List<double[]>();
        var crossings = new List<double[]>();
        var tables = new List<double[]>();
        static double[] Spot((double X, double Y) p) => [Math.Round(p.X, 1), Math.Round(p.Y, 1)];
        Read(pbf, (id, lat, lon, tags) =>
        {
            var interesting = tags is not null && (tags!.GetValueOrDefault("highway") == "motorway_junction" || tags.GetValueOrDefault("crossing:island") == "yes");
            var signal = tags?.GetValueOrDefault("highway") == "traffic_signals" || tags?.GetValueOrDefault("crossing") == "traffic_signals";
            var level = tags?.GetValueOrDefault("railway") == "level_crossing";
            var table = tags is not null && Table(tags);
            if (!interesting && !signal && !level && !table && !wanted.Contains(id)) return;
            var p = RdNew.ToWorld(lat, lon);
            if (wanted.Contains(id)) at[id] = p;
            if (signal) signals.Add(Spot(p));
            if (level) crossings.Add(Spot(p));
            if (table) tables.Add(Spot(p));
            if (!interesting) return;
            if (tags!.GetValueOrDefault("crossing:island") == "yes") refuges.Add(Spot(p));
            else junctions.Add(new { x = Spot(p)[0], y = Spot(p)[1], @ref = tags!.GetValueOrDefault("ref") ?? "", name = tags!.GetValueOrDefault("name") ?? "" });
        }, null);

        double[][] Points(Way w) => w.Nodes.Where(at.ContainsKey).Select(n => Spot(at[n])).ToArray();
        var motorways = ways.Where(w => Motor(w.Tags)).OrderBy(w => w.Id).Select(w =>
        {
            var row = new Dictionary<string, object> { ["type"] = w.Tags["highway"], ["oneway"] = w.Tags.GetValueOrDefault("oneway") is "yes" || w.Tags["highway"] == "motorway" };
            foreach (var key in MotorTags)
                if (w.Tags.TryGetValue(key, out var v)) row[key] = v;
            row["pts"] = Points(w);
            return row;
        });
        var result = new
        {
            source = "OpenStreetMap contributors, ODbL",
            junctions,
            motorways,
            islands = ways.Where(w => Island(w.Tags) && w.Nodes.Length > 3 && w.Nodes[0] == w.Nodes[^1]).OrderBy(w => w.Id).Select(Points),
            refuges,
            signals,
            crossings,
            tables,
            tableWays = ways.Where(w => Table(w.Tags) && w.Tags.ContainsKey("highway")).OrderBy(w => w.Id).Select(Points),
            windows = ways.Where(w => Window(w.Tags) is not null).OrderBy(w => w.Id).Select(w => new { when = Window(w.Tags), pts = Points(w) }),
        };
        File.WriteAllText(output, JsonSerializer.Serialize(result));
        Console.WriteLine($"{junctions.Count} junctions, {motorways.Count()} motor ways, {result.islands.Count()} islands, {refuges.Count} refuges, {result.windows.Count()} windows, {signals.Count} signals, {crossings.Count} level crossings, {tables.Count} raised spots");
    }

    // ---- the PBF format (protocol buffers in zlib blocks): just what is needed of it

    private delegate void Field(int number, ulong value, ReadOnlyMemory<byte> bytes);

    private static void Fields(ReadOnlyMemory<byte> message, Field field)
    {
        var span = message.Span;
        var p = 0;
        while (p < span.Length)
        {
            var key = Varint(span, ref p);
            switch ((int)(key & 7))
            {
                case 0: field((int)(key >> 3), Varint(span, ref p), default); break;
                case 1: p += 8; break;
                case 2:
                    var length = (int)Varint(span, ref p);
                    field((int)(key >> 3), 0, message.Slice(p, length));
                    p += length;
                    break;
                case 5: p += 4; break;
                default: throw new InvalidDataException("not an OSM PBF file");
            }
        }
    }

    private static ulong Varint(ReadOnlySpan<byte> b, ref int p)
    {
        ulong value = 0;
        var shift = 0;
        byte c;
        do
        {
            c = b[p++];
            value |= (ulong)(c & 127) << shift;
            shift += 7;
        } while ((c & 128) != 0);
        return value;
    }

    private static long Zig(ulong v) => (long)(v >> 1) ^ -(long)(v & 1);

    private static List<ulong> Packed(ReadOnlyMemory<byte> bytes)
    {
        var list = new List<ulong>();
        var p = 0;
        while (p < bytes.Length) list.Add(Varint(bytes.Span, ref p));
        return list;
    }

    private static long[] Deltas(ReadOnlyMemory<byte> bytes)
    {
        long sum = 0;
        return Packed(bytes).Select(v => sum += Zig(v)).ToArray();
    }

    private static void Read(string file, Action<long, double, double, Dictionary<string, string>?>? node, Action<Way>? way)
    {
        using var source = File.OpenRead(file);
        var head = new byte[4];
        while (source.ReadAtLeast(head, 4, false) == 4)
        {
            var header = new byte[System.Buffers.Binary.BinaryPrimitives.ReadInt32BigEndian(head)];
            source.ReadExactly(header);
            var (type, size) = ("", 0);
            Fields(header, (n, v, b) =>
            {
                if (n == 1) type = Encoding.UTF8.GetString(b.Span);
                else if (n == 3) size = (int)v;
            });
            var blob = new byte[size];
            source.ReadExactly(blob);
            if (type != "OSMData") continue;
            ReadOnlyMemory<byte> raw = default, packed = default;
            Fields(blob, (n, _, b) =>
            {
                if (n == 1) raw = b;
                else if (n == 3) packed = b;
            });
            if (raw.IsEmpty)
            {
                using var inflate = new ZLibStream(new MemoryStream(packed.ToArray()), CompressionMode.Decompress);
                var target = new MemoryStream();
                inflate.CopyTo(target);
                raw = target.ToArray();
            }
            Block(raw, node, way);
        }
    }

    private static void Block(ReadOnlyMemory<byte> block, Action<long, double, double, Dictionary<string, string>?>? node, Action<Way>? way)
    {
        var strings = new List<string>();
        var groups = new List<ReadOnlyMemory<byte>>();
        long granularity = 100, latOffset = 0, lonOffset = 0;
        Fields(block, (n, v, b) =>
        {
            if (n == 1) Fields(b, (m, _, s) => { if (m == 1) strings.Add(Encoding.UTF8.GetString(s.Span)); });
            else if (n == 2) groups.Add(b);
            else if (n == 17) granularity = (long)v;
            else if (n == 19) latOffset = (long)v;
            else if (n == 20) lonOffset = (long)v;
        });
        foreach (var group in groups)
            Fields(group, (n, _, b) =>
            {
                if (n == 2 && node is not null) Dense(b, strings, (id, lat, lon, tags) => node(id, (latOffset + granularity * lat) * 1e-9, (lonOffset + granularity * lon) * 1e-9, tags));
                else if (n == 3 && way is not null)
                {
                    long id = 0;
                    List<ulong> keys = [], values = [];
                    long[] refs = [];
                    Fields(b, (m, v, s) =>
                    {
                        if (m == 1) id = (long)v;
                        else if (m == 2) keys = Packed(s);
                        else if (m == 3) values = Packed(s);
                        else if (m == 8) refs = Deltas(s);
                    });
                    if (keys.Count == 0) return;
                    var tags = new Dictionary<string, string>();
                    for (var i = 0; i < keys.Count; i++) tags[strings[(int)keys[i]]] = strings[(int)values[i]];
                    way(new Way(id, tags, refs));
                }
            });
    }

    private static void Dense(ReadOnlyMemory<byte> dense, List<string> strings, Action<long, long, long, Dictionary<string, string>?> node)
    {
        long[] ids = [], lats = [], lons = [];
        List<ulong> pairs = [];
        Fields(dense, (n, _, b) =>
        {
            if (n == 1) ids = Deltas(b);
            else if (n == 8) lats = Deltas(b);
            else if (n == 9) lons = Deltas(b);
            else if (n == 10) pairs = Packed(b);
        });
        var k = 0;
        for (var i = 0; i < ids.Length; i++)
        {
            Dictionary<string, string>? tags = null;
            while (k < pairs.Count && pairs[k] != 0)
            {
                (tags ??= [])[strings[(int)pairs[k]]] = strings[(int)pairs[k + 1]];
                k += 2;
            }
            k++;
            node(ids[i], lats[i], lons[i], tags);
        }
    }
}
