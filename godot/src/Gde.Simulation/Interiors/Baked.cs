using System.IO.Compression;
using System.Text;
using Gde.Core;

namespace Gde.Interiors;

/// <summary>A box of a room, in the door frame (metres, y up). Material: 0 solid, 1 lamp (glows), 2 glass.</summary>
public readonly record struct DressBox(Rect Rect, float Y0, float Y1, int Color, byte Material);

/// <summary>A box of one piece of furniture: a across its front, c towards its front, y up.</summary>
public readonly record struct ShapeBox(float A0, float A1, float C0, float C1, float Y0, float Y1, int Color, byte Material);

/// <summary>The straight stair along a side wall (interiorupper.js): the ramp runs from VBot to VRamp, then a landing.</summary>
public sealed record Stairs(double U0, double U1, double VBot, double VRamp, double VTop, double Rise);

public sealed record Window(double U0, double U1, double Sill, double Top, bool Shop);

/// <summary>The colours of a level beyond the palette of its layout.</summary>
public sealed record LevelLook(int Ceiling, int FloorPattern, int Lamp, bool Pendant);

/// <summary>One floor or one apartment. Floor 0 is the ground floor; Apartment is the number on the door, 0 for a whole floor.</summary>
public sealed record BakedLevel(int Floor, int Apartment, string Name, Layout Layout, IReadOnlyList<DressBox> Dressing, Stairs? Stairs);

/// <summary>An interior as the planner of the JavaScript game made it (tools/interior-bake).</summary>
public sealed record BakedInterior(
    string Kind, string? Variant, string Label, string Info, ulong Seed, DoorFrame Frame, double DoorWidth, double DoorHeight,
    IReadOnlyList<Window> Windows, IReadOnlyList<BakedLevel> Levels);

/// <summary>
/// What is seen of a building from the street: its frame and its windows, and what kind of room is behind them
/// (kind, variant, seed and the wall and accent colour of the ground floor).
/// </summary>
public sealed record BakedFront(DoorFrame Frame, Window[] Windows, string Kind = "", string? Variant = null, ulong Seed = 0,
    int Wall = 0, int Accent = 0);

/// <summary>
/// The baked interiors, a file per world tile. A tile is read when the game comes near; a building is decoded when it
/// is asked for. Everybody with the same bake sees the same rooms: nothing of this goes over the net.
/// </summary>
public sealed class BakedStore
{
    private const uint Magic = 0x314e4947; // GIN1
    private const int ShapeBytes = 16; // six centimetre numbers, a colour and a material
    private readonly string _directory;
    // only where each building is; the records themselves would be well over a hundred megabytes around the city
    private readonly Dictionary<long, (int File, int Offset)> _records = [];
    private readonly List<string> _files = [];
    // per file the records, in the order of the file
    private readonly List<(int Offset, long Id)[]> _order = [];
    private readonly Dictionary<string, int> _read = new(StringComparer.Ordinal);
    // the tiles of the buildings asked for last, unpacked: the ones round a player
    private const int Unpacked = 4;
    private readonly List<(int File, byte[] Data)> _recent = [];
    // hundreds of thousands of shapes: the file is indexed once and a shape is decoded when a room asks for it
    private byte[] _shapeData = [];
    private Dictionary<ulong, int>? _shapeAt;
    private readonly Dictionary<ulong, ShapeBox[]> _shapes = [];

    private BakedStore(string directory) => _directory = directory;

    /// <summary>Null when nothing was baked: the game then plans its own rooms.</summary>
    public static BakedStore? Open(string directory) =>
        File.Exists(Path.Combine(directory, "shapes.bin")) ? new BakedStore(directory) : null;

    public string Directory => _directory;

    /// <summary>
    /// The id of a building, stable over runs, peers and the bake: its first corner in centimetres. North of the
    /// origin y is negative, so it goes through a signed number (a direct cast to uint gives 0 there).
    /// </summary>
    public static long IdOf(double x, double y) => ((long)Math.Round(x * 100) << 32) | (uint)(long)Math.Round(y * 100);

