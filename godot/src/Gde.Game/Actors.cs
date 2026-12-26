using Gde.Core;
using Godot;

namespace Gde.Game;

/// <summary>Draws many moving things of one kind as a single multimesh, smoothed between two simulation ticks.</summary>
public sealed class Actors
{
    private readonly MultiMesh _mesh;
    private readonly Dictionary<long, (WorldPos Position, double Heading)> _previous = [], _current = [];
    private readonly Dictionary<long, Color> _colors = [];
    private readonly int _capacity;

    public Actors(Node parent, int capacity, params (Vector3 Size, Vector3 At, Color? Fixed)[] parts)
    {
        _capacity = capacity;
        var mesh = new ArrayMesh();
        foreach (var (size, at, color) in parts)
        {
            var arrays = new BoxMesh { Size = size }.GetMeshArrays();
            var vertices = arrays[(int)Mesh.ArrayType.Vertex].AsVector3Array();
            for (var i = 0; i < vertices.Length; i++) vertices[i] += at;
            arrays[(int)Mesh.ArrayType.Vertex] = vertices;
            mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arrays);
            var material = color is { } c
                ? new StandardMaterial3D { AlbedoColor = c, Roughness = 0.4f }
                : new StandardMaterial3D { VertexColorUseAsAlbedo = true, Roughness = 0.4f, Metallic = 0.3f };
            mesh.SurfaceSetMaterial(mesh.GetSurfaceCount() - 1, material);
        }
        _mesh = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, Mesh = mesh, InstanceCount = capacity, VisibleInstanceCount = 0 };
        parent.AddChild(new MultiMeshInstance3D { Multimesh = _mesh, CustomAabb = new Aabb(new Vector3(-5000, -10, -5000), new Vector3(10000, 100, 10000)) });
    }

    /// <summary>Call once per simulation tick, then <see cref="Set"/> for everything that exists.</summary>
    public void Begin()
    {
        _previous.Clear();
        foreach (var (id, state) in _current) _previous[id] = state;
        _current.Clear();
    }

    /// <summary>Heading as the simulation has it: radians, 0 east, towards positive Y.</summary>
    public void Set(long id, WorldPos position, double heading, Color color)
    {
        _current[id] = (position, heading);
        _colors[id] = color;
    }

    public void Draw(float blend, double originX, double originY)
    {
        var n = 0;
        foreach (var (id, now) in _current)
        {
            if (n == _capacity) break;
            var was = _previous.TryGetValue(id, out var p) ? p : now;
            var x = was.Position.X + (now.Position.X - was.Position.X) * blend - originX;
            var y = was.Position.Y + (now.Position.Y - was.Position.Y) * blend - originY;
            var height = was.Position.Height + (now.Position.Height - was.Position.Height) * blend;
            var heading = was.Heading + Math.IEEERemainder(now.Heading - was.Heading, Math.Tau) * blend;
            var basis = new Basis(Vector3.Up, (float)(Math.PI / 2 - heading));
            _mesh.SetInstanceTransform(n, new Transform3D(basis, new Vector3((float)x, (float)height, (float)y)));
            _mesh.SetInstanceColor(n, _colors[id]);
            n++;
        }
        _mesh.VisibleInstanceCount = n;
    }
}
