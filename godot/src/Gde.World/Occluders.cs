using System.Numerics;

namespace Gde.World;

/// <summary>What of a baked mesh hides the things behind it, for the occlusion culling of the engine.</summary>
public static class Occluders
{
    /// <summary>A box on the ground where walls are not drawn: centre, unit axis and half sizes, as the mesh.</summary>
    public readonly record struct Hollow(float X, float Z, float Ux, float Uz, float HalfLength, float HalfWidth)
    {
        // the walls of a room stand on its edge
        private const float Margin = 1;

        // whether the triangle comes into the box; a little too often for one that lies askew, which only hides less
        internal bool Meets(Vector3 a, Vector3 b, Vector3 c)
        {
            float minU = float.MaxValue, maxU = float.MinValue, minV = float.MaxValue, maxV = float.MinValue;
            foreach (var p in (ReadOnlySpan<Vector3>)[a, b, c])
            {
                var (x, z) = (p.X - X, p.Z - Z);
                var (u, v) = (x * Ux + z * Uz, z * Ux - x * Uz);
                (minU, maxU, minV, maxV) = (Math.Min(minU, u), Math.Max(maxU, u), Math.Min(minV, v), Math.Max(maxV, v));
            }
            return minU < HalfLength + Margin && maxU > -HalfLength - Margin && minV < HalfWidth + Margin && maxV > -HalfWidth - Margin;
        }
    }

    /// <summary>Smaller triangles cost more to rasterise than they hide.</summary>
    private const float SmallestArea = 4;

    /// <summary>
    /// The large upright faces of the buildings as they are drawn, so that nothing is hidden that shows through a passage
    /// or past a model that is smaller than its footprint. Walls that come into a hollow hide nothing. Null when the mesh
    /// has none.
    /// </summary>
    public static (Vector3[] Vertices, int[] Indices)? Walls(BakedMesh mesh, IReadOnlyList<Hollow>? hollows = null)
    {
        var at = new Dictionary<int, int>();
        var vertices = new List<Vector3>();
        var indices = new List<int>();
        for (var t = 0; t + 2 < mesh.Indices.Count; t += 3)
        {
            var a = mesh.Positions[mesh.Indices[t]];
            var normal = Vector3.Cross(mesh.Positions[mesh.Indices[t + 1]] - a, mesh.Positions[mesh.Indices[t + 2]] - a);
            var length = normal.Length();
            if (length < 2 * SmallestArea || Math.Abs(normal.Y) > 0.3f * length) continue;
            if (hollows is not null && Open(hollows, a, mesh.Positions[mesh.Indices[t + 1]], mesh.Positions[mesh.Indices[t + 2]])) continue;
            for (var k = 0; k < 3; k++)
            {
                var v = mesh.Indices[t + k];
                if (!at.TryGetValue(v, out var id))
                {
                    at[v] = id = vertices.Count;
                    vertices.Add(mesh.Positions[v]);
                }
                indices.Add(id);
            }
        }
        return indices.Count == 0 ? null : ([.. vertices], [.. indices]);
    }

    private static bool Open(IReadOnlyList<Hollow> hollows, Vector3 a, Vector3 b, Vector3 c)
    {
        for (var i = 0; i < hollows.Count; i++)
            if (hollows[i].Meets(a, b, c)) return true;
        return false;
    }
}
