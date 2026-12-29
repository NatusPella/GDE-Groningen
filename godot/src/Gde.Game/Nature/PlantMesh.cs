using Godot;

namespace Gde.Game.Nature;

/// <summary>A flat shaded triangle list with vertex colours and a UV pair per part, for the vegetation shaders.</summary>
internal sealed class PlantMesh
{
    private readonly List<Vector3> _positions = [];
    private readonly List<Vector3> _normals = [];
    private readonly List<Color> _colors = [];
    private readonly List<Vector2> _uvs = [];
    private readonly List<Vector2> _morphs = [];

    public void Triangle(Vector3 a, Vector3 b, Vector3 c, Color color, Vector2 ua, Vector2 ub, Vector2 uc, Vector3? outward = null)
    {
        var normal = (c - a).Cross(b - a).Normalized();
        // front faces wind clockwise: turn the triangle so that it faces away from the middle
        if (outward is { } from && normal.Dot((a + b + c) / 3 - from) < 0)
        {
            (b, c, ub, uc) = (c, b, uc, ub);
            normal = -normal;
        }
        _positions.Add(a);
        _positions.Add(b);
        _positions.Add(c);
        for (var i = 0; i < 3; i++)
        {
            _normals.Add(normal);
            _colors.Add(color);
        }
        _uvs.Add(ua);
        _uvs.Add(ub);
        _uvs.Add(uc);
    }

    /// <summary>A triangle whose corners can move: the offsets go in UV2, for the shader to apply. Every triangle of such a mesh.</summary>
    public void Morphing(Vector3 a, Vector3 b, Vector3 c, Color color, Vector2 ua, Vector2 ub, Vector2 uc, Vector2 ma, Vector2 mb, Vector2 mc)
    {
        Triangle(a, b, c, color, ua, ub, uc);
        _morphs.Add(ma);
        _morphs.Add(mb);
        _morphs.Add(mc);
    }

    /// <summary>A tapered tube from foot to top; uv per end.</summary>
    public void Stem(Vector3 foot, Vector3 top, float footRadius, float topRadius, int sides, Color color, Vector2 footUv, Vector2 topUv)
    {
        var axis = (top - foot).Normalized();
        var across = axis.Cross(MathF.Abs(axis.Y) < 0.9f ? Vector3.Up : Vector3.Right).Normalized();
        var other = axis.Cross(across);
        for (var i = 0; i < sides; i++)
        {
            float a = i * MathF.Tau / sides, b = (i + 1) * MathF.Tau / sides;
            Vector3 p = across * MathF.Cos(a) + other * MathF.Sin(a), q = across * MathF.Cos(b) + other * MathF.Sin(b);
            var middle = (foot + top) / 2;
            Triangle(foot + p * footRadius, foot + q * footRadius, top + q * topRadius, color, footUv, footUv, topUv, middle);
            if (topRadius > 0) Triangle(foot + p * footRadius, top + q * topRadius, top + p * topRadius, color, footUv, topUv, topUv, middle);
        }
    }

    /// <summary>A shallow cone seen from below: the ring at the foot, the middle a little higher.</summary>
    public void Underside(Vector3 foot, float radius, float rise, int sides, Color color, Vector2 uv)
    {
        var middle = foot + Vector3.Up * rise;
        for (var i = 0; i < sides; i++)
        {
            float a = i * MathF.Tau / sides, b = (i + 1) * MathF.Tau / sides;
            Triangle(middle, foot + new Vector3(MathF.Cos(a), 0, MathF.Sin(a)) * radius, foot + new Vector3(MathF.Cos(b), 0, MathF.Sin(b)) * radius,
                color, uv, uv, uv, middle + Vector3.Up * 10);
        }
    }

    private static readonly float T = (1 + MathF.Sqrt(5)) / 2;
    private static readonly Vector3[] Corners =
    [
        new(-1, T, 0), new(1, T, 0), new(-1, -T, 0), new(1, -T, 0), new(0, -1, T), new(0, 1, T),
        new(0, -1, -T), new(0, 1, -T), new(T, 0, -1), new(T, 0, 1), new(-T, 0, -1), new(-T, 0, 1),
    ];
    private static readonly int[] Faces =
    [
        0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
        3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1,
    ];

    /// <summary>
    /// A leafy ellipsoid: 20 faces, or 80 when fine. Bumps make its outline less perfect, and it is lighter above than
    /// below (game/js/greenery.js crownBump and crownShade).
    /// </summary>
    public void Lump(Vector3 centre, Vector3 radius, bool fine, float bump, Color color, float sway, float leaf = 1)
    {
        for (var f = 0; f < Faces.Length; f += 3)
        {
            Vector3 a = Corners[Faces[f]].Normalized(), b = Corners[Faces[f + 1]].Normalized(), c = Corners[Faces[f + 2]].Normalized();
            if (!fine)
            {
                Face(a, b, c);
                continue;
            }
            Vector3 ab = (a + b).Normalized(), bc = (b + c).Normalized(), ca = (c + a).Normalized();
            Face(a, ab, ca);
            Face(ab, b, bc);
            Face(ca, bc, c);
            Face(ab, bc, ca);
        }

        void Face(Vector3 a, Vector3 b, Vector3 c)
        {
            Vector3 At(Vector3 u) => centre + u * radius * (1 + bump * (0.4f * MathF.Sin(3.7f * u.X + 1.3f * u.Z + 0.4f)
                + 0.35f * MathF.Sin(4.9f * u.Y - 2.1f * u.X + 1.1f) + 0.25f * MathF.Sin(5.3f * u.Z + 2.9f * u.Y - 0.7f)));
            var up = Math.Clamp((a.Y + b.Y + c.Y) / 6 + 0.5f, 0, 1);
            var shade = 0.72f + 0.4f * MathF.Sqrt(up);
            var shaded = new Color(MathF.Min(1, color.R * shade), MathF.Min(1, color.G * shade), MathF.Min(1, color.B * shade));
            var uv = new Vector2(sway, leaf);
            Triangle(At(a), At(b), At(c), shaded, uv, uv, uv, centre);
        }
    }

    /// <param name="trunk">For trees: UV2.x goes from 0 at the foot to 1 from this height up, see tree.gdshader.</param>
    public ArrayMesh Build(Material material, float trunk = 0)
    {
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = _positions.ToArray();
        arrays[(int)Mesh.ArrayType.Normal] = _normals.ToArray();
        arrays[(int)Mesh.ArrayType.Color] = _colors.ToArray();
        arrays[(int)Mesh.ArrayType.TexUV] = _uvs.ToArray();
        if (_morphs.Count > 0) arrays[(int)Mesh.ArrayType.TexUV2] = _morphs.ToArray();
        if (trunk > 0) arrays[(int)Mesh.ArrayType.TexUV2] = _positions.Select(p => new Vector2(Math.Clamp(p.Y / trunk, 0, 1), 0)).ToArray();
        var mesh = new ArrayMesh();
        mesh.AddSurface(Mesh.PrimitiveType.Triangles, arrays);
        // the shader moves a crown up or down: room for that, or it is culled too early
        if (trunk > 0) mesh.CustomAabb = mesh.GetAabb().Grow(3);
        mesh.SurfaceSetMaterial(0, material);
        return mesh;
    }

    public static Color Rgb(int hex) => Color.Color8((byte)(hex >> 16), (byte)(hex >> 8), (byte)hex,
        (byte)((hex & Gde.World.GreenScatter.WhereGreen) != 0 ? 128 : 255));
}
