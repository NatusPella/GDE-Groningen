using Gde.Wildlife;
using Godot;

namespace Gde.Game.City;

/// <summary>
/// The low-poly animals of the water and the street, made of a few faceted lumps each. They look along +Z and stand
/// on y = 0 (swimmers: the waterline). The alpha of a vertex colour names the part the shader moves.
/// </summary>
internal static class FaunaMeshes
{
    public const float Body = 1, Leg = 0.75f, Wing = 0.5f, Tail = 0.25f;

    public sealed class Builder
    {
        private readonly List<Vector3> _positions = [], _normals = [];
        private readonly List<Color> _colors = [];

        // an eight-faced lump with a ring of six: a few triangles that read as round
        public Builder Lump(Vector3 at, Vector3 size, Color color, float part = Body, float tilt = 0, int sides = 6, int rings = 3)
        {
            var turn = new Basis(Vector3.Right, tilt);
            Vector3 P(float x, float y, float z) => at + turn * new Vector3(x * size.X, y * size.Y, z * size.Z);
            for (var ring = 0; ring < rings; ring++)
            for (var k = 0; k < sides; k++)
            {
                float a = k * MathF.Tau / sides, b = (k + 1) * MathF.Tau / sides;
                float low = -MathF.PI / 2 + ring * MathF.PI / rings, high = low + MathF.PI / rings;
                Vector3 S(float lat, float lon) => P(MathF.Cos(lat) * MathF.Cos(lon) * 0.5f, MathF.Sin(lat) * 0.5f, MathF.Cos(lat) * MathF.Sin(lon) * 0.5f);
                Face(S(low, a), S(high, a), S(high, b), at, color, part);
                Face(S(low, a), S(high, b), S(low, b), at, color, part);
            }
            return this;
        }

        /// <summary>
        /// One skin over rings along a path in the y-z plane, for a body that flows into its neck and head. Each ring
        /// has its place, half width, half height and the colour of the band that runs to it.
        /// </summary>
        public Builder Loft(ReadOnlySpan<(Vector3 At, float Wide, float High, Color Color)> path, int sides = 10, float part = Body)
        {
            Vector3 P(ReadOnlySpan<(Vector3 At, float Wide, float High, Color Color)> rings, int i, int k)
            {
                var along = (rings[Math.Min(i + 1, rings.Length - 1)].At - rings[Math.Max(i - 1, 0)].At).Normalized();
                var up = along.Cross(Vector3.Right).Normalized();
                if (up.Y < 0) up = -up;
                var turn = (k + 0.5f) * MathF.Tau / sides;
                return rings[i].At + Vector3.Right * (MathF.Cos(turn) * rings[i].Wide) + up * (MathF.Sin(turn) * rings[i].High);
            }
            for (var i = 1; i < path.Length; i++)
            {
                var inside = (path[i - 1].At + path[i].At) / 2;
                for (var k = 0; k < sides; k++)
                {
                    Face(P(path, i - 1, k), P(path, i, k), P(path, i, k + 1), inside, path[i].Color, part);
                    Face(P(path, i - 1, k), P(path, i, k + 1), P(path, i - 1, k + 1), inside, path[i].Color, part);
                }
            }
            return this;
        }

        public Builder Face(Vector3 a, Vector3 b, Vector3 c, Vector3 inside, Color color, float part = Body)
        {
            var normal = (b - a).Cross(c - a);
            if (normal.LengthSquared() < 1e-10f) return this;
            normal = normal.Normalized();
            // Godot's front face runs clockwise
            if (normal.Dot((a + b + c) / 3 - inside) < 0) normal = -normal;
            else (b, c) = (c, b);
            _positions.AddRange([a, b, c]);
            _normals.AddRange([normal, normal, normal]);
            var painted = new Color(color.R, color.G, color.B, part);
            _colors.AddRange([painted, painted, painted]);
            return this;
        }

        /// <summary>A plain block, for the few made things among the animals.</summary>
        public Builder Box(Vector3 at, Vector3 size, Color color, float part = Body, Basis? turn = null)
        {
            var b = turn ?? Basis.Identity;
            Vector3 P(int x, int y, int z) => at + b * new Vector3(x * size.X / 2, y * size.Y / 2, z * size.Z / 2);
            void Quad(Vector3 a, Vector3 c, Vector3 d, Vector3 e) => Face(a, c, d, at, color, part).Face(a, d, e, at, color, part);
            foreach (var s in (ReadOnlySpan<int>)[-1, 1])
            {
                Quad(P(s, -1, -1), P(s, 1, -1), P(s, 1, 1), P(s, -1, 1));
                Quad(P(-1, s, -1), P(1, s, -1), P(1, s, 1), P(-1, s, 1));
                Quad(P(-1, -1, s), P(1, -1, s), P(1, 1, s), P(-1, 1, s));
            }
            return this;
        }

