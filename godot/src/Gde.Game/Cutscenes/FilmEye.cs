using System.Runtime.CompilerServices;
using Godot;

namespace Gde.Cutscenes;

/// <summary>
/// What is really drawn between the lens and a face: the meshes of the world, the set and the props. The choreography
/// knows nothing of a rampart or a signpost, so this asks the triangles themselves (#1659).
/// </summary>
public sealed class FilmEye
{
    // weak: a cache must not keep the meshes of a place that is gone (#1919)
    private static readonly ConditionalWeakTable<Mesh, Vector3[]> Faces = new();
    private readonly List<(Vector3[] Faces, Transform3D Back, Aabb Box)> _near = [];

    private readonly IReadOnlyCollection<Node>? _skipped;

    /// <summary>Takes in every mesh within reach of a point; people are not walls.</summary>
    public FilmEye(Node root, Node skip, Action<Aabb, List<(Mesh, Transform3D)>>? baked, Vector3 around, float reach, IReadOnlyCollection<Node>? alsoSkip = null)
    {
        var box = new Aabb(around - Vector3.One * reach, Vector3.One * reach * 2);
        _skipped = alsoSkip;
        Gather(root, skip, box);
        if (baked is null) return;
        var meshes = new List<(Mesh, Transform3D)>();
        baked(box, meshes);
        foreach (var (mesh, at) in meshes) Take(mesh, at, at * mesh.GetAabb());
    }

    private void Take(Mesh mesh, Transform3D at, Aabb box)
    {
        if (!Faces.TryGetValue(mesh, out var faces))
        {
            Faces.AddOrUpdate(mesh, faces = mesh.GetFaces());
        }
        _near.Add((faces, at.AffineInverse(), box));
    }

    /// <summary>The height of the ground that is drawn under a point, seen from just over a head; null without one.</summary>
    public float? Ground(Vector3 at, float above, float below)
    {
        Vector3 top = at with { Y = above }, bottom = at with { Y = below };
        // the ground comes in wide sheets; a crate or a car is no ground
        var hit = First(top, bottom, 8);
        return hit < 1 ? Mathf.Lerp(above, below, hit) : null;
    }

    private void Gather(Node node, Node skip, Aabb around)
    {
        if (node == skip || node is Node3D { Visible: false } || _skipped?.Contains(node) == true) return;
        if (node is MeshInstance3D { Mesh: { } mesh } part && part.Skin is null && part.Transparency < 0.5f)
        {
            var box = part.GlobalTransform * mesh.GetAabb();
            // skies and water sheets are kilometres wide and hide nobody
            if (box.Intersects(around) && box.GetLongestAxisSize() < 3000) Take(mesh, part.GlobalTransform, box);
        }
        foreach (var child in node.GetChildren()) Gather(child, skip, around);
    }

    /// <summary>How far along a..b the first surface is, 0..1; 1 when the line is free.</summary>
    public float First(Vector3 a, Vector3 b, float wide = 0)
    {
        var first = 1f;
        foreach (var (faces, back, box) in _near)
        {
            if (box.Size.X < wide || box.Size.Z < wide) continue;
            if (!box.IntersectsSegment(a, b) && !box.HasPoint(a)) continue;
            Vector3 from = back * a, dir = back * b - from;
            for (var i = 0; i + 2 < faces.Length; i += 3)
            {
                Vector3 p = faces[i], e1 = faces[i + 1] - p, e2 = faces[i + 2] - p;
                var h = dir.Cross(e2);
                var det = e1.Dot(h);
                if (Mathf.Abs(det) < 1e-9f) continue;
                var s = from - p;
                var u = s.Dot(h) / det;
                if (u is < 0 or > 1) continue;
                var q = s.Cross(e1);
                var v = dir.Dot(q) / det;
                if (v < 0 || u + v > 1) continue;
                var t = e2.Dot(q) / det;
                if (t > 0.001f && t < first) first = t;
            }
        }
        return first;
    }

    /// <summary>A wall or a post right by the lens takes a good part of the picture, even beside a free line to the face.</summary>
    public bool Crowded(Vector3 eye, Vector3 look, float fov, float aspect)
    {
        if (eye.DistanceSquaredTo(look) < 1e-4f) return false;
        var view = Basis.LookingAt(look - eye);
        var half = Mathf.Tan(Mathf.DegToRad(fov) / 2);
        var hits = 0;
        foreach (var x in (ReadOnlySpan<float>)[-0.7f, -0.35f, 0.35f, 0.7f])
        foreach (var y in (ReadOnlySpan<float>)[0, 0.5f])
            if (First(eye, eye + view * new Vector3(x * half * aspect, y * half, -1) * 1.3f) < 1) hits++;
        return hits >= 3;
    }

    /// <summary>Head and one side of it in plain sight.</summary>
    public bool Sees(Vector3 eye, Vector3 head)
    {
        if (First(eye, head) < 0.93f) return false;
        var side = (head - eye).Cross(Vector3.Up).Normalized() * 0.17f;
        return First(eye, head + side) >= 0.93f || First(eye, head - side) >= 0.93f;
    }

    /// <summary>Head inside the letterbox with air above it and clear of the subtitles, and neither on top of the lens nor a dot.</summary>
    public static bool Framed(Vector3 eye, Vector3 look, float fov, float aspect, Vector3 head)
    {
        if (eye.DistanceSquaredTo(look) < 1e-4f) return false;
        var local = Transform3D.Identity.LookingAt(look - eye).AffineInverse() * (head - eye);
        if (local.Z > -0.7f) return false;
        var half = -local.Z * Mathf.Tan(Mathf.DegToRad(fov) / 2);
        return Mathf.Abs(local.X) <= half * aspect * 0.9f && (local.Y + 0.2f) <= half * 0.78f && (local.Y - 0.1f) >= -half * 0.6f;
    }
}
