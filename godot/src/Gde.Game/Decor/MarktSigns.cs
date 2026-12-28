using Godot;

namespace Gde.Game.Decor;

/// <summary>The "FIETSROUTE stapvoets" signs where the streets come onto the Grote Markt (game/js/marktfiets.js).</summary>
public partial class MarktSigns(GameSession session, Func<(double X, double Y)> origin, Func<(double X, double Y)> focus) : Node3D
{
    private const double X = 100.63, Y = 76.18, Ring = 75, Reach = 320;
    private bool _built;
    private (double X, double Y) _at;

    public override void _Process(double delta)
    {
        if (_built)
        {
            var (ox, oy) = origin();
            Position = new Vector3((float)(_at.X - ox), Position.Y, (float)(_at.Y - oy));
            return;
        }
        var near = focus();
        if (session.World.Terrain is not { } terrain || Math.Abs(near.X - X) > Reach || Math.Abs(near.Y - Y) > Reach) return;
        _built = true;
        _at = (X, Y);
        for (var side = 0; side < 4; side++)
        {
            var angle = side * Math.PI / 2;
            if (!terrain.NearestRoad(X + Math.Cos(angle) * Ring, Y + Math.Sin(angle) * Ring, out var spot, out var heading)) continue;
            // a few metres beside the way, not inside a shop
            double px = spot.X - Math.Sin(heading) * 3, py = spot.Y + Math.Cos(heading) * 3;
            if (terrain.InBuilding(px, py)) continue;
            var post = new Node3D { Position = new Vector3((float)(px - X), (float)terrain.TerrainHeight(px, py), (float)(py - Y)), RotationDegrees = new Vector3(0, side * 90 + 90, 0) };
            post.AddChild(new MeshInstance3D { Mesh = new CylinderMesh { TopRadius = 0.035f, BottomRadius = 0.035f, Height = 2.5f, RadialSegments = 6, Material = Paint("4a4e52") }, Position = Vector3.Up * 1.25f });
            post.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(0.62f, 0.78f, 0.04f), Material = Paint("1f4fa8") }, Position = Vector3.Up * 2.05f });
            post.AddChild(new Label3D { Text = "FIETSROUTE\nstapvoets", FontSize = 40, PixelSize = 0.0022f, Position = new Vector3(0, 2.05f, 0.03f), DoubleSided = false });
            AddChild(post);
        }
    }

    private static StandardMaterial3D Paint(string hex) => new() { AlbedoColor = new Color(hex), Roughness = 0.6f };
}
