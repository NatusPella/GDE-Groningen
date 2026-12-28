using System.Buffers.Binary;
using System.Text;

namespace Gde.WorldBuilder;

/// <summary>One section of a tile blob (game/js/gdt.js): a table, JSON, a raster or named bytes.</summary>
internal sealed class Section
{
    public int Type;
    public int Version = 1;
    public List<object?>? Rows;
    public bool Tuple;
    public bool HasJson;
    public object? Json;
    public Raster? Raster;
    public string? Name;
    public byte[]? Bytes;
}

internal sealed record Raster(int W, int H, float Cell, double X0, double Y0, int Codec, byte[] Data);

internal sealed record Blob(int I, int J, uint Flags, int Builder, List<Section> Sections);

/// <summary>Reader and writer of the .gdt blob that loses nothing: what is read is written back byte for byte.</summary>
internal static class Gdt
{
    public const int Strings = 0, Meta = 20, RasterType = 21, BlobType = 22;
    private const byte Absent = 0, Null = 1, False = 2, True = 3, Num = 4, Str = 5, Pts = 6, Nums = 7, JsonKind = 8;
    private const int NumInt = 0, NumCm = 1, NumF64 = 2;
    private const double MaxSafe = 9007199254740991;

    private sealed class Writer
    {
        private readonly MemoryStream _s = new();
        private readonly byte[] _b = new byte[8];
        public void U8(int v) => _s.WriteByte((byte)v);
        public void U16(int v) { BinaryPrimitives.WriteUInt16LittleEndian(_b, (ushort)v); _s.Write(_b, 0, 2); }
        public void U32(uint v) { BinaryPrimitives.WriteUInt32LittleEndian(_b, v); _s.Write(_b, 0, 4); }
        public void I32(int v) { BinaryPrimitives.WriteInt32LittleEndian(_b, v); _s.Write(_b, 0, 4); }
        public void F32(float v) { BinaryPrimitives.WriteSingleLittleEndian(_b, v); _s.Write(_b, 0, 4); }
        public void F64(double v) { BinaryPrimitives.WriteDoubleLittleEndian(_b, v); _s.Write(_b, 0, 8); }
        public void Uv(long v)
        {
            while (v >= 128) { _s.WriteByte((byte)(v % 128 | 128)); v /= 128; }
            _s.WriteByte((byte)v);
        }
        public void Sv(long v) => Uv(v < 0 ? -2 * v - 1 : 2 * v);
        public void Raw(ReadOnlySpan<byte> b) => _s.Write(b);
        public byte[] Out() => _s.ToArray();
    }

    private sealed class Reader(byte[] b, int p)
    {
        public int P = p;
        public int U8() => b[P++];
        public int U16() { var v = BinaryPrimitives.ReadUInt16LittleEndian(b.AsSpan(P)); P += 2; return v; }
        public uint U32() { var v = BinaryPrimitives.ReadUInt32LittleEndian(b.AsSpan(P)); P += 4; return v; }
        public int I32() { var v = BinaryPrimitives.ReadInt32LittleEndian(b.AsSpan(P)); P += 4; return v; }
        public float F32() { var v = BinaryPrimitives.ReadSingleLittleEndian(b.AsSpan(P)); P += 4; return v; }
        public double F64() { var v = BinaryPrimitives.ReadDoubleLittleEndian(b.AsSpan(P)); P += 8; return v; }
        public long Uv()
        {
            long v = 0, m = 1;
            int c;
            do { c = b[P++]; v += (c & 127) * m; m *= 128; } while ((c & 128) != 0);
            return v;
        }
        public long Sv() { var u = Uv(); return u % 2 != 0 ? -(u + 1) / 2 : u / 2; }
        public byte[] Raw(int n) { var s = b.AsSpan(P, n).ToArray(); P += n; return s; }
    }

    private sealed class StringList
    {
        public readonly List<string> List = [];
        private readonly Dictionary<string, int> _map = new(StringComparer.Ordinal);
        public int Id(string s)
        {
            if (_map.TryGetValue(s, out var i)) return i;
            _map[s] = i = List.Count;
            List.Add(s);
            return i;
        }
    }

    // ---------------------------------------------------------------- write

