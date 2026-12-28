using Gde.Transit;
using Godot;

namespace Gde.Game.Transit;

/// <summary>
/// The gates and signal lights of the locks nearby (game/js/sluizen3d.js). The gates open and shut with the shared lock
/// state: a gate at 1 stands open, at 0 shut.
/// </summary>
internal sealed class LockMeshes(Node3D root, LockSystem locks, Func<double, double, double> ground)
{
    private const double View = 260, GateHeight = 3.4, LeafThickness = 0.5;

    private sealed record Gates(Node3D Root, Node3D[] Leaves, StandardMaterial3D[] Lamps);

    private readonly Dictionary<long, Gates> _built = [];

    public void Draw(double x, double y, double originX, double originY)
    {
        for (var i = 0; i < locks.Count; i++)
        {
            var view = locks.View(i);
            var at = view.Lock;
            var near = Math.Abs(at.X - x) < View && Math.Abs(at.Y - y) < View;
            if (!_built.TryGetValue(at.Id, out var gates))
            {
                if (!near) continue;
                _built[at.Id] = gates = Build(at);
            }
            gates.Root.Visible = near;
            if (!near) continue;
            var floor = Math.Min(ground(at.X, at.Y), Math.Min(at.Level0, at.Level1));
            gates.Root.Position = new Vector3((float)(at.X - originX), (float)floor, (float)(at.Y - originY));
            for (var end = 0; end < 2; end++)
            {
                var open = (float)(end == 0 ? view.Gate0 : view.Gate1);
                // two leaves that swing into the walls
                gates.Leaves[end * 2].Rotation = new Vector3(0, open * Mathf.Pi / 2, 0);
                gates.Leaves[end * 2 + 1].Rotation = new Vector3(0, -open * Mathf.Pi / 2, 0);
                gates.Lamps[end].AlbedoColor = open > 0.98f ? new Color("2aff58") : view.State == LockState.Ready ? new Color("ff2a1a") : new Color("ffb020");
            }
        }
    }

    private Gates Build(LockDefinition at)
    {
        var node = new Node3D { Rotation = new Vector3(0, (float)-at.Angle, 0) };
        var door = new StandardMaterial3D { AlbedoColor = new Color("2c3036"), Roughness = 0.8f };
        var post = new StandardMaterial3D { AlbedoColor = new Color("4a4d52"), Roughness = 0.6f };
        var leaves = new Node3D[4];
        var lamps = new StandardMaterial3D[2];
        var half = (float)at.Width / 2;
        for (var end = 0; end < 2; end++)
        {
            var along = (float)((end == 0 ? -1 : 1) * at.Length / 2);
            for (var side = 0; side < 2; side++)
            {
                var sign = side == 0 ? -1 : 1;
                var hinge = new Node3D { Position = new Vector3(along, 0, sign * half) };
                hinge.AddChild(new MeshInstance3D
                {
                    Mesh = new BoxMesh { Size = new Vector3((float)LeafThickness, (float)GateHeight, half) },
                    MaterialOverride = door,
                    Position = new Vector3(0, (float)GateHeight / 2 - 0.6f, -sign * half / 2),
                });
                node.AddChild(hinge);
                leaves[end * 2 + side] = hinge;
            }
            lamps[end] = new StandardMaterial3D { ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
            node.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(0.14f, 3, 0.14f) }, MaterialOverride = post, Position = new Vector3(along, 1.5f, half + 0.8f) });
            node.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(0.34f, 0.34f, 0.34f) }, MaterialOverride = lamps[end], Position = new Vector3(along, 3.1f, half + 0.8f) });
        }
        root.AddChild(node);
        return new Gates(node, leaves, lamps);
    }
}
