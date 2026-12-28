using System.IO.Compression;
using Godot;

namespace Gde.Game.Street;

/// <summary>
/// The insides of the farm and the museum as the JavaScript game builds them, flattened to triangles
/// (data-src/home/models.mjs). Plan coordinates: x along the front, z to the back, y up.
/// </summary>
public static class HomeModels
{
    public static Dictionary<string, ArrayMesh> Load(string file)
    {
        var models = new Dictionary<string, ArrayMesh>(StringComparer.Ordinal);
        if (!File.Exists(file)) return models;
        using var reader = new BinaryReader(new GZipStream(File.OpenRead(file), CompressionMode.Decompress));
        var material = new StandardMaterial3D
        {
            VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, Roughness = 0.9f, CullMode = BaseMaterial3D.CullModeEnum.Disabled,
        };
        for (var n = reader.ReadInt32(); n > 0; n--)
        {
            var id = reader.ReadString();
            var tool = new SurfaceTool();
            tool.Begin(Mesh.PrimitiveType.Triangles);
            for (var v = reader.ReadInt32(); v > 0; v -= 3)
            {
                var (a, ca) = Vertex(reader);
                var (b, cb) = Vertex(reader);
                var (c, cc) = Vertex(reader);
                tool.SetNormal((c - a).Cross(b - a).Normalized());
                tool.SetColor(ca);
                tool.AddVertex(a);
                // Godot winds its front faces the other way round
                tool.SetColor(cc);
                tool.AddVertex(c);
                tool.SetColor(cb);
                tool.AddVertex(b);
            }
            tool.SetMaterial(material);
            models[id] = tool.Commit();
        }
        return models;
    }

    private static (Vector3, Color) Vertex(BinaryReader reader)
    {
        var at = new Vector3(reader.ReadInt16() / 1000f, reader.ReadInt16() / 1000f, reader.ReadInt16() / 1000f);
        return (at, new Color(reader.ReadByte() / 255f, reader.ReadByte() / 255f, reader.ReadByte() / 255f));
    }
}
