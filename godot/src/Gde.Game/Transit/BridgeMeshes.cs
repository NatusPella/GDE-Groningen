using Gde.Transit;
using Godot;

namespace Gde.Game.Transit;

/// <summary>
/// The moving parts of the bridges near the viewer: the leaf (hinged at one end), barriers and red lights at both ends
/// (game/js/movablebridges3d.js).
/// </summary>
public sealed class BridgeMeshes(Node3D parent, BridgeSystem bridges)
{
    private const double Near = 250, Far = 300;
    private const float MaxAngle = 1.25f;

    private sealed record Parts(Node3D Root, Node3D Leaf, Node3D[] Booms, MeshInstance3D[] Lamps);

    private readonly Dictionary<int, Parts> _built = [];
    private readonly StandardMaterial3D _deck = Paint(new Color(0.3f, 0.31f, 0.32f)), _rail = Paint(new Color(0.9f, 0.88f, 0.84f)),
        _boom = Paint(new Color(0.83f, 0.13f, 0.13f)), _off = Lamp(new Color(0.23f, 0.07f, 0.06f)), _on = Lamp(new Color(1f, 0.16f, 0.1f));

    private static StandardMaterial3D Paint(Color color) => new() { AlbedoColor = color, Roughness = 0.8f };
    private static StandardMaterial3D Lamp(Color color) => new() { AlbedoColor = color, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };

    private static MeshInstance3D Box(Node3D parent, Vector3 size, Vector3 at, Material material)
    {
        var box = new MeshInstance3D { Mesh = new BoxMesh { Size = size }, Position = at, MaterialOverride = material };
        parent.AddChild(box);
        return box;
    }

    public void Draw(double x, double y, double originX, double originY, double seconds)
    {
        for (var i = 0; i < bridges.Count; i++)
        {
            var view = bridges.View(i);
            var span = view.Span;
            var distance = Math.Max(Math.Abs(span.Ax - x), Math.Abs(span.Ay - y));
            if (!_built.TryGetValue(i, out var parts))
            {
                if (distance > Near) continue;
                _built[i] = parts = Build(span);
            }
            else if (distance > Far)
            {
                parts.Root.QueueFree();
                _built.Remove(i);
                continue;
            }
            parts.Root.Position = new Vector3((float)(span.Ax - originX), 0, (float)(span.Ay - originY));
            // +X of the leaf runs along the span; positive roll lifts the far end
            parts.Leaf.Rotation = new Vector3(0, 0, (float)view.Open * MaxAngle);
            foreach (var boom in parts.Booms) boom.Rotation = new Vector3((float)(1 - view.Boom) * 1.45f * boom.Scale.Z, 0, 0);
            var blink = view.StopTraffic && seconds % 1 < 0.5;
            for (var l = 0; l < parts.Lamps.Length; l++) parts.Lamps[l].MaterialOverride = view.StopTraffic && (l % 2 == 0) == blink ? _on : _off;
        }
    }

    private Parts Build(BridgeSpan span)
    {
        float length = (float)Math.Sqrt((span.Bx - span.Ax) * (span.Bx - span.Ax) + (span.By - span.Ay) * (span.By - span.Ay)), half = (float)span.HalfWidth;
        var root = new Node3D { Rotation = new Vector3(0, (float)-Math.Atan2(span.By - span.Ay, span.Bx - span.Ax), 0) };
        var leaf = new Node3D { Position = new Vector3(0, 0.1f, 0) };
        root.AddChild(leaf);
        Box(leaf, new Vector3(length, 0.3f, 2 * half), new Vector3(length / 2, -0.14f, 0), _deck);
        foreach (var side in (ReadOnlySpan<float>)[-1, 1])
            Box(leaf, new Vector3(length, 0.1f, 0.1f), new Vector3(length / 2, 1.05f, side * (half - 0.05f)), _rail);
        var booms = new Node3D[2];
        var lamps = new MeshInstance3D[4];
        for (var end = 0; end < 2; end++)
        {
            // the barrier stands at the right of the traffic that drives onto the bridge from this end
            float at = end == 0 ? -1.5f : length + 1.5f, side = end == 0 ? 1 : -1;
            // Scale.Z carries the side, so that the arm rises the right way
            var arm = new Node3D { Position = new Vector3(at, 1.0f, side * half), Scale = new Vector3(1, 1, side) };
            root.AddChild(arm);
            Box(arm, new Vector3(0.12f, 0.12f, half), new Vector3(0, 0, -half / 2), _boom);
            booms[end] = arm;
            Box(root, new Vector3(0.15f, 2.4f, 0.15f), new Vector3(at, 1.2f, side * (half + 0.3f)), _rail);
            for (var k = 0; k < 2; k++)
                lamps[end * 2 + k] = Box(root, new Vector3(0.2f, 0.22f, 0.22f), new Vector3(at, 2.3f, side * (half + 0.3f) + (k == 0 ? -0.18f : 0.18f)), _off);
        }
        parent.AddChild(root);
        return new Parts(root, leaf, booms, lamps);
    }
}
