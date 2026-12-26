using Godot;

namespace Gde.Game;

/// <summary>Placeholder low-poly meshes, one per kind, drawn as multimeshes.</summary>
public static class Props
{
    public static Mesh Tree()
    {
        var mesh = new ArrayMesh();
        Append(mesh, new CylinderMesh { TopRadius = 0.25f, BottomRadius = 0.35f, Height = 4, RadialSegments = 5, Rings = 0 }, 2, new Color(0.16f, 0.09f, 0.05f));
        Append(mesh, new SphereMesh { Radius = 3, Height = 7, RadialSegments = 7, Rings = 3 }, 7, new Color(0.07f, 0.2f, 0.05f));
        return mesh;
    }

    public static Mesh Lamp()
    {
        var mesh = new ArrayMesh();
        Append(mesh, new CylinderMesh { TopRadius = 0.06f, BottomRadius = 0.1f, Height = 4.5f, RadialSegments = 4, Rings = 0 }, 2.25f, new Color(0.03f, 0.03f, 0.04f));
        Append(mesh, new BoxMesh { Size = new Vector3(0.4f, 0.4f, 0.4f) }, 4.6f, new Color(0.8f, 0.7f, 0.4f));
        return mesh;
    }

    private static void Append(ArrayMesh target, PrimitiveMesh part, float height, Color color)
    {
        var arrays = part.GetMeshArrays();
        var vertices = arrays[(int)Mesh.ArrayType.Vertex].AsVector3Array();
        for (var i = 0; i < vertices.Length; i++) vertices[i].Y += height;
        arrays[(int)Mesh.ArrayType.Vertex] = vertices;
        target.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
        target.SurfaceSetMaterial(target.GetSurfaceCount() - 1, new StandardMaterial3D { AlbedoColor = color, Roughness = 0.9f });
    }
}
