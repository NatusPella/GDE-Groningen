using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The photo colour in the far and horizon meshes: they are drawn past the window the ground shader reads, so there it goes
/// into the vertex colours. Also collects what shades the ground.
/// </summary>
internal sealed partial class TileBaker
{
    // as strong as the shader mixes it in close by
    private const float PhotoShare = 0.72f;

    /// <summary>Colour per cell of this tile (<see cref="GroundCover.Colour"/>), when it has a photo.</summary>
    public byte[]? Photo { get; init; }

    /// <summary>Outlines and heights of the buildings of a tile, for <see cref="GroundCover.Occlusion"/>.</summary>
    public static List<(Point[] Ring, double Height)> Shading(Table buildings)
    {
        var result = new List<(Point[], double)>(buildings.Rows);
        for (var row = 0; row < buildings.Rows; row++)
            // "hm" is the measured height; without one, three storeys
            if (buildings.Points("pts", row) is { Length: > 2 } ring)
                result.Add((ring, buildings.Number("hm", row, 0) is var h and > 0 ? h : 9));
        return result;
    }

    /// <summary>The painted colour with the photo round a point (tile metres) mixed in.</summary>
    private uint Photographed(uint paint, Vector2 at, float reach)
    {
        if (Photo is null) return paint;
        static int Cell(float v) => Math.Clamp((int)(v / GroundCover.CellMetres), 0, GroundCover.Cells - 1);
        int r = 0, g = 0, b = 0, n = 0;
        for (var x = Cell(at.X - reach); x <= Cell(at.X + reach); x++)
        for (var y = Cell(at.Y - reach); y <= Cell(at.Y + reach); y++)
        {
            var k = (y * GroundCover.Cells + x) * 3;
            if (Photo[k] == 0) continue;
            (r, g, b, n) = (r + Photo[k], g + Photo[k + 1], b + Photo[k + 2], n + 1);
        }
        if (n == 0) return paint;
        uint Channel(int shift, int sum) => (uint)MathF.Round(float.Lerp((paint >> shift) & 255, sum / (float)n, PhotoShare)) << shift;
        return (paint & 0xff000000) | Channel(0, r) | Channel(8, g) | Channel(16, b);
    }

    /// <summary>The ground under a tile as a few quads, each with the mean photo colour of its square.</summary>
    private void CoarseGround(BakedMesh mesh, int quads, float height)
    {
        if (Photo is null) quads = 1;
        var side = 1000f / quads;
        for (var x = 0; x < quads; x++)
        for (var y = 0; y < quads; y++)
        {
            Vector2 o = new(x * side, y * side);
            Geometry.Polygon(mesh, [o, o + new Vector2(side, 0), o + new Vector2(side), o + new Vector2(0, side)],
                height, Photographed(Land, o + new Vector2(side / 2), side / 2));
        }
    }
}