        public ArrayMesh Mesh(Material material, Basis? turn = null)
        {
            var arrays = new Godot.Collections.Array();
            arrays.Resize((int)Godot.Mesh.ArrayType.Max);
            var basis = turn ?? Basis.Identity;
            arrays[(int)Godot.Mesh.ArrayType.Vertex] = _positions.Select(p => basis * p).ToArray();
            arrays[(int)Godot.Mesh.ArrayType.Normal] = _normals.Select(n => basis * n).ToArray();
            arrays[(int)Godot.Mesh.ArrayType.Color] = _colors.ToArray();
            var mesh = new ArrayMesh();
            mesh.AddSurface(Godot.Mesh.PrimitiveType.Triangles, arrays);
            mesh.SurfaceSetMaterial(0, material);
            return mesh;
        }
    }

    public static Material Material() => new ShaderMaterial
    {
        Shader = new Shader
        {
            Code = """
                shader_type spatial;
                render_mode cull_disabled;
                // custom: x walking or swimming, y wing beat, z phase, w paw stride per second
                varying float part;
                void vertex() {
                    part = COLOR.a;
                    float t = TIME * INSTANCE_CUSTOM.w + INSTANCE_CUSTOM.z;
                    if (part > 0.7 && part < 0.8) {
                        VERTEX.z += sin(t + sign(VERTEX.x) * 1.57 + sign(VERTEX.z) * 1.57) * 0.07 * INSTANCE_CUSTOM.x * max(0.0, 0.35 - VERTEX.y) * 3.0;
                    } else if (part > 0.4 && part < 0.6) {
                        float out_wing = abs(VERTEX.x);
                        VERTEX.y += out_wing * INSTANCE_CUSTOM.y * sin(TIME * 9.0 + INSTANCE_CUSTOM.z);
                        VERTEX.x *= mix(0.2, 1.0, INSTANCE_CUSTOM.y);
                    } else if (part < 0.3) {
                        VERTEX.x += sin(t * 0.6) * 0.05 * (0.4 + INSTANCE_CUSTOM.x);
                    }
                }
                void fragment() {
                    ALBEDO = pow(COLOR.rgb, vec3(2.2));
                    ROUGHNESS = 0.9;
                }
                """,
        },
    };

    public const int CatCoats = 4;

    public static ArrayMesh Make(FaunaKind kind, Material material, int coat = 0) => kind switch
    {
        FaunaKind.Drake => Duck(new(0.62f, 0.6f, 0.56f), new(0.42f, 0.22f, 0.12f), new(0.09f, 0.4f, 0.25f), new(0.95f, 0.72f, 0.12f), new(0.1f, 0.1f, 0.12f), 1).Mesh(material),
        FaunaKind.Hen => Duck(new(0.52f, 0.38f, 0.24f), new(0.46f, 0.33f, 0.2f), new(0.55f, 0.42f, 0.28f), new(0.85f, 0.55f, 0.18f), new(0.36f, 0.26f, 0.18f), 0.95f).Mesh(material),
        FaunaKind.Goose => Goose().Mesh(material),
        FaunaKind.Swan => Swan().Mesh(material),
        FaunaKind.Heron => Heron().Mesh(material),
        FaunaKind.Seal => Seal().Mesh(material),
        FaunaKind.Fish => Fish().Mesh(material),
        FaunaKind.Dog => ModelRegister.WalkingDog(coat, material),
        _ => Cat(coat).Mesh(material),
    };

    private static Builder Duck(Color flank, Color chest, Color head, Color bill, Color rump, float size) => new Builder()
        .Lump(new(0, 0.05f, -0.02f), new Vector3(0.24f, 0.2f, 0.42f) * size, flank)
        .Lump(new(0, 0.06f, 0.12f * size), new Vector3(0.2f, 0.18f, 0.18f) * size, chest)
        .Lump(new(0, 0.17f * size, 0.17f * size), new Vector3(0.12f, 0.22f, 0.12f) * size, head)
        .Lump(new(0, 0.26f * size, 0.2f * size), new Vector3(0.13f, 0.12f, 0.14f) * size, head)
        .Lump(new(0, 0.24f * size, 0.29f * size), new Vector3(0.08f, 0.045f, 0.12f) * size, bill)
        .Lump(new(0, 0.1f * size, -0.2f * size), new Vector3(0.11f, 0.08f, 0.18f) * size, rump, Tail, -0.5f);

