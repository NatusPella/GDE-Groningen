using System.Buffers;
using System.Collections.Concurrent;
using System.IO.Compression;
using System.Numerics;
using System.Runtime.InteropServices;

namespace Gde.World;

/// <summary>Drive: road surface above or below street level, only used for height queries.</summary>
/// <summary>BuildingDetail: the small parts of the facades and roofs, drawn only close by.</summary>
public enum MeshKind : byte { BuildingNear, BuildingFar, Ground, Water, Collision, Detail, Drive, BuildingDetail }

public enum InstanceKind : byte
{
    Tree, Lamp, Conifer, Poplar, Willow, SmallTree, Birch, Lantern, PathLamp, Mast, Bench, Bin, Container, Playground, Bollard, BikeRack,
    Shelter, PostBox, ChargePost, GiveWaySign, TrafficLight, Gate, StopSign, SpeedCamera, CatenaryPole, Column,
    /// <summary>A clump of trees, drawn beyond the reach of the single trees.</summary>
    FarTree,
    /// <summary>A few blades of grass along verges and in parks, only close by.</summary>
    GrassTuft,
    /// <summary>A tuft with flowers in meadows and parks, only close by.</summary>
    Flowers,
    /// <summary>The further tree species (Gde.World.TreeSpecies); Tree is the lime and SmallTree the cherry.
    /// Appended at the end, so tiles baked before keep their meaning.</summary>
    Plane, Oak, Beech, Ash, Maple, Chestnut, Alder, PollardWillow, FruitTree,
    /// <summary>A tuft of reed and rough grass along a ditch.</summary>
    Reed,
    /// <summary>Street detail and clutter (game/js/streetdetail.js, streetclutter.js, cityprops.js); front or length
    /// along +X. Kinds with colour variants carry 1 + the variant in the scale of an instance.</summary>
    GardenHedge, PicketFence, PlankFence, SiteFence, IndustrialFence, GardenPath,
    Kliko, Bike, BikeCrate, BikeBags, BikeBasket, BikeDown, Scooter, BikeHoop,
    Planter, PlanterFlowers, PlanterTree, Cabinet, LitterPillar, WasteColumn, StreetBollard, AdColumn,
    Zone30Sign, PrioritySign, FietsstraatSign, ParkingSign, BusSign, Signpost, VergePost, Hectometer,
    HayBale, TreeBed, MailBox, Carport, Pallets, ParkMeter, FacadePlant, DoorBench, Skip, HouseNumber,
    SandwichBoard, Kiosk, Railing, CafeTable, CafeChair, Parasol, MarketStall,
    Butts, Can, Cup, Flyer, BinBag, BikeWheel, Saddle, Sticker,
    /// <summary>Mapped lines cut into pieces of at most a few metres, so that they can be hit; the scale is the length.
    /// Appended at the end, so tiles baked before keep their meaning.</summary>
    MappedFence, MappedHedge, GuardRail,
    /// <summary>Solid things that the baked meshes already show: nothing is drawn for the instance.</summary>
    NoiseWall, GantryPost,
}

/// <summary>
/// The alpha byte of a vertex colour: surface in bits 0-3, facade style in bits 4-6, shop front in bit 7.
/// Read by building.gdshader; keep both in step.
/// </summary>
public static class Surface
{
    public const byte Plain = 0, Facade = 1, TallWindows = 2, Glass = 3, Industrial = 4, RoofTiles = 5, FlatRoof = 6,
        Grass = 7, Asphalt = 8, MarkedAsphalt = 9, Paving = 10, Ballast = 11, Brickwork = 12,
        // glass of a modelled window: lit at night, with a room behind it
        Pane = 13, ShopPane = 14,
        // a window of a landmark model: flat glass without a room behind it
        GlassPlain = 15;
    public const byte Shop = 128;
}

/// <summary>
/// The windows of one facade, read by building.gdshader: width and height as sixteenths of a bay and a storey in bits 0-3
/// and 4-7, the frame colour (index into <see cref="Frames"/>) in bits 8-11, a number of the building in bits 12-15.
/// Zero is a facade without trim.
/// </summary>
public static class FacadeTrim
{
    /// <summary>Frame colours (sRGB); the shader holds the same list.</summary>
    public static readonly int[] Frames = [0xece8de, 0x2f4a3a, 0x6b2a24, 0xd6cab0, 0x1f2a3a, 0x4a3322, 0x232323, 0x3a3c3e, 0x4a4d50, 0xf2efe6, 0x2f5a3a, 0xc9b99a];

