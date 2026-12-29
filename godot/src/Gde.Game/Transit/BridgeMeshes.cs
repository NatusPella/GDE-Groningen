using Gde.Transit;
using Godot;

namespace Gde.Game.Transit;

/// <summary>
/// The movable bridges (game/js/movablebridges3d.js). The baked world leaves their decks out, so the leaf is drawn as far as
/// the world's roads are: one mesh per bridge (two leaves for a long bascule), with barriers and red lights close by.
/// </summary>
public sealed class BridgeMeshes(Node3D parent, BridgeSystem bridges, Func<double, double, double> ground)
{
    private const double Near = 1650, Far = 1900, BoomNear = 150, BoomFar = 180;
    private const float MaxAngle = 1.25f, LiftHeight = 7, DoubleFrom = 26;
    private const int BuildsPerFrame = 2;

    private sealed record Arms(Node3D Root, Node3D[] Booms, MeshInstance3D[] Lamps);

    private sealed record Parts(Node3D Root, float Height, (Node3D Node, float Length, Vector3 Closed, float Yaw)[] Leaves)
    {
        public Arms? Arms;
    }

    private readonly Dictionary<int, Parts> _built = [];
    private readonly StandardMaterial3D _leaf = new() { VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, Roughness = 0.9f };
    private readonly StandardMaterial3D _rail = Paint(new Color(0.9f, 0.88f, 0.84f)), _boom = Paint(new Color(0.83f, 0.13f, 0.13f)),
        _off = Lamp(new Color(0.23f, 0.07f, 0.06f)), _on = Lamp(new Color(1f, 0.16f, 0.1f));
    private bool _first = true;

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
        // the first frame builds all of them: no bridge is missing when the picture appears
        var budget = _first ? int.MaxValue : BuildsPerFrame;
        _first = false;
        for (var i = 0; i < bridges.Count; i++)
        {
            var view = bridges.View(i);
            var span = view.Span;
            var distance = Math.Max(Math.Abs(span.Ax - x), Math.Abs(span.Ay - y));
            if (!_built.TryGetValue(i, out var parts))
            {
                if (distance > Near || budget <= 0) continue;
                budget--;
                _built[i] = parts = Build(span);
            }
            else if (distance > Far)
            {
                parts.Root.QueueFree();
                _built.Remove(i);
                continue;
            }
            parts.Root.Position = new Vector3((float)(span.Ax - originX), parts.Height, (float)(span.Ay - originY));
            var open = (float)(view.Open * view.Open * (3 - 2 * view.Open));
            foreach (var (node, length, closed, yaw) in parts.Leaves) Move(node, span.Kind, open, length, closed, yaw);
            if (parts.Arms is null && distance < BoomNear) parts.Arms = BuildArms(parts.Root, span);
            else if (parts.Arms is { } far && distance > BoomFar)
            {
                far.Root.QueueFree();
                parts.Arms = null;
            }
            if (parts.Arms is not { } arms) continue;
            foreach (var boom in arms.Booms) boom.Rotation = new Vector3((float)(1 - view.Boom) * 1.45f * boom.Scale.Z, 0, 0);
            var blink = view.StopTraffic && seconds % 1 < 0.5;
            for (var l = 0; l < arms.Lamps.Length; l++) arms.Lamps[l].MaterialOverride = view.StopTraffic && (l % 2 == 0) == blink ? _on : _off;
        }
    }

    // +X of a leaf runs from its hinge along the span; positive roll lifts the far end
    private static void Move(Node3D leaf, string kind, float open, float length, Vector3 closed, float yaw)
    {
        switch (kind)
        {
            case "swing":
                // the whole span turns on its middle
                var turn = open * MathF.PI / 2;
                leaf.Rotation = new Vector3(0, yaw + turn, 0);
                leaf.Position = closed + new Vector3(length / 2 - MathF.Cos(turn) * length / 2, 0, MathF.Sin(turn) * length / 2);
                break;
            case "lift":
                leaf.Position = closed + new Vector3(0, open * LiftHeight, 0);
                break;
            case "retractable":
                leaf.Position = closed + new Vector3(-open * length * 0.9f, -open * 0.6f, 0);
                break;
            default:
                leaf.Rotation = new Vector3(0, yaw, open * MaxAngle);
                break;
        }
    }

    private static float Length(BridgeSpan span) => (float)Math.Sqrt((span.Bx - span.Ax) * (span.Bx - span.Ax) + (span.By - span.Ay) * (span.By - span.Ay));

    private Parts Build(BridgeSpan span)
    {
        float length = Length(span), half = (float)span.HalfWidth;
        var root = new Node3D { Rotation = new Vector3(0, (float)-Math.Atan2(span.By - span.Ay, span.Bx - span.Ax), 0) };
        var two = span.Kind is "bascule" && length > DoubleFrom;
        var leaf = two ? length / 2 : length;
        // the leaf by the museum is pale blue like the rest of its deck
        var mesh = LeafMesh(span.Name == "H.N. Werkmanbrug" ? "museum" : span.Category, leaf, half);
        var leaves = new (Node3D, float, Vector3, float)[two ? 2 : 1];
        for (var k = 0; k < leaves.Length; k++)
        {
            var at = new Vector3(k == 0 ? 0 : length, 0, 0);
            var yaw = k == 0 ? 0 : MathF.PI;
            var node = new MeshInstance3D { Mesh = mesh, Position = at, Rotation = new Vector3(0, yaw, 0), MaterialOverride = _leaf };
            root.AddChild(node);
            leaves[k] = (node, leaf, at, yaw);
        }
        parent.AddChild(root);
        // the baked roads lie on the terrain, so the leaf does too
        return new Parts(root, (float)((ground(span.Ax, span.Ay) + ground(span.Bx, span.By)) / 2), leaves);
    }

    // deck, carriageway, footways and railings in one mesh, coloured like the baked roads; the top lies at street level
    private static ArrayMesh LeafMesh(string category, float length, float half)
    {
        var tool = new SurfaceTool();
        tool.Begin(Mesh.PrimitiveType.Triangles);
        var box = new BoxMesh();
        void Part(Vector3 size, Vector3 at, uint rgb)
        {
            var arrays = box.GetMeshArrays();
            var vertices = arrays[(int)Mesh.ArrayType.Vertex].AsVector3Array();
            var normals = arrays[(int)Mesh.ArrayType.Normal].AsVector3Array();
            var colour = new Color((rgb << 8) | 0xff);
            foreach (var index in arrays[(int)Mesh.ArrayType.Index].AsInt32Array())
            {
                tool.SetColor(colour);
                tool.SetNormal(normals[index]);
                tool.AddVertex(at + vertices[index] * size);
            }
        }
        var wide = category is "major" or "normal" or "minor";
        var road = category switch { "museum" => 0xa9c0d0u, "cycle" => 0xa54b3cu, "foot" => 0xb4a898u, _ => 0x55575cu };
        Part(new(length, 0.3f, 2 * half), new(length / 2, -0.15f, 0), 0x8d887e);
        var carriage = wide ? 2 * half - 3.6f : 2 * half - 0.3f;
        Part(new(length, 0.04f, carriage), new(length / 2, 0.04f, 0), road);
        foreach (var side in (ReadOnlySpan<float>)[-1, 1])
        {
            if (wide) Part(new(length, 0.12f, 1.8f), new(length / 2, 0.05f, side * (half - 0.9f)), 0xa8a095);
            Part(new(length, 0.08f, 0.08f), new(length / 2, 1.05f, side * (half - 0.05f)), 0xe9e6dd);
            for (var x = 0.4f; x < length; x += 1.6f) Part(new(0.06f, 1.05f, 0.06f), new(x, 0.52f, side * (half - 0.05f)), 0xe9e6dd);
        }
        if (category is "major" or "normal")
            for (var x = 1f; x + 2 < length; x += 5) Part(new(2, 0.01f, 0.12f), new(x + 1, 0.065f, 0), 0xe6e4da);
        return tool.Commit();
    }

    private Arms BuildArms(Node3D parent, BridgeSpan span)
    {
        float length = Length(span), half = (float)span.HalfWidth;
        var root = new Node3D();
        parent.AddChild(root);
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
        return new Arms(root, booms, lamps);
    }
}
