using Godot;

namespace Gde.Game;

/// <summary>
/// Custom data of a multimesh under OpenGL (old computers and Android). Without instance colours beside it the
/// renderer of the engine reads the colour and the custom data from the wrong places: yellow and blue trees, green
/// bikes. There every multimesh with custom data also carries a white colour per instance.
/// </summary>
internal static class Instancing
{
    public static readonly bool Colours = RenderingServer.GetCurrentRenderingMethod() == "gl_compatibility";

    /// <summary>Floats of one instance with custom data in a buffer: transform, colour where needed, custom data.</summary>
    public static readonly int Stride = Colours ? 20 : 16;

    /// <summary>White for every instance from <paramref name="from"/> on; needed again after the count changes.</summary>
    public static void Whiten(MultiMesh mesh, int from = 0)
    {
        if (!Colours) return;
        for (var i = from; i < mesh.InstanceCount; i++) mesh.SetInstanceColor(i, Colors.White);
    }

    /// <summary>The custom data of one instance into its row of a buffer, behind the twelve floats of the transform.</summary>
    public static void Write(Span<float> row, Color data)
    {
        if (Colours) row.Slice(12, 4).Fill(1);
        var at = Colours ? 16 : 12;
        (row[at], row[at + 1], row[at + 2], row[at + 3]) = (data.R, data.G, data.B, data.A);
    }
}
