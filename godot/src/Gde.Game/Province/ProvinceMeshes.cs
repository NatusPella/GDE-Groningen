using Godot;

namespace Gde.Game.Province;

/// <summary>Low-poly meshes of the province layer, one surface with vertex colours each; a front faces +Z.</summary>
internal static class ProvinceMeshes
{
    private static readonly Color Metal = new(0.5f, 0.52f, 0.54f), Dark = new(0.14f, 0.15f, 0.16f), Wood = new(0.48f, 0.33f, 0.2f),
        White = new(0.94f, 0.92f, 0.86f), Red = new(0.72f, 0.2f, 0.16f), Green = new(0.24f, 0.42f, 0.2f), Straw = new(0.82f, 0.68f, 0.3f),
        Blue = new(0.16f, 0.36f, 0.62f), Pink = new(0.85f, 0.42f, 0.5f), Brick = new(0.55f, 0.3f, 0.22f);

    private static StandardMaterial3D? _material;
    private static StandardMaterial3D Material => _material ??= new StandardMaterial3D { VertexColorUseAsAlbedo = true, Roughness = 0.85f };

    public static ArrayMesh Box(params (Vector3 At, Vector3 Size, Color Colour)[] parts)
    {
        var surface = new SurfaceTool();
        surface.Begin(Mesh.PrimitiveType.Triangles);
        foreach (var (at, size, colour) in parts)
        {
            var arrays = new BoxMesh { Size = size }.GetMeshArrays();
            var positions = arrays[(int)Mesh.ArrayType.Vertex].AsVector3Array();
            var normals = arrays[(int)Mesh.ArrayType.Normal].AsVector3Array();
            foreach (var i in arrays[(int)Mesh.ArrayType.Index].AsInt32Array())
            {
                surface.SetColor(colour);
                surface.SetNormal(normals[i]);
                surface.AddVertex(positions[i] + at);
            }
        }
        var mesh = surface.Commit();
        mesh.SurfaceSetMaterial(0, Material);
        return mesh;
    }

    private static (Vector3, Vector3, Color) Part(float x, float y, float z, float w, float h, float d, Color c) => (new(x, y, z), new(w, h, d), c);

    /// <summary>A street prop of a town profile (stadsplan.js PROP_BUILD).</summary>
    public static ArrayMesh Prop(string kind) => kind switch
    {
        "bank" => Box(Part(0, 0.45f, 0, 1.8f, 0.08f, 0.45f, Wood), Part(0, 0.8f, -0.2f, 1.8f, 0.35f, 0.06f, Wood), Part(-0.75f, 0.22f, 0, 0.08f, 0.44f, 0.4f, Dark), Part(0.75f, 0.22f, 0, 0.08f, 0.44f, 0.4f, Dark)),
        "bolder" => Box(Part(0, 0.25f, 0, 0.32f, 0.5f, 0.32f, Dark), Part(0, 0.52f, 0, 0.46f, 0.1f, 0.46f, Dark)),
        "container" => Box(Part(0, 1.3f, 0, 2.4f, 2.6f, 6f, Red), Part(0, 2.64f, 0, 2.45f, 0.08f, 6.05f, Dark)),
        "bloembak" => Box(Part(0, 0.25f, 0, 1.4f, 0.5f, 0.55f, Brick), Part(-0.4f, 0.6f, 0, 0.35f, 0.25f, 0.35f, Pink), Part(0, 0.62f, 0, 0.4f, 0.3f, 0.35f, Green), Part(0.4f, 0.6f, 0, 0.35f, 0.25f, 0.35f, Straw)),
        "fietsenrek" => Box(Part(0, 0.3f, -1.1f, 0.05f, 0.6f, 0.05f, Metal), Part(0, 0.3f, -0.35f, 0.05f, 0.6f, 0.05f, Metal), Part(0, 0.3f, 0.4f, 0.05f, 0.6f, 0.05f, Metal), Part(0, 0.3f, 1.15f, 0.05f, 0.6f, 0.05f, Metal), Part(0, 0.6f, 0.02f, 0.06f, 0.06f, 2.4f, Metal)),
        "vlaggenmast" => Box(Part(0, 3, 0, 0.09f, 6, 0.09f, White), Part(0.55f, 5.6f, 0, 1.0f, 0.22f, 0.02f, Red), Part(0.55f, 5.38f, 0, 1.0f, 0.22f, 0.02f, White), Part(0.55f, 5.16f, 0, 1.0f, 0.22f, 0.02f, Blue)),
        "aardappelkist" => Box(Part(0, 0.35f, 0, 0.8f, 0.7f, 1.1f, Wood), Part(0, 0.74f, 0, 0.66f, 0.1f, 0.95f, Straw)),
        "graanbaal" => Box(Part(0, 0.6f, 0, 1.6f, 1.2f, 1.6f, Straw), Part(0, 0.6f, 0, 1.64f, 0.08f, 1.64f, Wood)),
        "visnet" => Box(Part(0, 0.9f, -1.2f, 0.08f, 1.8f, 0.08f, Wood), Part(0, 0.9f, 1.2f, 0.08f, 1.8f, 0.08f, Wood), Part(0, 1.1f, 0, 0.03f, 1.2f, 2.4f, new Color(0.28f, 0.36f, 0.34f))),
        "wasdraad" => Box(Part(0, 0.9f, -1.6f, 0.07f, 1.8f, 0.07f, Metal), Part(0, 0.9f, 1.6f, 0.07f, 1.8f, 0.07f, Metal), Part(0, 1.45f, -0.6f, 0.03f, 0.6f, 0.7f, White), Part(0, 1.4f, 0.5f, 0.03f, 0.7f, 0.5f, Blue)),
        "boom" => Box(Part(0, 1.4f, 0, 0.3f, 2.8f, 0.3f, Wood), Part(0, 3.6f, 0, 2.8f, 2.2f, 2.8f, Green), Part(0, 5, 0, 1.6f, 1, 1.6f, Green)),
        "schaap" => Box(Part(0, 0.62f, 0, 0.55f, 0.5f, 0.95f, White), Part(0, 0.82f, 0.56f, 0.26f, 0.3f, 0.32f, Dark), Part(-0.18f, 0.2f, -0.3f, 0.1f, 0.4f, 0.1f, Dark), Part(0.18f, 0.2f, -0.3f, 0.1f, 0.4f, 0.1f, Dark), Part(-0.18f, 0.2f, 0.3f, 0.1f, 0.4f, 0.1f, Dark), Part(0.18f, 0.2f, 0.3f, 0.1f, 0.4f, 0.1f, Dark)),
        "vuurtoren" => Box(Part(0, 3, 0, 2.6f, 6, 2.6f, White), Part(0, 7.5f, 0, 2.2f, 3, 2.2f, Red), Part(0, 10, 0, 1.7f, 2, 1.7f, White), Part(0, 11.6f, 0, 1.4f, 1.2f, 1.4f, Straw), Part(0, 12.4f, 0, 1.8f, 0.4f, 1.8f, Red)),
        "molen" or "windmolen" => Box(Part(0, 3, 0, 5, 6, 5, Brick), Part(0, 8.5f, 0, 3.8f, 5, 3.8f, Dark), Part(0, 11.6f, 0, 3, 1.2f, 3, Wood), Part(0, 11, 2.3f, 11, 0.5f, 0.12f, White), Part(0, 11, 2.3f, 0.5f, 11, 0.12f, White)),
        // a shop board on a post
        _ => Box(Part(0, 0.8f, 0, 0.1f, 1.6f, 0.1f, Dark), Part(0, 1.75f, 0, 1.1f, 0.7f, 0.08f, Wood), Part(0, 1.75f, 0.045f, 0.96f, 0.56f, 0.02f, White)),
    };