    public static ushort Pack(float width, float height, int frame, int seed)
    {
        static int Sixteenth(float f) => Math.Clamp((int)MathF.Round(f * 16), 1, 15);
        return (ushort)(Sixteenth(width) | (Sixteenth(height) << 4) | ((frame & 15) << 8) | ((seed & 15) << 12));
    }
}

public readonly record struct Instance(float X, float Y, float Z, float Scale, float Yaw);

/// <summary>The alpha of a sign's colour: 1 lies flat on the road, read along the yaw.</summary>
public static class SignInk
{
    public const uint Flat = 1;
}

/// <summary>A line of text on a board in the world: middle of the line, facing by yaw (as instances), letter height and
/// widest width in metres, colour as the vertex colours (alpha unused).</summary>
public readonly record struct BakedSign(float X, float Y, float Z, float Yaw, float Height, float MaxWidth, uint Color, string Text);

/// <summary>A triangle list. As written by a baker it has no indices; a mesh read from disk is indexed.</summary>
public sealed class BakedMesh
{
    public required MeshKind Kind { get; set; }
    public List<Vector3> Positions { get; init; } = [];
    public List<Vector3> Normals { get; init; } = [];
    public List<uint> Colors { get; init; } = [];
    public List<Vector2> Uvs { get; init; } = [];
    public List<int> Indices { get; init; } = [];
    /// <summary>Per vertex what the facade windows look like (FacadeTrim), empty when no vertex has any.</summary>
    public List<ushort> Trims { get; init; } = [];
    /// <summary>The trim the baker gives the vertices it adds next.</summary>
    public ushort Trim { get; set; }
    public bool PositionsOnly => Kind is MeshKind.Collision or MeshKind.Drive;
}

public sealed class BakedCell
{
    public int X { get; init; }
    public int Y { get; init; }
    public List<BakedMesh> Meshes { get; init; } = [];
    public Dictionary<InstanceKind, List<Instance>> Instances { get; init; } = [];
    public List<BakedSign> Signs { get; init; } = [];
}

/// <summary>
/// Baked tile: cells with indexed triangle lists, positions relative to the tile origin. Vertex data is quantised per mesh
/// (16 bit positions and UVs, octahedral normals) and the whole file is Brotli compressed.
/// </summary>
public static class BakedTileFile
{
    public const int CellSize = 250;
    /// <summary>Tiles per side of one horizon block (directory "horizon", file "bx_by.gtl", block = floor(tile index / this)).</summary>
    public const int HorizonBlock = 8;
    private const int Magic = 0x344C5447, MagicWithoutTrim = 0x334C5447, MagicWithoutSigns = 0x324C5447; // "GTL4", "GTL3", "GTL2"

    public static void Write(string path, IReadOnlyCollection<BakedCell> cells)
    {
        using var file = File.Create(path);
        file.Write(BitConverter.GetBytes(Magic));
        using var w = new BinaryWriter(new BrotliStream(file, CompressionLevel.Optimal));
        w.Write(cells.Count);
        foreach (var cell in cells)
        {
            w.Write(cell.X);
            w.Write(cell.Y);
            w.Write(cell.Meshes.Count);
            foreach (var m in cell.Meshes) WriteMesh(w, m);
            w.Write(cell.Instances.Count);
            foreach (var (kind, list) in cell.Instances)
            {
                w.Write((byte)kind);
                w.Write(list.Count);
                foreach (var i in list) { w.Write(i.X); w.Write(i.Y); w.Write(i.Z); w.Write(i.Scale); w.Write(i.Yaw); }
            }
            w.Write(cell.Signs.Count);
            foreach (var t in cell.Signs)
            {
                w.Write(t.X); w.Write(t.Y); w.Write(t.Z); w.Write(t.Yaw); w.Write(t.Height); w.Write(t.MaxWidth); w.Write(t.Color); w.Write(t.Text);
            }
        }
    }

    private readonly record struct Vertex(ushort X, ushort Y, ushort Z, ushort Normal, uint Color, ushort U, ushort V, ushort Trim);