    public static byte[] Encode(Blob blob)
    {
        var (ox, oy) = TileGrid.Origin(blob.I, blob.J);
        var strings = new StringList();
        var bodies = new List<(int Type, int Version, int Rows, byte[] Body)>();
        foreach (var s in blob.Sections)
        {
            var w = new Writer();
            var rows = 0;
            if (s.Rows is not null) { Table(w, s.Rows, strings, ox, oy, s.Tuple); rows = s.Rows.Count; }
            else if (s.HasJson) w.Uv(strings.Id(Js.Stringify(s.Json)));
            else if (s.Raster is { } r)
            {
                w.U16(r.W); w.U16(r.H); w.F32(r.Cell); w.F64(r.X0); w.F64(r.Y0); w.U8(r.Codec);
                w.Raw(r.Data);
                rows = r.W * r.H;
            }
            else if (s.Bytes is not null) { w.Uv(strings.Id(s.Name ?? "")); w.Uv(s.Bytes.Length); w.Raw(s.Bytes); }
            bodies.Add((s.Type, s.Version, rows, w.Out()));
        }
        var sw = new Writer();
        sw.Uv(strings.List.Count);
        foreach (var s in strings.List)
        {
            var bytes = Encoding.UTF8.GetBytes(s);
            sw.Uv(bytes.Length);
            sw.Raw(bytes);
        }
        bodies.Insert(0, (Strings, 1, strings.List.Count, sw.Out()));

        var o = new Writer();
        o.Raw("GDT1"u8);
        o.U16(1); o.U16(blob.Builder); o.I32(blob.I); o.I32(blob.J); o.U32(blob.Flags); o.U16(bodies.Count); o.U16(0);
        var off = 24 + bodies.Count * 16;
        foreach (var s in bodies)
        {
            o.U16(s.Type); o.U16(s.Version); o.U32((uint)off); o.U32((uint)s.Body.Length); o.U32((uint)s.Rows);
            off += s.Body.Length;
        }
        foreach (var s in bodies) o.Raw(s.Body);
        return o.Out();
    }

    private static bool IsPoint(object? p) =>
        p is double[] { Length: 2 } || p is List<object?> { Count: 2 } l && l[0] is double && l[1] is double;

    private static int KindOf(object? v) => v switch
    {
        null => Null,
        false => False,
        true => True,
        double or int or long => Num,
        string => Str,
        double[][] p => p.Length == 0 ? Nums : p.All(q => q.Length == 2) ? Pts : JsonKind,
        double[] => Nums,
        List<object?> l => l.Count > 0 && l.All(IsPoint) ? Pts : l.All(x => x is double or int or long) ? Nums : JsonKind,
        _ => JsonKind,
    };

    private static double[][] Points(object v) => v as double[][]
        ?? ((List<object?>)v).Select(p => p as double[] ?? ((List<object?>)p!).Select(x => Convert.ToDouble(x)).ToArray()).ToArray();

    private static double[] Numbers(object v) => v as double[]
        ?? (v is double[][] ? [] : ((List<object?>)v).Select(x => Convert.ToDouble(x)).ToArray());

    private static bool NegativeZero(double v) => v == 0 && double.IsNegative(v);

    // an integer number of centimetres that reads back as exactly v
    private static bool Cm(double v, out long c)
    {
        var r = JsMath.Round(v * 100);
        if (Math.Abs(r) <= MaxSafe && r == Math.Floor(r) && r / 100 == v) { c = (long)r; return true; }
        c = 0;
        return false;
    }

    private static bool SafeInt(double v) => v == Math.Floor(v) && Math.Abs(v) <= MaxSafe;

    private static void WriteNums(Writer w, IReadOnlyList<double> vals)
    {
        int ints = 0, cms = 0;
        foreach (var v in vals)
        {
            if (SafeInt(v) && !NegativeZero(v)) ints++;
            if (!NegativeZero(v) && Cm(v, out _)) cms++;
        }
        var mode = ints == vals.Count ? NumInt : cms * 2 >= vals.Count ? NumCm : NumF64;
        w.U8(mode);
        if (mode == NumF64) { foreach (var v in vals) w.F64(v); return; }
        var exceptions = new List<int>();
        var codes = new long[vals.Count];
        for (var i = 0; i < vals.Count; i++)
        {
            var v = vals[i];
            long c = 0;
            var holds = mode == NumInt ? SafeInt(v) && !NegativeZero(v) : !NegativeZero(v) && Cm(v, out c);
            if (!holds) { exceptions.Add(i); continue; }
            codes[i] = mode == NumInt ? (long)v : c;
        }
        w.Uv(exceptions.Count);
        var last = 0;
        foreach (var i in exceptions) { w.Uv(i - last); last = i; w.F64(vals[i]); }
        foreach (var c in codes) w.Sv(c);
    }