    // a greylag goose: heavy grey-brown body, pale under the tail, a thick neck that leans back a little and an orange bill
    private static Builder Goose()
    {
        Color flank = new(0.5f, 0.45f, 0.39f), neck = new(0.58f, 0.52f, 0.45f), pale = new(0.85f, 0.83f, 0.79f), wing = new(0.41f, 0.36f, 0.31f), orange = new(0.93f, 0.5f, 0.2f);
        return new Builder()
            .Loft([(new(0, 0.17f, -0.46f), 0.03f, 0.02f, pale), (new(0, 0.13f, -0.34f), 0.11f, 0.09f, pale), (new(0, 0.09f, -0.1f), 0.18f, 0.16f, flank),
                (new(0, 0.1f, 0.1f), 0.165f, 0.16f, flank), (new(0, 0.15f, 0.24f), 0.11f, 0.12f, flank), (new(0, 0.24f, 0.31f), 0.066f, 0.075f, neck),
                (new(0, 0.34f, 0.31f), 0.052f, 0.055f, neck), (new(0, 0.44f, 0.29f), 0.046f, 0.046f, neck), (new(0, 0.51f, 0.31f), 0.05f, 0.05f, neck),
                (new(0, 0.54f, 0.36f), 0.052f, 0.052f, neck), (new(0, 0.53f, 0.42f), 0.036f, 0.036f, neck)])
            .Loft([(new(0, 0.53f, 0.41f), 0.031f, 0.032f, orange), (new(0, 0.51f, 0.5f), 0.02f, 0.012f, orange)], 6)
            .Lump(new(-0.11f, 0.18f, -0.12f), new(0.14f, 0.18f, 0.5f), wing, Body, 0.12f)
            .Lump(new(0.11f, 0.18f, -0.12f), new(0.14f, 0.18f, 0.5f), wing, Body, 0.12f);
    }

    // a mute swan: a round body with the wings folded high over the back, and the neck in an S with the bill down
    private static Builder Swan()
    {
        Color white = new(0.96f, 0.96f, 0.94f), shade = new(0.88f, 0.89f, 0.89f), orange = new(0.93f, 0.42f, 0.1f), black = new(0.08f, 0.08f, 0.09f);
        return new Builder()
            .Loft([(new(0, 0.2f, -0.6f), 0.02f, 0.02f, white), (new(0, 0.15f, -0.45f), 0.13f, 0.1f, white), (new(0, 0.1f, -0.15f), 0.24f, 0.2f, white),
                (new(0, 0.1f, 0.12f), 0.22f, 0.2f, white), (new(0, 0.15f, 0.32f), 0.13f, 0.14f, white), (new(0, 0.24f, 0.42f), 0.07f, 0.08f, white),
                (new(0, 0.36f, 0.44f), 0.052f, 0.055f, white), (new(0, 0.48f, 0.38f), 0.046f, 0.046f, white), (new(0, 0.6f, 0.33f), 0.043f, 0.043f, white),
                (new(0, 0.71f, 0.35f), 0.045f, 0.045f, white), (new(0, 0.77f, 0.42f), 0.055f, 0.055f, white), (new(0, 0.75f, 0.5f), 0.042f, 0.04f, white)])
            .Loft([(new(0, 0.755f, 0.49f), 0.036f, 0.034f, black), (new(0, 0.735f, 0.53f), 0.032f, 0.026f, black), (new(0, 0.7f, 0.61f), 0.026f, 0.014f, orange)], 6)
            .Lump(new(-0.14f, 0.24f, -0.2f), new(0.2f, 0.26f, 0.62f), shade, Body, 0.18f)
            .Lump(new(0.14f, 0.24f, -0.2f), new(0.2f, 0.26f, 0.62f), shade, Body, 0.18f);
    }

    private static Builder Heron()
    {
        Color grey = new(0.55f, 0.62f, 0.7f), pale = new(0.88f, 0.89f, 0.88f), dark = new(0.14f, 0.15f, 0.18f), yellow = new(0.88f, 0.68f, 0.2f);
        var b = new Builder()
            .Lump(new(-0.07f, 0.28f, 0), new(0.035f, 0.58f, 0.035f), yellow, Leg)
            .Lump(new(0.07f, 0.28f, 0), new(0.035f, 0.58f, 0.035f), yellow, Leg)
            .Lump(new(0, 0.68f, -0.05f), new(0.26f, 0.28f, 0.56f), grey, Body, 0.35f)
            .Lump(new(0, 0.91f, 0.18f), new(0.13f, 0.52f, 0.13f), pale, Body, 0.35f)
            .Lump(new(0, 1.11f, 0.27f), new(0.11f, 0.1f, 0.17f), pale)
            .Lump(new(0, 1.15f, 0.23f), new(0.05f, 0.03f, 0.2f), dark)
            .Lump(new(0, 1.09f, 0.45f), new(0.035f, 0.035f, 0.26f), yellow)
            .Lump(new(0, 0.61f, -0.27f), new(0.14f, 0.08f, 0.3f), dark, Tail, -0.5f);
        foreach (var side in new[] { -1f, 1f })
        {
            Vector3 front = new(side * 0.1f, 0.74f, 0.14f), back = new(side * 0.1f, 0.68f, -0.22f), tip = new(side * 0.85f, 0.73f, -0.12f);
            b.Face(front, tip, back, new(0, 0, 0), grey, Wing);
        }
        return b;
    }

