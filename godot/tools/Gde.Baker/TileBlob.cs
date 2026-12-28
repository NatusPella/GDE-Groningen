using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.World;

namespace Gde.Baker;

internal enum Kind : byte { Absent, Null, False, True, Num, Str, Pts, Nums, Json }

/// <summary>One value of a table row: a number, a string (also the text of a JSON value), points or numbers.</summary>
internal readonly record struct Cell(Kind Kind, object? Value)
{
    public double Number => Value is double d ? d : 0;
    public string Text => Value as string ?? "";
    public Point[] Points => Value as Point[] ?? [];
}

/// <summary>A row with its keys in order, as an object of JavaScript keeps them.</summary>
internal sealed class Row
{
    private readonly List<(string Key, Cell Cell)> _cells = [];
    public IEnumerable<(string Key, Cell Cell)> Cells => _cells;
    public Cell this[string key] => _cells.Find(c => c.Key == key).Cell;

    public void Set(string key, Cell cell)
    {
        var at = _cells.FindIndex(c => c.Key == key);
        if (at < 0) _cells.Add((key, cell));
        else _cells[at] = (key, cell);
    }

    public void Remove(string key) => _cells.RemoveAll(c => c.Key == key);
}

/// <summary>
/// A tile blob taken apart far enough to change some of its tables and one BLOB and put it together again (byte layout:
/// game/js/gdt.js; reading for the game is Gde.World.Gdt). Sections nobody touches stay byte for byte.
/// </summary>
internal sealed class TileBlob
{
    public const int Buildings = 1, Roads = 2, Water = 3, Green = 4, Trees = 5, Rails = 6, Furniture = 12, Parcels = 16;
    private const int StringsType = 0, BlobType = 22;

    private sealed record Section(int Type, int Version, int Rows, byte[] Body);

    private readonly byte[] _raw;
    private readonly List<Section> _sections = [];
    private readonly List<string> _strings = [];
    private readonly Dictionary<string, int> _ids = [];
    public int I { get; }
    public int J { get; }

    public TileBlob(byte[] raw)
    {
        _raw = raw;
        if (raw.Length < 24 || Encoding.ASCII.GetString(raw, 0, 4) != "GDT1") throw new InvalidDataException("not a tile blob");
        var r = new Reader(raw, 4);
        if (r.U16() > 1) throw new InvalidDataException("tile format is newer than this reader");
        r.U16();
        I = r.I32();
        J = r.I32();
        r.U32();
        var count = r.U16();
        r.U16();
        for (var k = 0; k < count; k++)
        {
            int type = r.U16(), version = r.U16();
            int offset = (int)r.U32(), length = (int)r.U32(), rows = (int)r.U32();
            _sections.Add(new Section(type, version, rows, raw.AsSpan(offset, length).ToArray()));
        }
        var s = new Reader(_sections.First(q => q.Type == StringsType).Body, 0);
        var n = (int)s.Uv();
        for (var k = 0; k < n; k++)
        {
            var text = s.Str();
            _ids.TryAdd(text, k);
            _strings.Add(text);
        }
    }

    private double OriginX => 330 + 1000.0 * I;
    private double OriginY => 75 + 1000.0 * J;

    public List<Row>? Table(int type)
    {
        var section = _sections.FirstOrDefault(s => s.Type == type);
        if (section is null) return null;
        var r = new Reader(section.Body, 0);
        if (r.U8() != 0) return ReadPts(r).Select(l =>
        {
            var row = new Row();
            row.Set("p", new Cell(Kind.Pts, l));
            return row;
        }).ToList();
        var n = (int)r.Uv();
        var keys = (int)r.Uv();
        var rows = Enumerable.Range(0, n).Select(_ => new Row()).ToList();
        for (var c = 0; c < keys; c++)
        {
            var key = _strings[(int)r.Uv()];
            var kinds = r.Bytes(n).ToArray().Select(k => (Kind)k).ToArray();
            int Count(Kind kind) => kinds.Count(k => k == kind);
            var nums = Count(Kind.Num) > 0 ? ReadNums(r, Count(Kind.Num)) : [];
            var strs = new string[Count(Kind.Str)];
            for (var i = 0; i < strs.Length; i++) strs[i] = _strings[(int)r.Uv()];
            var pts = Count(Kind.Pts) > 0 ? ReadPts(r) : [];
            var lists = new double[Count(Kind.Nums)][];
            if (lists.Length > 0)
            {
                var lens = new int[lists.Length];
                for (var i = 0; i < lens.Length; i++) lens[i] = (int)r.Uv();
                var total = lens.Sum();
                var flat = total > 0 ? ReadNums(r, total) : [];
                var at = 0;
                for (var i = 0; i < lists.Length; i++)
                {
                    lists[i] = flat[at..(at + lens[i])];
                    at += lens[i];
                }
            }
            var jsons = new string[Count(Kind.Json)];
            for (var i = 0; i < jsons.Length; i++) jsons[i] = _strings[(int)r.Uv()];
            int a = 0, s = 0, p = 0, l = 0, j = 0;
            for (var row = 0; row < n; row++)
            {
                object? value = kinds[row] switch
                {
                    Kind.Num => nums[a++],
                    Kind.Str => strs[s++],
                    Kind.Pts => pts[p++],
                    Kind.Nums => lists[l++],
                    Kind.Json => jsons[j++],
                    _ => null,
                };
                if (kinds[row] != Kind.Absent) rows[row].Set(key, new Cell(kinds[row], value));
            }
        }
        return rows;
    }

