using System.Globalization;
using System.IO.Compression;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The fixed pieces of models/*.gdm.gz (ADR 0112): the triangles the builders of the JavaScript game made for one thing, by name.
/// Whether and where a piece stands depends on the map, and that is decided here. Each file is a list of named pieces; the
/// corners are doubles, so a piece placed as the game placed it gives the same floats.
/// </summary>
internal sealed partial class DetailParts
{
    private sealed record Piece(string[] Name, (byte Layer, byte Mode, double[] Corners, uint Color)[] Triangles)
    {
        public double Number(int at) => double.Parse(Name[at], CultureInfo.InvariantCulture);
    }

    private readonly Dictionary<string, List<Piece>> _pieces = [];

    private List<Piece> Pieces(string file)
    {
        if (_pieces.TryGetValue(file, out var list)) return list;
        _pieces[file] = list = [];
        using var data = new MemoryStream();
        using (var stream = typeof(DetailParts).Assembly.GetManifestResourceStream($"models/{file}.gdm")
            ?? throw new InvalidDataException($"no model file {file}"))
        using (var unzip = new GZipStream(stream, CompressionMode.Decompress))
            unzip.CopyTo(data);
        data.Position = 4;
        using var r = new BinaryReader(data);
        while (data.Position < data.Length)
        {
            var name = r.ReadString().Split(' ');
            var triangles = new (byte, byte, double[], uint)[r.ReadInt32()];
            for (var i = 0; i < triangles.Length; i++)
            {
                var (layer, mode) = (r.ReadByte(), r.ReadByte());
                var corners = new double[9];
                for (var k = 0; k < 9; k++) corners[k] = r.ReadDouble();
                triangles[i] = (layer, mode, corners, r.ReadUInt32());
            }
            list.Add(new Piece(name, triangles));
        }
        return list;
    }

    /// <summary>A piece, moved by (dx, dy) and turned by <paramref name="turn"/> about the vertical axis through its origin.</summary>
    private void Put(Piece piece, double dx = 0, double dy = 0, double turn = 0)
    {
        double c = Math.Cos(turn), s = Math.Sin(turn);
        foreach (var (layer, mode, k, color) in piece.Triangles)
        {
            P At(int i) => new(c * k[i] + s * k[i + 2] + dx, k[i + 1], -s * k[i] + c * k[i + 2] + dy);
            Triangle(layer, mode, At(0), At(3), At(6), color);
        }
    }

    private static bool InFootprint(DetailMap map, double x, double y, double reach) =>
        map.BuildingShapesNear(x, y, reach).Any(b => DetailMap.Inside(x, y, b.Points));
}