    private static void WritePts(Writer w, IReadOnlyList<double[][]> lists, double ox, double oy)
    {
        w.Uv(lists.Count);
        foreach (var l in lists) w.Uv(l.Length);
        var exact = lists.Select(l => l.All(p => Cm(p[0], out _) && Cm(p[1], out _))).ToArray();
        var raw = Enumerable.Range(0, lists.Count).Where(i => !exact[i]).ToList();
        w.Uv(raw.Count);
        var last = 0;
        foreach (var i in raw)
        {
            w.Uv(i - last);
            last = i;
            foreach (var p in lists[i]) { w.F64(p[0]); w.F64(p[1]); }
        }
        for (var axis = 0; axis < 2; axis++)
        {
            var previous = (long)((axis == 1 ? oy : ox) * 100);
            for (var i = 0; i < lists.Count; i++)
            {
                if (!exact[i]) continue;
                foreach (var p in lists[i])
                {
                    Cm(p[axis], out var c);
                    w.Sv(c - previous);
                    previous = c;
                }
            }
        }
    }

    private static void Table(Writer w, List<object?> rows, StringList strings, double ox, double oy, bool tuple)
    {
        if (tuple)
        {
            w.U8(1);
            WritePts(w, rows.Select(p => new[] { (double[])p! }).ToList(), ox, oy);
            return;
        }
        w.U8(0);
        var keys = new List<string>();
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (Row o in rows!)
            foreach (var k in o.Keys)
                if (seen.Add(k)) keys.Add(k);
        w.Uv(rows.Count);
        w.Uv(keys.Count);
        var kinds = new byte[rows.Count];
        foreach (var key in keys)
        {
            w.Uv(strings.Id(key));
            var vals = new object?[rows.Count];
            for (var i = 0; i < rows.Count; i++)
            {
                var has = ((Row)rows[i]!).TryGetValue(key, out vals[i]);
                kinds[i] = has ? (byte)KindOf(vals[i]) : Absent;
            }
            w.Raw(kinds);
            IEnumerable<object> Pick(int kind) => vals.Where((_, i) => kinds[i] == kind)!;
            var nums = Pick(Num).Select(Convert.ToDouble).ToList();
            if (nums.Count > 0) WriteNums(w, nums);
            foreach (string s in Pick(Str)) w.Uv(strings.Id(s));
            var pts = Pick(Pts).Select(Points).ToList();
            if (pts.Count > 0) WritePts(w, pts, ox, oy);
            var lists = Pick(Nums).Select(Numbers).ToList();
            if (lists.Count > 0)
            {
                foreach (var l in lists) w.Uv(l.Length);
                var flat = lists.SelectMany(l => l).ToList();
                if (flat.Count > 0) WriteNums(w, flat);
            }
            foreach (var j in vals.Where((_, i) => kinds[i] == JsonKind)) w.Uv(strings.Id(Js.Stringify(j)));
        }
    }

    // ---------------------------------------------------------------- read

    public static Blob Decode(byte[] b)
    {
        if (Encoding.ASCII.GetString(b, 0, 4) != "GDT1") throw new InvalidDataException("not a tile blob");
        var h = new Reader(b, 4);
        var format = h.U16();
        if (format > 1) throw new InvalidDataException($"tile format {format}");
        int builder = h.U16(), i = h.I32(), j = h.I32();
        var flags = h.U32();
        var n = h.U16();
        h.U16();
        var directory = new (int Type, int Version, int Offset, int Length, int Rows)[n];
        for (var k = 0; k < n; k++) directory[k] = (h.U16(), h.U16(), (int)h.U32(), (int)h.U32(), (int)h.U32());

        var strings = Array.Empty<string>();
        foreach (var s in directory.Where(s => s.Type == Strings))
        {
            var r = new Reader(b, s.Offset);
            strings = new string[r.Uv()];
            for (var k = 0; k < strings.Length; k++)
            {
                var len = (int)r.Uv();
                strings[k] = Encoding.UTF8.GetString(b, r.P, len);
                r.P += len;
            }
        }

        var (ox, oy) = TileGrid.Origin(i, j);
        var sections = new List<Section>();
        foreach (var s in directory.Where(s => s.Type != Strings))
        {
            var r = new Reader(b, s.Offset);
            var section = new Section { Type = s.Type, Version = s.Version };
            switch (s.Type)
            {
                case Meta:
                    section.HasJson = true;
                    section.Json = WorldBuilder.Json.Parse(strings[r.Uv()]);
                    break;
                case RasterType:
                    int w = r.U16(), height = r.U16();
                    var cell = r.F32();
                    double x0 = r.F64(), y0 = r.F64();
                    var codec = r.U8();
                    section.Raster = new Raster(w, height, cell, x0, y0, codec, r.Raw(s.Rows * (codec == 1 ? 2 : codec == 2 ? 4 : 1)));
                    break;
                case BlobType:
                    section.Name = strings[r.Uv()];
                    section.Bytes = r.Raw((int)r.Uv());
                    break;
                default:
                    section.Rows = ReadTable(r, strings, ox, oy, out section.Tuple);
                    break;
            }
            sections.Add(section);
        }
        return new Blob(i, j, flags, builder, sections);
    }

