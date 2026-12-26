using Godot;

namespace Gde.Game.Transit;

/// <summary>A handful of simple aircraft, one node each; a jet drags a contrail.</summary>
public sealed class AirView(Node3D parent)
{
    private readonly List<AircraftPose> _poses = [];
    private readonly Dictionary<long, Node3D> _nodes = [];
    private readonly List<long> _gone = [];
    private readonly StandardMaterial3D _white = new() { AlbedoColor = new Color(0.94f, 0.94f, 0.92f) };
    private readonly StandardMaterial3D _accent = new() { AlbedoColor = new Color(0.82f, 0.33f, 0.17f) };
    private readonly StandardMaterial3D _trail = new()
    {
        AlbedoColor = new Color(1, 1, 1, 0.5f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
    };

    public void Draw(int day, double daySeconds, bool rain, double originX, double originY)
    {
        AirTraffic.Active(day, daySeconds, rain, _poses);
        _gone.Clear();
        foreach (var id in _nodes.Keys)
            if (!_poses.Exists(p => p.Id == id)) _gone.Add(id);
        foreach (var id in _gone)
        {
            _nodes[id].QueueFree();
            _nodes.Remove(id);
        }
        foreach (var p in _poses)
        {
            if (!_nodes.TryGetValue(p.Id, out var node)) _nodes[p.Id] = node = Build(p.Kind);
            // the model flies along +X
            var basis = new Basis(Vector3.Up, (float)-p.Heading) * new Basis(Vector3.Back, (float)p.Pitch) * new Basis(Vector3.Right, (float)p.Bank);
            node.Transform = new Transform3D(basis, new Vector3((float)(p.X - originX), (float)p.Height + 1.2f, (float)(p.Y - originY)));
        }
    }

    private Node3D Build(AircraftKind kind)
    {
        var node = new Node3D();
        var (length, span) = kind switch { AircraftKind.Jet => (23f, 36f), AircraftKind.Glider => (7f, 22f), _ => (8f, 10.6f) };
        var width = kind == AircraftKind.Jet ? 3.4f : 1.1f;
        Box(node, new Vector3(length, width, width), Vector3.Zero, _white);
        Box(node, new Vector3(length * 0.16f, width * 0.15f, span), new Vector3(length * 0.05f, width * 0.3f, 0), _white);
        Box(node, new Vector3(length * 0.1f, width * 0.12f, span * 0.3f), new Vector3(-length * 0.45f, 0, 0), _white);
        Box(node, new Vector3(length * 0.13f, width * 1.4f, width * 0.12f), new Vector3(-length * 0.45f, width * 0.9f, 0), _accent);
        if (kind == AircraftKind.Jet) Box(node, new Vector3(900, 1.5f, 5), new Vector3(-480, 0, 0), _trail);
        parent.AddChild(node);
        return node;
    }

    private static void Box(Node3D parent, Vector3 size, Vector3 at, Material material) =>
        parent.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = size }, Position = at, MaterialOverride = material });
}
