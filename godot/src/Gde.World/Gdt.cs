using System.IO.Compression;
using System.Text;
using System.Text.Json;

namespace Gde.World;

/// <summary>Reader for the .gdt tile format, version 1 (byte layout: game/js/gdt.js).</summary>
public static class Gdt
{
    public const int Buildings = 1, Roads = 2, Water = 3, Green = 4, Trees = 5, Furniture = 12;
    private const int Strings = 0, Meta = 20, Raster = 21, Blob = 22;
    private const byte Absent = 0, Null = 1, False = 2, True = 3, Num = 4, Str = 5, Pts = 6, Nums = 7, Json = 8;

    /// <summary>Every section, for <see cref="ReadTile(byte[], out TerrainRaster?, long)"/>.</summary>
    public const long AllSections = -1;

    // one per thread: a tile inflates to a few hundred kB, which would otherwise be garbage three times over
    [ThreadStatic] private static MemoryStream? _inflated;

    /// <summary>The bit of a section in the mask of <see cref="ReadTile(byte[], out TerrainRaster?, long)"/>.</summary>
    public static long Section(int type) => 1L << type;

    public static Dictionary<int, Table> ReadTile(byte[] deflated) => ReadTile(deflated, out _);

    public static Dictionary<int, Table> ReadTile(byte[] deflated, out TerrainRaster? terrain) => ReadTile(deflated, out terrain, AllSections);

    /// <summary>
    /// Only the sections in <paramref name="sections"/> are decoded; the raster only when its bit is set. Decoding what nobody
    /// asks for is most of the garbage of a tile.
    /// </summary>
    public static Dictionary<int, Table> ReadTile(byte[] deflated, out TerrainRaster? terrain, long sections)
    {
        using var src = new DeflateStream(new MemoryStream(deflated), CompressionMode.Decompress);
        var dst = _inflated ??= new MemoryStream(1 << 20);
        dst.SetLength(0);
        src.CopyTo(dst);
        return Decode(dst.GetBuffer(), sections, out terrain);
    }

    /// <summary>The bytes of a named BLOB section of a tile, or null: the tables skip those.</summary>
    public static byte[]? ReadBlob(byte[] deflated, string name)
    {
        using var src = new DeflateStream(new MemoryStream(deflated), CompressionMode.Decompress);
        var dst = _inflated ??= new MemoryStream(1 << 20);
        dst.SetLength(0);
        src.CopyTo(dst);
        var b = dst.GetBuffer();
        var sections = ReadDirectory(b);
        var strings = ReadStrings(b, sections);
        foreach (var s in sections)
        {
            if (s.Type != Blob) continue;
            var c = new Cursor(b, s.Offset);
            if (strings[c.Uv()] == name) return c.Bytes((int)c.Uv()).ToArray();
        }
        return null;
    }

    /// <summary>The JSON of the META sections of a blob (the global data that has no table yet).</summary>
    public static IEnumerable<JsonElement> ReadMeta(byte[] deflated) =>
        ReadMetaText(deflated).Select(text => JsonSerializer.Deserialize<JsonElement>(text)).ToList();

    /// <summary>The JSON texts of the META sections (the global blob of the world).</summary>
    public static List<string> ReadMetaText(byte[] deflated)
    {
        using var src = new DeflateStream(new MemoryStream(deflated), CompressionMode.Decompress);
        var dst = _inflated ??= new MemoryStream(1 << 20);
        dst.SetLength(0);
        src.CopyTo(dst);
        var b = dst.GetBuffer();
        var sections = ReadDirectory(b);
        var strings = ReadStrings(b, sections);
        return sections.Where(s => s.Type == Meta).Select(s => strings[new Cursor(b, s.Offset).Uv()]).ToList();
    }

    /// <summary>The raster's bit in the section mask.</summary>
    public static readonly long RasterSection = Section(Raster);

    /// <summary>
    /// Writes changed heights back into the raster section of an inflated tile blob. False when there is no raster or its codec
    /// (one byte, whole metres) cannot hold them.
    /// </summary>
    public static bool PatchRaster(byte[] raw, float[] values)
    {
        foreach (var s in ReadDirectory(raw))
        {
            if (s.Type != Raster) continue;
            int count = BitConverter.ToUInt16(raw, s.Offset) * BitConverter.ToUInt16(raw, s.Offset + 2);
            var codec = raw[s.Offset + 24];
            if (count != values.Length || codec is not (1 or 2)) return false;
            var p = s.Offset + 25;
            for (var k = 0; k < count; k++)
                if (codec == 2) BitConverter.TryWriteBytes(raw.AsSpan(p + 4 * k), values[k]);
                else BitConverter.TryWriteBytes(raw.AsSpan(p + 2 * k), float.IsNaN(values[k]) ? short.MinValue
                    : (short)Math.Clamp(MathF.Round(values[k] * 100), short.MinValue + 1, short.MaxValue));
            return true;
        }
        return false;
    }