    /// <summary>Reads the buildings of a tile, such as "c_226_564". False when that tile was not baked.</summary>
    public bool ReadTile(string name)
    {
        if (_read.ContainsKey(name)) return true;
        var file = Path.Combine(_directory, name + ".gin");
        if (!File.Exists(file)) return false;
        // the list of buildings is at the start of the file, the rest is left packed
        using (var zipped = new GZipStream(File.OpenRead(file), CompressionMode.Decompress))
        {
            var head = new byte[8];
            zipped.ReadExactly(head);
            var h = new Reader(head, 0);
            if (h.U32() != Magic) throw new InvalidDataException(file);
            var count = (int)h.U32();
            var list = new byte[count * 16];
            zipped.ReadExactly(list);
            var r = new Reader(list, 0);
            var start = 8 + count * 16;
            var order = new List<(int Offset, long Id)>(count);
            for (var i = 0; i < count; i++)
            {
                var id = (long)r.U64();
                var offset = (int)r.U32();
                r.U32();
                if (_records.TryAdd(id, (_files.Count, start + offset))) order.Add((start + offset, id));
            }
            order.Sort();
            _order.Add([.. order]);
            _files.Add(file);
        }
        _read.Add(name, _files.Count - 1);
        return true;
    }

    public bool Has(long building) => _records.ContainsKey(building);

    public BakedInterior? Get(long building) =>
        _records.TryGetValue(building, out var at) ? Decode(new Reader(Tile(at.File), at.Offset)) : null;

    // the fronts per file, read on a worker: parsing a tile of them would cost milliseconds and hundreds of
    // kilobytes inside a tick
    private readonly Dictionary<int, Task<Dictionary<long, BakedFront>>> _fronts = [];

    /// <summary>Starts reading the fronts of a tile that was read, ahead of the first collision there.</summary>
    public void Prefetch(string name)
    {
        if (_read.TryGetValue(name, out var file)) Fronts(file);
    }

    /// <summary>
    /// Only the frame and the windows of a building, without decoding its rooms. A tile that was not prefetched is
    /// read now, all of it in one pass, and waited for.
    /// </summary>
    public BakedFront? Front(long building) =>
        _records.TryGetValue(building, out var at) ? Fronts(at.File).GetAwaiter().GetResult().GetValueOrDefault(building) : null;

    private Task<Dictionary<long, BakedFront>> Fronts(int file)
    {
        if (!_fronts.TryGetValue(file, out var reading)) _fronts[file] = reading = Start(_files[file], _order[file]);
        return reading;
    }

    // apart, or the closure is made on every call of Fronts
    private static Task<Dictionary<long, BakedFront>> Start(string file, (int Offset, long Id)[] records) => Task.Run(() => ReadFronts(file, records));

    // one pass through a small window: unpacking a whole tile would cost megabytes
    private const int HeadBytes = 8192;

    private static Dictionary<long, BakedFront> ReadFronts(string file, (int Offset, long Id)[] records)
    {
        var fronts = new Dictionary<long, BakedFront>(records.Length);
        var window = new byte[HeadBytes * 8];
        using var zipped = new GZipStream(File.OpenRead(file), CompressionMode.Decompress);
        // the window holds the bytes from start to start + length of the unpacked file
        int start = 0, length = 0;
        foreach (var (offset, id) in records)
        {
            if (offset + HeadBytes > start + length)
            {
                var keep = Math.Max(0, start + length - offset);
                if (keep > 0) Buffer.BlockCopy(window, offset - start, window, 0, keep);
                for (var skip = offset - (start + length); skip > 0;)
                {
                    var read = zipped.Read(window, 0, Math.Min(skip, window.Length));
                    if (read == 0) throw new InvalidDataException(file);
                    skip -= read;
                }
                (start, length) = (offset, keep + zipped.ReadAtLeast(window.AsSpan(keep), window.Length - keep, throwOnEndOfStream: false));
            }
            fronts[id] = Head(new Reader(window, offset - start));
        }
        return fronts;
    }