    private static List<object?> ReadTable(Reader r, string[] strings, double ox, double oy, out bool tuple)
    {
        tuple = r.U8() == 1;
        if (tuple) return ReadPts(r, ox, oy).Select(l => (object?)l[0]).ToList();
        int n = (int)r.Uv(), nk = (int)r.Uv();
        var rows = new Row[n];
        for (var i = 0; i < n; i++) rows[i] = new Row(StringComparer.Ordinal);
        for (var c = 0; c < nk; c++)
        {
            var key = strings[r.Uv()];
            var kinds = r.Raw(n);
            int Count(int kind) => kinds.Count(k => k == kind);
            var nums = Count(Num) is > 0 and var nn ? ReadNums(r, nn) : [];
            var strs = new string[Count(Str)];
            for (var i = 0; i < strs.Length; i++) strs[i] = strings[r.Uv()];
            var pts = Count(Pts) > 0 ? ReadPts(r, ox, oy) : [];
            var lists = new double[Count(Nums)][];
            if (lists.Length > 0)
            {
                var lens = new int[lists.Length];
                for (var i = 0; i < lens.Length; i++) lens[i] = (int)r.Uv();
                var total = lens.Sum();
                var flat = total > 0 ? ReadNums(r, total) : [];
                for (int i = 0, at = 0; i < lens.Length; at += lens[i++]) lists[i] = flat[at..(at + lens[i])];
            }
            var jsons = new object?[Count(JsonKind)];
            for (var i = 0; i < jsons.Length; i++) jsons[i] = WorldBuilder.Json.Parse(strings[r.Uv()]);
            int a = 0, s = 0, p = 0, l = 0, j = 0;
            for (var i = 0; i < n; i++)
                switch (kinds[i])
                {
                    case Absent: break;
                    case Null: rows[i][key] = null; break;
                    case False: rows[i][key] = false; break;
                    case True: rows[i][key] = true; break;
                    case Num: rows[i][key] = nums[a++]; break;
                    case Str: rows[i][key] = strs[s++]; break;
                    case Pts: rows[i][key] = pts[p++]; break;
                    case Nums: rows[i][key] = lists[l++]; break;
                    case JsonKind: rows[i][key] = jsons[j++]; break;
                    default: throw new InvalidDataException($"unknown value kind {kinds[i]}");
                }
        }
        return rows.Cast<object?>().ToList();
    }

    private static double[] ReadNums(Reader r, int n)
    {
        var mode = r.U8();
        var result = new double[n];
        if (mode == NumF64)
        {
            for (var i = 0; i < n; i++) result[i] = r.F64();
            return result;
        }
        var exceptions = new Dictionary<long, double>();
        var count = r.Uv();
        long last = 0;
        for (var k = 0; k < count; k++)
        {
            last += r.Uv();
            exceptions[last] = r.F64();
        }
        for (var i = 0; i < n; i++)
        {
            var code = r.Sv();
            result[i] = exceptions.TryGetValue(i, out var v) ? v : mode == NumInt ? code : code / 100.0;
        }
        return result;
    }

    private static double[][][] ReadPts(Reader r, double ox, double oy)
    {
        var result = new double[r.Uv()][][];
        for (var i = 0; i < result.Length; i++) result[i] = new double[r.Uv()][];
        var rawCount = r.Uv();
        var raw = new HashSet<long>();
        long last = 0;
        for (var k = 0; k < rawCount; k++)
        {
            last += r.Uv();
            raw.Add(last);
            var list = result[last];
            for (var q = 0; q < list.Length; q++) list[q] = [r.F64(), r.F64()];
        }
        for (var axis = 0; axis < 2; axis++)
        {
            var previous = (long)((axis == 1 ? oy : ox) * 100);
            for (var i = 0; i < result.Length; i++)
            {
                if (raw.Contains(i)) continue;
                var list = result[i];
                for (var q = 0; q < list.Length; q++)
                {
                    previous += r.Sv();
                    if (axis == 0) list[q] = [previous / 100.0, 0];
                    else list[q][1] = previous / 100.0;
                }
            }
        }
        return result;
    }
}
