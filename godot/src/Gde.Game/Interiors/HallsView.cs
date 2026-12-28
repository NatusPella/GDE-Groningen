using Gde.Interiors;
using Godot;

namespace Gde.Game.Interiors;

/// <summary>The hand made halls (Forum, Martinikerk, ...), built within sight of the player and freed far away.</summary>
public sealed partial class HallsView(HallSet halls, Func<double, double, double> ground) : Node3D
{
    private const double BuildAt = 70, DropAt = 90;

    private static readonly StandardMaterial3D Material = new()
    {
        VertexColorUseAsAlbedo = true,
        VertexColorIsSrgb = true,
        ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
        CullMode = BaseMaterial3D.CullModeEnum.Disabled,
    };

    private static readonly StandardMaterial3D Board = new()
    {
        AlbedoColor = new Color("27323a"),
        ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
    };

    private readonly Dictionary<string, (Hall Hall, Node3D Node)> _built = [];

    private const int MostCuts = 32;
    private readonly Vector4[] _cutA = new Vector4[MostCuts], _cutB = new Vector4[MostCuts];
    private (double X, double Y) _cutOrigin;
    private bool _changed;

    /// <summary>Takes the boxes in which the city is not drawn, when they change.</summary>
    public Action<Vector4[], Vector4[], int>? Cut { get; set; }

    private void Cuts(double originX, double originY)
    {
        if (!_changed && _cutOrigin == (originX, originY)) return;
        (_changed, _cutOrigin) = (false, (originX, originY));
        var n = 0;
        foreach (var (hall, _) in _built.Values)
        {
            var floor = (float)ground(hall.X, hall.Y);
            foreach (var room in hall.Rooms)
            {
                if (n == MostCuts) break;
                _cutA[n] = new Vector4((float)(room.X - originX), (float)(room.Y - originY), (float)room.Ux, (float)room.Uy);
                _cutB[n++] = new Vector4((float)room.HalfLength, (float)room.HalfWidth, floor + (float)room.Height + 0.02f, floor - 2);
            }
        }
        Cut?.Invoke(_cutA, _cutB, n);
    }

    /// <summary>Call every few frames with the position (world metres) and every frame with the floating origin.</summary>
    /// <summary>Cuts again on the next update: somebody else set the cuts.</summary>
    public void Recut() => _changed = true;

    public void Update(double x, double y, double originX, double originY)
    {
        foreach (var hall in halls.All)
        {
            var distance = Math.Sqrt((hall.X - x) * (hall.X - x) + (hall.Y - y) * (hall.Y - y));
            if (_built.TryGetValue(hall.Id, out var built))
            {
                built.Node.Position = new Vector3((float)(hall.X - originX), (float)ground(hall.X, hall.Y), (float)(hall.Y - originY));
                if (distance <= DropAt) continue;
                built.Node.QueueFree();
                _built.Remove(hall.Id);
                _changed = true;
            }
            else if (distance < BuildAt)
            {
                var node = Build(hall);
                node.Position = new Vector3((float)(hall.X - originX), (float)ground(hall.X, hall.Y), (float)(hall.Y - originY));
                _built[hall.Id] = (hall, node);
                _changed = true;
                AddChild(node);
            }
        }
        Cuts(originX, originY);
    }

    private static Node3D Build(Hall hall)
    {
        var node = new Node3D { Name = hall.Id };
        // the station and the museum draw their rooms themselves (Gde.Game.Landmarks); the walls are still cut away here
        if (Landmarks.LandmarkView.Halls.Contains(hall.Id)) return node;
        var count = hall.Triangles.Length;
        if (count > 0)
        {
            var points = new Vector3[count];
            var colours = new Color[count];
            for (var i = 0; i < count; i++)
            {
                var v = hall.Triangles[i];
                points[i] = new Vector3(v.X, v.Y, v.Z);
                var color = Color.Color8(v.R, v.G, v.B);
                // lamps keep their colour; the rest is darker the more sideways it lies, so walls and floor read apart
                if (v.Material == 0 && i % 3 == 0)
                {
                    var a = new Vector3(v.X, v.Y, v.Z);
                    var b = new Vector3(hall.Triangles[i + 1].X, hall.Triangles[i + 1].Y, hall.Triangles[i + 1].Z);
                    var c = new Vector3(hall.Triangles[i + 2].X, hall.Triangles[i + 2].Y, hall.Triangles[i + 2].Z);
                    var normal = (b - a).Cross(c - a).Normalized();
                    var light = 0.72f + 0.28f * Math.Abs(normal.Y) + 0.1f * Math.Abs(normal.X);
                    colours[i] = colours[i + 1] = colours[i + 2] = new Color(color.R * light, color.G * light, color.B * light);
                }
                else if (v.Material != 0) colours[i] = color;
            }
            var arrays = new Godot.Collections.Array();
            arrays.Resize((int)Mesh.ArrayType.Max);
            arrays[(int)Mesh.ArrayType.Vertex] = points;
            arrays[(int)Mesh.ArrayType.Color] = colours;
            var mesh = new ArrayMesh();
            mesh.AddSurface(Mesh.PrimitiveType.Triangles, arrays);
            mesh.SurfaceSetMaterial(0, Material);
            node.AddChild(new MeshInstance3D { Mesh = mesh });
        }
        foreach (var sign in hall.Signs)
        {
            var turn = new Vector3(0, Mathf.Atan2((float)sign.FaceX, (float)sign.FaceY), 0);
            // the board behind the letters, so that they read on any wall
            node.AddChild(new MeshInstance3D
            {
                Mesh = new QuadMesh { Size = new Vector2((float)sign.Width, (float)sign.Width / 4), Material = Board },
                Position = new Vector3((float)(sign.X - sign.FaceX * 0.01), (float)sign.Height, (float)(sign.Y - sign.FaceY * 0.01)),
                Rotation = turn,
            });
            node.AddChild(new Label3D
            {
                Text = sign.Text,
                Position = new Vector3((float)sign.X, (float)sign.Height, (float)sign.Y),
                Rotation = turn,
                PixelSize = (float)sign.Width / 600,
                FontSize = 48,
                OutlineSize = 8,
                DoubleSided = false,
            });
        }
        return node;
    }
}
