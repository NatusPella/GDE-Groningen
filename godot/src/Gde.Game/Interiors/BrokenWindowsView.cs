using Gde.Interiors;
using Godot;

namespace Gde.Game.Interiors;

/// <summary>Broken shop windows: a dark hole with the jagged rest of the pane, and glass on the pavement.</summary>
public partial class BrokenWindowsView : Node3D
{
    private readonly Dictionary<long, Node3D> _shown = [];
    private readonly HashSet<long> _seen = [];

    public void Show(IReadOnlyList<ShopPane> broken, Func<double, double, double> ground, double originX, double originY)
    {
        _seen.Clear();
        foreach (var pane in broken)
        {
            _seen.Add(pane.Key);
            if (!_shown.TryGetValue(pane.Key, out var node)) AddChild(node = _shown[pane.Key] = Build(pane));
            double mx = (pane.Ax + pane.Bx) / 2, my = (pane.Ay + pane.By) / 2;
            node.Position = new Vector3((float)(mx - originX), (float)ground(mx, my), (float)(my - originY));
        }
        if (_shown.Count == _seen.Count) return;
        foreach (var (key, node) in _shown.ToArray())
            if (!_seen.Contains(key))
            {
                node.QueueFree();
                _shown.Remove(key);
            }
    }

    private static Node3D Build(ShopPane pane)
    {
        var width = (float)Math.Sqrt((pane.Bx - pane.Ax) * (pane.Bx - pane.Ax) + (pane.By - pane.Ay) * (pane.By - pane.Ay));
        float sill = (float)pane.Sill, height = (float)(pane.Top - pane.Sill);
        var root = new Node3D();
        // x along the pane, z out into the street
        var x = new Vector3((float)((pane.Bx - pane.Ax) / width), 0, (float)((pane.By - pane.Ay) / width));
        var z = new Vector3((float)pane.Nx, 0, (float)pane.Ny);
        root.Basis = new Basis(x, Vector3.Up, z);
        var dark = Flat(new Color("15171b"));
        var glass = Flat(new Color("bfe0ea"));
        Add(root, new BoxMesh { Size = new Vector3(width, height, 0.02f) }, dark, new Vector3(0, sill + height / 2, 0.06f), 0);
        var random = new Random((int)pane.Key);
        for (var i = 0; i < 8; i++)
        {
            var side = (float)(random.NextDouble() - 0.5) * width;
            var top = i % 2 == 0;
            var shard = 0.12f + (float)random.NextDouble() * height * 0.2f;
            Add(root, new PrismMesh { Size = new Vector3(shard * 0.7f, shard, 0.01f) }, glass,
                new Vector3(side, top ? sill + height - shard / 2 : sill + shard / 2, 0.075f), top ? Mathf.Pi : 0);
        }
        for (var i = 0; i < 14; i++)
            Add(root, new BoxMesh { Size = new Vector3(0.05f + (float)random.NextDouble() * 0.1f, 0.01f, 0.06f) }, glass,
                new Vector3((float)(random.NextDouble() - 0.5) * width, 0.02f, 0.15f + (float)random.NextDouble() * 0.8f), 0);
        return root;
    }

    private static StandardMaterial3D Flat(Color colour) => new() { AlbedoColor = colour, Roughness = 0.3f };

    private static void Add(Node3D root, Mesh mesh, Material material, Vector3 at, float roll) =>
        root.AddChild(new MeshInstance3D { Mesh = mesh, MaterialOverride = material, Position = at, Rotation = new Vector3(0, 0, roll) });
}
