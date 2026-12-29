using System.IO.Compression;
using System.Text.Json;

namespace Gde.World;

/// <summary>A thing seen in street pictures: where (world metres) and which way its face looks (compass degrees, or none).</summary>
public readonly record struct PicturedThing(double X, double Y, string Kind, int? Heading)
{
    /// <summary>The unit direction the face looks, x east and y south.</summary>
    public (double X, double Y) Face => Heading is { } h ? (Math.Sin(h * Math.PI / 180), -Math.Cos(h * Math.PI / 180)) : (0, 0);
}

/// <summary>
/// Reads the tables with real positions of signs and street furniture (game/data/mapillary_*.json.gz, Mapillary
/// contributors, CC BY-SA 4.0): delta columns, positions in RD decimetres.
/// </summary>
public static class StreetPictureData
{
    public static List<PicturedThing> Read(string file)
    {
        using var stream = new GZipStream(File.OpenRead(file), CompressionMode.Decompress);
        using var document = JsonDocument.Parse(stream);
        var root = document.RootElement;
        int[] Column(string name) => root.GetProperty(name).EnumerateArray().Select(v => v.GetInt32()).ToArray();
        var kinds = root.GetProperty("kinds").EnumerateArray().Select(v => v.GetString()!).ToArray();
        int[] dx = Column("x"), dy = Column("y"), type = Column("t"), heading = Column("h");
        var things = new List<PicturedThing>(dx.Length);
        long x = 0, y = 0;
        for (var i = 0; i < dx.Length; i++)
        {
            x += dx[i];
            y += dy[i];
            things.Add(new(x / 10.0 - 233670, 582075 - y / 10.0, kinds[type[i]], heading[i] < 0 ? null : heading[i] * 5));
        }
        return things;
    }
}
