using Gde.Game.Ui;
using Gde.Core;
using Gde.Progress;
using Godot;

namespace Gde.Game.City;

/// <summary>The snack machines in the wall (snackautomaat.js): a red box with a lit window and its name, built when near.</summary>
public partial class VendingView : Node3D
{
    private const double Near = 90;
    private readonly GameSession _session;
    private readonly Ui.Texts _texts = Ui.Texts.Load();
    private readonly Dictionary<int, Node3D> _nodes = [];

    public VendingView() => throw new NotSupportedException();

    public VendingView(GameSession session) => _session = session;

    public void UpdateFrame(double originX, double originY, WorldPos focus)
    {
        var machines = _session.SnackMachines;
        var terrain = _session.World.Terrain!;
        for (var i = 0; i < machines.Count; i++)
        {
            var (x, y) = machines[i];
            if (Math.Abs(x - focus.X) > Near || Math.Abs(y - focus.Y) > Near)
            {
                if (_nodes.Remove(i, out var gone)) gone.QueueFree();
                continue;
            }
            if (!_nodes.TryGetValue(i, out var node))
            {
                // out of walls and water, now that the tiles are there
                machines[i] = (x, y) = ExplorationSystem.Open(x, y, (a, b) => terrain.CanStand(a, b, _session.World.GroundHeight(a, b)));
                AddChild(node = _nodes[i] = Build());
            }
            node.Position = new Vector3((float)(x - originX), (float)terrain.TerrainHeight(x, y), (float)(y - originY));
        }
    }

    private Node3D Build()
    {
        var node = new Node3D();
        void Box(Vector3 size, Vector3 at, Color colour, bool lit = false) => node.AddChild(new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = size },
            Position = at,
            MaterialOverride = new StandardMaterial3D
            {
                AlbedoColor = colour,
                ShadingMode = lit ? BaseMaterial3D.ShadingModeEnum.Unshaded : BaseMaterial3D.ShadingModeEnum.PerPixel,
            },
        });
        Box(new(0.9f, 1.8f, 0.6f), new(0, 0.9f, 0), new("b3261e"));
        Box(new(0.62f, 0.8f, 0.02f), new(0, 1.2f, 0.31f), new("ffe9a8"), lit: true);
        Box(new(0.5f, 0.18f, 0.02f), new(0, 0.5f, 0.31f), new("2a2220"));
        node.AddChild(new WorldSign
        {
            Text = _texts[new("city.board.snack")], Position = new(0, 1.68f, 0.32f), PixelSize = 0.0026f, FontSize = 48, Modulate = new("f6e7b8"), OutlineSize = 0,
        });
        return node;
    }
}
