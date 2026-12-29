using Gde.Game.Services;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Story;

/// <summary>
/// The trailer with the cash machine behind the car of "Even pinnen" (game/js/towtrailer.js, towkinematics.js): the
/// axle is pulled along at a fixed distance behind the hitch. Picture only, and every player draws it from the car
/// everyone sees.
/// </summary>
public sealed partial class TowView(Func<Vehicle?> towing, Func<(double X, double Y)> origin) : Node3D
{
    private const double Drawbar = 2.1;
    private Node3D? _trailer;
    private double _x, _y;
    private long _behind = -1;

    public override void _Process(double delta)
    {
        if (towing() is not { } v)
        {
            if (_trailer is not null) _trailer.Visible = false;
            _behind = -1;
            return;
        }
        if (_trailer is null) AddChild(_trailer = Build());
        double cos = Math.Cos(v.Heading), sin = Math.Sin(v.Heading), hx = v.X - cos * v.Spec.Length / 2, hy = v.Y - sin * v.Spec.Length / 2;
        if (_behind != v.Id.Value) (_behind, _x, _y) = (v.Id.Value, hx - cos * Drawbar, hy - sin * Drawbar);
        double dx = hx - _x, dy = hy - _y, far = Math.Sqrt(dx * dx + dy * dy);
        if (far > 1e-6) (_x, _y) = (hx - dx / far * Drawbar, hy - dy / far * Drawbar);
        var (ox, oy) = origin();
        _trailer.Visible = true;
        _trailer.Position = new Vector3((float)(_x - ox), (float)v.Position.Height, (float)(_y - oy));
        _trailer.Rotation = new Vector3(0, (float)Math.Atan2(hx - _x, hy - _y), 0);
    }

    // +Z towards the car, the axle at the origin
    private static Node3D Build()
    {
        var root = new Node3D();
        void Part(Mesh mesh, Vector3 at, string colour, Vector3 turn = default) => root.AddChild(new MeshInstance3D
        {
            Mesh = mesh, Position = at, Rotation = turn, MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(colour) },
        });
        Part(new BoxMesh { Size = new Vector3(1.3f, 0.12f, 1.5f) }, new Vector3(0, 0.5f, 0), "5b6069");
        Part(new BoxMesh { Size = new Vector3(0.08f, 0.08f, 1.4f) }, new Vector3(0, 0.45f, 1.4f), "2b2d31");
        foreach (var x in (ReadOnlySpan<float>)[-0.72f, 0.72f])
            Part(new CylinderMesh { TopRadius = 0.3f, BottomRadius = 0.3f, Height = 0.18f, RadialSegments = 12 }, new Vector3(x, 0.3f, 0), "161718", new Vector3(0, 0, Mathf.Pi / 2));
        root.AddChild(new MeshInstance3D { Mesh = ServiceMeshes.Get("pinautomaat"), Position = new Vector3(0, 0.56f, 0), Rotation = new Vector3(0, Mathf.Pi, 0) });
        return root;
    }
}
