using Godot;

namespace Gde.Game.Effects;

/// <summary>
/// The static meshes of the PYROLUX and BLASTLUX shaders (addons/): the vertex only says which particle it is, the
/// shader works out where it is from the number, a seed and the time. So the processor does nothing per particle.
/// </summary>
public static class FxMesh
{
    private static readonly Dictionary<(int Count, int Steps), ArrayMesh> Made = [];

    /// <param name="steps">1 for a quad; more for a ribbon that bends (flame tongues).</param>
    public static ArrayMesh Strips(int count, int steps = 1)
    {
        if (Made.TryGetValue((count, steps), out var known)) return known;
        var vertices = new Vector3[count * (steps + 1) * 2];
        var uvs = new Vector2[vertices.Length];
        var indices = new int[count * steps * 6];
        int v = 0, i = 0;
        for (var n = 0; n < count; n++)
        {
            var first = v;
            for (var s = 0; s <= steps; s++)
                for (var side = 0; side < 2; side++)
                {
                    vertices[v] = new Vector3(n, 0, 0);
                    uvs[v++] = new Vector2(side, s / (float)steps);
                }
            for (var s = 0; s < steps; s++)
            {
                var a = first + s * 2;
                foreach (var corner in (ReadOnlySpan<int>)[a, a + 1, a + 3, a, a + 3, a + 2]) indices[i++] = corner;
            }
        }
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = vertices;
        arrays[(int)Mesh.ArrayType.TexUV] = uvs;
        arrays[(int)Mesh.ArrayType.Index] = indices;
        var mesh = new ArrayMesh();
        mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
        return Made[(count, steps)] = mesh;
    }

    private static readonly Dictionary<string, Shader> Shaders = [];

    public static Shader Pyrolux(string name) => Load($"res://addons/pyrolux_fx/shaders/pyrolux_{name}.gdshader");
    public static Shader Blastlux(string name) => Load($"res://addons/blastlux_fx/shaders/blastlux_{name}.gdshader");
    private static Shader Load(string path) => Shaders.TryGetValue(path, out var s) ? s : Shaders[path] = GD.Load<Shader>(path);

    /// <summary>
    /// A layer of an effect. The shaders take world positions, so the node stays at the origin and its box for culling is
    /// set round the effect every frame (<see cref="Place"/>).
    /// </summary>
    public static (MeshInstance3D Node, ShaderMaterial Material) Layer(Node3D parent, Shader shader, ArrayMesh mesh, params (string Name, Variant Value)[] values)
    {
        var material = new ShaderMaterial { Shader = shader };
        foreach (var (name, value) in values) material.SetShaderParameter(name, value);
        var node = new MeshInstance3D { Mesh = mesh, MaterialOverride = material, TopLevel = true, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };
        parent.AddChild(node);
        return (node, material);
    }

    public static void Place(MeshInstance3D node, ShaderMaterial material, Vector3 origin, float size, float reach)
    {
        node.Transform = Transform3D.Identity;
        node.CustomAabb = new Aabb(origin - new Vector3(reach, 2, reach), new Vector3(reach * 2, reach * 2, reach * 2));
        material.SetShaderParameter("em_origin", origin);
        material.SetShaderParameter("em_x", new Vector3(size, 0, 0));
        material.SetShaderParameter("em_y", new Vector3(0, size, 0));
        material.SetShaderParameter("em_z", new Vector3(0, 0, size));
    }
}
