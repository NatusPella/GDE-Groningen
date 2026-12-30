using Gde.Core;
using Gde.Incidents;
using Gde.Game.Characters;
using Gde.Game.VehicleModels;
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
            // sixty metres of freighter, bow along +X
            var hull = ModelRegister.Extra("boot-zeeVracht", hulls[i % hulls.Length]);
            hull.Transform = new Transform3D(ModelRegister.AlongX.Scaled(Vector3.One * 0.7f), Vector3.Zero);
            ship.AddChild(hull);
        }
        _helicopter = Add(new Node3D());
        var heli = ModelRegister.Extra("wiekenwubbo", new Color(0.95f, 0.8f, 0.1f));
        (heli.Name, heli.Rotation) = ("Body", new Vector3(0, Mathf.Pi / 2, 0));
        _helicopter.AddChild(heli);
        _saucer = Add(new Node3D());
        _saucer.AddChild(new MeshInstance3D { Mesh = new CylinderMesh { TopRadius = 2.5f, BottomRadius = 6, Height = 1.6f }, MaterialOverride = Paint(Colors.Silver) });
        var beam = new StandardMaterial3D { AlbedoColor = new Color(0.6f, 1, 0.8f, 0.25f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
        _saucer.AddChild(new MeshInstance3D { Mesh = new CylinderMesh { TopRadius = 2.4f, BottomRadius = 4.4f, Height = 33 }, MaterialOverride = beam, Position = new Vector3(0, -17, 0) });
        _saucer.AddChild(new MeshInstance3D { Name = "Sheep", Mesh = ModelRegister.Sheep });
        AddChild(_people = CharacterRenderer.CreateStreet(Characters.StreetChannel.Incidents));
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
            if (Show(_helicopter, heli, heli.Height)) Models.Apply(_helicopter.GetNode<MeshInstance3D>("Body"), new Color(0.95f, 0.8f, 0.1f), spin: (float)(seconds * 24 % Math.Tau));
        }
        else _helicopter.Visible = false;
        Party(seconds, originX, originY, focusX, focusY);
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

    private static readonly Color[] Tops = [new(1, 0.48f, 0.24f), new(0.96f, 0.76f, 0.85f), new(0.79f, 0.6f, 0.9f)];
    private CharacterRenderer _people = null!;

    // a party group (vrijgezellen.js): the bride in white, three friends behind in the colour of the day
    private void Party(double seconds, double originX, double originY, double focusX, double focusY)
    {
        _people.Begin();
        var groups = Ambience.Groups(clock.Day, clock.Hour);
        for (var i = 0; i < groups; i++)
        {
            var at = Ambience.Group(i, clock.Day, seconds);
            if (Math.Abs(at.X - focusX) >= Near || Math.Abs(at.Y - focusY) >= Near) continue;
            var (sin, cos) = Math.SinCos(at.Heading);
            var height = Ground(at.X, at.Y);
            for (var j = 0; j < 4; j++)
            {
                var back = j == 0 ? 0 : 0.9 * ((j + 1) / 2);
                var side = j == 0 || j == 3 ? 0 : j == 1 ? 0.8 : -0.8;
                long id = i * 4 + j + 1;
                _people.Set(id, new WorldPos(at.X - cos * back - sin * side, at.Y - sin * back + cos * side, height), at.Heading, 1.2, (i * 4 + j) * 977 + 41);
                _people.Dress(id, j == 0 ? Colors.White : Tops[(i + j + at.Variant) % Tops.Length], j == 0 ? Colors.White : new Color(0.16f, 0.2f, 0.32f));
            }
        }
        if (GetViewport().GetCamera3D() is { } camera) _people.Draw(1, originX, originY, camera, GetProcessDeltaTime());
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
