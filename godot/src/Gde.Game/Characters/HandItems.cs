using Gde.Anim;
using Godot;

namespace Gde.Game.Characters;

/// <summary>What people hold, one multimesh per thing (modularpeople.js holdUp): upright in the person's axes, at the palm.</summary>
public sealed class HandItems
{
    private const int Capacity = 64;

    private sealed record Thing(MultiMesh Mesh)
    {
        public int Count;
    }

    private readonly Dictionary<UpperAction, Thing> _things = [];
    private readonly Node3D _parent;

    public HandItems(Node3D parent) => _parent = parent;

    public void Begin()
    {
        foreach (var thing in _things.Values) thing.Count = 0;
    }

    /// <param name="palm">Where the palm is, in the space of the renderer.</param>
    /// <param name="basis">The person's facing and size.</param>
    public void Add(UpperAction action, Vector3 palm, Basis basis)
    {
        if (!_things.TryGetValue(action, out var thing))
        {
            if (Build(action) is not { } placed) return;
            var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = placed, InstanceCount = Capacity };
            _parent.AddChild(new MultiMeshInstance3D { Multimesh = multi, CustomAabb = new Aabb(new Vector3(-5000, -20, -5000), new Vector3(10000, 200, 10000)) });
            _things[action] = thing = new Thing(multi);
        }
        if (thing.Count < Capacity) thing.Mesh.SetInstanceTransform(thing.Count++, new Transform3D(basis, palm));
    }

    public void End()
    {
        foreach (var thing in _things.Values) thing.Mesh.VisibleInstanceCount = thing.Count;
    }

    private static ArrayMesh? Build(UpperAction action)
    {
        var placed = new ArrayMesh();
        if (action == UpperAction.Umbrella)
        {
            // a stick up from the hand with a shallow cone on it, over the head
            Part(placed, new BoxMesh { Size = new Vector3(0.02f, 0.85f, 0.02f) }, new Vector3(0, 0.38f, 0), new Color(0.2f, 0.2f, 0.22f));
            Part(placed, new CylinderMesh { TopRadius = 0.02f, BottomRadius = 0.55f, Height = 0.2f, RadialSegments = 8, Rings = 0, CapBottom = false },
                new Vector3(0, 0.82f, 0), new Color(0.16f, 0.33f, 0.55f), bothSides: true);
            return placed;
        }
        if (Shape(action) is not var (size, offset, color)) return null;
        Part(placed, new BoxMesh { Size = size }, offset, color);
        return placed;
    }

    private static void Part(ArrayMesh into, PrimitiveMesh mesh, Vector3 offset, Color color, bool bothSides = false)
    {
        var arrays = mesh.GetMeshArrays();
        var vertices = arrays[(int)Mesh.ArrayType.Vertex].AsVector3Array();
        for (var i = 0; i < vertices.Length; i++) vertices[i] += offset;
        arrays[(int)Mesh.ArrayType.Vertex] = vertices;
        into.AddSurface(Mesh.PrimitiveType.Triangles, arrays);
        into.SurfaceSetMaterial(into.GetSurfaceCount() - 1, new StandardMaterial3D
        {
            AlbedoColor = color, Roughness = 0.6f,
            CullMode = bothSides ? BaseMaterial3D.CullModeEnum.Disabled : BaseMaterial3D.CullModeEnum.Back,
        });
    }

    private static (Vector3 Size, Vector3 Offset, Color Color)? Shape(UpperAction action) => action switch
    {
        UpperAction.Phone or UpperAction.Photo => (new(0.068f, 0.145f, 0.019f), new(0, 0, 0.02f), new Color(0.1f, 0.1f, 0.11f)),
        UpperAction.Drink => (new(0.065f, 0.12f, 0.065f), new(0, 0.02f, 0), new Color(0.88f, 0.66f, 0.23f)),
        UpperAction.Eat => (new(0.13f, 0.04f, 0.04f), new(0, 0.03f, 0), new Color(0.73f, 0.45f, 0.18f)),
        UpperAction.Bag => (new(0.1f, 0.27f, 0.22f), new(0, -0.15f, 0), new Color(0.18f, 0.49f, 0.31f)),
        UpperAction.Stick => (new(0.025f, 0.85f, 0.025f), new(0, -0.42f, 0), new Color(0.36f, 0.24f, 0.13f)),
        UpperAction.Rollator => (new(0.5f, 0.82f, 0.04f), new(0, -0.45f, 0.06f), new Color(0.55f, 0.57f, 0.6f)),
        UpperAction.Read => (new(0.3f, 0.21f, 0.01f), new(0.12f, 0.03f, 0.03f), new Color(0.92f, 0.9f, 0.84f)),
        UpperAction.Aim => (new(0.035f, 0.09f, 0.19f), new(0, 0.02f, 0.06f), new Color(0.12f, 0.12f, 0.13f)),
        _ => null,
    };
}
