using System.Numerics;
using Gde.World;

namespace Gde.Baker;

internal static class Geometry
{
    public static void Triangle(BakedMesh mesh, Vector3 a, Vector3 b, Vector3 c, Vector3 normal, uint color, Vector2 ua = default, Vector2 ub = default, Vector2 uc = default)
    {
        // Godot's front faces wind clockwise: the geometric cross product has to point away from the normal
        if (Vector3.Dot(Vector3.Cross(b - a, c - a), normal) > 0) ((b, c), (ub, uc)) = ((c, b), (uc, ub));
        mesh.Positions.Add(a);
        mesh.Positions.Add(b);
        mesh.Positions.Add(c);
        if (mesh.Kind == MeshKind.Collision) return;
        for (var i = 0; i < 3; i++)
        {
            mesh.Normals.Add(normal);
            mesh.Colors.Add(color);
        }
        mesh.Uvs.Add(ua);
        mesh.Uvs.Add(ub);
        mesh.Uvs.Add(uc);
    }

    public static void Polygon(BakedMesh mesh, IReadOnlyList<Vector2> ring, float height, uint color)
    {
        foreach (var (a, b, c) in Triangulate(ring))
            Triangle(mesh, At(ring[a], height), At(ring[b], height), At(ring[c], height), Vector3.UnitY, color);
    }

    public static Vector3 At(Vector2 p, float height) => new(p.X, height, p.Y);

    public static float Area(IReadOnlyList<Vector2> ring)
    {
        var sum = 0f;
        for (var i = 0; i < ring.Count; i++)
        {
            var (a, b) = (ring[i], ring[(i + 1) % ring.Count]);
            sum += a.X * b.Y - b.X * a.Y;
        }
        return sum / 2;
    }

    /// <summary>Ear clipping for a simple polygon without holes.</summary>
    private static IEnumerable<(int, int, int)> Triangulate(IReadOnlyList<Vector2> ring)
    {
        var order = Enumerable.Range(0, ring.Count).ToList();
        if (Area(ring) < 0) order.Reverse();
        var guard = ring.Count * ring.Count;
        var i = 0;
        while (order.Count > 3 && guard-- > 0)
        {
            var (p, c, n) = (order[(i + order.Count - 1) % order.Count], order[i % order.Count], order[(i + 1) % order.Count]);
            if (IsEar(ring, order, p, c, n))
            {
                yield return (p, c, n);
                order.RemoveAt(i % order.Count);
            }
            else i++;
        }
        if (order.Count == 3) yield return (order[0], order[1], order[2]);
    }

    private static bool IsEar(IReadOnlyList<Vector2> ring, List<int> order, int p, int c, int n)
    {
        Vector2 a = ring[p], b = ring[c], d = ring[n];
        if (Cross(b - a, d - a) <= 0) return false;
        foreach (var i in order)
        {
            var q = ring[i];
            if (i == p || i == c || i == n || q == a || q == b || q == d) continue;
            if (Cross(b - a, q - a) >= 0 && Cross(d - b, q - b) >= 0 && Cross(a - d, q - d) >= 0) return false;
        }
        return true;
    }

    private static float Cross(Vector2 a, Vector2 b) => a.X * b.Y - a.Y * b.X;
}