    private static Dictionary<int, Table> Decode(byte[] b, long wanted, out TerrainRaster? terrain)
    {
        terrain = null;
        var r = new Cursor(b, 0);
        if (Encoding.ASCII.GetString(b, 0, 4) != "GDT1") throw new InvalidDataException("not a tile blob");
        r.P = 4;
        var format = r.U16();
        if (format > 1) throw new InvalidDataException($"tile format {format} is newer than this reader");
        r.U16();
        var i = r.I32();
        var j = r.I32();
        var sections = ReadDirectory(b);
        var strings = ReadStrings(b, sections);

        double ox = 330 + 1000.0 * i, oy = 75 + 1000.0 * j;
        var result = new Dictionary<int, Table>();
        foreach (var s in sections)
        {
            if (s.Type < 64 && (wanted & Section(s.Type)) == 0) continue;
            if (s.Type == Raster) terrain = TerrainRaster.Parse(b, s.Offset);
            if (s.Type is Strings or Meta or Raster or Blob) continue;
            result[s.Type] = ReadTable(new Cursor(b, s.Offset), strings, ox, oy);
        }
        return result;
    }

    private static (int Type, int Offset)[] ReadDirectory(byte[] b)
    {
        var r = new Cursor(b, 20);
        var sections = new (int Type, int Offset)[r.U16()];
        r.U16();
        for (var k = 0; k < sections.Length; k++)
        {
            sections[k].Type = r.U16();
            r.U16();
            sections[k].Offset = (int)r.U32();
            r.U32();
            r.U32();
        }
        return sections;
    }

    private static string[] ReadStrings(byte[] b, (int Type, int Offset)[] sections)
    {
        var strings = Array.Empty<string>();
        foreach (var s in sections)
        {
            if (s.Type != Strings) continue;
            var c = new Cursor(b, s.Offset);
            strings = new string[c.Uv()];
            for (var k = 0; k < strings.Length; k++)
            {
                var len = (int)c.Uv();
                strings[k] = Encoding.UTF8.GetString(b, c.P, len);
                c.P += len;
            }
        }
        return strings;
    }

    private static Table ReadTable(Cursor r, string[] strings, double ox, double oy)
    {
        if (r.U8() == 1)
        {
            var points = ReadPts(r, ox, oy);
            var t = new Table(points.Length);
            t.Columns["p"] = points.Cast<object?>().ToArray();
            return t;
        }

        var n = (int)r.Uv();
        var keys = (int)r.Uv();
        var table = new Table(n);
        for (var c = 0; c < keys; c++)
        {
            var key = strings[r.Uv()];
            var kinds = r.Bytes(n).Span;
            int nn = 0, ns = 0, np = 0, nl = 0, nj = 0;
            foreach (var k in kinds)
            {
                if (k == Num) nn++;
                else if (k == Str) ns++;
                else if (k == Pts) np++;
                else if (k == Nums) nl++;
                else if (k == Json) nj++;
            }

            var nums = nn > 0 ? ReadNums(r, nn) : [];
            var strs = new string[ns];
            for (var x = 0; x < ns; x++) strs[x] = strings[r.Uv()];
            var pts = np > 0 ? ReadPts(r, ox, oy) : [];
            var lists = new double[nl][];
            if (nl > 0)
            {
                var lens = new int[nl];
                var total = 0;
                for (var x = 0; x < nl; x++) total += lens[x] = (int)r.Uv();
                var flat = total > 0 ? ReadNums(r, total) : [];
                var at = 0;
                for (var x = 0; x < nl; x++)
                {
                    lists[x] = flat[at..(at + lens[x])];
                    at += lens[x];
                }
            }
            var jsons = new JsonElement[nj];
            for (var x = 0; x < nj; x++) jsons[x] = JsonSerializer.Deserialize<JsonElement>(strings[r.Uv()]);

            var column = new object?[n];
            int a = 0, s = 0, p = 0, l = 0, j = 0;
            for (var row = 0; row < n; row++)
            {
                column[row] = kinds[row] switch
                {
                    Absent or Null => null,
                    False => No,
                    True => Yes,
                    Num => Box(nums[a++]),
                    Str => strs[s++],
                    Pts => pts[p++],
                    Nums => lists[l++],
                    Json => jsons[j++],
                    var k => throw new InvalidDataException($"unknown value kind {k}"),
                };
            }
            table.Columns[key] = column;
        }
        return table;
    }

    // a column holds objects: most numbers in a tile are small whole ones (classes, levels, flags, lanes), and a new
    // box for each was hundreds of megabytes of garbage on a drive
    private static readonly object No = false, Yes = true;
    private static readonly object[] Small = [.. Enumerable.Range(-8, 1032).Select(i => (object)(double)i)];

    private static object Box(double value) =>
        value is >= -8 and < 1024 && value == Math.Floor(value) && !(value == 0 && double.IsNegative(value)) ? Small[(int)value + 8] : value;

