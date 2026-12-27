using Gde.Core;
using Gde.Incidents;
using Godot;

namespace Gde.Game.Incidents;

/// <summary>
/// The passing sights of Gde.Incidents as simple low-poly shapes: ships on the Eems, the trauma helicopter, the party
/// groups in town and the saucer in the night. Only draws what is near.
/// </summary>
public sealed partial class IncidentsView(IClock clock) : Node3D
{
    private const double Near = 2400;

    private Node3D[] _ships = [];
    private Node3D[] _groups = [];
    private Node3D _helicopter = null!, _saucer = null!;

    /// <summary>The ground below a spot, metres.</summary>
    public Func<double, double, double> Ground { get; set; } = (_, _) => 0;

    public override void _Ready()
    {
        Color[] hulls = [new(0.18f, 0.29f, 0.39f), new(0.55f, 0.17f, 0.14f), new(0.12f, 0.31f, 0.6f), new(0.77f, 0.57f, 0.17f)];
        _ships = new Node3D[Ambience.Ships];
        for (var i = 0; i < _ships.Length; i++)
        {
            var ship = _ships[i] = Add(new Node3D());
            Box(ship, new Vector3(60, 5, 11), new Vector3(0, 2, 0), hulls[i % hulls.Length]);
            Box(ship, new Vector3(10, 8, 9), new Vector3(-20, 8, 0), Colors.White);
        }
        _helicopter = Add(new Node3D());
        Box(_helicopter, new Vector3(6, 2, 2), Vector3.Zero, new Color(0.95f, 0.8f, 0.1f));
        Box(_helicopter, new Vector3(5, 0.4f, 0.4f), new Vector3(-5, 0.3f, 0), new Color(0.95f, 0.8f, 0.1f));
        Box(_helicopter, new Vector3(11, 0.1f, 0.4f), new Vector3(0, 1.4f, 0), Colors.DimGray).Name = "Rotor";
        _saucer = Add(new Node3D());
        _saucer.AddChild(new MeshInstance3D { Mesh = new CylinderMesh { TopRadius = 2.5f, BottomRadius = 6, Height = 1.6f }, MaterialOverride = Paint(Colors.Silver) });
        var beam = new StandardMaterial3D { AlbedoColor = new Color(0.6f, 1, 0.8f, 0.25f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
        _saucer.AddChild(new MeshInstance3D { Mesh = new CylinderMesh { TopRadius = 2.4f, BottomRadius = 4.4f, Height = 33 }, MaterialOverride = beam, Position = new Vector3(0, -17, 0) });
        _saucer.AddChild(new MeshInstance3D { Name = "Sheep", Mesh = new BoxMesh { Size = new Vector3(1.2f, 0.9f, 0.8f) }, MaterialOverride = Paint(new Color(0.93f, 0.91f, 0.86f)) });
        Color[] tops = [new(1, 0.48f, 0.24f), new(0.96f, 0.76f, 0.85f), new(0.79f, 0.6f, 0.9f)];
        _groups = new Node3D[Ambience.MaxGroups];
        for (var i = 0; i < _groups.Length; i++)
        {
            var group = _groups[i] = Add(new Node3D());
            for (var j = 0; j < 4; j++)
            {
                var person = new Node3D { Position = j == 0 ? Vector3.Zero : new Vector3(-0.9f * ((j + 1) / 2), 0, j == 3 ? 0 : j == 1 ? 0.8f : -0.8f) };
                group.AddChild(person);
                person.AddChild(new MeshInstance3D { Mesh = new CapsuleMesh { Radius = 0.25f, Height = 1.4f }, Position = new Vector3(0, 0.7f, 0), MaterialOverride = Paint(j == 0 ? Colors.White : tops[(i + j) % tops.Length]) });
                person.AddChild(new MeshInstance3D { Mesh = new SphereMesh { Radius = 0.18f, Height = 0.36f }, Position = new Vector3(0, 1.6f, 0), MaterialOverride = Paint(new Color(0.9f, 0.72f, 0.58f)) });
            }
        }
    }

    /// <summary>Call once per frame with the render origin and where the player is, in world metres.</summary>
    public void UpdateFrame(double originX, double originY, double focusX, double focusY)
    {
        var seconds = clock.DaySeconds;
        bool Show(Node3D node, Passing at, double height)
        {
            var near = Math.Abs(at.X - focusX) < Near && Math.Abs(at.Y - focusY) < Near;
            node.Visible = near;
            if (!near) return false;
            node.Position = new Vector3((float)(at.X - originX), (float)height, (float)(at.Y - originY));
            node.Rotation = new Vector3(0, (float)-at.Heading, 0);
            return true;
        }
        for (var i = 0; i < _ships.Length; i++) Show(_ships[i], Ambience.Ship(i, seconds), 0);
        if (Ambience.Helicopter(seconds) is { } heli)
        {
            if (Show(_helicopter, heli, heli.Height)) _helicopter.GetNode<Node3D>("Rotor").RotationDegrees = new Vector3(0, (float)(seconds * 1400 % 360), 0);
        }
        else _helicopter.Visible = false;
        var groups = Ambience.Groups(clock.Day, clock.Hour);
        for (var i = 0; i < _groups.Length; i++)
        {
            var at = Ambience.Group(i, clock.Day, seconds);
            if (i < groups) Show(_groups[i], at, Ground(at.X, at.Y));
            else _groups[i].Visible = false;
        }
        // over a meadow west of the town
        var field = Gde.Trucking.TruckPlaces.ToWorld(53.2420, 6.4550);
        if (Ambience.Abduction(clock.Day, clock.Hour) is { } lift)
        {
            var floor = Ground(field.X, field.Y);
            if (Show(_saucer, new Passing(field.X, field.Y, 0, 0, 0), floor + 34))
                _saucer.GetNode<Node3D>("Sheep").Position = new Vector3(0, (float)(-33 + 31 * lift), 0);
        }
        else _saucer.Visible = false;
    }

    private Node3D Add(Node3D node)
    {
        node.Visible = false;
        AddChild(node);
        return node;
    }

    private static StandardMaterial3D Paint(Color colour) => new() { AlbedoColor = colour };

    private static MeshInstance3D Box(Node3D parent, Vector3 size, Vector3 at, Color colour)
    {
        var box = new MeshInstance3D { Mesh = new BoxMesh { Size = size }, Position = at, MaterialOverride = Paint(colour) };
        parent.AddChild(box);
        return box;
    }
}
