using Gde.Core;
using Godot;

namespace Gde.Game.Driving;

/// <summary>
/// What hangs behind a tractor: the lift with its bar goes down and up and the shaft of the PTO turns. Every screen
/// draws it from the two switches of the vehicle (host: the world, guest: the snapshot).
/// </summary>
public partial class TractorGearView : Node3D
{
    private const float Raised = 0.85f, Down = 0.2f, LiftSpeed = 0.9f, Turns = 14, Reach = 120;

    private sealed class Gear
    {
        public required Node3D Root, Lift, Shaft;
        public WorldPos At;
        public double Heading, Length;
        public bool Lowered, Pto;
        public long Seen;
    }

    private readonly Dictionary<long, Gear> _gears = [];
    private readonly List<long> _gone = [];
    private long _frame;

    /// <summary>Every tractor in view, each frame.</summary>
    public void See(long id, double length, WorldPos at, double heading, bool lowered, bool pto)
    {
        if (!_gears.TryGetValue(id, out var gear)) _gears[id] = gear = Make(lowered);
        (gear.At, gear.Heading, gear.Length, gear.Lowered, gear.Pto, gear.Seen) = (at, heading, length, lowered, pto, _frame);
    }

    public void Advance(double delta, double originX, double originY, double focusX, double focusY)
    {
        _gone.Clear();
        foreach (var (id, gear) in _gears)
        {
            if (gear.Seen < _frame) { _gone.Add(id); continue; }
            gear.Root.Visible = Math.Abs(gear.At.X - focusX) < Reach && Math.Abs(gear.At.Y - focusY) < Reach;
            // forward is +X of the node
            var back = gear.Length / 2 + 0.15;
            gear.Root.Position = new Vector3((float)(gear.At.X - back * Math.Cos(gear.Heading) - originX), (float)gear.At.Height,
                (float)(gear.At.Y - back * Math.Sin(gear.Heading) - originY));
            gear.Root.Rotation = new Vector3(0, (float)-gear.Heading, 0);
            var height = Mathf.MoveToward(gear.Lift.Position.Y, gear.Lowered ? Down : Raised, (float)delta * LiftSpeed);
            gear.Lift.Position = new Vector3(0, height, 0);
            if (gear.Pto) gear.Shaft.RotateX((float)delta * Turns);
        }
        foreach (var id in _gone)
        {
            _gears[id].Root.QueueFree();
            _gears.Remove(id);
        }
        _frame++;
    }

    private Gear Make(bool lowered)
    {
        var steel = new StandardMaterial3D { AlbedoColor = new Color("4a4d52"), Roughness = 0.6f };
        var yellow = new StandardMaterial3D { AlbedoColor = new Color("e0a82e"), Roughness = 0.6f };
        var root = new Node3D();
        var lift = new Node3D { Position = new Vector3(0, lowered ? Down : Raised, 0) };
        root.AddChild(lift);
        foreach (var side in (ReadOnlySpan<float>)[-0.5f, 0.5f])
            lift.AddChild(Box(new Vector3(0.6f, 0.08f, 0.08f), new Vector3(-0.3f, 0, side), steel));
        lift.AddChild(Box(new Vector3(0.14f, 0.18f, 1.9f), new Vector3(-0.62f, 0, 0), steel));
        for (var i = 0; i < 5; i++)
            lift.AddChild(Box(new Vector3(0.08f, 0.3f, 0.05f), new Vector3(-0.62f, -0.2f, -0.8f + i * 0.4f), steel));
        var shaft = new Node3D { Position = new Vector3(-0.2f, 0.62f, 0) };
        shaft.AddChild(Box(new Vector3(0.45f, 0.09f, 0.09f), Vector3.Zero, yellow));
        // the wing on the shaft shows that it turns
        shaft.AddChild(Box(new Vector3(0.1f, 0.26f, 0.05f), new Vector3(-0.15f, 0, 0), yellow));
        root.AddChild(shaft);
        AddChild(root);
        return new Gear { Root = root, Lift = lift, Shaft = shaft };
    }

    private static MeshInstance3D Box(Vector3 size, Vector3 at, Material material) =>
        new() { Mesh = new BoxMesh { Size = size }, Position = at, MaterialOverride = material };
}
