using System.IO.Compression;
using Gde.Baker.Interiors;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The front door of a building as the tile bake hangs it on the wall. The one source of where a door is: the interior bake
/// (and with it the game) reads it back, so a room, its prompt and its open sign stand where the door is drawn.
/// </summary>
/// <param name="Edge">The wall in world metres, with the outward normal.</param>
/// <param name="Base">The sill above the ground of the building: a door follows the ground in front of it.</param>
/// <param name="Windows">The ground floor glass of that wall, c along the edge, heights above the sill.</param>
internal sealed record DrawnDoor(Interiors.Edge Edge, double C, double W, double H, bool Shop, double Base, double FloorH, int Floors, double Depth,
    int DoorColor, int FrameColor, IReadOnlyList<FacadeWindow> Windows, string? ShopKind);

/// <summary>doors/&lt;tile&gt;.bin next to the baked tiles. A building without a possible door has an entry with no door.</summary>
internal static class DoorFile
{
    private const int Magic = 0x31524f44; // 'DOR1'

    public static void Write(string path, IReadOnlyList<(ulong Id, DrawnDoor? Door)> doors)
    {
        using var zip = new GZipStream(File.Create(path), CompressionLevel.Fastest);
        using var w = new BinaryWriter(zip);
        w.Write(Magic);
        w.Write(doors.Count);
        foreach (var (id, door) in doors)
        {
            w.Write(id);
            w.Write(door is not null);
            if (door is null) continue;
            var e = door.Edge;
            foreach (var v in (ReadOnlySpan<double>)[e.Ax, e.Ay, e.Tx, e.Ty, e.Nx, e.Ny, e.Len, door.C, door.W, door.H, door.Base, door.FloorH, door.Depth]) w.Write(v);
            w.Write(door.Shop);
            w.Write(door.Floors);
            w.Write(door.DoorColor);
            w.Write(door.FrameColor);
            w.Write(door.ShopKind ?? "");
            w.Write((ushort)door.Windows.Count);
            foreach (var win in door.Windows)
                foreach (var v in (ReadOnlySpan<double>)[win.C, win.W, win.Y0, win.Y1]) w.Write((float)v);
        }
    }

    public static IEnumerable<(ulong Id, DrawnDoor? Door)> Read(string path)
    {
        using var zip = new GZipStream(File.OpenRead(path), CompressionMode.Decompress);
        using var r = new BinaryReader(new BufferedStream(zip));
        if (r.ReadInt32() != Magic) throw new InvalidDataException($"not a door file: {path}");
        for (var n = r.ReadInt32(); n > 0; n--)
        {
            var id = r.ReadUInt64();
            if (!r.ReadBoolean())
            {
                yield return (id, null);
                continue;
            }
            var edge = new Interiors.Edge(r.ReadDouble(), r.ReadDouble(), r.ReadDouble(), r.ReadDouble(), r.ReadDouble(), r.ReadDouble(), r.ReadDouble());
            var (c, w, h, low, floorH, depth) = (r.ReadDouble(), r.ReadDouble(), r.ReadDouble(), r.ReadDouble(), r.ReadDouble(), r.ReadDouble());
            var (shop, floors, colour, frame, kind) = (r.ReadBoolean(), r.ReadInt32(), r.ReadInt32(), r.ReadInt32(), r.ReadString());
            var windows = new FacadeWindow[r.ReadUInt16()];
            for (var i = 0; i < windows.Length; i++) windows[i] = new FacadeWindow(r.ReadSingle(), r.ReadSingle(), r.ReadSingle(), r.ReadSingle());
            yield return (id, new DrawnDoor(edge, c, w, h, shop, low, floorH, floors, depth, colour, frame, windows, kind.Length == 0 ? null : kind));
        }
    }

    /// <summary>All doors of a bake; a world without them has not had the tile bake that draws them.</summary>
    public static Dictionary<ulong, DrawnDoor?> ReadAll(string world)
    {
        var directory = Path.Combine(world, "doors");
        if (!Directory.Exists(directory)) throw new DirectoryNotFoundException($"no doors in {world}: bake the tiles first (bake.sh)");
        var all = new Dictionary<ulong, DrawnDoor?>();
        foreach (var file in Directory.EnumerateFiles(directory, "*.bin"))
            // two footprints with the same first corner share an id (as in the game): the first row has the room
            foreach (var (id, door) in Read(file)) all.TryAdd(id, door);
        return all;
    }

    /// <summary>The id of a building, as BakedStore.IdOf: its first corner in centimetres.</summary>
    public static ulong IdOf(Point p) => unchecked(((ulong)(long)Js.Round(p.X * 100) << 32) | (uint)(long)Js.Round(p.Y * 100));
}
