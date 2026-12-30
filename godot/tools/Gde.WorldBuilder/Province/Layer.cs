using System.IO.Compression;

namespace Gde.WorldBuilder.Province;

/// <summary>A written world layer: an index file and its packs of deflated tile blobs.</summary>
internal sealed class Layer(string directory, Row index)
{
    public readonly string Directory = directory;
    public readonly Row Index = index;

    public Row Tiles => (Row)Index["tiles"]!;
    public Row Packs => (Row)Index["packs"]!;

    public static Layer Read(string directory, string file) => new(directory, (Row)Json.Parse(File.ReadAllBytes(Path.Combine(directory, file)))!);

    private static string PackFile(object? pack) => (string)((Row)pack!)["file"]!;

    /// <summary>The compressed bytes of one tile.</summary>
    private byte[] Slice(Row tile)
    {
        using var source = File.OpenRead(Path.Combine(Directory, PackFile(Packs[(string)tile["pack"]!])));
        source.Position = (long)(double)tile["off"]!;
        var bytes = new byte[(int)(double)tile["len"]!];
        source.ReadExactly(bytes);
        return bytes;
    }

    public byte[] Raw(Row tile) => Inflate(Slice(tile));

    public static byte[] Deflate(byte[] bytes)
    {
        var output = new MemoryStream();
        using (var zip = new DeflateStream(output, CompressionLevel.SmallestSize, leaveOpen: true)) zip.Write(bytes);
        return output.ToArray();
    }

    public static byte[] Inflate(byte[] bytes)
    {
        using var zip = new DeflateStream(new MemoryStream(bytes), CompressionMode.Decompress);
        var output = new MemoryStream();
        zip.CopyTo(output);
        return output.ToArray();
    }

    private static string Hash(byte[] bytes) => JsMath.Hash64(bytes);

    /// <summary>The packs that hold a tile of <paramref name="replace"/> written again; the others stay.</summary>
    public void Repack(IReadOnlyDictionary<string, byte[]> replace)
    {
        var touched = replace.Keys.Select(k => (string)((Row)Tiles[k]!)["pack"]!).Distinct(StringComparer.Ordinal).ToList();
        foreach (var pack in touched)
        {
            var old = PackFile(Packs[pack]);
            var entries = Tiles.Where(t => (string)((Row)t.Value!)["pack"]! == pack).OrderBy(t => (double)((Row)t.Value!)["off"]!).ToList();
            var parts = new List<(Row Tile, byte[] Bytes, int? Raw, string? Hash)>();
            foreach (var (key, value) in entries)
            {
                var tile = (Row)value!;
                parts.Add(replace.TryGetValue(key, out var raw) ? (tile, Deflate(raw), raw.Length, Hash(raw)) : (tile, Slice(tile), null, null));
            }
            var all = new MemoryStream();
            foreach (var (tile, bytes, length, hash) in parts)
            {
                tile["off"] = (double)all.Length;
                tile["len"] = (double)bytes.Length;
                if (length is { } n) { tile["raw"] = (double)n; tile["hash"] = hash; }
                all.Write(bytes);
            }
            var packed = all.ToArray();
            var file = $"{pack}-{Hash(packed)[..12]}.gdp";
            File.WriteAllBytes(Path.Combine(Directory, file), packed);
            if (file != old) File.Delete(Path.Combine(Directory, old));
            Packs[pack] = new Row { ["file"] = file, ["size"] = (double)packed.Length };
        }
    }

    public void Save(string file) => File.WriteAllText(Path.Combine(Directory, file), Js.Stringify(Index));

