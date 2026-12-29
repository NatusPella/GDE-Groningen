using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Transit;

/// <summary>
/// The boards of <see cref="StationBoards"/> and <see cref="PlatformBoards"/> in the world: a dark panel on a post, readable
/// from both sides. <paramref name="near"/> gives the boards within reach, <paramref name="board"/> one of them and
/// <paramref name="ground"/> the height it stands on.
/// </summary>
internal sealed class StationBoardView(Node3D root, Action<double, double, List<int>> near, Func<int, StationBoard> board, Func<int, double> ground)
{
    private const double Every = 5;
    private const float Centre = 2.3f, Width = 2.2f, Height = 1.1f;

    private sealed record Shown(Node3D Node, Label3D[] Faces, double X, double Y, double Ground)
    {
        public double At = double.NegativeInfinity;
    }

    private readonly Dictionary<int, Shown> _shown = [];
    private readonly List<int> _near = [], _gone = [];
    private readonly StandardMaterial3D _panel = new() { AlbedoColor = new Color(0.06f, 0.14f, 0.25f) };

    public void Tick(Func<StationBoard, string>? text, double now, double x, double y)
    {
        if (text is null) _near.Clear();
        else near(x, y, _near);
        _gone.Clear();
        foreach (var id in _shown.Keys)
            if (!_near.Contains(id)) _gone.Add(id);
        foreach (var id in _gone)
        {
            _shown[id].Node.QueueFree();
            _shown.Remove(id);
        }
        foreach (var id in _near)
        {
            if (!_shown.TryGetValue(id, out var shown)) _shown[id] = shown = Make(board(id), ground(id));
            if (Math.Abs(now - shown.At) < Every) continue;
            shown.At = now;
            var lines = text!(board(id));
            foreach (var face in shown.Faces) face.Text = lines;
        }
    }

    public void Draw(double originX, double originY)
    {
        foreach (var board in _shown.Values)
            board.Node.Position = new Vector3((float)(board.X - originX), (float)board.Ground, (float)(board.Y - originY));
    }

    private Shown Make(StationBoard spot, double floor)
    {
        var (x, y) = spot.Post;
        var node = new Node3D { Rotation = new Vector3(0, (float)-spot.Angle, 0), Position = new Vector3(0, -1000, 0) };
        node.AddChild(Box(new Vector3(Width, Height, 0.06f), Centre));
        node.AddChild(Box(new Vector3(0.1f, Centre - Height / 2, 0.06f), (Centre - Height / 2) / 2));
        var faces = new Label3D[2];
        for (var i = 0; i < 2; i++)
        {
            var side = i == 0 ? 1 : -1;
            node.AddChild(faces[i] = new WorldSign
            {
                Font = Ui.UiTheme.RoadSign, FontSize = 40, PixelSize = 0.0028f, OutlineSize = 0, Modulate = new Color(1f, 0.95f, 0.8f), DoubleSided = false,
                Position = new Vector3(0, Centre, 0.035f * side), Rotation = new Vector3(0, i == 0 ? 0 : Mathf.Pi, 0),
                Width = (Width - 0.1f) / 0.0028f, AutowrapMode = TextServer.AutowrapMode.WordSmart,
            });
        }
        root.AddChild(node);
        return new Shown(node, faces, x, y, floor);
    }

    private MeshInstance3D Box(Vector3 size, float height) =>
        new() { Mesh = new BoxMesh { Size = size }, MaterialOverride = _panel, Position = new Vector3(0, height, 0) };
}
