using Gde.Game.Ui;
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

    private int _storey;

    /// <summary>
    /// Under (-1) or above (1) the deck of the museum: the city is then not drawn through the rooms of that floor.
    /// </summary>
    public int Storey
    {
        set
        {
            if (_storey != value) (_storey, _changed) = (value, true);
        }
    }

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
            if (hall.Id != "groningermuseum") continue;
            // the well of the stair, and from below also the rooms under water
            const float storey = (float)MuseumInside.Storey, outer = (float)MuseumInside.Outer;
            var (sx, sy) = MuseumInside.Stair;
            var entrance = MuseumInside.Entrance;
            if (n < MostCuts)
            {
                _cutA[n] = new Vector4((float)(sx - originX), (float)(sy - originY), (float)entrance.Ux, (float)entrance.Uy);
                _cutB[n++] = new Vector4(outer, outer, floor + storey, floor - storey - 0.5f);
            }
            if (_storey == 0) continue;
            var level = floor + _storey * storey;
            foreach (var room in MuseumInside.Rooms(_storey * storey))
            {
                if (n == MostCuts) break;
                _cutA[n] = new Vector4((float)(room.X - originX), (float)(room.Y - originY), (float)room.Ux, (float)room.Uy);
                _cutB[n++] = new Vector4((float)room.HalfLength, (float)room.HalfWidth, level + (float)room.Height + 0.02f, level - 0.45f);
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
                if (hall.Id == "thuis")
                {
                    _garageDoor = null;
                    _lid.Clear();
                }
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
        Garage(x, y);
    }

    // the private garage at home: the roof goes when one is inside, the door goes up when somebody is near
    private const float DoorTop = (float)Gde.Vehicles.HomeGaragePlan.Height - 0.1f;
    private readonly List<Node3D> _lid = [];
    private Node3D? _garageDoor;
    private float _open;

    /// <summary>Whether anybody, on foot or driving, wants the garage door up.</summary>
    public Func<bool>? GarageOpen { get; set; }

    private void Garage(double x, double y)
    {
        var inside = Gde.Vehicles.HomeGaragePlan.Inside(x, y);
        foreach (var lid in _lid) lid.Visible = !inside;
        if (_garageDoor is null) return;
        _open = Mathf.MoveToward(_open, GarageOpen?.Invoke() == true ? 1 : 0, (float)GetProcessDeltaTime() / 1.2f);
        // rolled up: the leaf shrinks against the lintel
        var left = 1 - 0.97f * _open;
        _garageDoor.Scale = new Vector3(1, left, 1);
        _garageDoor.Position = new Vector3(0, DoorTop * (1 - left), 0);
    }

    private static MeshInstance3D Triangles(Vector3[] points, Color[] colours)
    {
        var arrays = new Godot.Collections.Array();
        arrays.Resize((int)Mesh.ArrayType.Max);
        arrays[(int)Mesh.ArrayType.Vertex] = points;
        arrays[(int)Mesh.ArrayType.Color] = colours;
        var mesh = new ArrayMesh();
        mesh.AddSurface(Mesh.PrimitiveType.Triangles, arrays);
        mesh.SurfaceSetMaterial(0, Material);
        return new MeshInstance3D { Mesh = mesh };
    }

    private void AddGarage(Node3D node, Hall hall, Vector3[] points, Color[] colours)
    {
        List<Vector3>[] at = [[], [], []];
        List<Color>[] hue = [[], [], []];
        (double, double, double) World(Vector3 p) => (hall.X + p.X, hall.Y + p.Z, p.Y);
        for (var i = 0; i + 2 < points.Length; i += 3)
        {
            var part = (int)Gde.Vehicles.HomeGaragePlan.PartOf(World(points[i]), World(points[i + 1]), World(points[i + 2]));
            for (var k = i; k < i + 3; k++)
            {
                at[part].Add(points[k]);
                hue[part].Add(colours[k]);
            }
        }
        var lid = new Node3D { Name = "lid" };
        for (var part = 0; part < at.Length; part++)
        {
            if (at[part].Count == 0) continue;
            var mesh = Triangles([.. at[part]], [.. hue[part]]);
            if (part == (int)Gde.Vehicles.GaragePart.Lid) lid.AddChild(mesh);
            else node.AddChild(mesh);
            if (part == (int)Gde.Vehicles.GaragePart.Door) _garageDoor = mesh;
        }
        node.AddChild(lid);
        _lid.Add(lid);
    }

    private Node3D Build(Hall hall)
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
            if (hall.Id != "thuis") node.AddChild(Triangles(points, colours));
            else AddGarage(node, hall, points, colours);
        }
        foreach (var sign in hall.Signs)
        {
            // the board over the garage door stands on the parapet and goes with it
            var parent = hall.Id == "thuis" && Gde.Vehicles.HomeGaragePlan.DoorCentre is var (dx, dy)
                && Math.Abs(hall.X + sign.X - dx) < 1 && Math.Abs(hall.Y + sign.Y - dy) < 1 ? _lid[^1] : node;
            var turn = new Vector3(0, Mathf.Atan2((float)sign.FaceX, (float)sign.FaceY), 0);
            // the board behind the letters, so that they read on any wall
            parent.AddChild(new MeshInstance3D
            {
                Mesh = new QuadMesh { Size = new Vector2((float)sign.Width, (float)sign.Width / 4), Material = Board },
                Position = new Vector3((float)(sign.X - sign.FaceX * 0.01), (float)sign.Height, (float)(sign.Y - sign.FaceY * 0.01)),
                Rotation = turn,
            });
            parent.AddChild(new WorldSign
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
