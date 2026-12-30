using System.Buffers.Binary;
using System.IO.Compression;

namespace Gde.WorldBuilder.Province;

/// <summary>
/// verify-world: two built worlds side by side, per tile, per section, per row, to the first column that differs; the
/// global files by their JSON value and the base map by its pixels. No tolerances.
/// </summary>
internal static class VerifyWorld
{
    private sealed class Report
    {
        private readonly OrderedDictionary<string, (int Count, string First)> _differences = new(StringComparer.Ordinal);
        public int Count => _differences.Values.Sum(d => d.Count);

        public void Add(string what, string example)
        {
            _differences[what] = _differences.TryGetValue(what, out var d) ? (d.Count + 1, d.First) : (1, example);
        }

        public void Print()
        {
            foreach (var (what, (count, first)) in _differences) Console.WriteLine($"  {what}: {count}x, first {first}");
        }
    }

    private static string Short(object? v)
    {
        var s = Js.Stringify(v);
        return s.Length > 160 ? s[..160] + "..." : s;
    }

    private static object? Plain(object? v) => v switch
    {
        double[] d => d.Select(x => (object?)x).ToList(),
        double[][] p => p.Select(q => (object?)q.Select(x => (object?)x).ToList()).ToList(),
        _ => v,
    };

    // the first path at which two JSON values differ, or null
    private static string? Differ(object? a, object? b, string path)
    {
        a = Plain(a);
        b = Plain(b);
        if (a is Row x && b is Row y)
        {
            foreach (var key in x.Keys.Union(y.Keys, StringComparer.Ordinal))
            {
                if (!x.ContainsKey(key) || !y.ContainsKey(key)) return $"{path}.{key}: {(x.ContainsKey(key) ? "only in reference" : "only in C#")}";
                if (Differ(x[key], y[key], $"{path}.{key}") is { } d) return d;
            }
            return null;
        }
        if (a is List<object?> l && b is List<object?> m)
        {
            for (var i = 0; i < Math.Min(l.Count, m.Count); i++)
                if (Differ(l[i], m[i], $"{path}[{i}]") is { } d) return d;
            return l.Count == m.Count ? null : $"{path}: {l.Count} items, C# {m.Count}";
        }
        return Equals(a, b) || (a is double p && b is double q && p == q) ? null : $"{path}: {Short(a)}, C# {Short(b)}";
    }

    private static void Tile(Report report, string layer, string key, Blob a, Blob b)
    {
        if (a.Flags != b.Flags) report.Add($"{layer} blob flags", $"{key}: {a.Flags}, C# {b.Flags}");
        var mine = b.Sections.ToDictionary(s => s.Type);
        if (!a.Sections.Select(s => s.Type).SequenceEqual(b.Sections.Select(s => s.Type)))
            report.Add($"{layer} section list", $"{key}: {string.Join(',', a.Sections.Select(s => s.Type))}, C# {string.Join(',', b.Sections.Select(s => s.Type))}");
        foreach (var s in a.Sections)
        {
            if (!mine.TryGetValue(s.Type, out var t)) continue;
            var what = $"{layer} section {s.Type}";
            if (s.Raster is { } r)
            {
                if (t.Raster is not { } u || r.W != u.W || r.H != u.H || r.Codec != u.Codec || !r.Data.AsSpan().SequenceEqual(u.Data)) report.Add(what + " raster", key);
                continue;
            }
            if (s.Rows is null || t.Rows is null) continue;
            if (s.Rows.Count != t.Rows.Count) report.Add(what + " row count", $"{key}: {s.Rows.Count}, C# {t.Rows.Count}");
            for (var i = 0; i < Math.Min(s.Rows.Count, t.Rows.Count); i++)
            {
                var (x, y) = ((Row)s.Rows[i]!, (Row)t.Rows[i]!);
                var column = x.Keys.Union(y.Keys, StringComparer.Ordinal)
                    .FirstOrDefault(k => !x.ContainsKey(k) || !y.ContainsKey(k) || Differ(x[k], y[k], k) is not null);
                if (column is null)
                {
                    if (!x.Keys.SequenceEqual(y.Keys)) report.Add(what + " column order", $"{key} row {i}: {string.Join(',', x.Keys)}, C# {string.Join(',', y.Keys)}");
                    continue;
                }
                report.Add($"{what} column {column}", $"{key} row {i}: {(x.TryGetValue(column, out var p) ? Short(p) : "absent")}, C# {(y.TryGetValue(column, out var q) ? Short(q) : "absent")}");
                break;
            }
        }
    }

