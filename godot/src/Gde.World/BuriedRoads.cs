using System.Numerics;

namespace Gde.World;

/// <summary>
/// Looks in baked tiles for road and track that lies under the ground: the check behind "a car stands on the grass". Only the
/// bare ground counts, which has holes where a road is dug in; deeper than <see cref="Deepest"/> is a tunnel.
/// </summary>
public static class BuriedRoads
{
    private const float Margin = 0.01f, Deepest = 3, Bucket = 25;

    public readonly record struct Result(long Vertices, long Buried, float Worst)
    {
        public static Result operator +(Result a, Result b) => new(a.Vertices + b.Vertices, a.Buried + b.Buried, Math.Max(a.Worst, b.Worst));
    }

    public static Result Count(IReadOnlyList<BakedCell> cells)
    {
        var ground = new Dictionary<(int, int), List<(Vector3 A, Vector3 B, Vector3 C)>>();
        foreach (var (mesh, i) in Triangles(cells))
        {
            var colour = mesh.Colors[mesh.Indices[i]] & 0xffffff;
            if (colour != Red(GreenKinds.Land)) continue;
            Vector3 a = mesh.Positions[mesh.Indices[i]], b = mesh.Positions[mesh.Indices[i + 1]], c = mesh.Positions[mesh.Indices[i + 2]];
            for (var x = (int)MathF.Floor(MathF.Min(a.X, MathF.Min(b.X, c.X)) / Bucket); x <= (int)MathF.Floor(MathF.Max(a.X, MathF.Max(b.X, c.X)) / Bucket); x++)
            for (var z = (int)MathF.Floor(MathF.Min(a.Z, MathF.Min(b.Z, c.Z)) / Bucket); z <= (int)MathF.Floor(MathF.Max(a.Z, MathF.Max(b.Z, c.Z)) / Bucket); z++)
            {
                if (!ground.TryGetValue((x, z), out var list)) ground[(x, z)] = list = [];
                list.Add((a, b, c));
            }
        }

        long vertices = 0, buried = 0;
        var worst = 0f;
        foreach (var (mesh, i) in Triangles(cells))
        {
            var alpha = mesh.Colors[mesh.Indices[i]] >> 24;
            var surface = (int)(alpha & 15);
            var road = surface is Surface.Asphalt or Surface.MarkedAsphalt or Surface.Paving && (alpha >> 4 & 7) != 0;
            if (!road && surface != Surface.Ballast) continue;
            Vector3 a = mesh.Positions[mesh.Indices[i]], b = mesh.Positions[mesh.Indices[i + 1]], c = mesh.Positions[mesh.Indices[i + 2]];
            // the corners and the middle: a bump can come up between them
            foreach (var p in (ReadOnlySpan<Vector3>)[a, b, c, (a + b + c) / 3])
            {
                vertices++;
                if (!ground.TryGetValue(((int)MathF.Floor(p.X / Bucket), (int)MathF.Floor(p.Z / Bucket)), out var list)) continue;
                if (HeightAt(list, p) is not { } over || over - p.Y is not (> Margin and < Deepest)) continue;
                buried++;
                worst = MathF.Max(worst, over - p.Y);
            }
        }
        return new Result(vertices, buried, worst);
    }

    // vertex colours hold red in the lowest byte
    private static uint Red(int rgb) => (uint)((rgb >> 16 & 255) | (rgb & 0xff00) | (rgb & 255) << 16);

    private static IEnumerable<(BakedMesh Mesh, int First)> Triangles(IReadOnlyList<BakedCell> cells)
    {
        foreach (var cell in cells)
        foreach (var mesh in cell.Meshes)
            if (mesh.Kind == MeshKind.Ground)
                for (var i = 0; i + 2 < mesh.Indices.Count; i += 3)
                    yield return (mesh, i);
    }

    private static float? HeightAt(List<(Vector3 A, Vector3 B, Vector3 C)> triangles, Vector3 p)
    {
        foreach (var (a, b, c) in triangles)
        {
            var d = (b.Z - c.Z) * (a.X - c.X) + (c.X - b.X) * (a.Z - c.Z);
            if (MathF.Abs(d) < 1e-6f) continue;
            var u = ((b.Z - c.Z) * (p.X - c.X) + (c.X - b.X) * (p.Z - c.Z)) / d;
            var v = ((c.Z - a.Z) * (p.X - c.X) + (a.X - c.X) * (p.Z - c.Z)) / d;
            if (u < -0.001f || v < -0.001f || u + v > 1.001f) continue;
            return u * a.Y + v * b.Y + (1 - u - v) * c.Y;
        }
        return null;
    }
}