    /// <summary>writeLayer of build_corridor.mjs: the province's packs "v..." and index-provincie.json.</summary>
    public static Layer Write(string directory, IReadOnlyDictionary<string, TileBlob> blobs, Row global, Row stats)
    {
        const string prefix = "v", indexFile = "index-provincie.json";
        System.IO.Directory.CreateDirectory(directory);
        var mine = new System.Text.RegularExpressions.Regex($@"^{prefix}-?\d+_-?\d+-[0-9a-f]+\.gdp$");
        foreach (var f in System.IO.Directory.GetFiles(directory))
            if (mine.IsMatch(Path.GetFileName(f)) || Path.GetFileName(f) == indexFile) File.Delete(f);
        var packs = blobs.GroupBy(b => $"{prefix}{Math.Floor(b.Value.I / 8.0)}_{Math.Floor(b.Value.J / 8.0)}").OrderBy(g => g.Key, StringComparer.Ordinal);
        var packRows = new Row();
        var tileRows = new Row();
        foreach (var pack in packs)
        {
            var all = new MemoryStream();
            var meta = new List<(string Key, TileBlob Blob, long Off, int Length)>();
            foreach (var (key, blob) in pack.OrderBy(b => b.Key, StringComparer.Ordinal))
            {
                var z = Deflate(blob.Bytes);
                meta.Add((key, blob, all.Length, z.Length));
                all.Write(z);
            }
            var packed = all.ToArray();
            var file = $"{pack.Key}-{Hash(packed)[..12]}.gdp";
            File.WriteAllBytes(Path.Combine(directory, file), packed);
            packRows[pack.Key] = new Row { ["file"] = file, ["size"] = (double)packed.Length };
            foreach (var (key, blob, off, length) in meta)
            {
                var tile = new Row
                {
                    ["i"] = (double)blob.I, ["j"] = (double)blob.J, ["pack"] = pack.Key, ["off"] = (double)off, ["len"] = (double)length,
                    ["raw"] = (double)blob.Bytes.Length, ["hash"] = Hash(blob.Bytes), ["flags"] = blob.Flags, ["n"] = blob.Counts, ["maxH"] = blob.MaxH,
                    ["src"] = blob.Source,
                };
                if (blob.Overlay) tile["ov"] = 1.0;
                tileRows[key] = tile;
            }
        }
        var index = new Row
        {
            ["format"] = 1.0, ["builder"] = 1.0, ["frame"] = "rd-new", ["tileM"] = TileGrid.TileM, ["layer"] = "provincie",
            ["packs"] = packRows, ["tiles"] = tileRows, ["global"] = global, ["stats"] = stats,
        };
        var layer = new Layer(directory, index);
        layer.Save(indexFile);
        return layer;
    }
}

/// <summary>scripts/world/merge_overlays.mjs: the overlay rows of a city tile go into the city's tile (#314).</summary>
internal static class Overlays
{
    private const double GidBase = 20_000_000, GidSpan = 10_000_000, CellM = 50;
    private const int Roads = 2, Water = 3, Trees = 5, Rails = 6, Heights = 10, RasterType = 21;

    private static readonly Dictionary<int, string> KindOfSection = new()
    {
        [1] = "buildings", [2] = "roads", [3] = "water", [4] = "green", [5] = "trees", [6] = "rails", [7] = "canopies", [12] = "furniture",
        [16] = "parcels", [10] = "heights",
    };

    private static bool InBand(object? id) => id is double g && g >= GidBase && g < GidBase + GidSpan;

    private static IEnumerable<Row> RowsOf(Blob blob, int type) => (blob.Sections.FirstOrDefault(s => s.Type == type)?.Rows ?? []).Cast<Row>();

    private static (long, long) Cell(double x, double y) => ((long)Math.Floor(x / CellM), (long)Math.Floor(y / CellM));

    private static Dictionary<(long, long), List<(double[] A, double[] B, double Half)>> RoadSegments(IEnumerable<Row> rows)
    {
        var grid = new Dictionary<(long, long), List<(double[], double[], double)>>();
        void Add(double x, double y, (double[], double[], double) segment)
        {
            var key = Cell(x, y);
            if (!grid.TryGetValue(key, out var list)) grid[key] = list = [];
            list.Add(segment);
        }
        foreach (var r in rows)
        {
            if (r.Str("cat") is not ("major" or "normal" or "minor" or "service") || Js.Truthy(r.Get("bridge")) || r.Get("z") is not null
                || Js.Truthy(r.Get("tunnel"))) continue;
            var p = Js.Points(r.Get("pts"));
            if (p.Length < 2) continue;
            var half = (r.Dbl("width") is { } w && w != 0 ? w : 5) / 2;
            for (var i = 0; i < p.Length - 1; i++)
            {
                double[] a = p[i], b = p[i + 1];
                Add(Math.Min(a[0], b[0]), Math.Min(a[1], b[1]), (a, b, half));
                Add(Math.Max(a[0], b[0]), Math.Max(a[1], b[1]), (a, b, half));
            }
        }
        return grid;
    }

