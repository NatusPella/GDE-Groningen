using System.IO.Compression;

namespace Gde.Rooms;

/// <summary>One vertex of the baked flat: flat metres (x along the glass facade, y up, z inwards), sRGB colour.</summary>
public readonly record struct FlatVertex(float X, float Y, float Z, byte R, byte G, byte B, byte A, bool Unlit);

/// <summary>
/// How full a flat of the tower is: empty (only looked at), bare (just moved in: a mattress, three boxes and a pot of
/// mustard) or furnished, once the story has done the home up.
/// </summary>
public enum FlatFill { Empty, Bare, Furnished }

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

    // just moved in: the mattress lies in the living room, one box holds the clothes and the laptop is on the floor
    private static readonly (string Id, double X, double Z)[] BareUses =
    [
        ("bed", 1.7, 3.6), ("wardrobe", 2.3, 4.9), ("fridge", 9.7, 1.9), ("fryer", 8.4, 1.4), ("door", 1.7, 8.4),
        ("desk", 1.6, 2.2), ("sofa", 3.9, 3.0),
    ];

    private static readonly (string Id, double X, double Z)[] EmptyUses = [("door", 1.7, 8.4)];

    public static (string Id, double X, double Z)[] UsesOf(FlatFill fill) => fill switch
    {
        FlatFill.Empty => EmptyUses,
        FlatFill.Bare => BareUses,
        _ => Uses,
    };

    /// <summary>Where the things of a bare flat lie: the mattress and the box with clothes, floor boxes in flat metres.</summary>
    public static readonly float[] Mattress = [0.2f, 2.7f, 1.15f, 4.65f], ClothesBox = [1.95f, 4.3f, 2.55f, 4.85f];

    /// <summary>The two boxes to sit on: where the couch will come.</summary>
    public static readonly float[][] SeatBoxes = [[2.85f, 3.7f, 3.45f, 4.25f], [4.0f, 3.7f, 4.6f, 4.25f]];

    /// <summary>The kitchen along the glass and the fridge: there from the first day.</summary>
    public static bool Fixed(double x, double z) => x > 6.9 && z < 1.05 || x > 10.0 && z is > 1.1 and < 2.1;

    /// <summary>The solids of the floor plan that stand in a flat without furniture: the kitchen and the fridge.</summary>
    public static IEnumerable<float[]> FixedSolids(IEnumerable<float[]> solids) =>
        solids.Where(s => Fixed((s[0] + s[2]) / 2, (s[1] + s[3]) / 2));

    /// <summary>
    /// The baked shell without its loose furniture. A piece is every set of triangles that share corners; one that stands
    /// inside the flat, above the floor and outside the kitchen, is furniture.
    /// </summary>
    public static FlatVertex[] Unfurnished(FlatVertex[] shell)
    {
        var parent = new int[shell.Length / 3];
        for (var i = 0; i < parent.Length; i++) parent[i] = i;
        int Find(int a)
        {
            while (parent[a] != a) a = parent[a] = parent[parent[a]];
            return a;
        }
        var corners = new Dictionary<(int, int, int), int>();
        for (var i = 0; i < parent.Length * 3; i++)
        {
            var v = shell[i];
            var key = ((int)MathF.Round(v.X * 1000), (int)MathF.Round(v.Y * 1000), (int)MathF.Round(v.Z * 1000));
            if (corners.TryGetValue(key, out var other)) parent[Find(i / 3)] = Find(other);
            else corners[key] = i / 3;
        }
        var bounds = new Dictionary<int, (float X0, float Y0, float Z0, float X1, float Y1, float Z1)>();
        for (var i = 0; i < parent.Length * 3; i++)
        {
            var (v, piece) = (shell[i], Find(i / 3));
            var b = bounds.TryGetValue(piece, out var known) ? known : (X0: v.X, Y0: v.Y, Z0: v.Z, X1: v.X, Y1: v.Y, Z1: v.Z);
            bounds[piece] = (Math.Min(b.X0, v.X), Math.Min(b.Y0, v.Y), Math.Min(b.Z0, v.Z), Math.Max(b.X1, v.X), Math.Max(b.Y1, v.Y), Math.Max(b.Z1, v.Z));
        }
        bool Loose(int piece)
        {
            var b = bounds[piece];
            return b is { X0: > -0.06f, X1: < 11.06f, Z0: > 0.12f, Z1: < 8.99f, Y0: > -0.06f, Y1: > 0.025f }
                && !Fixed((b.X0 + b.X1) / 2, (b.Z0 + b.Z1) / 2);
        }
        var kept = new List<FlatVertex>(shell.Length);
        for (var t = 0; t < parent.Length; t++)
            if (!Loose(Find(t))) kept.AddRange(shell.AsSpan(t * 3, 3));
        return [.. kept];
    }

    /// <summary>The nearest thing in reach, or null.</summary>
    public static string? UseAt(double x, double z, FlatFill fill = FlatFill.Furnished)
    {
        string? best = null;
        var reach = UseReach * UseReach;
        foreach (var use in UsesOf(fill))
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
