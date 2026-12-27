using Gde.Game.VehicleModels;
using Godot;

namespace Gde.Game.Transit;

/// <summary>The aircraft overhead, one node each; a jet drags a contrail (game/js/ambientaircraft3d.js).</summary>
public sealed class AirView(Node3D parent)
{
    private readonly List<AircraftPose> _poses = [];
    private readonly Dictionary<long, Node3D> _nodes = [];
    private readonly List<long> _gone = [];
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
            if (p.Kind is not (AircraftKind.Jet or AircraftKind.Glider))
                Models.Apply(node.GetChild<MeshInstance3D>(0), Paint, spin: (float)(daySeconds * 24 % Math.Tau));
            node.Transform = new Transform3D(basis, new Vector3((float)(p.X - originX), (float)p.Height + 1.2f, (float)(p.Y - originY)));
        }
    }

    private static readonly Color Paint = new("e9e4d3");

    private Node3D Build(AircraftKind kind)
    {
        var node = new Node3D();
        // the plane of the JavaScript game in another size; its nose is along +Z, the node flies along +X
        var (model, scale) = kind switch
        {
            AircraftKind.Jet => ("overvlieger", new Vector3(3.4f, 3.4f, 3.4f)),
            AircraftKind.Glider => ("overvlieger", new Vector3(0.9f * 2.1f, 0.9f, 0.9f)),
            _ => ("kist", Vector3.One),
        };
        var plane = new MeshInstance3D { Mesh = Models.Extra(model), Basis = new Basis(Vector3.Up, Mathf.Pi / 2) * Basis.FromScale(scale) };
        Models.Apply(plane, Paint);
        node.AddChild(plane);
        if (kind == AircraftKind.Jet)
            node.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(900, 1.5f, 5) }, Position = new Vector3(-480, 0, 0), MaterialOverride = _trail });
        parent.AddChild(node);
        return node;
    }
}