    private static bool OnRoad(double x, double y, Dictionary<(long, long), List<(double[] A, double[] B, double Half)>> grid)
    {
        var (cx, cy) = Cell(x, y);
        for (var dx = -1; dx <= 1; dx++)
            for (var dy = -1; dy <= 1; dy++)
                foreach (var (a, b, half) in grid.GetValueOrDefault((cx + dx, cy + dy)) ?? [])
                {
                    double vx = b[0] - a[0], vy = b[1] - a[1], square = vx * vx + vy * vy;
                    if (square == 0) square = 1e-9;
                    var t = Math.Max(0, Math.Min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / square));
                    if (JsMath.Hypot(a[0] + vx * t - x, a[1] + vy * t - y) < half + 0.15) return true;
                }
        return false;
    }

    /// <summary>The city tile with the overlay's rows behind its own, per section.</summary>
    private static byte[] MergeBlobs(Blob city, Blob overlay, Dictionary<int, int> stripped)
    {
        var sections = city.Sections;
        // the overlay rows of an earlier build go first: same ids for other rows (#512)
        foreach (var s in sections)
        {
            if (s.Rows is null) continue;
            var before = s.Rows.Count;
            s.Rows = s.Rows.Where(r => !InBand(((Row)r!).Get(s.Type == Trees ? "g" : "gid"))).ToList();
            if (before != s.Rows.Count) stripped[s.Type] = stripped.GetValueOrDefault(s.Type) + before - s.Rows.Count;
        }
        var start = new Dictionary<int, int>();
        foreach (var o in overlay.Sections)
        {
            if (o.Rows is null) throw new InvalidDataException($"overlay section {o.Type} is no table");
            var s = sections.FirstOrDefault(q => q.Type == o.Type);
            if (s is null) sections.Add(o);
            else if (s.Rows is null) throw new InvalidDataException($"city section {o.Type} is no table");
            else
            {
                start[o.Type] = s.Rows.Count;
                s.Rows = [.. s.Rows, .. o.Rows];
            }
        }
        // the overlay's trees that stand on a carriageway of this tile go (#491)
        var trees = sections.FirstOrDefault(s => s.Type == Trees);
        var roads = sections.FirstOrDefault(s => s.Type == Roads);
        if (trees?.Rows is { Count: > 0 } && roads?.Rows is not null)
        {
            var from = start.GetValueOrDefault(Trees, trees.Rows.Count);
            var grid = RoadSegments(roads.Rows.Cast<Row>());
            if (grid.Count > 0)
                trees.Rows =
                [
                    .. trees.Rows.Take(from),
                    .. trees.Rows.Skip(from).Where(t => !(Js.Points(((Row)t!).Get("p")) is { Length: > 0 } p && OnRoad(p[0][0], p[0][1], grid))),
                ];
        }
        return Gdt.Encode(city with { Sections = sections });
    }

    // the relief of the city tiles was masked before the overlay rows were in them: mask again where their structures and water lie (#1846)
    private static OrderedDictionary<string, byte[]> MaskRelief(OrderedDictionary<string, Blob> blobs)
    {
        List<Row> WithHeights(Blob blob, int type)
        {
            var z = new Dictionary<object, object?>();
            foreach (var h in RowsOf(blob, Heights)) z[h["gid"]!] = h.Get("z");
            return RowsOf(blob, type).Select(r =>
            {
                var copy = new Row();
                foreach (var (k, v) in r) copy[k] = v;
                if (r.Get("gid") is { } gid && z.TryGetValue(gid, out var own) && own is not null) copy["z"] = own;
                return copy;
            }).ToList();
        }
        var overRoads = new List<Row>();
        var overRails = new List<Row>();
        var overWater = new List<Row>();
        var ownRoads = new List<Row>();
        var ownRails = new List<Row>();
        foreach (var blob in blobs.Values)
        {
            var roads = WithHeights(blob, Roads);
            var rails = WithHeights(blob, Rails);
            overRoads.AddRange(roads.Where(r => InBand(r.Get("gid"))));
            overRails.AddRange(rails.Where(r => InBand(r.Get("gid"))));
            overWater.AddRange(RowsOf(blob, Water).Where(r => InBand(r.Get("gid"))));
            ownRoads.AddRange(roads.Where(r => !InBand(r.Get("gid"))));
            ownRails.AddRange(rails.Where(r => !InBand(r.Get("gid"))));
        }
        var result = new OrderedDictionary<string, byte[]>(StringComparer.Ordinal);
        var over = ReliefMask.Segments(overRoads, overRails, overWater);
        var structures = over.Where(s => !s.Keep).ToList();
        if (structures.Count == 0) return result;
        var segments = structures.Concat(ReliefMask.Segments(ownRoads, ownRails, []).Where(s => s.Keep)).Concat(over.Where(s => s.Keep)).ToList();
        foreach (var (key, blob) in blobs)
        {
            var section = blob.Sections.FirstOrDefault(s => s.Type == RasterType);
            if (section?.Raster is not { } raster) continue;
            var lowered = new int[1];
            var masked = ReliefMask.Apply(new OrderedDictionary<string, Raster>(StringComparer.Ordinal) { [key] = raster }, segments, null, lowered)[key];
            if (lowered[0] == 0) continue;
            section.Raster = masked;
            result[key] = Gdt.Encode(blob);
        }
        return result;
    }

    /// <summary>-> the number of overlays merged into city tiles.</summary>
    public static int Merge(string directory)
    {
        if (!File.Exists(Path.Combine(directory, "index.json")) || !File.Exists(Path.Combine(directory, "index-provincie.json"))) return 0;
        var city = Layer.Read(directory, "index.json");
        var province = Layer.Read(directory, "index-provincie.json");
        var keys = province.Tiles.Where(t => t.Value is Row r && Js.Truthy(r.Get("ov")) && !Js.Truthy(r.Get("in"))).Select(t => t.Key).ToList();
        if (keys.Count == 0) return 0;
        var merged = new OrderedDictionary<string, (byte[] Bytes, Row? Counts, double MaxH)>(StringComparer.Ordinal);
        var emptied = new Dictionary<string, byte[]>(StringComparer.Ordinal);
        foreach (var overlayKey in keys)
        {
            var key = overlayKey[1..];
            if (city.Tiles.GetValueOrDefault(key) is not Row own) throw new InvalidDataException($"overlay {overlayKey} has no city tile {key}");
            var other = (Row)province.Tiles[overlayKey]!;
            var overlay = Gdt.Decode(province.Raw(other));
            var stripped = new Dictionary<int, int>();
            var bytes = MergeBlobs(Gdt.Decode(city.Raw(own)), overlay, stripped);
            var counts = new Row();
            foreach (var (k, v) in (Row)own["n"]!) counts[k] = v;
            // the city tile's counts held the overlay rows of an earlier merge: those come off
            foreach (var (type, count) in stripped)
                if (KindOfSection.TryGetValue(type, out var kind) && counts.Dbl(kind) is { } had && had != 0) counts[kind] = Math.Max(0, had - count);
            foreach (var (kind, v) in other.Get("n") as Row ?? new Row()) counts[kind] = (counts.Dbl(kind) ?? 0) + (double)v!;
            merged[key] = (bytes, counts, Math.Max(own.Dbl("maxH") ?? 0, other.Dbl("maxH") ?? 0));
            emptied[overlayKey] = Gdt.Encode(overlay with { Sections = [] });
        }
        // also the neighbours of a merged tile: a structure reaches 250 m
        var decoded = new OrderedDictionary<string, Blob>(StringComparer.Ordinal);
        foreach (var (key, value) in city.Tiles) decoded[key] = Gdt.Decode(merged.TryGetValue(key, out var m) ? m.Bytes : city.Raw((Row)value!));
        foreach (var (key, bytes) in MaskRelief(decoded))
            merged[key] = merged.TryGetValue(key, out var m) ? (bytes, m.Counts, m.MaxH) : (bytes, null, 0);
        city.Repack(merged.ToDictionary(q => q.Key, q => q.Value.Bytes, StringComparer.Ordinal));
        foreach (var (key, value) in merged)
        {
            if (value.Counts is null) continue;
            var tile = (Row)city.Tiles[key]!;
            tile["n"] = value.Counts;
            tile["maxH"] = value.MaxH;
        }
        city.Save("index.json");
        province.Repack(emptied);
        foreach (var overlayKey in keys)
        {
            var tile = (Row)province.Tiles[overlayKey]!;
            tile["in"] = overlayKey[1..];
            tile["ov"] = 1.0;
        }
        province.Save("index-provincie.json");
        return keys.Count;
    }
}