    private static void WriteMesh(BinaryWriter w, BakedMesh m)
    {
        var count = m.Indices.Count > 0 ? m.Indices.Count : m.Positions.Count;
        Vector3 min = new(float.MaxValue), max = new(float.MinValue);
        foreach (var p in m.Positions) (min, max) = (Vector3.Min(min, p), Vector3.Max(max, p));
        Vector2 uvMin = new(float.MaxValue), uvMax = new(float.MinValue);
        foreach (var u in m.Uvs) (uvMin, uvMax) = (Vector2.Min(uvMin, u), Vector2.Max(uvMax, u));
        if (m.Positions.Count == 0) min = max = Vector3.Zero;
        if (m.Uvs.Count == 0) uvMin = uvMax = Vector2.Zero;
        var step = (max - min) / 65535f;
        var uvStep = (uvMax - uvMin) / 65535f;

        var trimmed = !m.PositionsOnly && m.Trims.Count == m.Positions.Count && m.Trims.Exists(t => t != 0);
        var lookup = new Dictionary<Vertex, int>();
        var vertices = new List<Vertex>();
        var indices = new int[count];
        for (var i = 0; i < count; i++)
        {
            var at = m.Indices.Count > 0 ? m.Indices[i] : i;
            var p = m.Positions[at];
            var v = new Vertex(Quantise(p.X - min.X, step.X), Quantise(p.Y - min.Y, step.Y), Quantise(p.Z - min.Z, step.Z), 0, 0, 0, 0, 0);
            if (!m.PositionsOnly)
                v = v with
                {
                    Normal = Pack(m.Normals[at]), Color = m.Colors[at],
                    U = Quantise(m.Uvs[at].X - uvMin.X, uvStep.X), V = Quantise(m.Uvs[at].Y - uvMin.Y, uvStep.Y),
                    Trim = trimmed ? m.Trims[at] : (ushort)0,
                };
            if (!lookup.TryGetValue(v, out var id))
            {
                lookup[v] = id = vertices.Count;
                vertices.Add(v);
            }
            indices[i] = id;
        }

        w.Write((byte)m.Kind);
        w.Write(vertices.Count);
        w.Write(count);
        Write(w, min);
        Write(w, step);
        // one stream per component: similar values next to each other compress well
        foreach (var v in vertices) w.Write(v.X);
        foreach (var v in vertices) w.Write(v.Y);
        foreach (var v in vertices) w.Write(v.Z);
        if (!m.PositionsOnly)
        {
            w.Write(uvMin.X); w.Write(uvMin.Y); w.Write(uvStep.X); w.Write(uvStep.Y);
            foreach (var v in vertices) w.Write(v.Normal);
            foreach (var v in vertices) w.Write(v.Color);
            foreach (var v in vertices) w.Write(v.U);
            foreach (var v in vertices) w.Write(v.V);
            w.Write(trimmed);
            if (trimmed) foreach (var v in vertices) w.Write(v.Trim);
        }
        // indices relative to the highest so far: a new vertex is 0
        var next = 0;
        foreach (var i in indices)
        {
            w.Write7BitEncodedInt(next - i);
            if (i == next) next++;
        }
    }

    private static ushort Quantise(float offset, float step) => step > 0 ? (ushort)Math.Clamp(MathF.Round(offset / step), 0, 65535) : (ushort)0;

    /// <summary>
    /// The most bytes of lists that are kept for the next read. Without a bound the spares of the start, when every
    /// tile round the player and all buildings are read at once, stayed as some 400 MB for as long as the game ran (#2035).
    /// </summary>
    public static long SpareBudget { get; set; } = 96L << 20;
    private static long _spareBytes;

    /// <summary>What the spare lists hold now.</summary>
    public static long SpareBytes => Interlocked.Read(ref _spareBytes);

    private static long BytesOf(BakedMesh m) => 12L * m.Positions.Capacity + 12L * m.Normals.Capacity + 4L * m.Colors.Capacity
        + 8L * m.Uvs.Capacity + 4L * m.Indices.Capacity + 2L * m.Trims.Capacity;

