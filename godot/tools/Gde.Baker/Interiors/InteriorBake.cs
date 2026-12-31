using System.Diagnostics;
using System.Globalization;
using System.IO.Compression;
using System.Text.Json;
using Gde.World;

namespace Gde.Baker.Interiors;

/// <summary>
/// `Gde.Baker interiors &lt;world&gt; &lt;out&gt;`: the interiors of the one world: per tile &lt;tile&gt;.gin (every building you
/// can enter), shapes.bin (the furniture as boxes) and halls.bin (HallsBake.cs). Read by Gde.Simulation/Interiors/Baked.cs.
/// </summary>
internal static class InteriorBake
{
    private const int TileMagic = 0x314e4947; // 'GIN1'

    private sealed record Done(Dictionary<ulong, List<ShapePart>> Shapes, Dictionary<string, int> Counts);

    /// <param name="only">A test area for a developer: only these tiles, and no halls.</param>
    public static int Run(string world, string output, string game, IReadOnlySet<string>? only = null)
    {
        var clock = Stopwatch.StartNew();
        Directory.CreateDirectory(output);
        var source = new Source(world);
        var tiles = source.Tiles.ToDictionary(t => t.Key, StringComparer.Ordinal);
        using var index = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(world, "index.json")));
        var entries = index.RootElement.GetProperty("tiles").EnumerateObject().ToList();
        var spots = new Spots(game, entries.Where(t => t.Value.TryGetProperty("flags", out var f) && (f.GetInt32() & 4) != 0)
            .Select(t => t.Name).ToHashSet(StringComparer.Ordinal));
        var models = new OwnModel(spots);
        var doors = DoorFile.ReadAll(world);

        // the order of the index: the first tile that asks for a shape gives its boxes
        var keys = entries.Select(t => t.Name).Where(k => only is null || only.Contains(k)).ToList();
        var done = new Done[keys.Count];
        // a tile with its plans takes much memory: not one per core of a small machine
        var jobs = Math.Clamp((int)(GC.GetGCMemoryInfo().TotalAvailableMemoryBytes / (2L << 30)), 1, System.Environment.ProcessorCount);
        Parallel.For(0, keys.Count, new ParallelOptions { MaxDegreeOfParallelism = jobs }, i => done[i] = Tile(source, tiles[keys[i]], output, spots, models, doors));

        var shapes = new Dictionary<ulong, List<ShapePart>>();
        var counts = new SortedDictionary<string, int>(StringComparer.Ordinal);
        foreach (var tile in done)
        {
            foreach (var (id, parts) in tile.Shapes) shapes.TryAdd(id, parts);
            foreach (var (key, n) in tile.Counts) counts[key] = counts.GetValueOrDefault(key) + n;
        }
        WriteShapes(Path.Combine(output, "shapes.bin"), shapes);
        // the hand made halls need the whole city at once
        var failed = only is null ? Halls.HallsBake.Run(world, output, game) : 0;
        counts["shapes"] = shapes.Count;
        var report = JsonSerializer.Serialize(counts, new JsonSerializerOptions { WriteIndented = true });
        File.WriteAllText(Path.Combine(output, "counts.json"), report + "\n");
        Console.WriteLine(report);
        // not in the file: the same world must give the same bytes, so that an unchanged data zip stays the same
        Console.WriteLine($"interiors: {clock.Elapsed.TotalSeconds:F0} s");
        return failed;
    }

    private static Done Tile(Source source, TileInfo tile, string output, Spots spots, OwnModel models, Dictionary<ulong, DrawnDoor?> doors)
    {
        var shapes = new Shapes();
        var counts = new Dictionary<string, int>(StringComparer.Ordinal);
        void Count(string key) => counts[key] = counts.GetValueOrDefault(key) + 1;

        var records = new List<(ulong Id, byte[] Data)>();
        var seen = new HashSet<ulong>();
        if (source.Read(tile, out _).TryGetValue(Gdt.Buildings, out var table))
            for (var row = 0; row < table.Rows; row++)
            {
                var pts = table.Points("pts", row);
                if (pts.Length < 4) continue;
                var id = Id(pts[0]);
                if (!seen.Add(id)) continue;
                Count("buildings");
                try
                {
                    var b = FacadeDoor.Cap(Read(table, row));
                    // the station buildings without that tag in the map get a station hall too (#1740)
                    if (StationData.IsStationBuilding(b.Pts.Average(p => p.X), b.Pts.Average(p => p.Y))) b = b with { Type = "train_station" };
                    var keys = new ModelKeys(Key(table.Get("osm", row)), Truthy(table.Get("markt", row)));
                    var own = string.IsNullOrEmpty(b.Landmark) && models.Has(b, keys);
                    var (drawn, door) = FacadeDoor.Of(b, spots, own, out var front);
                    // the door the tile bake hung is the door: the port of the JavaScript builder only adds the look of the room behind a window
                    if (doors.TryGetValue(id, out var hung))
                    {
                        door = hung is null ? null : Hung(b, hung, door);
                        front = hung?.ShopKind;
                        drawn = hung is not null;
                    }
                    b = b with { ShopFrontType = front };
                    var spot = door is null ? null : spots.SpotFor(b.Pts, door.Edge);
                    var (plan, why) = Planner.Full(b, door, spot, !drawn);
                    if (plan is null)
                    {
                        Count($"no:{why}");
                        continue;
                    }
                    records.Add((id, Record.Write(plan, shapes, Count)));
                    Count("enterable");
                    Count($"kind:{plan.Kind}{(string.IsNullOrEmpty(plan.Sub) ? "" : "/" + plan.Sub)}");
                }
                catch (Exception e)
                {
                    Count("errors");
                    Console.Error.WriteLine($"building {table.Number("gid", row, 0)} in {tile.Key}: {e}");
                }
            }
        // an empty file too: the game then knows this tile was baked and nothing in it can be entered
        WriteTile(Path.Combine(output, tile.Key + ".gin"), records);
        return new Done(shapes.All, counts);
    }

    private static Entrance Hung(Building b, DrawnDoor d, Entrance? ported) => new()
    {
        Edge = d.Edge, C = d.C, W = d.W, H = d.H, Shop = d.Shop, FloorH = d.FloorH, Floors = d.Floors, Depth = d.Depth,
        Archetype = ported?.Archetype ?? FacadeDoor.ArchetypeOf(b), Look = ported?.Look, DoorColor = d.DoorColor, FrameColor = d.FrameColor,
        Windows = d.Windows,
    };

    // the id of BuildingIndex.cs: the first corner of the footprint in centimetres
    private static ulong Id(Point p) => unchecked(((ulong)(long)Js.Round(p.X * 100) << 32) | (uint)(long)Js.Round(p.Y * 100));

    private static bool Truthy(object? v) => v switch
    {
        null => false,
        bool b => b,
        double d => d != 0 && !double.IsNaN(d),
        string s => s.Length > 0,
        _ => true,
    };

    private static string? Key(object? v) => v switch
    {
        double d => Js.Num(d),
        string s => s,
        _ => null,
    };

    private static double Number(object? v) => v switch
    {
        double d => double.IsNaN(d) ? 0 : d,
        string s => double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out var d) ? d : 0,
        true => 1,
        _ => 0,
    };

    internal static Building Read(Table t, int row)
    {
        string? Text(string key) => t.Get(key, row) as string;
        var sd = t.Get("sd", row) as double[];
        var front = t.Get("shopFront", row) is JsonElement { ValueKind: JsonValueKind.Object } f && f.TryGetProperty("type", out var type) ? type.GetString() : null;
        return new Building
        {
            Pts = t.Points("pts", row).Select(p => new Pt(p.X, p.Y)).ToArray(),
            Sd = sd is null ? null : new Pt(sd[0], sd[1]),
            Type = Text("type"),
            Name = Text("name"),
            Landmark = Text("landmark"),
            ShopFrontType = front,
            H = Number(t.Get("h", row)),
            Hm = Number(t.Get("hm", row)),
            Lv = Number(t.Get("lv", row)),
            Year = Number(t.Get("year", row)),
            Vo = Number(t.Get("vo", row)),
            Bk = Text("bk"),
            Mon = Truthy(t.Get("mon", row)),
            Gid = (long)Number(t.Get("gid", row)),
            Hsrc = Text("hsrc"),
            HasHm = t.Get("hm", row) is not null,
            Ug = t.Get("ug", row) is double ug ? (int)ug : null,
            Lift = Number(t.Get("lift", row)),
            Her = Truthy(t.Get("her", row)),
            HasTint = t.Get("tint", row) is not null,
            HandMade = Truthy(t.Get("rooms", row)) || Truthy(t.Get("interior", row)),
        };
    }

    private static void Gzip(string path, byte[] data)
    {
        using var file = File.Create(path);
        using var zip = new GZipStream(file, CompressionLevel.Optimal);
        zip.Write(data);
    }

    private static void WriteTile(string path, List<(ulong Id, byte[] Data)> records)
    {
        var w = new RecordWriter();
        w.U32(TileMagic);
        w.U32((uint)records.Count);
        var offset = 0;
        foreach (var (id, data) in records)
        {
            w.U64(id);
            w.U32((uint)offset);
            w.U32((uint)data.Length);
            offset += data.Length;
        }
        foreach (var (_, data) in records) w.Bytes(data);
        Gzip(path, w.Done());
    }

    private static void WriteShapes(string path, Dictionary<ulong, List<ShapePart>> shapes)
    {
        var w = new RecordWriter();
        w.U32((uint)shapes.Count);
        // sorted as text, as the script did
        foreach (var (id, parts) in shapes.OrderBy(s => s.Key.ToString(CultureInfo.InvariantCulture), StringComparer.Ordinal))
        {
            w.U64(id);
            w.U16(parts.Count);
            foreach (var p in parts)
            {
                foreach (var v in (ReadOnlySpan<double>)[p.A0, p.A1, p.C0, p.C1, p.Y0, p.Y1]) w.Cm(v);
                w.Rgb(p.Color);
                w.U8(p.Group);
            }
        }
        Gzip(path, w.Done());
    }
}
