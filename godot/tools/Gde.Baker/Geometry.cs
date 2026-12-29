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
        if (mesh.PositionsOnly) return;
        for (var i = 0; i < 3; i++)
        {
            mesh.Normals.Add(normal);
            mesh.Colors.Add(color);
            mesh.Trims.Add(mesh.Trim);
        }
        mesh.Uvs.Add(ua);
        mesh.Uvs.Add(ub);
        mesh.Uvs.Add(uc);
    }

    public static void Quad(BakedMesh mesh, Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 normal, uint color, Vector2 ua = default, Vector2 ub = default, Vector2 uc = default, Vector2 ud = default)
    {
        Triangle(mesh, a, b, c, normal, color, ua, ub, uc);
        Triangle(mesh, a, c, d, normal, color, ua, uc, ud);
    }

    public static void Polygon(BakedMesh mesh, IReadOnlyList<Vector2> ring, float height, uint color)
    {
        foreach (var (a, b, c) in Polygons.Triangulate(ring))
            Triangle(mesh, At(a, height), At(b, height), At(c, height), Vector3.UnitY, color, a, b, c);
    }

    /// <summary>A vertical face between two points, seen from the side the normal points to.</summary>
    public static void Wall(BakedMesh mesh, Vector2 a, Vector2 b, float bottomA, float bottomB, float topA, float topB, Vector2 normal, uint color, float u0 = 0, float u1 = 0, float v0 = 0, float v1 = 0) =>
        Quad(mesh, At(a, bottomA), At(b, bottomB), At(b, topB), At(a, topA), new Vector3(normal.X, 0, normal.Y), color, new(u0, v0), new(u1, v0), new(u1, v1), new(u0, v1));

    /// <summary>A box without bottom, turned by yaw around the vertical axis.</summary>
    public static void Box(BakedMesh mesh, Vector2 centre, float bottom, float top, float halfX, float halfY, float yaw, uint color)
    {
        var x = new Vector2(MathF.Cos(yaw), MathF.Sin(yaw)) * halfX;
        var y = new Vector2(-MathF.Sin(yaw), MathF.Cos(yaw)) * halfY;
        Span<Vector2> ring = [centre - x - y, centre + x - y, centre + x + y, centre - x + y];
        for (var i = 0; i < 4; i++)
        {
            Vector2 a = ring[i], b = ring[(i + 1) % 4];
            Wall(mesh, a, b, bottom, bottom, top, top, Vector2.Normalize((a + b) / 2 - centre), color);
        }
        Quad(mesh, At(ring[0], top), At(ring[1], top), At(ring[2], top), At(ring[3], top), Vector3.UnitY, color);
    }

    /// <summary>A square bar from one point to another, without ends.</summary>
    public static void Beam(BakedMesh mesh, Vector3 a, Vector3 b, float half, uint color)
    {
        var along = b - a;
        if (along.LengthSquared() < 1e-6f) return;
        along = Vector3.Normalize(along);
        var u = Vector3.Normalize(Vector3.Cross(along, MathF.Abs(along.Y) > 0.95f ? Vector3.UnitX : Vector3.UnitY)) * half;
        var v = Vector3.Normalize(Vector3.Cross(along, u)) * half;
        Span<Vector3> ring = [-u - v, u - v, u + v, -u + v];
        for (var i = 0; i < 4; i++)
        {
            Vector3 p = ring[i], q = ring[(i + 1) % 4];
            Quad(mesh, a + p, b + p, b + q, a + q, Vector3.Normalize(p + q), color);
        }
    }

    /// <summary>A sloping face; the normal is taken to the upper side.</summary>
    public static void Slope(BakedMesh mesh, Vector3 a, Vector3 b, Vector3 c, uint color, Vector2 ua = default, Vector2 ub = default, Vector2 uc = default)
    {
        var n = Vector3.Cross(b - a, c - a);
        if (n.LengthSquared() < 1e-6f) return;
        n = Vector3.Normalize(n);
        Triangle(mesh, a, b, c, n.Y < 0 ? -n : n, color, ua, ub, uc);
    }

    public static Vector3 At(Vector2 p, float height) => new(p.X, height, p.Y);
}
