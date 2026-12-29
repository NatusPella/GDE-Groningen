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
        if (action == UpperAction.Rollator)
        {
            Rollator(placed);
            return placed;
        }
        if (Shape(action) is not var (size, offset, color)) return null;
        Part(placed, new BoxMesh { Size = size }, offset, color);
        return placed;
    }

    /// <summary>The seat is this far ahead of the rollator's own origin: turned round, it goes under the sitter.</summary>
    public const float SeatAhead = 0.36f;

    // modelled from the ground up around the walker: handles where the hands of the rollator pose are
    private static void Rollator(ArrayMesh into)
    {
        var frame = new Color(0.62f, 0.64f, 0.68f);
        var black = new Color(0.1f, 0.1f, 0.11f);
        void Box(float w, float h, float d, float x, float y, float z, Color color) =>
            Part(into, new BoxMesh { Size = new Vector3(w, h, d) }, new Vector3(x, y, z), color);
        foreach (var x in (ReadOnlySpan<float>)[-0.22f, 0.22f])
        {
            Box(0.03f, 0.82f, 0.03f, x, 0.49f, 0.52f, frame);
            Box(0.025f, 0.44f, 0.025f, x, 0.3f, 0.26f, frame);
            Box(0.025f, 0.025f, 0.3f, x, 0.51f, 0.39f, frame);
            Box(0.035f, 0.035f, 0.14f, x, 0.9f, 0.45f, black);
            foreach (var z in (ReadOnlySpan<float>)[0.26f, 0.56f]) Box(0.045f, 0.17f, 0.17f, x, 0.085f, z, black);
        }
        Box(0.44f, 0.035f, 0.2f, 0, 0.52f, 0.36f, black);
        Box(0.36f, 0.16f, 0.14f, 0, 0.66f, 0.56f, new Color(0.2f, 0.22f, 0.26f));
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
        UpperAction.Read => (new(0.3f, 0.21f, 0.01f), new(0.12f, 0.03f, 0.03f), new Color(0.92f, 0.9f, 0.84f)),
        UpperAction.Aim => (new(0.035f, 0.09f, 0.19f), new(0, 0.02f, 0.06f), new Color(0.12f, 0.12f, 0.13f)),
        _ => null,
    };
}
