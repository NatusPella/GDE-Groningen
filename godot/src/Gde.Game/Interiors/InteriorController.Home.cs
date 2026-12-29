using Gde.Core;
using Godot;

namespace Gde.Game.Interiors;

public sealed partial class InteriorController
{
    private Node3D? _growth;
    private string _grown = "";
    private WorldPos _anchor;

    /// <summary>Puts what the story brought home against the walls of the own flat, while this player is in it.</summary>
    public void Grow(Func<string, bool> done, double originX, double originY)
    {
        var shown = Inside is { IsHome: true } home && home.Door.DistanceTo(new WorldPos(HomeStart.DoorX, HomeStart.DoorY)) < 40
            ? string.Join(' ', Gde.Ui.HomeGrowth.Shown(done)) : "";
        if (shown != _grown)
        {
            _grown = shown;
            _growth?.QueueFree();
            _growth = null;
            if (shown.Length > 0)
            {
                _anchor = Inside!.Door;
                AddChild(_growth = Build(shown.Split(' '), Inside!));
            }
        }
        if (_growth is not null) _growth.Position = new Vector3((float)(_anchor.X - originX), 0, (float)(_anchor.Y - originY));
    }

    private Node3D Build(string[] shown, Gde.Interiors.InteriorPlan plan)
    {
        var root = new Node3D();
        var hall = plan.Layout.Hall;
        var floor = (float)FloorOf(plan);
        var yaw = (float)Math.Atan2(plan.Frame.Nx, plan.Frame.Ny);
        void Box(double u, double v, float height, Vector3 size, string colour)
        {
            var at = plan.Frame.ToWorld(u, v);
            root.AddChild(new MeshInstance3D
            {
                Mesh = new BoxMesh { Size = size }, Position = new Vector3((float)(at.X - _anchor.X), floor + height, (float)(at.Y - _anchor.Y)), Rotation = new Vector3(0, yaw, 0),
                MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(colour), Roughness = 0.8f },
            });
        }
        // the back wall of the flat, from left to right
        double back = hall.V1 - 0.06, left = hall.U0 + 0.5, step = Math.Min(1, (hall.U1 - hall.U0 - 1) / 5);
        foreach (var id in shown)
            switch (id)
            {
                case "cabinet": Box(left, back - 0.2, 0.45f, new Vector3(0.9f, 0.9f, 0.4f), "7a5636"); break;
                case "beppe": Box(left + step, back, 1.45f, new Vector3(0.36f, 0.44f, 0.03f), "d8b982"); break;
                case "farmkey": Box(left + step * 2, back, 1.3f, new Vector3(0.08f, 0.2f, 0.03f), "c9a227"); break;
                case "harvest": Box(left + step * 3, back, 1.5f, new Vector3(0.5f, 0.34f, 0.03f), "d9a53c"); break;
                case "wall":
                    for (var i = 0; i < 6; i++) Box(left + step * (i % 3) * 1.4, back - 0.01, 1.85f + i / 3 * 0.3f, new Vector3(0.24f, 0.2f, 0.02f), i % 2 == 0 ? "f2ead8" : "9fc1d8");
                    break;
                case "chairs":
                    foreach (var side in new[] { -0.3, 0.3 })
                    {
                        Box(hall.U1 - 0.7, (hall.V0 + hall.V1) / 2 + side, 0.45f, new Vector3(0.42f, 0.06f, 0.42f), "4a6b5a");
                        Box(hall.U1 - 0.5, (hall.V0 + hall.V1) / 2 + side, 0.75f, new Vector3(0.05f, 0.6f, 0.42f), "4a6b5a");
                    }
                    break;
            }
        return root;
    }
}