    public static Builder Seal()
    {
        Color coat = new(0.42f, 0.44f, 0.46f), belly = new(0.64f, 0.63f, 0.6f), dark = new(0.08f, 0.08f, 0.09f);
        return new Builder()
            .Lump(new(0, 0.22f, -0.1f), new(0.56f, 0.46f, 1.25f), coat)
            .Lump(new(0, 0.14f, 0.05f), new(0.46f, 0.3f, 0.9f), belly)
            .Lump(new(0, 0.4f, 0.52f), new(0.36f, 0.34f, 0.4f), coat)
            .Lump(new(0, 0.37f, 0.71f), new(0.18f, 0.14f, 0.16f), belly)
            .Lump(new(0, 0.4f, 0.79f), new(0.06f, 0.05f, 0.04f), dark)
            .Lump(new(-0.1f, 0.47f, 0.66f), new(0.05f, 0.05f, 0.05f), dark)
            .Lump(new(0.1f, 0.47f, 0.66f), new(0.05f, 0.05f, 0.05f), dark)
            .Lump(new(-0.32f, 0.08f, 0.18f), new(0.26f, 0.07f, 0.18f), coat, Leg)
            .Lump(new(0.32f, 0.08f, 0.18f), new(0.26f, 0.07f, 0.18f), coat, Leg)
            .Lump(new(0, 0.14f, -0.8f), new(0.34f, 0.08f, 0.3f), coat, Tail);
    }

    // a dark back just under the surface, seen from the quay
    public static Builder Fish() => new Builder()
        .Lump(new(0, 0, 0.02f), new(0.07f, 0.05f, 0.26f), new(0.36f, 0.46f, 0.4f))
        .Lump(new(0, 0, -0.15f), new(0.1f, 0.02f, 0.09f), new(0.42f, 0.52f, 0.44f), Tail);

    public const int DogCoats = 3;

    public static Builder Cat(int coat)
    {
        var (fur, patch) = (coat % CatCoats) switch
        {
            0 => (new Color(0.86f, 0.52f, 0.2f), new Color(0.95f, 0.8f, 0.6f)),
            1 => (new Color(0.12f, 0.12f, 0.13f), new Color(0.92f, 0.92f, 0.9f)),
            2 => (new Color(0.5f, 0.48f, 0.45f), new Color(0.32f, 0.3f, 0.28f)),
            _ => (new Color(0.93f, 0.9f, 0.84f), new Color(0.35f, 0.22f, 0.14f)),
        };
        var b = new Builder()
            .Lump(new(0, 0.25f, -0.03f), new(0.17f, 0.18f, 0.42f), fur)
            .Lump(new(0, 0.29f, 0.13f), new(0.15f, 0.17f, 0.16f), patch)
            .Lump(new(0, 0.4f, 0.21f), new(0.15f, 0.14f, 0.14f), fur)
            .Lump(new(0, 0.37f, 0.27f), new(0.07f, 0.05f, 0.05f), patch)
            .Lump(new(0, 0.36f, -0.26f), new(0.045f, 0.26f, 0.045f), fur, Tail, -0.45f)
            .Lump(new(0, 0.49f, -0.33f), new(0.045f, 0.09f, 0.045f), patch, Tail, -0.45f);
        foreach (var x in new[] { -0.055f, 0.055f })
        {
            b.Lump(new(x, 0.49f, 0.2f), new(0.05f, 0.09f, 0.035f), fur)
                .Lump(new(x * 0.6f, 0.42f, 0.27f), new(0.028f, 0.028f, 0.02f), new(0.55f, 0.75f, 0.2f))
                .Lump(new(x, 0.11f, 0.13f), new(0.05f, 0.23f, 0.055f), fur, Leg)
                .Lump(new(x, 0.11f, -0.17f), new(0.055f, 0.23f, 0.06f), fur, Leg);
        }
        return b;
    }
}
