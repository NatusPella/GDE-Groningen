using Gde.Game.Ui;
using Gde.Game.Services;
using Gde.Town;
using Godot;

namespace Gde.Game.Decor;

/// <summary>What stands at the road ends (game/js/worldends.js), built once the viewer is near.</summary>
public sealed partial class WorldEndsView(
    WorldEndsSystem ends, Func<string, string> text, Func<(double X, double Y)> origin, Func<double, double, double> ground,
    Func<(double X, double Y)> focus) : Node3D
{
    private const double See = 380;
    private Node3D?[] _built = [];

    public override void _Process(double delta)
    {
        var spots = ends.Spots;
        if (_built.Length != spots.Count) _built = new Node3D?[spots.Count];
        var (fx, fy) = focus();
        var (ox, oy) = origin();
        for (var i = 0; i < spots.Count; i++)
        {
            var (x, y) = spots[i];
            var near = Math.Abs(x - fx) < See && Math.Abs(y - fy) < See;
            if (!near) { if (_built[i] is { } far) far.Visible = false; continue; }
            var node = _built[i] ??= Build(WorldEndsSystem.All[i]);
            node.Visible = true;
            node.Position = new Vector3((float)(x - ox), (float)ground(x, y), (float)(y - oy));
        }
    }

    private Node3D Build(WorldEnd end)
    {
        var root = new Node3D();
        AddChild(root);
        root.AddChild(new MeshInstance3D { Mesh = ServiceMeshes.Get(end.Prop, new Color("2f6fb0")), Position = new Vector3(2.5f, 0, 0) });
        if (!end.Sign) return root;
        root.AddChild(new MeshInstance3D { Mesh = ServiceMeshes.Get("bezitpaal", new Color("e8b02a")), Position = new Vector3(-2.5f, 0, 0) });
        root.AddChild(new WorldSign
        {
            Text = text($"worldend.{end.Id}.sign"), FontSize = 40, PixelSize = 0.005f, Width = 500, AutowrapMode = TextServer.AutowrapMode.Word,
            Billboard = BaseMaterial3D.BillboardModeEnum.FixedY, Position = new Vector3(-2.5f, 2.9f, 0.1f),
        });
        return root;
    }
}