    private int Id(string s)
    {
        if (_ids.TryGetValue(s, out var id)) return id;
        _strings.Add(s);
        return _ids[s] = _strings.Count - 1;
    }

    /// <summary>The blob with these tables encoded again and this BLOB set (in place of one with the same name).</summary>
    public byte[] Rebuild(IReadOnlyDictionary<int, List<Row>> tables, (string Name, byte[] Bytes)? blob)
    {
        var nameId = blob is { } named && _ids.TryGetValue(named.Name, out var existing) ? existing : -1;
        var all = new List<Section?>();
        foreach (var s in _sections)
        {
            if (s.Type == StringsType) all.Add(null);
            else if (s.Type == BlobType && nameId >= 0 && new Reader(s.Body, 0).Uv() == nameId) continue;
            else if (tables.TryGetValue(s.Type, out var rows)) all.Add(s with { Rows = rows.Count, Body = Encode(rows) });
            else all.Add(s);
        }
        // a table the tile did not have yet goes after the others
        foreach (var (type, rows) in tables)
            if (_sections.All(s => s.Type != type) && rows.Count > 0) all.Add(new Section(type, 1, rows.Count, Encode(rows)));
        if (blob is { } add)
        {
            var w = new Writer();
            w.Uv(Id(add.Name));
            w.Uv(add.Bytes.Length);
            w.Bytes(add.Bytes);
            all.Add(new Section(BlobType, 1, 0, w.Out()));
        }
        var strings = new Writer();
        strings.Uv(_strings.Count);
        foreach (var s in _strings) strings.Str(s);
        var at = all.IndexOf(null);
        all[at] = new Section(StringsType, _sections.First(s => s.Type == StringsType).Version, _strings.Count, strings.Out());

        var head = new Writer();
        head.Bytes(_raw.AsSpan(0, 20));
        head.U16(all.Count);
        head.U16(0);
        var offset = 24 + all.Count * 16;
        foreach (var s in all)
        {
            head.U16(s!.Type);
            head.U16(s.Version);
            head.U32((uint)offset);
            head.U32((uint)s.Body.Length);
            head.U32((uint)s.Rows);
            offset += s.Body.Length;
        }
        foreach (var s in all) head.Bytes(s!.Body);
        return head.Out();
    }

    private byte[] Encode(List<Row> rows)
    {
        var w = new Writer();
        w.U8(0);
        var keys = new List<string>();
        var seen = new HashSet<string>();
        foreach (var row in rows)
            foreach (var (key, _) in row.Cells)
                if (seen.Add(key)) keys.Add(key);
        w.Uv(rows.Count);
        w.Uv(keys.Count);
        foreach (var key in keys)
        {
            w.Uv(Id(key));
            var values = rows.Select(r => r[key]).ToList();
            foreach (var v in values) w.U8((byte)v.Kind);
            var nums = values.Where(v => v.Kind == Kind.Num).Select(v => v.Number).ToArray();
            if (nums.Length > 0) WriteNums(w, nums);
            foreach (var v in values.Where(v => v.Kind == Kind.Str)) w.Uv(Id(v.Text));
            var pts = values.Where(v => v.Kind == Kind.Pts).Select(v => v.Points).ToList();
            if (pts.Count > 0) WritePts(w, pts);
            var lists = values.Where(v => v.Kind == Kind.Nums).Select(v => (double[])v.Value!).ToList();
            if (lists.Count > 0)
            {
                foreach (var l in lists) w.Uv(l.Length);
                var flat = lists.SelectMany(l => l).ToArray();
                if (flat.Length > 0) WriteNums(w, flat);
            }
            foreach (var v in values.Where(v => v.Kind == Kind.Json)) w.Uv(Id(JsMath.Stringify(JsonNode.Parse(v.Text))));
        }
        return w.Out();
    }

    private static bool IsNegativeZero(double v) => v == 0 && double.IsNegative(v);
    private static bool IsSafeInteger(double v) => double.IsInteger(v) && Math.Abs(v) <= 9007199254740991;

    private static long? Centimetres(double v)
    {
        var c = JsMath.Round(v * 100);
        return IsSafeInteger(c) && c / 100 == v ? (long)c : null;
    }

