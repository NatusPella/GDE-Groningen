using System.IO.Compression;

namespace Gde.Rooms;

/// <summary>One vertex of the baked flat: flat metres (x along the glass facade, y up, z inwards), sRGB colour.</summary>
public readonly record struct FlatVertex(float X, float Y, float Z, byte R, byte G, byte B, byte A, bool Unlit);

/// <summary>
/// The flat of Tammo and Tessa as the JavaScript game builds it (tools/flat-bake), and the measures and rules of
/// game/js/flatplan.js and home.js that go with it.
/// </summary>
public static class FlatModel
{
    public const double WallHeight = 2.5, CutHeight = 1.05, WallThick = 0.14, UseReach = 1.5;

    /// <summary>Where you stand to use something (flatplan.js use); "desk" is the laptop on Tammo and Tessa's desk.</summary>
    public static readonly (string Id, double X, double Z)[] Uses =
    [
        ("bed", 5.65, 7.3), ("bed2", 8.75, 7.3), ("wardrobe", 4.7, 7.8), ("wardrobe2", 9.85, 6.2), ("fridge", 9.7, 1.9),
        ("fryer", 8.4, 1.4), ("door", 1.7, 8.4), ("desk", 1.6, 2.2), ("sofa", 3.9, 3.0),
    ];

    /// <summary>Just out of the lift, and where the companion sits on the couch (flatplan.js).</summary>
    public static readonly (double X, double Z) Entry = (1.7, 7.9), Couch = (3.15, 3.98);

    public const double CouchSeat = 0.46;

    /// <summary>The place on the couch beside the companion.</summary>
    public static readonly (double X, double Z) Seat = (4.3, 3.98);

    /// <summary>The nearest thing in reach, or null.</summary>
    public static string? UseAt(double x, double z)
    {
        string? best = null;
        var reach = UseReach * UseReach;
        foreach (var use in Uses)
        {
            var d = (use.X - x) * (use.X - x) + (use.Z - z) * (use.Z - z);
            if (d < reach) (best, reach) = (use.Id, d);
        }
        return best;
    }

    /// <summary>Does this wall stand between the camera and the player? It drops to hip height while it does.</summary>
    public static bool Blocks(float[] wall, double camX, double camZ, double x, double z)
    {
        static double Side(double ax, double az, double bx, double bz, double cx, double cz) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
        return Side(camX, camZ, x, z, wall[0], wall[1]) * Side(camX, camZ, x, z, wall[2], wall[3]) < 0
            && Side(wall[0], wall[1], wall[2], wall[3], camX, camZ) * Side(wall[0], wall[1], wall[2], wall[3], x, z) < 0;
    }

    public static Dictionary<string, FlatVertex[]> Load(string path)
    {
        using var file = File.OpenRead(path);
        using var zip = new GZipStream(file, CompressionMode.Decompress);
        using var whole = new MemoryStream();
        zip.CopyTo(whole);
        whole.Position = 0;
        using var read = new BinaryReader(whole);
        if (!read.ReadBytes(4).AsSpan().SequenceEqual("GDEF"u8)) throw new InvalidDataException("not a flat: " + path);
        var parts = new Dictionary<string, FlatVertex[]>();
        for (var n = read.ReadUInt32(); n > 0; n--)
        {
            var name = System.Text.Encoding.UTF8.GetString(read.ReadBytes(read.ReadByte()));
            var vertices = new FlatVertex[read.ReadUInt32()];
            for (var i = 0; i < vertices.Length; i++)
                vertices[i] = new FlatVertex(read.ReadSingle(), read.ReadSingle(), read.ReadSingle(),
                    read.ReadByte(), read.ReadByte(), read.ReadByte(), read.ReadByte(), read.ReadByte() != 0);
            parts[name] = vertices;
        }
        return parts;
    }
}
