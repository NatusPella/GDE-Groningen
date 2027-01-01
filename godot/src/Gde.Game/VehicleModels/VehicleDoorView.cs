using Gde.Game.Characters;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// The doors of whoever is getting in or out (#1533): the fleet draws vehicles as one mesh each, so only the open door
/// is a node of its own, cut out of that model (<see cref="DoorCut"/>), with a dark opening behind it. The figure comes from <see cref="Watch"/>.
/// </summary>
public sealed partial class VehicleDoorView : Node3D
{
    private sealed record Node(Node3D Root, Node3D Turn, MeshInstance3D Leaf, MeshInstance3D Hole, StandardMaterial3D[] Look)
    {
        public DoorCut.Leaf? Cut;
    }

    private readonly Dictionary<long, Node> _doors = [];
    private readonly StandardMaterial3D _dark = new() { AlbedoColor = new Color("14161a"), Roughness = 1, CullMode = BaseMaterial3D.CullModeEnum.Disabled };
    private readonly StandardMaterial3D _lining = new() { AlbedoColor = new Color("3b3f47"), Roughness = 0.9f, CullMode = BaseMaterial3D.CullModeEnum.Disabled };

    public BoardingWatch Watch { get; } = new();
    private const float SlideBack = 1.0f;

    static VehicleDoorView() => DoorStates.Hook();

    /// <summary>The last pose of somebody getting in or out that was drawn, for --watch=crew.</summary>
    public static (BoardPose Pose, ulong Frame)? Latest { get; private set; }

    /// <summary>The door of one person, every frame; no pose closes it.</summary>
    public void Draw(long id, in BoardPose? posed, Color paint, double originX, double originY)
    {
        if (posed is { } any) Latest = (any, Engine.GetProcessFrames());
        DoorStates.Set((GetInstanceId(), id), posed);
        if (posed is { Door.Kind: BoardKind.Stairs } plane)
        {
            Hatch(id, plane, originX, originY);
            return;
        }
        // a model with doors built in has them drawn by its fleet
        if (posed is not { Swing: > 0, Door.HasLeaf: true } pose || DoorShapes.Hinged(pose.Vehicle.Spec))
        {
            if (_doors.TryGetValue(id, out var shut)) shut.Root.Visible = false;
            return;
        }
        var door = pose.Door;
        if (!_doors.TryGetValue(id, out var node)) _doors[id] = node = New();
        if (DoorCut.Of(pose.Vehicle.Spec, door) is not { } cut)
        {
            node.Root.Visible = false;
            return;
        }
        if (node.Cut != cut) Dress(node, cut);
        var at = pose.Vehicle.Position;
        // local x runs towards the nose and local z to the right, as the simulation turns
        node.Root.Transform = new Transform3D(new Basis(Vector3.Up, (float)-pose.Vehicle.Heading), new Vector3((float)(at.X - originX), (float)at.Height, (float)(at.Y - originY)));
        node.Root.Visible = true;
        node.Look[0].AlbedoColor = paint;
        float width = (float)door.Width, side = door.Side, swing = (float)pose.Swing;
        var slide = door.Kind == BoardKind.Slide;
        var hinge = new Vector3((float)door.Along + width / 2, 0, side * cut.Out);
        // a sliding door goes out a little and then back, another turns about its front edge
        var moved = slide ? new Vector3(-SlideBack * width * swing, 0, side * 0.09f * Math.Min(1, swing * 4)) : Vector3.Zero;
        node.Turn.Transform = new Transform3D(new Basis(Vector3.Up, slide ? 0 : side * DoorShapes.Ajar * swing), hinge + moved);
        // the cut is in the frame of the model (+Z nose, +X left), a quarter turn from this one
        node.Leaf.Transform = new Transform3D(new Basis(Vector3.Up, Mathf.Pi / 2), -hinge);
    }

    private readonly Dictionary<long, Node3D> _hatches = [];

    // the door of the airliner: a dark doorway, and the leaf out and forward from it
    private void Hatch(long id, in BoardPose pose, double originX, double originY)
    {
        if (!_hatches.TryGetValue(id, out var node)) AddChild(_hatches[id] = node = Airliner.Hatch());
        node.Visible = pose.Swing > 0;
        var at = pose.Vehicle.Position;
        node.Transform = new Transform3D(new Basis(Vector3.Up, (float)(Math.PI / 2 - pose.Vehicle.Heading)),
            new Vector3((float)(at.X - originX), (float)at.Height, (float)(at.Y - originY)));
        node.GetNode<Node3D>("Blad").Position = Airliner.HatchOpen * (float)pose.Swing;
    }

    private void Dress(Node node, DoorCut.Leaf cut)
    {
        node.Cut = cut;
        node.Leaf.Mesh = cut.Mesh;
        node.Hole.Mesh = cut.Hole;
        for (var i = 0; i < cut.Parts.Length; i++) node.Leaf.SetSurfaceOverrideMaterial(i, cut.Parts[i] == 3 ? _lining : node.Look[cut.Parts[i]]);
        node.Hole.MaterialOverride = _dark;
    }