    /// <summary>A grid animal: small bird, long-legged bird, butterfly, dragonfly or bat.</summary>
    public static ArrayMesh Animal(Color colour, int shape) => shape switch
    {
        0 => Box(Part(0, 0.2f, 0, 0.16f, 0.16f, 0.3f, colour), Part(0, 0.32f, 0.17f, 0.1f, 0.1f, 0.1f, colour), Part(0, 0.31f, 0.26f, 0.025f, 0.025f, 0.1f, Straw), Part(0, 0.06f, 0, 0.02f, 0.12f, 0.02f, Dark)),
        1 => Box(Part(0, 0.85f, 0, 0.28f, 0.28f, 0.55f, colour), Part(0, 1.15f, 0.3f, 0.08f, 0.45f, 0.08f, colour), Part(0, 1.4f, 0.38f, 0.14f, 0.12f, 0.16f, colour), Part(0, 1.37f, 0.58f, 0.04f, 0.04f, 0.28f, Red), Part(-0.07f, 0.36f, 0, 0.03f, 0.72f, 0.03f, Red), Part(0.07f, 0.36f, 0, 0.03f, 0.72f, 0.03f, Red), Part(0, 0.86f, -0.3f, 0.3f, 0.2f, 0.18f, Dark)),
        2 => Box(Part(-0.05f, 0, 0, 0.08f, 0.01f, 0.09f, colour), Part(0.05f, 0, 0, 0.08f, 0.01f, 0.09f, colour), Part(0, 0, 0, 0.015f, 0.015f, 0.08f, Dark)),
        3 => Box(Part(0, 0, 0, 0.03f, 0.03f, 0.22f, colour), Part(0, 0.015f, 0.03f, 0.2f, 0.005f, 0.035f, White)),
        _ => Box(Part(0, 0, 0, 0.08f, 0.08f, 0.1f, colour), Part(-0.14f, 0, 0, 0.2f, 0.01f, 0.09f, colour), Part(0.14f, 0, 0, 0.2f, 0.01f, 0.09f, colour)),
    };

    /// <summary>A parking sign on a post.</summary>
    public static ArrayMesh ParkingSign() => Box(Part(0, 1.3f, 0, 0.12f, 2.6f, 0.12f, Metal), Part(0, 3.2f, 0, 1.2f, 1.2f, 0.12f, Blue));

    /// <summary>The sign of a blue zone: a blue board with the white face and the pointer of a parking disc, both sides.</summary>
    public static ArrayMesh DiscSign() => Box(Part(0, 1.1f, 0, 0.08f, 2.2f, 0.08f, Metal), Part(0, 2.55f, 0, 0.7f, 0.9f, 0.06f, Blue),
        Part(0, 2.45f, 0, 0.46f, 0.46f, 0.08f, White), Part(0, 2.52f, 0, 0.05f, 0.2f, 0.1f, Red), Part(0.06f, 2.45f, 0, 0.14f, 0.05f, 0.1f, Dark));

    /// <summary>The gate of a parking garage (garageplan.js GATE): a block with an open front towards +Z.</summary>
    public static ArrayMesh GarageGate() => Box(Part(-4.75f, 2.1f, 0, 0.5f, 4.2f, 8, Brick), Part(4.75f, 2.1f, 0, 0.5f, 4.2f, 8, Brick), Part(0, 2.1f, -3.75f, 9, 4.2f, 0.5f, Brick),
        Part(0, 4.3f, 0, 10.2f, 0.3f, 8.2f, Dark), Part(0, 3.8f, 3.85f, 9, 0.7f, 0.3f, Dark), Part(0, 0.03f, 0, 9, 0.06f, 7.5f, Dark), Part(0, 5.1f, 3.9f, 1.4f, 1.4f, 0.12f, Blue));
}