    private static void WriteNums(Writer w, double[] values)
    {
        int ints = 0, cms = 0;
        foreach (var v in values)
        {
            if (IsSafeInteger(v) && !IsNegativeZero(v)) ints++;
            if (!IsNegativeZero(v) && Centimetres(v) is not null) cms++;
        }
        var mode = ints == values.Length ? 0 : cms * 2 >= values.Length ? 1 : 2;
        w.U8((byte)mode);
        if (mode == 2)
        {
            foreach (var v in values) w.F64(v);
            return;
        }
        var exceptions = new List<int>();
        var codes = new long[values.Length];
        for (var i = 0; i < values.Length; i++)
        {
            var v = values[i];
            long? code = IsNegativeZero(v) ? null : mode == 1 ? Centimetres(v) : IsSafeInteger(v) ? (long)v : null;
            if (code is null) exceptions.Add(i);
            codes[i] = code ?? 0;
        }
        w.Uv(exceptions.Count);
        var last = 0;
        foreach (var i in exceptions)
        {
            w.Uv(i - last);
            last = i;
            w.F64(values[i]);
        }
        foreach (var c in codes) w.Sv(c);
    }

    private void WritePts(Writer w, List<Point[]> lists)
    {
        w.Uv(lists.Count);
        foreach (var l in lists) w.Uv(l.Length);
        var exact = lists.Select(l => l.All(p => Centimetres(p.X) is not null && Centimetres(p.Y) is not null)).ToArray();
        var raw = Enumerable.Range(0, lists.Count).Where(i => !exact[i]).ToList();
        w.Uv(raw.Count);
        var last = 0;
        foreach (var i in raw)
        {
            w.Uv(i - last);
            last = i;
            foreach (var p in lists[i])
            {
                w.F64(p.X);
                w.F64(p.Y);
            }
        }
        for (var axis = 0; axis < 2; axis++)
        {
            var previous = (long)((axis == 0 ? OriginX : OriginY) * 100);
            for (var i = 0; i < lists.Count; i++)
            {
                if (!exact[i]) continue;
                foreach (var p in lists[i])
                {
                    var c = Centimetres(axis == 0 ? p.X : p.Y)!.Value;
                    w.Sv(c - previous);
                    previous = c;
                }
            }
        }
    }

    private Point[][] ReadPts(Reader r)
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
            for (var q = 0; q < result[last].Length; q++) result[last][q] = new Point(r.F64(), r.F64());
        }
        for (var axis = 0; axis < 2; axis++)
        {
            var previous = (long)((axis == 0 ? OriginX : OriginY) * 100);
            for (var i = 0; i < n; i++)
            {
                if (raw.Contains(i)) continue;
                for (var q = 0; q < result[i].Length; q++)
                {
                    previous += r.Sv();
                    result[i][q] = axis == 0 ? new Point(previous / 100.0, 0) : result[i][q] with { Y = previous / 100.0 };
                }
            }
        }
        return result;
    }

    private static double[] ReadNums(Reader r, int n)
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

    private sealed class Reader(byte[] b, int p)
    {
        private int _p = p;
        public byte U8() => b[_p++];
        public ushort U16() { var v = BitConverter.ToUInt16(b, _p); _p += 2; return v; }
        public uint U32() { var v = BitConverter.ToUInt32(b, _p); _p += 4; return v; }
        public int I32() { var v = BitConverter.ToInt32(b, _p); _p += 4; return v; }
        public double F64() { var v = BitConverter.ToDouble(b, _p); _p += 8; return v; }
        public ReadOnlySpan<byte> Bytes(int n) { var s = b.AsSpan(_p, n); _p += n; return s; }
        public string Str() => Encoding.UTF8.GetString(Bytes((int)Uv()));

        public long Uv()
        {
            long v = 0;
            var shift = 0;
            byte c;
            do
            {
                c = b[_p++];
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

    private sealed class Writer
    {
        private readonly MemoryStream _out = new();
        public void U8(byte v) => _out.WriteByte(v);
        public void U16(int v) => _out.Write(BitConverter.GetBytes((ushort)v));
        public void U32(uint v) => _out.Write(BitConverter.GetBytes(v));
        public void F64(double v) => _out.Write(BitConverter.GetBytes(v));
        public void Bytes(ReadOnlySpan<byte> b) => _out.Write(b);
        public byte[] Out() => _out.ToArray();

        public void Uv(long v)
        {
            for (; v >= 128; v >>= 7) _out.WriteByte((byte)((v & 127) | 128));
            _out.WriteByte((byte)v);
        }

        public void Sv(long v) => Uv(v < 0 ? -2 * v - 1 : 2 * v);

        public void Str(string s)
        {
            var b = Encoding.UTF8.GetBytes(s);
            Uv(b.Length);
            Bytes(b);
        }
    }
}
