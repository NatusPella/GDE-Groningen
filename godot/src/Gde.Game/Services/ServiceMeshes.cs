using Godot;

namespace Gde.Game.Services;

/// <summary>
/// Low-poly stalls, stages, barriers and vehicles with vertex colours, built once per id. Event props follow
/// game/js/evenementen3d.js (long side along X); vehicles face +X.
/// </summary>
public static class ServiceMeshes
{
    private static readonly Dictionary<(string, uint), Mesh> Cache = [];
    private static readonly StandardMaterial3D Material = new() { VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, Roughness = 0.8f };

    private static readonly Color Wood = new("b08a5a"), Dark = new("2b2f36"), Metal = new("9aa3ab"), White = new("e8e6e0"),
        Red = new("c0392b"), Yellow = new("e8b02a"), Green = new("2e7d4f"), Skin = new("d99e7a");

    private sealed class Builder
    {
        private readonly List<Vector3> _positions = [], _normals = [];
        private readonly List<Color> _colors = [];

        private Builder Append(PrimitiveMesh part, Vector3 at, Color color, float tilt = 0)
        {
            var arrays = part.GetMeshArrays();
            var positions = arrays[(int)Mesh.ArrayType.Vertex].AsVector3Array();
            var normals = arrays[(int)Mesh.ArrayType.Normal].AsVector3Array();
            var turn = new Basis(Vector3.Right, tilt);
            foreach (var i in arrays[(int)Mesh.ArrayType.Index].AsInt32Array())
            {
                _positions.Add(turn * positions[i] + at);
                _normals.Add(turn * normals[i]);
                _colors.Add(color);
            }
            return this;
        }

        public Builder Box(float x, float y, float z, float width, float height, float depth, Color color) =>
            Append(new BoxMesh { Size = new Vector3(width, height, depth) }, new Vector3(x, y, z), color);

        /// <summary>A box turned about the X axis: positive lets the +Z side hang down.</summary>
        public Builder Slope(float x, float y, float z, float width, float height, float depth, float tilt, Color color) =>
            Append(new BoxMesh { Size = new Vector3(width, height, depth) }, new Vector3(x, y, z), color, tilt);

        public Builder Cone(float x, float y, float z, float bottom, float top, float height, Color color) =>
            Append(new CylinderMesh { TopRadius = top, BottomRadius = bottom, Height = height, RadialSegments = 10, Rings = 0 }, new Vector3(x, y, z), color);

        public Mesh Build()
        {
            var arrays = new Godot.Collections.Array();
            arrays.Resize((int)Mesh.ArrayType.Max);
            arrays[(int)Mesh.ArrayType.Vertex] = _positions.ToArray();
            arrays[(int)Mesh.ArrayType.Normal] = _normals.ToArray();
            arrays[(int)Mesh.ArrayType.Color] = _colors.ToArray();
            var mesh = new ArrayMesh();
            mesh.AddSurface(Mesh.PrimitiveType.Triangles, arrays);
            mesh.SurfaceSetMaterial(0, Material);
            return mesh;
        }
    }