    private static BakedFront Head(Reader r)
    {
        // kind, sub, label and info, then the seed; the frame and the windows follow
        string kind = r.Str(), sub = r.Str();
        r.Skip(r.U16());
        r.Skip(r.U16());
        ulong seed = r.U32();
        var frame = new DoorFrame(r.F64(), r.F64(), r.F64(), r.F64(), r.F64(), r.F64());
        r.M();
        r.M();
        var windows = new Window[r.U8()];
        for (var i = 0; i < windows.Length; i++) windows[i] = new Window(r.M(), r.M(), r.M(), r.M(), r.U8() != 0);
        // the colours of the ground floor: after the floor number, the apartment, the name, the hall and the height
        int wall = 0, accent = 0;
        if (r.U16() > 0)
        {
            r.U8();
            r.U16();
            r.Skip(r.U16());
            r.Skip(5 * 2);
            wall = r.Rgb();
            r.Rgb();
            r.Rgb();
            accent = r.Rgb();
        }
        return new BakedFront(frame, windows, kind, sub.Length == 0 ? null : sub, seed, wall, accent);
    }

    private byte[] Tile(int file)
    {
        for (var i = 0; i < _recent.Count; i++)
        {
            if (_recent[i].File != file) continue;
            var found = _recent[i];
            if (i > 0)
            {
                _recent.RemoveAt(i);
                _recent.Insert(0, found);
            }
            return found.Data;
        }
        if (_recent.Count == Unpacked) _recent.RemoveAt(Unpacked - 1);
        var data = Unpack(_files[file]);
        _recent.Insert(0, (file, data));
        return data;
    }

    /// <summary>Reads the furniture file; do it off the game thread, else the first room waits for it.</summary>
    public void LoadShapes()
    {
        if (_shapeAt is not null) return;
        _shapeData = Unpack(Path.Combine(_directory, "shapes.bin"));
        var r = new Reader(_shapeData, 0);
        var count = (int)r.U32();
        var at = new Dictionary<ulong, int>(count);
        for (var i = 0; i < count; i++)
        {
            var key = r.U64();
            at[key] = r.At;
            r.Skip(r.U16() * ShapeBytes);
        }
        _shapeAt = at;
    }

    public int ShapeCount
    {
        get { LoadShapes(); return _shapeAt!.Count; }
    }

    public IReadOnlyList<ShapeBox> Shape(ulong id)
    {
        if (_shapes.TryGetValue(id, out var known)) return known;
        LoadShapes();
        if (!_shapeAt!.TryGetValue(id, out var at)) return [];
        var r = new Reader(_shapeData, at);
        var boxes = new ShapeBox[r.U16()];
        for (var b = 0; b < boxes.Length; b++)
            boxes[b] = new ShapeBox(r.M(), r.M(), r.M(), r.M(), r.M(), r.M(), r.Rgb(), r.U8());
        return _shapes[id] = boxes;
    }

    private static byte[] Unpack(string file)
    {
        using var zipped = new GZipStream(File.OpenRead(file), CompressionMode.Decompress);
        using var memory = new MemoryStream();
        zipped.CopyTo(memory);
        return memory.ToArray();
    }

    private static string Hex(int color) => "#" + color.ToString("x6");

    private static BakedInterior Decode(Reader r)
    {
        string kind = r.Str(), sub = r.Str(), label = r.Str(), info = r.Str();
        ulong seed = r.U32();
        var frame = new DoorFrame(r.F64(), r.F64(), r.F64(), r.F64(), r.F64(), r.F64());
        double doorWidth = r.M(), doorHeight = r.M();
        var windows = new Window[r.U8()];
        for (var i = 0; i < windows.Length; i++) windows[i] = new Window(r.M(), r.M(), r.M(), r.M(), r.U8() != 0);
        var levels = new BakedLevel[r.U16()];
        for (var i = 0; i < levels.Length; i++) levels[i] = Level(r);
        return new BakedInterior(kind, sub.Length == 0 ? null : sub, label, info, seed, frame, doorWidth, doorHeight, windows, levels);
    }

