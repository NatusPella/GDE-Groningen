using Gde.Breakables;
using Gde.World;
using Godot;

namespace Gde.Game.Effects;

/// <summary>The poles of the speed cameras that measure (game/js/flitspaal.js); the mapped ones are in the tiles.</summary>
public sealed partial class CameraPosts(GameSession session, BreakableView breakables, Func<(double X, double Y)> origin,
    Func<(double X, double Y)> focus) : Node3D
{
    private const double Reach = 300;

    private readonly Dictionary<int, (MeshInstance3D Node, double X, double Y, float Height)> _posts = [];
    private Mesh? _mesh;

    public override void _Process(double delta)
    {
        var cameras = session.Police.Cameras;
        var (x, y) = focus();
        var (ox, oy) = origin();
        var terrain = session.World.Terrain!;
        for (var i = 0; i < cameras.Count; i++)
        {
            if (cameras[i].Post is not { } post || Math.Abs(post.X - x) > Reach || Math.Abs(post.Y - y) > Reach) continue;
            if (!_posts.TryGetValue(i, out var made))
            {
                if (terrain.InBuilding(post.X, post.Y) || terrain.IsWater(post.X, post.Y)) continue;
                var height = (float)terrain.TerrainHeight(post.X, post.Y);
                var node = new MeshInstance3D { Mesh = _mesh ??= Props.Create(InstanceKind.SpeedCamera), Rotation = new Vector3(0, -(float)cameras[i].Heading, 0) };
                AddChild(node);
                _posts[i] = made = (node, post.X, post.Y, height);
                node.Position = new Vector3((float)(post.X - ox), height, (float)(post.Y - oy));
                breakables.Stand(Prop.KeyOf(InstanceKind.SpeedCamera, post.X, post.Y), node,
                    new TileStreamer.Fallen(InstanceKind.SpeedCamera, post.X, post.Y, node.Basis, height, Colors.White, _mesh, PropTable.SpeedCamera));
            }
            made.Node.Position = new Vector3((float)(made.X - ox), made.Height, (float)(made.Y - oy));
        }
    }
}