    // a market stall like those of the tiles (Props.Street.cs): posts, a striped cloth that slopes to the customer in front
    // (+Z), and a table with crates of fruit and vegetables on trestles
    private static void MarketStall(Builder b, Color cloth)
    {
        foreach (var x in (ReadOnlySpan<float>)[-1.5f, 1.5f])
            b.Box(x, 1.15f, -0.95f, 0.05f, 2.3f, 0.05f, Metal).Box(x, 1, 0.95f, 0.05f, 2, 0.05f, Metal);
        const int strips = 8;
        const float wide = 3.3f / strips;
        for (var i = 0; i < strips; i++)
        {
            var (x, colour) = (-1.65f + (i + 0.5f) * wide, i % 2 == 0 ? cloth : White);
            b.Slope(x, 2.17f, 0.05f, wide, 0.03f, 2.35f, 0.15f, colour).Box(x, 1.88f, 1.21f, wide, 0.24f, 0.02f, colour);
        }
        b.Box(0, 0.8f, 0.35f, 2.9f, 0.05f, 0.95f, Wood).Box(0, 0.5f, 0.8f, 2.9f, 0.58f, 0.02f, cloth);
        foreach (var x in (ReadOnlySpan<float>)[-1.3f, 0, 1.3f])
            foreach (var z in (ReadOnlySpan<float>)[-0.05f, 0.7f]) b.Box(x, 0.39f, z, 0.06f, 0.78f, 0.06f, Wood);
        ReadOnlySpan<Color> goods = [Red, new("6f9a3a"), new("d98a2b"), Yellow, new("7a3a6a"), new("4f8a3a")];
        for (var i = 0; i < 10; i++)
        {
            var (x, z) = (-1.16f + i % 5 * 0.58f, i < 5 ? 0.58f : 0.12f);
            var y = i < 5 ? 0.9f : 0.98f;
            b.Box(x, y, z, 0.52f, 0.14f, 0.38f, new Color("9a7048"));
            for (var k = 0; k < 6; k++) b.Cone(x - 0.16f + k % 3 * 0.16f, y + 0.09f, z - 0.09f + k / 3 * 0.18f, 0.08f, 0.04f, 0.09f, goods[i * 7 % goods.Length]);
        }
        // empty crates behind the trader
        b.Box(-1.1f, 0.16f, -0.6f, 0.52f, 0.28f, 0.38f, new Color("9a7048")).Box(-1.08f, 0.45f, -0.62f, 0.52f, 0.28f, 0.38f, new Color("8a6440"));
    }