    // meshes given back by a reader that has copied what it needs: their lists are megabytes, which would otherwise
    // be garbage on the large object heap for every tile streamed. Kept by size, in powers of two, so that a list
    // that is taken again does not have to grow.
    private const int SmallestClass = 8, Classes = 24, VerticesPerClass = 1 << 19, AtLeast = 3;
    private static readonly ConcurrentStack<BakedMesh>[] Spare = [.. Enumerable.Range(0, Classes).Select(_ => new ConcurrentStack<BakedMesh>())];

    private static int ClassOf(int count) => Math.Clamp(32 - BitOperations.LeadingZeroCount((uint)Math.Max(count - 1, 0)), SmallestClass, Classes - 1);

    /// <summary>Gives the lists of a tile back to the next read. The cells must not be used after this.</summary>
    public static void Recycle(List<BakedCell> cells)
    {
        foreach (var cell in cells) Recycle(cell);
    }

    /// <summary>The same for one cell of <see cref="Cells"/>.</summary>
    public static void Recycle(BakedCell cell)
    {
        foreach (var m in cell.Meshes) Recycle(m);
        cell.Meshes.Clear();
    }

    public static void Recycle(BakedMesh m)
    {
        var size = ClassOf(m.Positions.Capacity);
        // the count is a little loose between threads, which only keeps a list too many
        if (Spare[size].Count >= Math.Max(AtLeast, VerticesPerClass >> size)) return;
        var bytes = BytesOf(m);
        if (Interlocked.Add(ref _spareBytes, bytes) > SpareBudget)
        {
            Interlocked.Add(ref _spareBytes, -bytes);
            return;
        }
        m.Positions.Clear();
        m.Normals.Clear();
        m.Colors.Clear();
        m.Uvs.Clear();
        m.Indices.Clear();
        m.Trims.Clear();
        m.Trim = 0;
        Spare[size].Push(m);
    }

    private static BakedMesh Take(MeshKind kind, int vertices, int indices)
    {
        var size = ClassOf(vertices);
        // one class larger is still a good fit
        if (Spare[size].TryPop(out var mesh) || size + 1 < Classes && Spare[size + 1].TryPop(out mesh))
            Interlocked.Add(ref _spareBytes, -BytesOf(mesh));
        else
            mesh = new BakedMesh { Kind = kind, Positions = new(1 << size) };
        mesh.Kind = kind;
        mesh.Positions.EnsureCapacity(vertices);
        mesh.Indices.EnsureCapacity(1 << ClassOf(indices));
        return mesh;
    }

    public static List<BakedCell> Read(string path) => [.. Cells(path)];

    private static int ReadMagic(Stream file)
    {
        Span<byte> head = stackalloc byte[4];
        return file.ReadAtLeast(head, 4, false) < 4 ? 0 : BitConverter.ToInt32(head);
    }

    /// <summary>
    /// The cells one by one, so that who gives each back with <see cref="Recycle(BakedCell)"/> before the next holds
    /// the meshes of one cell and not of a whole tile.
    /// </summary>
    public static IEnumerable<BakedCell> Cells(string path)
    {
        using var file = File.OpenRead(path);
        var magic = ReadMagic(file);
        if (magic != Magic && magic != MagicWithoutTrim && magic != MagicWithoutSigns) throw new InvalidDataException($"not a baked tile of this version: {path}");
        // unpacked as it is read: the whole tile is tens of megabytes, and a buffer of that size per reading thread stays
        using var z = new BufferedStream(new BrotliStream(file, CompressionMode.Decompress), 1 << 16);
        using var r = new BinaryReader(z, System.Text.Encoding.UTF8);
        for (var c = r.ReadInt32(); c > 0; c--)
        {
            var cell = new BakedCell { X = r.ReadInt32(), Y = r.ReadInt32() };
            for (var m = r.ReadInt32(); m > 0; m--) cell.Meshes.Add(ReadMesh(r, magic == Magic));
            for (var k = r.ReadInt32(); k > 0; k--)
            {
                var kind = (InstanceKind)r.ReadByte();
                var n = r.ReadInt32();
                var list = new List<Instance>(n);
                for (var i = 0; i < n; i++) list.Add(new Instance(r.ReadSingle(), r.ReadSingle(), r.ReadSingle(), r.ReadSingle(), r.ReadSingle()));
                cell.Instances[kind] = list;
            }
            if (magic != MagicWithoutSigns)
                for (var t = r.ReadInt32(); t > 0; t--)
                    cell.Signs.Add(new BakedSign(r.ReadSingle(), r.ReadSingle(), r.ReadSingle(), r.ReadSingle(), r.ReadSingle(), r.ReadSingle(), r.ReadUInt32(), r.ReadString()));
            yield return cell;
        }
    }

