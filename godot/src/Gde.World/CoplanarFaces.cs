using System.Numerics;

namespace Gde.World;

/// <summary>
/// Faces of different colour that lie in one plane flicker (#917): the JavaScript game gave details a depth offset and
/// every building a nudge of a few millimetres, a baked mesh has neither. The baker lifts the smaller face of each such
/// pair off the other, along its own normal.
/// </summary>
public static class CoplanarFaces
{
    /// <summary>How far one face is lifted off the next; well above the 16 bit steps of a baked position.</summary>
    public const float Lift = 0.015f;

    // faces nearer than Fight flicker; a lifted face may land near another plane, so a stack takes in all within Reach
    private const float Fight = 0.008f, Reach = 0.02f, LeastArea = 0.02f;

    private readonly record struct Face(BakedMesh Mesh, int Index, Vector3 A, Vector3 B, Vector3 C, Vector3 Normal, uint Color, float Area);

    /// <summary>Returns how many triangles were lifted.</summary>
    public static int Separate(IEnumerable<BakedMesh> meshes)
    {
        var planes = new Dictionary<(int, int, int), List<(float D, Face Face)>>();
        foreach (var mesh in meshes)
            for (var i = 0; i + 2 < mesh.Indices.Count; i += 3)
            {
                Vector3 a = mesh.Positions[mesh.Indices[i]], b = mesh.Positions[mesh.Indices[i + 1]], c = mesh.Positions[mesh.Indices[i + 2]];
                var cross = Vector3.Cross(b - a, c - a);
                var length = cross.Length();
                if (length < 2 * LeastArea) continue;
                // the side the face is seen from: Godot's front faces wind clockwise, against the cross product
                var normal = -cross / length;
                var key = ((int)MathF.Round(normal.X * 100), (int)MathF.Round(normal.Y * 100), (int)MathF.Round(normal.Z * 100));
                if (!planes.TryGetValue(key, out var list)) planes[key] = list = [];
                list.Add((Vector3.Dot(normal, a), new(mesh, i, a, b, c, normal, mesh.Colors[mesh.Indices[i]], length / 2)));
            }
        var lifted = 0;
        var near = new List<Face>();
        foreach (var list in planes.Values)
        {
            list.Sort((p, q) => p.D.CompareTo(q.D));
            for (var start = 0; start < list.Count;)
            {
                var end = start + 1;
                while (end < list.Count && list[end].D - list[end - 1].D <= Reach) end++;
                if (end - start > 1)
                {
                    near.Clear();
                    for (var i = start; i < end; i++) near.Add(list[i].Face);
                    lifted += Stack(near);
                }
                start = end;
            }
        }
        return lifted;
    }

    // the large faces stay; each smaller one goes on top of what it covers
    private static int Stack(List<Face> faces)
    {
        var u = Vector3.Normalize(faces[0].B - faces[0].A);
        var v = Vector3.Cross(faces[0].Normal, u);
        var origin = faces[0].A;
        Vector2 Flat(Vector3 p) => new(Vector3.Dot(p - origin, u), Vector3.Dot(p - origin, v));
        var flat = new (Vector2 A, Vector2 B, Vector2 C, Vector2 Min, Vector2 Max)[faces.Count];
        faces.Sort((p, q) => q.Area.CompareTo(p.Area));
        // how far each face stands out after lifting
        var at = new float[faces.Count];
        var under = new List<int>();
        var lifted = 0;
        for (var i = 0; i < faces.Count; i++)
        {
            Vector2 a = Flat(faces[i].A), b = Flat(faces[i].B), c = Flat(faces[i].C);
            flat[i] = (a, b, c, Vector2.Min(a, Vector2.Min(b, c)), Vector2.Max(a, Vector2.Max(b, c)));
            under.Clear();
            for (var j = 0; j < i; j++)
            {
                if (faces[j].Color == faces[i].Color) continue;
                if (flat[j].Min.X >= flat[i].Max.X || flat[j].Max.X <= flat[i].Min.X
                    || flat[j].Min.Y >= flat[i].Max.Y || flat[j].Max.Y <= flat[i].Min.Y) continue;
                if (Overlap(flat[i], flat[j]) >= LeastArea) under.Add(j);
            }
            var own = Vector3.Dot(faces[0].Normal, faces[i].A - origin);
            at[i] = own;
            // a few steps is all a facade needs; a pile of the same thing must not grow out of the wall
            for (var step = 0; step < 8 && Blocked(at, under, at[i]); step++) at[i] += Lift;
            if (at[i] == own) continue;
            Move(faces[i], faces[i].Normal * (at[i] - own));
            lifted++;
        }
        return lifted;
    }

    private static bool Blocked(float[] at, List<int> under, float height)
    {
        foreach (var j in under)
            if (Math.Abs(at[j] - height) < Fight) return true;
        return false;
    }

    // the vertices may be shared with a neighbour that stays: the lifted face gets its own
    private static void Move(Face face, Vector3 by)
    {
        var mesh = face.Mesh;
        for (var k = 0; k < 3; k++)
        {
            var from = mesh.Indices[face.Index + k];
            mesh.Indices[face.Index + k] = mesh.Positions.Count;
            mesh.Positions.Add(mesh.Positions[from] + by);
            if (mesh.Normals.Count > from) mesh.Normals.Add(mesh.Normals[from]);
            if (mesh.Colors.Count > from) mesh.Colors.Add(mesh.Colors[from]);
            if (mesh.Uvs.Count > from) mesh.Uvs.Add(mesh.Uvs[from]);
            if (mesh.Trims.Count > from) mesh.Trims.Add(mesh.Trims[from]);
        }
    }

    // the area two triangles share: the one clipped by the three sides of the other
    private static float Overlap((Vector2 A, Vector2 B, Vector2 C, Vector2 Min, Vector2 Max) p, (Vector2 A, Vector2 B, Vector2 C, Vector2 Min, Vector2 Max) q)
    {
        Span<Vector2> polygon = stackalloc Vector2[8], next = stackalloc Vector2[8];
        (polygon[0], polygon[1], polygon[2]) = (p.A, p.B, p.C);
        var count = 3;
        var turn = Cross(q.B - q.A, q.C - q.A) >= 0 ? 1f : -1f;
        foreach (var (a, b) in (ReadOnlySpan<(Vector2, Vector2)>)[(q.A, q.B), (q.B, q.C), (q.C, q.A)])
        {
            var n = 0;
            for (var i = 0; i < count; i++)
            {
                Vector2 from = polygon[i], to = polygon[(i + 1) % count];
                float df = turn * Cross(b - a, from - a), dt = turn * Cross(b - a, to - a);
                if (df >= 0) next[n++] = from;
                if (df * dt < 0) next[n++] = from + (to - from) * (df / (df - dt));
            }
            count = n;
            if (count < 3) return 0;
            next[..count].CopyTo(polygon);
        }
        var area = 0f;
        for (var i = 0; i < count; i++) area += Cross(polygon[i], polygon[(i + 1) % count]);
        return MathF.Abs(area) / 2;
    }

    private static float Cross(Vector2 a, Vector2 b) => a.X * b.Y - a.Y * b.X;
}
