using Gde.Game.Characters;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// The doors of whoever is getting in or out (#1533): the fleet draws vehicles as one mesh each, so only the open door
/// is a node of its own, with a dark opening behind it. The figure comes from <see cref="Watch"/>.
/// </summary>
public sealed partial class VehicleDoorView : Node3D
{
    private const float Ajar = 1.15f, SlideBack = 1.0f;
    private readonly Dictionary<long, (Node3D Root, Node3D Leaf, MeshInstance3D Hole, StandardMaterial3D Paint)> _doors = [];
    private readonly StandardMaterial3D _dark = new() { AlbedoColor = new Color("14161a"), Roughness = 1 };
    private readonly StandardMaterial3D _glass = new() { AlbedoColor = new Color(0.45f, 0.62f, 0.72f, 0.45f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha, Roughness = 0.1f, Metallic = 0.2f };
    private readonly StandardMaterial3D _trim = new() { AlbedoColor = new Color("2a2d33"), Roughness = 0.4f, Metallic = 0.5f };
    // the window above a car door, in metres
    private const float CarWindow = 0.42f;

    public BoardingWatch Watch { get; } = new();

    /// <summary>The door of one person, every frame; no pose closes it.</summary>
    public void Draw(long id, in BoardPose? posed, Color paint, double originX, double originY)
    {
        if (posed is not { Swing: > 0, Door.HasLeaf: true } pose)
        {
            if (_doors.TryGetValue(id, out var shut)) shut.Root.Visible = false;
            return;
        }
        var door = pose.Door;
        if (!_doors.TryGetValue(id, out var node)) _doors[id] = node = New();
        var (root, leaf, hole, material) = node;
        var at = pose.Vehicle.Position;
        // local x runs towards the nose and local z to the right, as the simulation turns
        root.Transform = new Transform3D(new Basis(Vector3.Up, (float)-pose.Vehicle.Heading), new Vector3((float)(at.X - originX), (float)at.Height, (float)(at.Y - originY)));
        root.Visible = true;
        material.AlbedoColor = paint;
        float width = (float)door.Width, height = (float)door.Height, sill = (float)door.Sill, side = door.Side;
        var face = side * (float)(door.Half + 0.02);
        hole.Position = new Vector3((float)door.Along, sill + height / 2, face);
        hole.Scale = new Vector3(width, height, 0.02f);
        var swing = (float)pose.Swing;
        var front = (float)door.Along + width / 2;
        var turn = door.Kind == BoardKind.Slide ? 0 : side * Ajar * swing;
        var basis = new Basis(Vector3.Up, turn);
        var hinge = new Vector3(front - (door.Kind == BoardKind.Slide ? SlideBack * width * swing : 0), sill + height / 2, face + side * 0.04f);
        // the leaf turns about its hinge at the front; its parts are placed in metres in Shape
        leaf.Transform = new Transform3D(basis, hinge);
        Shape((Node3D)leaf, door.Kind, width, height);
    }

    // a panel with a handle, and a framed window: a car door carries its window above the panel, a bus door is glass in itself
    private static void Shape(Node3D leaf, BoardKind kind, float width, float height)
    {
        var top = height / 2;
        var bus = kind == BoardKind.Slide;
        var window = bus ? height * 0.62f : kind == BoardKind.Door ? CarWindow : height * 0.4f;
        var panelTop = kind == BoardKind.Door ? top : top - window;
        var glassTop = panelTop + window;
        Put(leaf, 0, width, (-top + panelTop) / 2, panelTop + top, 0.06f, -width / 2);
        Put(leaf, 1, width - 0.1f, panelTop + window / 2, window - 0.06f, 0.015f, -width / 2);
        Put(leaf, 2, width, glassTop - 0.025f, 0.05f, 0.05f, -width / 2);
        Put(leaf, 3, 0.05f, panelTop + window / 2, window, 0.05f, -0.025f);
        Put(leaf, 4, 0.05f, panelTop + window / 2, window, 0.05f, -width + 0.025f);
        Put(leaf, 5, 0.14f, panelTop - 0.1f, 0.035f, 0.1f, -width + 0.16f);
    }

    private static void Put(Node3D leaf, int part, float length, float y, float height, float thick, float x) =>
        leaf.GetChild<MeshInstance3D>(part).Transform = new Transform3D(Basis.FromScale(new Vector3(length, height, thick)), new Vector3(x, y, 0));

    private (Node3D, Node3D, MeshInstance3D, StandardMaterial3D) New()
    {
        var root = new Node3D();
        var material = new StandardMaterial3D { Roughness = 0.5f };
        var box = new BoxMesh { Size = Vector3.One };
        var leaf = new Node3D();
        foreach (var part in (ReadOnlySpan<StandardMaterial3D>)[material, _glass, material, material, material, _trim])
            leaf.AddChild(new MeshInstance3D { Mesh = box, MaterialOverride = part });
        var hole = new MeshInstance3D { Mesh = box, MaterialOverride = _dark, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };
        root.AddChild(hole);
        root.AddChild(leaf);
        AddChild(root);
        return (root, leaf, hole, material);
    }

    /// <summary>What the body does in a pose, for the figure renderer.</summary>
    public static (CharacterAction Action, double Speed) ActionOf(in BoardPose pose) => pose.Phase switch
    {
        BoardPhase.Approach => (CharacterAction.Move, Boarding.WalkSpeed),
        BoardPhase.DoorOpen or BoardPhase.DoorShut => (pose.Door.HasLeaf ? CharacterAction.Interact : CharacterAction.Move, 0),
        BoardPhase.GetIn => (pose.Progress > 0.5 ? CharacterAction.Sit : CharacterAction.Move, 0),
        _ => (pose.Progress < 0.3 ? CharacterAction.Sit : CharacterAction.Move, pose.Progress < 0.3 ? 0 : Boarding.WalkSpeed),
    };
}