    private static void Fill(BinaryReader r, Span<ushort> into) => r.BaseStream.ReadExactly(MemoryMarshal.AsBytes(into));

    private static BakedMesh ReadMesh(BinaryReader r, bool mayHaveTrim)
    {
        var kind = (MeshKind)r.ReadByte();
        var n = r.ReadInt32();
        var count = r.ReadInt32();
        var mesh = Take(kind, n, count);
        Vector3 min = ReadVector(r), step = ReadVector(r);
        // every list gets its size at once and the quantised values are borrowed: streaming leaves little garbage
        var q = ArrayPool<ushort>.Shared.Rent(3 * n);
        Fill(r, q.AsSpan(0, 3 * n));
        for (var i = 0; i < n; i++) mesh.Positions.Add(min + new Vector3(q[i], q[n + i], q[2 * n + i]) * step);
        if (!mesh.PositionsOnly)
        {
            var uvMin = new Vector2(r.ReadSingle(), r.ReadSingle());
            var uvStep = new Vector2(r.ReadSingle(), r.ReadSingle());
            // as large as the positions, so that the next tile finds them ready
            var room = mesh.Positions.Capacity;
            mesh.Normals.EnsureCapacity(room);
            mesh.Colors.EnsureCapacity(room);
            mesh.Uvs.EnsureCapacity(room);
            for (var i = 0; i < n; i++) mesh.Normals.Add(Unpack(r.ReadUInt16()));
            for (var i = 0; i < n; i++) mesh.Colors.Add(r.ReadUInt32());
            Fill(r, q.AsSpan(0, 2 * n));
            for (var i = 0; i < n; i++) mesh.Uvs.Add(uvMin + new Vector2(q[i], q[n + i]) * uvStep);
            if (mayHaveTrim && r.ReadBoolean())
            {
                mesh.Trims.EnsureCapacity(room);
                for (var i = 0; i < n; i++) mesh.Trims.Add(r.ReadUInt16());
            }
        }
        ArrayPool<ushort>.Shared.Return(q);
        var next = 0;
        for (var i = 0; i < count; i++)
        {
            var index = next - r.Read7BitEncodedInt();
            if (index == next) next++;
            mesh.Indices.Add(index);
        }
        return mesh;
    }

    // octahedral encoding, 8 bits per axis
    private static ushort Pack(Vector3 n)
    {
        var sum = MathF.Abs(n.X) + MathF.Abs(n.Y) + MathF.Abs(n.Z);
        if (sum < 1e-6f) return Pack(Vector3.UnitY);
        float x = n.X / sum, y = n.Z / sum;
        if (n.Y < 0) (x, y) = ((1 - MathF.Abs(y)) * MathF.CopySign(1, x), (1 - MathF.Abs(x)) * MathF.CopySign(1, y));
        return (ushort)((int)MathF.Round((x * 0.5f + 0.5f) * 254) | ((int)MathF.Round((y * 0.5f + 0.5f) * 254) << 8));
    }

    private static Vector3 Unpack(ushort packed)
    {
        float x = (packed & 255) / 127f - 1, z = (packed >> 8) / 127f - 1;
        var y = 1 - MathF.Abs(x) - MathF.Abs(z);
        if (y < 0) (x, z) = ((1 - MathF.Abs(z)) * MathF.CopySign(1, x), (1 - MathF.Abs(x)) * MathF.CopySign(1, z));
        return Vector3.Normalize(new Vector3(x, y, z));
    }

    private static void Write(BinaryWriter w, Vector3 v) { w.Write(v.X); w.Write(v.Y); w.Write(v.Z); }
    private static Vector3 ReadVector(BinaryReader r) => new(r.ReadSingle(), r.ReadSingle(), r.ReadSingle());
}

public sealed record BakedTileEntry(string Key, int I, int J);

public sealed record BakedManifest(List<BakedTileEntry> Tiles, List<double[]> Route, bool TestArea = false);
