using Godot;

namespace Gde.Game;

internal static class MeshSurfaces
{
    /// <summary>
    /// ArrayMesh.AddSurfaceFromArrays with every collection held until the engine is done. The C# binding hands the engine
    /// bare pointers: a collection nothing refers to any more (the caller's arrays, or the empty blend shapes and lods it
    /// makes itself) can be finalized during the call, which gave empty or refused meshes and ended the game.
    /// Never call AddSurfaceFromArrays directly (RulesCodeTests).
    /// </summary>
    public static void AddSurface(this ArrayMesh mesh, Mesh.PrimitiveType primitive, Godot.Collections.Array arrays, Mesh.ArrayFormat flags = 0)
    {
        var shapes = new Godot.Collections.Array<Godot.Collections.Array>();
        using var lods = new Godot.Collections.Dictionary();
        mesh.AddSurfaceFromArrays(primitive, arrays, shapes, lods, flags);
        GC.KeepAlive(arrays);
        // the typed array has no Dispose: only reachability keeps it
        GC.KeepAlive(shapes);
    }
}