    private static BakedLevel Level(Reader r)
    {
        int floor = r.U8(), apartment = r.U16();
        var name = r.Str();
        var hall = r.Box();
        double height = r.M();
        int wall = r.Rgb(), ground = r.Rgb(), ceiling = r.Rgb(), accent = r.Rgb(), pattern = r.U8(), lamp = r.Rgb();
        var pendant = r.U8() != 0;
        var layout = new Layout
        {
            Hall = hall, Height = height, Palette = new Palette(Hex(wall), Hex(ground), Hex(accent)),
            Look = new LevelLook(ceiling, pattern, lamp, pendant),
        };
        for (var n = r.U8(); n > 0; n--)
        {
            var box = r.Box();
            layout.Walls.Add(box);
            layout.WallHeights.Add(r.M());
        }
        for (var n = r.U8(); n > 0; n--)
        {
            var id = r.Str();
            layout.Rooms.Add(new Room(id, r.Box()));
        }
        for (var n = r.U16(); n > 0; n--)
        {
            var type = r.Str();
            var shape = r.U64();
            double u = r.M(), v = r.M(), w = r.M(), d = r.M(), h = r.M(), y0 = r.M();
            var flags = r.U8();
            var face = (flags & 3) switch { 0 => Face.Door, 1 => Face.East, 2 => Face.Back, _ => Face.West };
            layout.Items.Add(new Item(type, u, v, w, d, h, y0, face, (flags & 4) != 0, false) { Shape = shape });
        }
        for (var n = r.U8(); n > 0; n--)
        {
            var role = r.Str();
            double u = r.M(), v = r.M();
            var flags = r.U8();
            var face = (flags & 3) switch { 0 => Face.Door, 1 => Face.East, 2 => Face.Back, _ => Face.West };
            layout.People.Add(new Person(role, u, v, face, (flags & 8) != 0));
        }
        for (var n = r.U16(); n > 0; n--)
        {
            var id = r.Str();
            double u = r.M(), v = r.M(), reach = r.M();
            int number = r.U16();
            layout.Use.Add(new UseSpot(id, u, v, reach) { Number = number, Name = r.Str() });
        }
        for (var n = r.U8(); n > 0; n--) layout.Lamps.Add((r.M(), r.M()));
        var dressing = new DressBox[r.U8()];
        for (var i = 0; i < dressing.Length; i++)
        {
            var box = r.Box();
            dressing[i] = new DressBox(box, r.M(), r.M(), r.Rgb(), r.U8());
        }
        var stairs = r.U8() != 0 ? new Stairs(r.M(), r.M(), r.M(), r.M(), r.M(), r.M()) : null;
        return new BakedLevel(floor, apartment, name, layout, dressing, stairs);
    }

    private sealed class Reader(byte[] data, int at)
    {
        private int _at = at;

        public int At => _at;
        public void Skip(int bytes) => _at += bytes;

        public byte U8() => data[_at++];
        public ushort U16() { var v = BitConverter.ToUInt16(data, _at); _at += 2; return v; }
        public uint U32() { var v = BitConverter.ToUInt32(data, _at); _at += 4; return v; }
        public ulong U64() { var v = BitConverter.ToUInt64(data, _at); _at += 8; return v; }
        public double F64() { var v = BitConverter.ToDouble(data, _at); _at += 8; return v; }
        /// <summary>Stored in centimetres.</summary>
        public float M() { var v = BitConverter.ToInt16(data, _at); _at += 2; return v / 100f; }
        public Rect Box() => new(M(), M(), M(), M());
        public int Rgb() => U8() << 16 | U8() << 8 | U8();

        public string Str()
        {
            var length = U16();
            var text = Encoding.UTF8.GetString(data, _at, length);
            _at += length;
            return text;
        }
    }
}
