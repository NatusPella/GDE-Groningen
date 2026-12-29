using Gde.Game.Ui;
using System.Text.Json;
using Gde.World;
using Godot;

namespace Gde.Game.Decor;

/// <summary>The "FIETSROUTE stapvoets" signs at the entrances of the bike route over the Grote Markt (game/js/marktfiets.js).</summary>
public partial class MarktSigns(GameSession session, Func<(double X, double Y)> origin, Func<(double X, double Y)> focus) : Node3D
{
    private const double X = 100.63, Y = 76.18, Reach = 320, Square = 140, Inner = 55;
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
        var taken = new List<(double X, double Y)>();
        foreach (var (points, width) in Ways())
        foreach (var (a, b) in new[] { (points[0], points[1]), (points[^1], points[^2]) })
        {
            // only the outer ends, a metre beside the way and facing whoever comes in
            if (Math.Sqrt((a.X - X) * (a.X - X) + (a.Y - Y) * (a.Y - Y)) < Inner) continue;
            double dx = b.X - a.X, dy = b.Y - a.Y, length = Math.Max(1e-6, Math.Sqrt(dx * dx + dy * dy)), ux = dx / length, uy = dy / length;
            foreach (var side in (ReadOnlySpan<int>)[1, -1])
            {
                var px = a.X + ux * 3 - uy * side * (width / 2 + 0.9);
                var py = a.Y + uy * 3 + ux * side * (width / 2 + 0.9);
                if (terrain.InBuilding(px, py) || terrain.IsWater(px, py)) continue;
                if (taken.Exists(o => (o.X - px) * (o.X - px) + (o.Y - py) * (o.Y - py) < 14 * 14)) break;
                taken.Add((px, py));
                Stand(px - X, terrain.TerrainHeight(px, py), py - Y, (float)(Math.PI / 2 - Math.Atan2(-uy, -ux)));
                break;
            }
        }
    }

    private void Stand(double x, double height, double z, float turn)
    {
        var post = new Node3D { Position = new Vector3((float)x, (float)height, (float)z), Rotation = new Vector3(0, turn, 0) };
        post.AddChild(new MeshInstance3D { Mesh = new CylinderMesh { TopRadius = 0.035f, BottomRadius = 0.035f, Height = 2.5f, RadialSegments = 6, Material = Paint("4a4e52") }, Position = Vector3.Up * 1.25f });
        post.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = new Vector3(0.62f, 0.78f, 0.04f), Material = Paint("1f4fa8") }, Position = Vector3.Up * 2.05f });
        post.AddChild(new WorldSign { Font = Ui.UiTheme.RoadSign, Text = "FIETSROUTE\nstapvoets", FontSize = 40, PixelSize = 0.0022f, Position = new Vector3(0, 2.05f, 0.03f), DoubleSided = false });
        AddChild(post);
    }

    // the pedestrian ways called Grote Markt on the square, out of the roads of the built world (roadaccess.js isMarktFietsRoad)
    private List<(Point[] Points, double Width)> Ways()
    {
        var ways = new List<(Point[], double)>();
        var directory = session.WorldDirectory;
        using var index = JsonDocument.Parse(File.ReadAllText(Path.Combine(directory, "index.json")));
        var root = index.RootElement;
        foreach (var tile in root.GetProperty("tiles").EnumerateObject())
        {
            // tiles are 1000 m with their origin at (330 + 1000 i, 75 + 1000 j); the square lies on a corner of four
            var (i, j) = (tile.Value.GetProperty("i").GetInt32(), tile.Value.GetProperty("j").GetInt32());
            if (i is < -1 or > 0 || j is < -1 or > 0) continue;
            var file = root.GetProperty("packs").GetProperty(tile.Value.GetProperty("pack").GetString()!).GetProperty("file").GetString()!;
            var blob = new byte[tile.Value.GetProperty("len").GetInt32()];
            using (var stream = File.OpenRead(Path.Combine(directory, file)))
            {
                stream.Position = tile.Value.GetProperty("off").GetInt64();
                stream.ReadExactly(blob);
            }
            if (!Gdt.ReadTile(blob).TryGetValue(Gdt.Roads, out var roads)) continue;
            for (var r = 0; r < roads.Rows; r++)
            {
                if (roads.Text("name", r) != "Grote Markt" || roads.Text("type", r) != "pedestrian") continue;
                var points = roads.Points("pts", r);
                if (points.Length < 2) continue;
                double mx = (points[0].X + points[^1].X) / 2 - X, my = (points[0].Y + points[^1].Y) / 2 - Y, along = 0;
                for (var k = 1; k < points.Length; k++)
                    along += Math.Sqrt(Math.Pow(points[k].X - points[k - 1].X, 2) + Math.Pow(points[k].Y - points[k - 1].Y, 2));
                if (along >= 20 && mx * mx + my * my <= Square * Square) ways.Add((points, roads.Number("width", r, 4)));
            }
        }
        return ways;
    }

    private static StandardMaterial3D Paint(string hex) => new() { AlbedoColor = new Color(hex), Roughness = 0.6f };
}
