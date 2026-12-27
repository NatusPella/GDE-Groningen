using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The water surface as small triangles near the banks, so the shader knows at every point how far the bank is, which way
/// the canal runs and whether a quay stands there. In the vertex colour: rg = flow, b = bank distance, a = 128 + flags (1 ditch, 2 quay, 4 sea).
/// </summary>
internal sealed partial class TileBaker
{
    private const float ShoreReach = 10, ShoreBucket = 16, CoarseWater = BakedTileFile.CellSize / 8f, FineWater = 4;
    private readonly Dictionary<(int, int), List<(Vector2 A, Vector2 B, bool Quay)>> _shore = [];

    // the edges of the water where no other water goes on
    private void Shores()
    {
        foreach (var w in _waters)
            for (var i = 0; i < w.Ring.Count; i++)
            {
                var (from, to) = (w.Ring[i], w.Ring[(i + 1) % w.Ring.Count]);
                var length = Vector2.Distance(from, to);
                if (length < 0.2f || OnTileCut(from, to)) continue;
                var outward = new Vector2((to - from).Y, -(to - from).X) / length;
                var pieces = (int)MathF.Ceiling(length / 8);
                for (var k = 0; k < pieces; k++)
                {
                    var a = Vector2.Lerp(from, to, (float)k / pieces);
                    var b = Vector2.Lerp(from, to, (float)(k + 1) / pieces);
                    if (_water.Contains((a + b) / 2 + outward * 0.4f)) continue;
                    Vector2 min = Vector2.Min(a, b), max = Vector2.Max(a, b);
                    for (var x = (int)MathF.Floor(min.X / ShoreBucket); x <= (int)MathF.Floor(max.X / ShoreBucket); x++)
                    for (var y = (int)MathF.Floor(min.Y / ShoreBucket); y <= (int)MathF.Floor(max.Y / ShoreBucket); y++)
                    {
                        if (!_shore.TryGetValue((x, y), out var list)) _shore[(x, y)] = list = [];
                        list.Add((a, b, w.Quay));
                    }
                }
            }
    }

    // the nearest bank within reach; reach itself when there is none
    private (float Distance, Vector2 Along, bool Quay) Shore(Vector2 p, float reach)
    {
        var best = (Distance: reach, Along: Vector2.UnitX, Quay: false);
        var around = (int)MathF.Ceiling(reach / ShoreBucket);
        int bx = (int)MathF.Floor(p.X / ShoreBucket), by = (int)MathF.Floor(p.Y / ShoreBucket);
        for (var x = bx - around; x <= bx + around; x++)
        for (var y = by - around; y <= by + around; y++)
            if (_shore.TryGetValue((x, y), out var list))
                foreach (var (a, b, quay) in list)
                {
                    var d = b - a;
                    var t = Math.Clamp(Vector2.Dot(p - a, d) / Math.Max(d.LengthSquared(), 1e-6f), 0, 1);
                    var distance = Vector2.Distance(p, a + d * t);
                    if (distance >= best.Distance) continue;
                    // one sense for both banks, or the water would flow against itself
                    var along = Vector2.Normalize(d);
                    if (along.X + 0.37f * along.Y < 0) along = -along;
                    best = (distance, along, quay);
                }
        return best;
    }

    private void WaterSurface(Vector2 a, Vector2 b, Vector2 c, float level, bool ditch, bool quay, bool sea)
    {
        if (Polygons.Cross(b - a, c - a) < 0) (b, c) = (c, b);
        Vector2 min = Vector2.Max(Vector2.Min(a, Vector2.Min(b, c)), Vector2.Zero), max = Vector2.Min(Vector2.Max(a, Vector2.Max(b, c)), new(1000));
        if (min.X >= max.X || min.Y >= max.Y) return;
        for (var x = (int)(min.X / CoarseWater); x * CoarseWater < max.X; x++)
        for (var y = (int)(min.Y / CoarseWater); y * CoarseWater < max.Y; y++)
            Leaf([a, b, c], new Vector2(x, y) * CoarseWater, CoarseWater, level, ditch, quay, sea);
    }

    // squares on a fixed grid, split where the bank is close; a ditch is shallow all over and needs none of that
    private void Leaf(List<Vector2> triangle, Vector2 corner, float size, float level, bool ditch, bool quay, bool sea)
    {
        var piece = Polygons.ClipRect(triangle, corner, corner + new Vector2(size));
        if (piece.Count < 3 || Polygons.Area(piece) < 0.05f) return;
        var middle = corner + new Vector2(size / 2);
        if (!ditch && size > FineWater && Shore(middle, ShoreReach - 1 + size * 0.71f).Distance < ShoreReach - 1 + size * 0.71f)
        {
            var half = size / 2;
            for (var i = 0; i < 4; i++) Leaf(triangle, corner + new Vector2(i % 2, i / 2) * half, half, level, ditch, quay, sea);
            return;
        }
        var mesh = Mesh(Cell(middle), MeshKind.Water);
        for (var i = 2; i < piece.Count; i++)
        {
            Vector2 p = piece[0], q = piece[i - 1], r = piece[i];
            // clockwise seen from above, as Geometry.Triangle does it
            if (Vector3.Cross(Geometry.At(q - p, 0), Geometry.At(r - p, 0)).Y > 0) (q, r) = (r, q);
            foreach (var v in (ReadOnlySpan<Vector2>)[p, q, r])
            {
                var shore = Shore(v, ShoreReach);
                var along = ditch ? Vector2.Zero : shore.Along;
                // a ditch has no banks worth measuring: shallow everywhere, with a foam line only at its corners
                var distance = ditch ? 1.2f : shore.Distance;
                var flags = 128 | (ditch ? 1 : 0) | (quay && shore.Quay ? 2 : 0) | (sea ? 4 : 0);
                mesh.Positions.Add(Geometry.At(v, level));
                mesh.Normals.Add(Vector3.UnitY);
                mesh.Colors.Add((uint)Byte(along.X * 0.5f + 0.5f) | (uint)Byte(along.Y * 0.5f + 0.5f) << 8 | (uint)Byte(distance / ShoreReach) << 16 | (uint)flags << 24);
                mesh.Uvs.Add(v);
            }
        }

        static int Byte(float v) => (int)MathF.Round(Math.Clamp(v, 0, 1) * 255);
    }
}