    private static int LayerOf(Report report, string reference, string mine, string file)
    {
        if (!File.Exists(Path.Combine(reference, file))) return 0;
        if (!File.Exists(Path.Combine(mine, file))) { report.Add(file, "missing in C#"); return 0; }
        Layer a = Layer.Read(reference, file), b = Layer.Read(mine, file);
        foreach (var key in a.Index.Keys.Union(b.Index.Keys, StringComparer.Ordinal))
        {
            if (key is "tiles" or "packs" or "stats" or "global") continue;
            if (Differ(a.Index.Get(key), b.Index.Get(key), key) is { } d) report.Add($"{file} head", d);
        }
        if (a.Index.Get("global") is Row g && b.Index.Get("global") is Row h)
            foreach (var key in g.Keys.Union(h.Keys, StringComparer.Ordinal))
                if (Differ(g.Get(key), h.Get(key), key) is { } d) report.Add($"{file} global.{key}", d);
        foreach (var key in b.Tiles.Keys.Where(k => !a.Tiles.ContainsKey(k))) report.Add($"{file} tile only in C#", key);
        var compared = 0;
        foreach (var (key, value) in a.Tiles)
        {
            if (b.Tiles.Get(key) is not Row other) { report.Add($"{file} tile only in reference", key); continue; }
            var tile = (Row)value!;
            compared++;
            foreach (var field in tile.Keys.Union(other.Keys, StringComparer.Ordinal))
            {
                if (field is "off" or "len" or "raw" or "hash") continue;
                if (Differ(tile.Get(field), other.Get(field), field) is { } d) report.Add($"{file} tile.{field}", $"{key}: {d}");
            }
            byte[] x = a.Raw(tile), y = b.Raw(other);
            if (x.AsSpan().SequenceEqual(y)) continue;
            var before = report.Count;
            Tile(report, file, key, Gdt.Decode(x), Gdt.Decode(y));
            if (report.Count == before) report.Add($"{file} blob bytes", $"{key}: same values, {x.Length} and {y.Length} bytes");
        }
        return compared;
    }

    private static object? ReadJson(string file)
    {
        if (!file.EndsWith(".gz", StringComparison.Ordinal)) return Json.Parse(File.ReadAllBytes(file));
        using var zip = new GZipStream(File.OpenRead(file), CompressionMode.Decompress);
        var all = new MemoryStream();
        zip.CopyTo(all);
        return Json.Parse(all.ToArray());
    }

    // the header and the filtered rows of a PNG, whatever its deflate made of them
    private static byte[] Pixels(string file)
    {
        var png = File.ReadAllBytes(file);
        var header = new byte[13];
        var data = new MemoryStream();
        for (var at = 8; at < png.Length;)
        {
            var length = (int)BinaryPrimitives.ReadUInt32BigEndian(png.AsSpan(at));
            var type = System.Text.Encoding.ASCII.GetString(png, at + 4, 4);
            if (type == "IHDR") png.AsSpan(at + 8, 13).CopyTo(header);
            if (type == "IDAT") data.Write(png, at + 8, length);
            at += length + 12;
        }
        data.Position = 0;
        using var zip = new ZLibStream(data, CompressionMode.Decompress);
        var all = new MemoryStream();
        all.Write(header);
        zip.CopyTo(all);
        return all.ToArray();
    }

    public static int Run(string reference, string mine)
    {
        var report = new Report();
        var city = LayerOf(report, reference, mine, "index.json");
        var province = LayerOf(report, reference, mine, "index-provincie.json");
        var files = 0;
        foreach (var name in new[] { "provincie-bus.json", "provincie-land.json", "bezit-percelen.json", "bezit-panden.json", "bezit-vormen.json",
                     "provincie-roads.json.gz", "wegwijzers.json.gz" })
        {
            string a = Path.Combine(reference, name), b = Path.Combine(mine, name);
            if (!File.Exists(a)) continue;
            files++;
            if (!File.Exists(b)) report.Add(name, "missing in C#");
            else if (Differ(ReadJson(a), ReadJson(b), "$") is { } d) report.Add(name, d);
        }
        var maps = 0;
        var folder = Path.Combine(reference, "provmap");
        if (Directory.Exists(folder))
            foreach (var a in Directory.GetFiles(folder, "*.png"))
            {
                var b = Path.Combine(mine, "provmap", Path.GetFileName(a));
                maps++;
                if (!File.Exists(b)) report.Add("provmap missing", Path.GetFileName(a));
                else if (!Pixels(a).AsSpan().SequenceEqual(Pixels(b))) report.Add("provmap pixels", Path.GetFileName(a));
            }
        report.Print();
        Console.WriteLine($"verify-world: {city} city tiles, {province} province tiles, {files} global files, {maps} map tiles, {report.Count} differences");
        return report.Count == 0 && province > 0 ? 0 : 1;
    }
}