    private static StandardMaterial3D Skin(float roughness, bool glass = false) => new()
    {
        Roughness = roughness, Metallic = glass ? 0.2f : 0.1f, VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true,
        Transparency = glass ? BaseMaterial3D.TransparencyEnum.Alpha : BaseMaterial3D.TransparencyEnum.Disabled,
        CullMode = BaseMaterial3D.CullModeEnum.Disabled,
    };

    private Node New()
    {
        var node = new Node(new Node3D(), new Node3D(), new MeshInstance3D(), new MeshInstance3D { CastShadow = GeometryInstance3D.ShadowCastingSetting.Off },
            [Skin(0.4f), Skin(0.7f), Skin(0.1f, true)]);
        // the hole lies on the model, the leaf hangs at its hinge
        var still = new Node3D { Transform = new Transform3D(new Basis(Vector3.Up, Mathf.Pi / 2), Vector3.Zero) };
        still.AddChild(node.Hole);
        node.Root.AddChild(still);
        node.Turn.AddChild(node.Leaf);
        node.Root.AddChild(node.Turn);
        AddChild(node.Root);
        return node;
    }

    /// <summary>Somebody who is done: the nodes of their door go.</summary>
    public void Drop(long id)
    {
        if (!_doors.Remove(id, out var node)) return;
        node.Root.QueueFree();
    }

    /// <summary>One triangle in each finish of a door, so that its shaders are made before the first door opens.</summary>
    public IEnumerable<Node3D> Finishes()
    {
        var tool = new SurfaceTool();
        tool.Begin(Mesh.PrimitiveType.Triangles);
        tool.SetNormal(Vector3.Back);
        tool.SetColor(Colors.White);
        foreach (var corner in (ReadOnlySpan<Vector3>)[Vector3.Zero, Vector3.Up, Vector3.Right]) tool.AddVertex(corner);
        var mesh = tool.Commit();
        foreach (var finish in (StandardMaterial3D[])[Skin(0.4f), Skin(0.1f, true), _lining])
            yield return new MeshInstance3D { Mesh = mesh, MaterialOverride = finish };
    }

    /// <summary>What the body does in a pose, for the figure renderer.</summary>
    public static (CharacterAction Action, double Speed) ActionOf(in BoardPose pose) => pose.Phase switch
    {
        // tucked up over the side and through the air, caught in the knees, and a step to stay on the feet
        BoardPhase.Leap => (pose.Astride ? CharacterAction.Sit : CharacterAction.Crouch, 0),
        BoardPhase.Land => pose.Progress < 0.55 ? (CharacterAction.Crouch, 0) : (CharacterAction.Move, 1.1),
        BoardPhase.Approach or BoardPhase.Away => (CharacterAction.Move, Boarding.WalkSpeed),
        BoardPhase.Grab => (CharacterAction.Interact, 0),
        BoardPhase.DoorOpen or BoardPhase.DoorShut when pose.Seated => (CharacterAction.Sit, 0),
        // the airliner: up the stairs, the door, and in; or the other way round
        BoardPhase.GetIn when pose.Door.Kind == BoardKind.Stairs => pose.Progress < 0.5 ? (CharacterAction.Move, 1.6)
            : pose.Progress < 0.72 ? (CharacterAction.Interact, 0) : pose.Progress < 0.94 ? (CharacterAction.Move, 1.1) : (CharacterAction.Sit, 0),
        BoardPhase.GetOut when pose.Door.Kind == BoardKind.Stairs => pose.Progress < 0.18 ? (CharacterAction.Sit, 0) : (CharacterAction.Move, 1.6),
        BoardPhase.DoorOpen or BoardPhase.DoorShut => (pose.Door.HasLeaf ? CharacterAction.Interact : CharacterAction.Move, 0),
        // astride: stand beside it and swing on, without ducking
        BoardPhase.GetIn or BoardPhase.GetOut when pose.Door.Kind == BoardKind.Step =>
            pose.Astride ? (CharacterAction.Sit, 0) : (CharacterAction.Move, pose.Phase == BoardPhase.GetIn ? 0 : Boarding.WalkSpeed),
        // up the step with the legs going, facing the cab, then in and down on the seat
        BoardPhase.GetIn when pose.Door.Tall => pose.Progress < 0.65 ? (CharacterAction.Move, 1.1)
            : (pose.Progress < 0.85 ? pose.Door.Kind == BoardKind.Slide ? CharacterAction.Move : CharacterAction.Crouch : CharacterAction.Sit, 0),
        BoardPhase.GetOut when pose.Door.Tall => pose.Progress < 0.15 ? (CharacterAction.Sit, 0) : (CharacterAction.Move, 1.1),
        // ducked under the roof or bent to the step, then down on the seat
        BoardPhase.GetIn => (pose.Progress > 0.55 ? CharacterAction.Sit : CharacterAction.Crouch, 0),
        _ => pose.Progress < 0.12 ? (CharacterAction.Sit, 0)
            : pose.Progress < 0.28 ? (CharacterAction.Crouch, 0) : (CharacterAction.Move, Boarding.WalkSpeed),
    };
}