    private static double[] ReadNums(Cursor r, int n)
    {
        var mode = r.U8();
        var result = new double[n];
        if (mode == 2)
        {
            for (var i = 0; i < n; i++) result[i] = r.F64();
            return result;
        }
        var exceptions = new Dictionary<int, double>();
        var count = (int)r.Uv();
        var last = 0;
        for (var k = 0; k < count; k++)
        {
            last += (int)r.Uv();
            exceptions[last] = r.F64();
        }
        for (var i = 0; i < n; i++)
        {
            var code = r.Sv();
            result[i] = exceptions.TryGetValue(i, out var v) ? v : mode == 0 ? code : code / 100.0;
        }
        return result;
    }

    private static Point[][] ReadPts(Cursor r, double ox, double oy)
    {
        var n = (int)r.Uv();
        var result = new Point[n][];
        for (var i = 0; i < n; i++) result[i] = new Point[r.Uv()];
        var rawCount = (int)r.Uv();
        var raw = new HashSet<int>();
        var last = 0;
        for (var k = 0; k < rawCount; k++)
        {
            last += (int)r.Uv();
            raw.Add(last);
            var list = result[last];
            for (var q = 0; q < list.Length; q++) list[q] = new Point(r.F64(), r.F64());
        }
        for (var axis = 0; axis < 2; axis++)
        {
            var previous = (long)Math.Round((axis == 1 ? oy : ox) * 100);
            for (var i = 0; i < n; i++)
            {
                if (raw.Contains(i)) continue;
                var list = result[i];
                for (var q = 0; q < list.Length; q++)
                {
                    previous += r.Sv();
                    list[q] = axis == 0 ? new Point(previous / 100.0, 0) : list[q] with { Y = previous / 100.0 };
                }
            }
        }
        return result;
    }

    private sealed class Cursor(byte[] b, int p)
    {
        public int P = p;
        public byte U8() => b[P++];
        public ushort U16() { var v = BitConverter.ToUInt16(b, P); P += 2; return v; }
        public uint U32() { var v = BitConverter.ToUInt32(b, P); P += 4; return v; }
        public int I32() { var v = BitConverter.ToInt32(b, P); P += 4; return v; }
        public double F64() { var v = BitConverter.ToDouble(b, P); P += 8; return v; }
        public ReadOnlyMemory<byte> Bytes(int n) { var s = b.AsMemory(P, n); P += n; return s; }

        public long Uv()
        {
            long v = 0;
            var shift = 0;
            byte c;
            do
            {
                c = b[P++];
                v |= (long)(c & 127) << shift;
                shift += 7;
            } while ((c & 128) != 0);
            return v;
        }

        public long Sv()
        {
            var u = Uv();
            return (u & 1) != 0 ? -((u + 1) >> 1) : u >> 1;
        }
    }
}

public readonly record struct Point(double X, double Y);

public sealed class Table(int rows)
{
    public int Rows { get; } = rows;
    public Dictionary<string, object?[]> Columns { get; } = [];
    public object? Get(string key, int row) => Columns.TryGetValue(key, out var c) ? c[row] : null;
    public double Number(string key, int row, double fallback) => Get(key, row) as double? ?? fallback;
    public string Text(string key, int row) => Get(key, row) as string ?? "";
    public Point[] Points(string key, int row) => Get(key, row) as Point[] ?? [];

    /// <summary>
    /// The rows of both tables. Rows of <paramref name="other"/> that are already here (same kind, same outline) are left out:
    /// a city tile and the province's overlay of it can hold the same object.
    /// </summary>
    public Table Concat(Table other)
    {
        var seen = new HashSet<(string, int, Point, Point)>();
        for (var row = 0; row < Rows; row++)
            if (Signature(row) is { } s) seen.Add(s);
        var add = new List<int>(other.Rows);
        for (var row = 0; row < other.Rows; row++)
            if (other.Signature(row) is not { } s || !seen.Contains(s)) add.Add(row);

        var result = new Table(Rows + add.Count);
        foreach (var key in Columns.Keys.Union(other.Columns.Keys))
        {
            var column = new object?[result.Rows];
            if (Columns.TryGetValue(key, out var mine)) mine.CopyTo(column, 0);
            if (other.Columns.TryGetValue(key, out var theirs))
                for (var i = 0; i < add.Count; i++) column[Rows + i] = theirs[add[i]];
            result.Columns[key] = column;
        }
        return result;
    }

    private (string, int, Point, Point)? Signature(int row)
    {
        var points = Points("pts", row);
        if (points.Length == 0) points = Points("p", row);
        if (points.Length == 0) return null;
        static Point Round(Point p) => new(Math.Round(p.X, 1), Math.Round(p.Y, 1));
        return (Text("k", row), points.Length, Round(points[0]), Round(points[^1]));
    }
}