    public static Mesh Get(string id, Color accent = default)
    {
        if (id == "hond") return ModelRegister.Herd(Gde.Countryside.AnimalKind.Dog);
        var key = (id, accent.ToRgba32());
        if (Cache.TryGetValue(key, out var mesh)) return mesh;
        var b = new Builder();
        switch (id)
        {
            case "kraam":
                MarketStall(b, accent);
                break;
            case "parasol": b.Cone(0, 2.4f, 0, 1.6f, 0, 0.6f, accent).Box(0, 1.2f, 0, 0.08f, 2.4f, 0.08f, White); break;
            case "pinautomaat":
                b.Box(0, 0.8f, 0, 0.8f, 1.6f, 0.6f, new Color("2e5f9e")).Box(0, 1.2f, 0.31f, 0.5f, 0.35f, 0.02f, new Color("161718")).Box(0, 0.92f, 0.33f, 0.3f, 0.2f, 0.08f, Metal).Box(0, 1.68f, 0, 0.82f, 0.18f, 0.62f, new Color("f2c14e"));
                break;
            case "vitrine":
                b.Box(0, 0.45f, 0, 0.8f, 0.9f, 0.8f, Wood).Box(0, 0.92f, 0, 0.86f, 0.04f, 0.86f, Metal).Box(0, 1.08f, 0, 0.28f, 0.26f, 0.28f, new Color("e0ac2a"));
                foreach (var (cx, cz) in new[] { (-0.38f, -0.38f), (0.38f, -0.38f), (-0.38f, 0.38f), (0.38f, 0.38f) }) b.Box(cx, 1.3f, cz, 0.04f, 0.72f, 0.04f, Metal);
                b.Box(0, 1.68f, 0, 0.86f, 0.04f, 0.86f, Metal);
                break;
            case "kist": b.Box(0, 0.35f, 0, 1, 0.7f, 1, Wood).Box(0, 0.75f, 0, 0.8f, 0.15f, 0.8f, Green); break;
            case "dranghek":
                b.Box(0, 1, 0, 3, 0.08f, 0.08f, Metal).Box(0, 0.4f, 0, 3, 0.08f, 0.08f, Metal);
                for (var x = -1.4f; x <= 1.41f; x += 0.35f) b.Box(x, 0.6f, 0, 0.05f, 0.9f, 0.05f, Metal);
                break;
            case "vlaggetjes":
                b.Box(0, 2, 0, 0.1f, 4, 0.1f, Metal);
                for (var i = 0; i < 5; i++) b.Box(0.35f + i * 0.45f, 3.7f - i * 0.04f, 0, 0.3f, 0.4f, 0.04f, i % 2 == 0 ? accent : White);
                break;
            case "lampjes":
                b.Box(0, 2, 0, 0.1f, 4, 0.1f, Metal);
                for (var i = 0; i < 5; i++) b.Box(0.3f + i * 0.4f, 3.8f - i * 0.05f, 0, 0.14f, 0.14f, 0.14f, i % 2 == 0 ? Yellow : accent);
                break;
            case "podium":
                b.Box(0, 0.6f, 0, 8, 1.2f, 5, new Color("6a5238")).Box(0, 4.2f, 0, 8.4f, 0.3f, 5.4f, accent).Box(-3.9f, 2.6f, -2.4f, 0.2f, 3.2f, 0.2f, Dark)
                    .Box(3.9f, 2.6f, -2.4f, 0.2f, 3.2f, 0.2f, Dark).Box(-3.9f, 2.6f, 2.4f, 0.2f, 3.2f, 0.2f, Dark).Box(3.9f, 2.6f, 2.4f, 0.2f, 3.2f, 0.2f, Dark)
                    .Box(-3, 1.7f, 1.8f, 0.8f, 1, 0.6f, Dark).Box(3, 1.7f, 1.8f, 0.8f, 1, 0.6f, Dark);
                break;
            case "stoel": b.Box(0, 0.25f, 0, 0.5f, 0.5f, 0.5f, Dark).Box(0, 0.75f, -0.22f, 0.5f, 0.55f, 0.07f, Dark); break;
            case "draaimolen":
                b.Cone(0, 0.2f, 0, 4, 4, 0.4f, accent).Cone(0, 5, 0, 4.4f, 0, 2, Yellow).Box(0, 2.2f, 0, 0.3f, 4, 0.3f, White);
                for (var i = 0; i < 6; i++)
                {
                    var (x, z) = ((float)Math.Cos(i * Math.Tau / 6) * 3, (float)Math.Sin(i * Math.Tau / 6) * 3);
                    b.Box(x, 2.6f, z, 0.08f, 3, 0.08f, White).Box(x, 1.3f, z, 1, 0.6f, 0.5f, i % 2 == 0 ? Red : White);
                }
                break;
            case "wagen":
                b.Box(0, 1.6f, 0, 8, 2.4f, 3, accent).Box(0, 3.5f, 0, 6, 1.4f, 2.6f, White);
                for (var x = -3f; x <= 3; x += 2) b.Box(x, 0.4f, 1.4f, 0.8f, 0.8f, 0.4f, Dark).Box(x, 0.4f, -1.4f, 0.8f, 0.8f, 0.4f, Dark);
                break;
            case "finishboog": b.Box(-4.5f, 2.5f, 0, 0.4f, 5, 0.4f, White).Box(4.5f, 2.5f, 0, 0.4f, 5, 0.4f, White).Box(0, 5, 0, 9, 0.8f, 0.3f, Red); break;
            case "kraampje":
                b.Box(0, 0.8f, 0, 0.9f, 0.08f, 1.8f, Wood).Box(0.46f, 0.45f, 0, 0.04f, 0.7f, 1.8f, accent).Box(-0.35f, 0.4f, -0.8f, 0.08f, 0.8f, 0.08f, Wood)
                    .Box(-0.35f, 0.4f, 0.8f, 0.08f, 0.8f, 0.08f, Wood).Box(0, 0.95f, -0.5f, 0.3f, 0.22f, 0.3f, Red).Box(0, 0.93f, 0.2f, 0.4f, 0.18f, 0.5f, Yellow);
                break;
            case "ijscokar":
                b.Box(0, 0.75f, 0, 0.9f, 0.7f, 1.6f, White).Box(0, 0.35f, 0.5f, 0.96f, 0.6f, 0.12f, Dark).Box(0, 0.35f, -0.5f, 0.12f, 0.6f, 0.12f, Metal)
                    .Box(-0.1f, 1.7f, 0, 0.06f, 1.3f, 0.06f, Metal).Cone(-0.1f, 2.45f, 0, 1.1f, 0, 0.45f, Red);
                break;
            case "gitaarkoffer": b.Box(0, 0.08f, 0, 1.1f, 0.16f, 0.45f, Dark).Box(0, 0.18f, 0, 0.9f, 0.04f, 0.32f, Red); break;
            case "barbecue": b.Box(0, 0.12f, 0, 0.5f, 0.1f, 0.34f, Metal).Box(0, 0.18f, 0, 0.44f, 0.02f, 0.28f, Dark).Box(-0.2f, 0.035f, 0, 0.05f, 0.07f, 0.3f, Metal).Box(0.2f, 0.035f, 0, 0.05f, 0.07f, 0.3f, Metal); break;
            case "terrastafel": b.Cone(0, 0.74f, 0, 0.42f, 0.42f, 0.05f, White).Box(0, 0.37f, 0, 0.07f, 0.74f, 0.07f, Metal).Cone(0, 0.02f, 0, 0.24f, 0.24f, 0.04f, Metal); break;
            case "rolkoffer": b.Box(0, 0.42f, 0, 0.4f, 0.62f, 0.24f, accent).Box(0, 0.88f, 0, 0.22f, 0.3f, 0.03f, Metal).Box(-0.14f, 0.06f, 0, 0.07f, 0.1f, 0.2f, Dark).Box(0.14f, 0.06f, 0, 0.07f, 0.1f, 0.2f, Dark); break;
            case "plant": b.Cone(0, 0.22f, 0, 0.2f, 0.28f, 0.44f, new Color("a0522d")).Box(0, 0.7f, 0, 0.55f, 0.5f, 0.55f, Green).Box(0, 1.05f, 0, 0.3f, 0.3f, 0.3f, Green); break;
            case "persoon": b.Box(-0.12f, 0.4f, 0, 0.18f, 0.8f, 0.2f, Dark).Box(0.12f, 0.4f, 0, 0.18f, 0.8f, 0.2f, Dark).Box(0, 1.15f, 0, 0.5f, 0.7f, 0.28f, accent).Box(0, 1.68f, 0, 0.3f, 0.32f, 0.3f, Skin); break;
            case "koe":
                b.Box(0, 1, 0, 1.9f, 0.9f, 0.8f, White).Box(0.2f, 1.1f, 0, 0.6f, 0.94f, 0.84f, Dark).Box(1.15f, 1.35f, 0, 0.55f, 0.5f, 0.45f, White);
                foreach (var x in (ReadOnlySpan<float>)[-0.7f, 0.7f])
                foreach (var z in (ReadOnlySpan<float>)[-0.28f, 0.28f]) b.Box(x, 0.28f, z, 0.18f, 0.56f, 0.18f, Dark);
                break;
            case "brievenbus": b.Box(0, 0.45f, 0, 0.14f, 0.9f, 0.14f, Dark).Box(0, 1.2f, 0, 0.6f, 0.6f, 0.45f, Red).Box(0, 1.3f, 0.23f, 0.4f, 0.05f, 0.02f, Dark); break;
            case "paaltje": b.Box(0, 0.45f, 0, 0.14f, 0.9f, 0.14f, Dark).Box(0, 0.8f, 0, 0.16f, 0.12f, 0.16f, Red); break;
            case "tent":
                for (var i = 0; i < 6; i++)
                {
                    var (y, depth) = (1.4f + i * 0.14f, 2.4f - i * 0.42f);
                    b.Box(0, y, 0, 3.2f, 0.16f, depth, i % 2 == 0 ? new Color("e8dcc0") : new Color("8a3a2a"));
                }
                for (var x = -1.45f; x <= 1.5f; x += 2.9f) b.Box(x, 0.73f, -1.2f, 0.08f, 1.45f, 0.08f, Wood).Box(x, 0.73f, 1.2f, 0.08f, 1.45f, 0.08f, Wood);
                break;
            case "kanon":
                b.Box(0, 0.46f, 0, 1.5f, 0.22f, 0.75f, Wood).Box(0, 0.72f, 0, 1.5f, 0.3f, 0.3f, Dark).Box(0.78f, 0.72f, 0, 0.1f, 0.38f, 0.38f, new Color("15171a"));
                for (var x = -0.45f; x <= 0.5f; x += 0.9f) b.Box(x, 0.34f, 0.46f, 0.64f, 0.64f, 0.12f, new Color("5a3f26")).Box(x, 0.34f, -0.46f, 0.64f, 0.64f, 0.12f, new Color("5a3f26"));
                break;
            case "vaandel": b.Box(0, 1.6f, 0, 0.1f, 3.2f, 0.1f, Wood).Box(0.68f, 2.55f, 0, 1.3f, 0.8f, 0.05f, accent); break;
            case "baal": b.Box(0, 0.45f, 0, 1.2f, 0.9f, 0.9f, new Color("c9a94a")); break;
            case "ton": b.Cone(0, 0.45f, 0, 0.36f, 0.36f, 0.9f, Wood).Cone(0, 0.7f, 0, 0.39f, 0.39f, 0.08f, Dark).Cone(0, 0.2f, 0, 0.39f, 0.39f, 0.08f, Dark); break;
            case "bank": b.Box(0, 0.45f, 0, 1.6f, 0.08f, 0.5f, Wood).Box(0, 0.8f, -0.22f, 1.6f, 0.35f, 0.07f, Wood).Box(-0.7f, 0.22f, 0, 0.08f, 0.44f, 0.45f, Dark).Box(0.7f, 0.22f, 0, 0.08f, 0.44f, 0.45f, Dark); break;
            case "jurytafel":
                b.Box(0, 0.78f, 0, 3.2f, 0.06f, 0.9f, Wood).Box(0, 0.82f, 0, 3.3f, 0.02f, 1, White);
                for (var x = -1.5f; x <= 1.6f; x += 3) b.Box(x, 0.38f, 0, 0.07f, 0.76f, 0.7f, Wood);
                for (var x = -1.1f; x <= 1.2f; x += 1.1f) b.Box(x, 0.99f, 0.15f, 0.2f, 0.3f, 0.14f, Yellow);
                break;
            case "perronbord": b.Box(0, 1.3f, 0, 0.1f, 2.6f, 0.1f, Metal).Box(0, 2.3f, 0, 1, 0.5f, 0.06f, new Color("2f6fb0")).Box(0, 2.3f, 0, 0.8f, 0.08f, 0.07f, White); break;
            case "spandoek": b.Box(-2.2f, 1.9f, 0, 0.14f, 3.8f, 0.14f, Wood).Box(2.2f, 1.9f, 0, 0.14f, 3.8f, 0.14f, Wood).Box(0, 3.1f, 0, 4.3f, 1.3f, 0.05f, new Color("f0ede4")); break;
            case "bloemkraam":
                b.Box(0, 0.86f, 0, 2.6f, 0.08f, 1.3f, White).Box(0, 2.42f, 0, 2.9f, 0.08f, 1.75f, accent);
                for (var x = -1.25f; x <= 1.3f; x += 2.5f) b.Box(x, 1.2f, -0.55f, 0.07f, 2.4f, 0.07f, Dark).Box(x, 1.2f, 0.55f, 0.07f, 2.4f, 0.07f, Dark);
                for (var i = 0; i < 8; i++)
                {
                    var (x, z, y) = (-0.95f + i % 4 * 0.63f, i < 4 ? 0.15f : 1.05f, i < 4 ? 0.9f : 0);
                    var bloom = (i % 4) switch { 0 => Red, 1 => Yellow, 2 => new Color("e86fa8"), _ => new Color("8e4fc0") };
                    b.Cone(x, y + 0.16f, z, 0.13f, 0.17f, 0.32f, Metal).Box(x, y + 0.38f, z, 0.3f, 0.14f, 0.3f, Green).Box(x, y + 0.52f, z, 0.24f, 0.16f, 0.24f, bloom);
                }
                break;
            case "deken": b.Box(0, 0.03f, 0, 1.9f, 0.04f, 1.5f, accent).Box(0.7f, 0.2f, 0.5f, 0.26f, 0.3f, 0.24f, Dark); break;
            case "vlag": b.Box(0, 3.5f, 0, 0.14f, 7, 0.14f, White).Box(0.75f, 6.4f, 0, 1.4f, 0.9f, 0.05f, Green).Box(0.75f, 5.4f, 0, 1.4f, 0.9f, 0.05f, White); break;
            case "bezitpaal": b.Box(0, 1.5f, 0, 0.14f, 3, 0.14f, new Color("3a2f22")).Box(0, 2.9f, 0, 2.6f, 1.05f, 0.08f, new Color("14301f")).Box(0, 3.5f, 0, 2.6f, 0.1f, 0.1f, accent); break;
            case "veldvlag": b.Box(0, 1.6f, 0, 0.14f, 3.2f, 0.14f, new Color("3a2f22")).Box(0.65f, 2.7f, 0, 1.2f, 0.75f, 0.05f, accent).Box(0, 3.4f, 0, 0.4f, 0.4f, 0.4f, accent); break;
            default: b.Box(0, 0.5f, 0, 0.6f, 1, 0.6f, Skin); break;
        }
        return Cache[key] = b.Build();
    }
}
