using Gde.Core;
using Gde.Economy;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Driving;

/// <summary>
/// What hangs behind a tractor: the lift with its bar goes down and up and the shaft of the PTO turns. Every screen
/// draws it from the two switches of the vehicle and the implement number (host: the world, guest: the snapshot).
/// </summary>
public partial class TractorGearView : Node3D
{
    private const float BeetLength = 9, Raised = 0.85f, Down = 0.2f, LiftSpeed = 0.9f, Turns = 14;

    /// <summary>How far from the viewer implements and drivers are drawn, metres along each axis.</summary>
    public double Reach = 120;

    private sealed class Gear
    {
        public required Node3D Root, Lift, Shaft;
        public WorldPos At;
        public double Heading, Length;
        public bool Lowered, Pto;
        public long Seen;
        public int Implement;
        public bool Harvester, Placed, Manned;
        public Node3D? Driver;
        public Tool? Tool;
        public int Built;
        public CpuParticles3D? Smoke;
        public Vector3 Was;
    }

    private readonly Dictionary<long, Gear> _gears = [];
    private readonly List<long> _gone = [];
    private long _frame;

    /// <summary>Every tractor in view, each frame.</summary>
    public void See(long id, double length, WorldPos at, double heading, bool lowered, bool pto, int implement = 0, bool harvester = false, bool manned = false)
    {
        if (!_gears.TryGetValue(id, out var gear)) _gears[id] = gear = Make(lowered);
        (gear.At, gear.Heading, gear.Length, gear.Lowered, gear.Pto, gear.Seen) = (at, heading, length, lowered, pto, _frame);
        (gear.Implement, gear.Harvester, gear.Manned) = (implement, harvester, manned);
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
            // a self propelled harvester has no lift behind it
            gear.Lift.Visible = gear.Shaft.Visible = !gear.Harvester;
            Seat(gear);
            DrawTool(gear, delta);
        }
        foreach (var id in _gone)
        {
            _gears[id].Root.QueueFree();
            _gears.Remove(id);
        }
        _frame++;
    }

    private void DrawTool(Gear gear, double delta)
    {
        var (work, load, broken) = VehicleWear.Implement(gear.Implement);
        // the harvester works with its own head and tank, whatever the number says
        if (gear.Harvester && gear.Pto) work = VehicleWear.Mower;
        else if (gear.Harvester) work = work > 0 ? VehicleWear.Mower : 0;
        if (work != gear.Built)
        {
            gear.Tool?.Root.QueueFree();
            gear.Tool = null;
            gear.Built = work;
            if (work > 0)
            {
                if (!gear.Harvester) gear.Lift.AddChild((gear.Tool = work == VehicleWear.Mower ? Mower() : Build((FarmTask)(work - 1))).Root);
                else gear.Root.AddChild((gear.Tool = HarvestHead(gear.Length)).Root);
            }
        }
        var world = new Vector3((float)gear.At.X, (float)gear.At.Height, (float)gear.At.Y);
        var moved = gear.Placed && delta > 0 ? (float)(world.DistanceTo(gear.Was) / delta) : 0;
        (gear.Was, gear.Placed) = (world, true);
        if (broken && gear.Smoke is null)
        {
            // above the bins and rising: any lower and it stays inside the implement
            gear.Smoke = Mist(new Color(0.15f, 0.15f, 0.16f, 0.6f), new Vector3(-1.2f, 1.3f, 0), new Vector3(0.3f, 0.1f, 0.5f), 0.45f, new Vector3(0, 1.2f, 0));
            (gear.Smoke.Direction, gear.Smoke.Lifetime) = (Vector3.Up, 1.6);
            gear.Root.AddChild(gear.Smoke);
        }
        if (gear.Smoke is { } smoke) smoke.Emitting = broken;
        // broken: the implement hangs askew and nothing on it moves
        gear.Lift.Rotation = new Vector3(broken ? 0.16f : 0, broken ? 0.1f : 0, 0);
        if (gear.Tool is not { } tool) return;
        if (tool.Heap is { } heap) heap.Scale = new Vector3(1, Math.Max(0.02f, (float)load), 1);
        if (tool.Spray is { } spray) spray.Emitting = !broken && gear.Pto && load > 0 && moved > 0.5f;
        if (broken) return;
        if (gear.Pto) foreach (var rotor in tool.Rotors) Turn(rotor, (float)delta * Turns);
        if (gear.Lowered && moved < 30) foreach (var wheel in tool.Wheels) wheel.RotateZ((float)delta * moved / 0.22f);
    }

    // a flat disc turns round its upright axis, a drum round the axle across the tractor
    private static void Turn(Node3D rotor, float angle)
    {
        if (rotor.GetChildCount() > 1 && rotor.GetChildCount() < 4) rotor.RotateY(angle);
        else rotor.RotateZ(angle);
    }

    // the farmer in the cab, in the loonwerker's colours
    private void Seat(Gear gear)
    {
        if (gear.Manned && gear.Driver is null)
        {
            // forward is +X and the node sits at the back of the machine
            var beets = gear.Length > BeetLength;
            var x = gear.Harvester ? (float)gear.Length / 2 + (beets ? 2.15f : 1.85f) : (float)gear.Length / 2 - 0.35f;
            var y = gear.Harvester ? beets ? 2.62f : 2.5f : 1.55f;
            var driver = new Node3D { Position = new Vector3(x, y, 0) };
            driver.AddChild(Box(new Vector3(0.28f, 0.48f, 0.5f), new Vector3(0, 0.24f, 0), Overalls));
            driver.AddChild(Box(new Vector3(0.26f, 0.24f, 0.26f), new Vector3(0.02f, 0.6f, 0), Skin));
            driver.AddChild(Box(new Vector3(0.32f, 0.08f, 0.32f), new Vector3(0.04f, 0.75f, 0), Green));
            gear.Root.AddChild(gear.Driver = driver);
        }
        if (gear.Driver is { } seated) seated.Visible = gear.Manned;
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
        var shaft = new Node3D { Position = new Vector3(-0.2f, 0.62f, 0) };
        shaft.AddChild(Box(new Vector3(0.45f, 0.09f, 0.09f), Vector3.Zero, yellow));
        // the wing on the shaft shows that it turns
        shaft.AddChild(Box(new Vector3(0.1f, 0.26f, 0.05f), new Vector3(-0.15f, 0, 0), yellow));
        root.AddChild(shaft);
        AddChild(root);
        return new Gear { Root = root, Lift = lift, Shaft = shaft };
    }

    private static MeshInstance3D Box(Vector3 size, Vector3 at, Material material, float yaw = 0) =>
        new() { Mesh = new BoxMesh { Size = size }, Position = at, Rotation = new Vector3(0, yaw, 0), MaterialOverride = material };
}
