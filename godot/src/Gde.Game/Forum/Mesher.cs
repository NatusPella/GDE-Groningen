using Gde.Forum;
using Godot;

namespace Gde.Game.Forum;

/// <summary>Collects triangles in the Forum's own frame (x = u, y = height, z = v) and turns them into one mesh.</summary>
internal sealed class Mesher(bool shade)
{
    private readonly List<Vector3> _points = [], _normals = [];
    private readonly List<Color> _colours = [];
    private readonly List<Vector2> _uvs = [], _uv2 = [];

    public bool Empty => _points.Count == 0;

    public int Count => _points.Count / 3;

    public static Vector3 P(double u, double h, double v) => new((float)u, (float)h, (float)v);

    /// <summary>One triangle facing <paramref name="outward"/>.</summary>
    public void Tri(Vector3 a, Vector3 b, Vector3 c, Vector3 outward, Color colour, Vector2 ua = default, Vector2 ub = default, Vector2 uc = default, float extra = 0)
    {
        var normal = (b - a).Cross(c - a);
        if (normal.LengthSquared() < 1e-10f) return;
        // Godot draws a face seen clockwise
        if (normal.Dot(outward) > 0)
        {
            (b, c) = (c, b);
            (ub, uc) = (uc, ub);
        }
        else normal = -normal;
        normal = -normal.Normalized();
        if (normal.Dot(outward) < 0) normal = -normal;
        if (shade)
        {
            // the unshaded interior: floors brightest, walls by their direction, ceilings a little darker
            var light = normal.Y > 0.5f ? 0.96f : normal.Y < -0.5f ? 0.68f : 0.7f + 0.2f * Math.Abs(normal.X) + 0.05f * normal.Z;
            colour = new Color(colour.R * light, colour.G * light, colour.B * light, colour.A);
        }
        foreach (var (point, uv) in new[] { (a, ua), (b, ub), (c, uc) })
        {
            _points.Add(point);
            _normals.Add(normal);
            _colours.Add(colour);
            _uvs.Add(uv);
            _uv2.Add(new Vector2(extra, 0));
        }
    }

    public void Quad(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 outward, Color colour) =>
        Quad(a, b, c, d, outward, colour, default, default, default, default);

    public void Quad(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 outward, Color colour, Vector2 ua, Vector2 ub, Vector2 uc, Vector2 ud, float extra = 0)
    {
        Tri(a, b, c, outward, colour, ua, ub, uc, extra);
        Tri(a, c, d, outward, colour, ua, uc, ud, extra);
    }

    /// <summary>A box by its centre (height = its foot) and sizes, turned about the vertical.</summary>
    public void Box(double u, double h, double v, double lu, double lh, double lv, Color colour, double turn = 0)
    {
        var x = new Vector3((float)Math.Cos(turn), 0, (float)Math.Sin(turn)) * (float)(lu / 2);
        var z = new Vector3(-(float)Math.Sin(turn), 0, (float)Math.Cos(turn)) * (float)(lv / 2);
        var foot = P(u, h, v);
        var up = new Vector3(0, (float)lh, 0);
        Block(foot - x - z, foot + x - z, foot + x + z, foot - x + z, up, colour);
    }

    /// <summary>A solid from a four-cornered foot and the way to its top.</summary>
    public void Block(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 up, Color colour)
    {
        var middle = (a + b + c + d) / 4 + up / 2;
        void Face(Vector3 p, Vector3 q, Vector3 r, Vector3 s) => Quad(p, q, r, s, (p + q + r + s) / 4 - middle, colour);
        Face(a, b, c, d);
        Face(a + up, b + up, c + up, d + up);
        Face(a, b, b + up, a + up);
        Face(b, c, c + up, b + up);
        Face(c, d, d + up, c + up);
        Face(d, a, a + up, d + up);
    }

    /// <summary>A beam from one point to another with a square section.</summary>
    public void Beam(Vector3 from, Vector3 to, float thick, Color colour)
    {
        var along = (to - from).Normalized();
        var side = along.Cross(Math.Abs(along.Y) > 0.9f ? Vector3.Right : Vector3.Up).Normalized() * thick / 2;
        var lift = side.Cross(along).Normalized() * thick;
        Block(from - side, from + side, to + side, to - side, lift, colour);
    }

    public MeshInstance3D? Instance(Material material, float visibleTo = 0)
    {
        if (Empty) return null;
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = _points.ToArray();
        arrays[(int)Mesh.ArrayType.Normal] = _normals.ToArray();
        arrays[(int)Mesh.ArrayType.Color] = _colours.ToArray();
        arrays[(int)Mesh.ArrayType.TexUV] = _uvs.ToArray();
        arrays[(int)Mesh.ArrayType.TexUV2] = _uv2.ToArray();
        var mesh = new ArrayMesh();
        mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
        mesh.SurfaceSetMaterial(0, material);
        return new MeshInstance3D { Mesh = mesh, VisibilityRangeEnd = visibleTo };
    }
}
