using System.IO.Compression;
using System.Text;

namespace Gde.Interiors;

/// <summary>An oriented rectangle of a hand made hall, in world metres. A door room reaches out into the street.</summary>
public sealed record HallRoom(double X, double Y, double Ux, double Uy, double HalfLength, double HalfWidth, double Height, bool Door, string Name)
{
    public bool Has(double x, double y, double margin = 0)
    {
        double dx = x - X, dy = y - Y;
        return Math.Abs(dx * Ux + dy * Uy) <= HalfLength - margin && Math.Abs(dy * Ux - dx * Uy) <= HalfWidth - margin;
    }
}

/// <summary>A sign on a wall: position relative to the hall, height, width, the way it faces and its lines.</summary>
public sealed record HallSign(double X, double Y, double Height, double Width, double FaceX, double FaceY, string Text);

/// <summary>A corner of the drawn hall: metres relative to the hall (y up), sRGB colour and material (1 glows).</summary>
public readonly record struct HallVertex(float X, float Y, float Z, byte R, byte G, byte B, byte Material);

/// <summary>Forum, Martinikerk, Der Aa-kerk, the station hall, the Groninger Museum, ... (tools/interior-bake/halls.mjs).</summary>
public sealed record Hall(string Id, double X, double Y, HallRoom[] Rooms, HallSign[] Signs, HallVertex[] Triangles);

public sealed class HallSet(IReadOnlyList<Hall> halls)
{
    /// <summary>Room to stand in: the radius of a walker.</summary>
    private const double Radius = 0.3;

    public static HallSet Empty { get; } = new([]);

    /// <summary>The same halls but one, for a building the game draws itself now.</summary>
    public HallSet Without(string id) => new([.. halls.Where(h => h.Id != id)]);

    public IReadOnlyList<Hall> All => halls;

    public Hall? At(double x, double y)
    {
        foreach (var hall in halls)
            foreach (var room in hall.Rooms)
                if (room.Has(x, y)) return hall;
        return null;
    }

    /// <summary>Whether a spot lies under the roof of a hall; a door room reaches into the street (or is a passage) and does not count.</summary>
    public bool Indoors(double x, double y)
    {
        foreach (var hall in halls)
            foreach (var room in hall.Rooms)
                if (!room.Door && room.Has(x, y)) return true;
        return false;
    }

    /// <summary>
    /// A step in or around a hall. Null: the halls have nothing to say and the outside world decides. Otherwise
    /// whether the step may be taken: from inside only to floor, or out through a door room.
    /// </summary>
    public bool? Step(double fromX, double fromY, double toX, double toY)
    {
        bool inside = false, door = false, floor = false, onDoor = false;
        foreach (var hall in halls)
            foreach (var room in hall.Rooms)
            {
                if (room.Has(fromX, fromY))
                {
                    inside = true;
                    door |= room.Door;
                }
                if (!room.Has(toX, toY, Radius / 2)) continue;
                floor = true;
                onDoor |= room.Door;
            }
        if (inside) return floor || door;
        return onDoor ? true : null;
    }

    public static HallSet Load(string file)
    {
        if (!File.Exists(file)) return Empty;
        using var zipped = new GZipStream(File.OpenRead(file), CompressionMode.Decompress);
        using var r = new BinaryReader(zipped, Encoding.UTF8);
        float M() => r.ReadInt16() / 100f;
        string Str() => Encoding.UTF8.GetString(r.ReadBytes(r.ReadUInt16()));
        var halls = new Hall[r.ReadUInt32()];
        for (var i = 0; i < halls.Length; i++)
        {
            var id = Str();
            double x = r.ReadDouble(), y = r.ReadDouble();
            var rooms = new HallRoom[r.ReadUInt16()];
            for (var n = 0; n < rooms.Length; n++)
            {
                double cx = x + M(), cy = y + M(), ux = r.ReadDouble(), uy = r.ReadDouble(), hl = M(), hw = M(), h = M();
                var door = r.ReadByte() != 0;
                rooms[n] = new HallRoom(cx, cy, ux, uy, hl, hw, h, door, Str());
            }
            var signs = new HallSign[r.ReadUInt16()];
            for (var n = 0; n < signs.Length; n++) signs[n] = new HallSign(M(), M(), M(), M(), M(), M(), Str());
            var triangles = new HallVertex[r.ReadUInt32()];
            for (var n = 0; n < triangles.Length; n++)
                triangles[n] = new HallVertex(M(), M(), M(), r.ReadByte(), r.ReadByte(), r.ReadByte(), r.ReadByte());
            halls[i] = new Hall(id, x, y, rooms, signs, triangles);
        }
        return new HallSet(halls);
    }
}
